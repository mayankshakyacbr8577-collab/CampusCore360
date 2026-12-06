// Per-user rate limiting for the AI Assistant proxy (Phase 3D M3).
//
// Fixed-window counter keyed on the JWT-verified user ID — NEVER on
// client-supplied identifiers. In-memory: correct for single-instance
// deployment; with N Node instances the effective limit is N× configured
// (documented limitation — availability degradation only, never a
// security issue). No external dependency required.

const WINDOW_MS = Number(process.env.AI_RATE_LIMIT_WINDOW_MS || 60000);
const ASSISTANT_MAX = Number(process.env.AI_RATE_LIMIT_ASSISTANT || 20);
const KNOWLEDGE_MAX = Number(process.env.AI_RATE_LIMIT_KNOWLEDGE || 10);
const MAX_TRACKED_BUCKETS = 10000; // userId:mode composite keys

const buckets = new Map(); // "userId:mode" -> { count, resetAt }

const prune = (now) => {
  if (buckets.size <= MAX_TRACKED_BUCKETS) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return;
  }
  // Hard cap exceeded: drop expired first, then oldest windows.
  for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  while (buckets.size > MAX_TRACKED_BUCKETS) {
    const oldest = buckets.keys().next().value;
    buckets.delete(oldest);
  }
};

// Returns { allowed, retryAfterSec, limit }. Fails CLOSED: a missing or
// invalid user identity is rejected, never silently allowed.
const checkAiRateLimit = (userId, mode, opts = {}) => {
  const windowMs = opts.windowMs ?? WINDOW_MS;
  const max =
    mode === "knowledge"
      ? (opts.knowledgeMax ?? KNOWLEDGE_MAX)
      : (opts.assistantMax ?? ASSISTANT_MAX);

  if (!userId || typeof userId !== "string") {
    return { allowed: false, retryAfterSec: 0, limit: 0, reason: "no_identity" };
  }

  // Composite key: assistant and knowledge quotas are fully independent —
  // separate counters AND separate window reset timestamps per mode.
  const bucketKey = `${userId}:${mode === "knowledge" ? "knowledge" : "assistant"}`;

  const now = Date.now();
  let b = buckets.get(bucketKey);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(bucketKey, b);
  }
  prune(now);

  if (b.count >= max) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)),
      limit: max,
    };
  }
  b.count += 1;
  return { allowed: true, retryAfterSec: 0, limit: max };
};

// Test helper — clears all buckets.
const resetAiRateLimits = () => buckets.clear();

module.exports = { checkAiRateLimit, resetAiRateLimits };
