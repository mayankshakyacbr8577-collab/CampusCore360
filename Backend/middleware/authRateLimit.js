// Fixed-window rate limiter for authentication endpoints (login/register).
// Keyed on client IP — these endpoints run BEFORE authentication, so there
// is no verified user identity to key on. Independent limiter instance per
// route => independent counters/windows. In-memory, zero dependencies;
// per-instance limit under multi-instance deploys (availability-only).

const WINDOW_MS = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 300000); // 5 min
const MAX_TRACKED_KEYS = 10000;

const createAuthRateLimiter = ({ windowMs = WINDOW_MS, max = 10 } = {}) => {
  const buckets = new Map(); // ip -> { count, resetAt }

  const prune = (now) => {
    if ( buckets.size <= MAX_TRACKED_KEYS) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
      return;
    }
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
      if (buckets.size <= MAX_TRACKED_KEYS) break;
    }
  };

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    let b = buckets.get(ip);
    if (!b || b.resetAt <= now) {
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(ip, b);
    }
    prune(now);

    if (b.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((b.resetAt - now) / 1000));
      res.set("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please wait a moment and try again.",
        retryAfter: retryAfterSec,
      });
    }
    b.count += 1;
    return next();
  };
};

// Login: stricter — credential-guessing surface. Register: admin-only
// behind protect(), but still throttled against token abuse/script loops.
const loginLimiter = createAuthRateLimiter({
  max: Number(process.env.AUTH_RATE_LIMIT_LOGIN || 10),
});
const registerLimiter = createAuthRateLimiter({
  max: Number(process.env.AUTH_RATE_LIMIT_REGISTER || 20),
});

// Password-reset endpoints: stricter — they trigger outbound email and
// token issuance, so keep them well below login limits.
const forgotPasswordLimiter = createAuthRateLimiter({
  max: Number(process.env.AUTH_RATE_LIMIT_FORGOT_PASSWORD || 5),
});
const resetPasswordLimiter = createAuthRateLimiter({
  max: Number(process.env.AUTH_RATE_LIMIT_RESET_PASSWORD || 10),
});

module.exports = {
  createAuthRateLimiter,
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
};
