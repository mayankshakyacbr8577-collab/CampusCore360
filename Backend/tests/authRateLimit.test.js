// Auth endpoint rate limiter tests — pure unit, no DB required.
// Verifies fixed-window enforcement, 429 + Retry-After, independent
// limiter instances, per-IP isolation, and window reset.
const { createAuthRateLimiter } = require("../middleware/authRateLimit");
const { check, finish } = require("./helpers");

const mkRes = () => {
  const res = { code: 200, body: null, headers: {} };
  res.set = (k, v) => { res.headers[k] = v; return res; };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};
const call = (mw, ip) => {
  const res = mkRes();
  let nexted = false;
  mw({ ip, socket: { remoteAddress: ip } }, res, () => { nexted = true; });
  return { res, nexted };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const OPTS = { windowMs: 5000, max: 3 };

  // Allowed up to max
  const l1 = createAuthRateLimiter(OPTS);
  for (let i = 0; i < 3; i++) {
    const r = call(l1, "1.1.1.1");
    check(`A1 request ${i + 1} allowed`, r.nexted === true && r.res.code === 200);
  }

  // Exceeded -> 429 + Retry-After + safe message, next NOT called
  const denied = call(l1, "1.1.1.1");
  check("A2 max+1 -> 429", denied.res.code === 429 && denied.nexted === false);
  check("A3 Retry-After header", Number(denied.res.headers["Retry-After"]) > 0);
  check("A4 safe message, no internals",
    denied.res.body?.success === false && typeof denied.res.body?.message === "string" &&
    !JSON.stringify(denied.res.body).includes("count") && !JSON.stringify(denied.res.body).includes("bucket"));

  // Per-IP isolation
  check("A5 different IP unaffected", call(l1, "2.2.2.2").nexted === true);

  // Independent limiter instances (login vs register semantics)
  const login = createAuthRateLimiter(OPTS);
  const register = createAuthRateLimiter(OPTS);
  for (let i = 0; i < 3; i++) call(login, "3.3.3.3");
  check("A6 login exhausted", call(login, "3.3.3.3").res.code === 429);
  check("A7 register independent", call(register, "3.3.3.3").nexted === true);

  // Window reset
  const tiny = createAuthRateLimiter({ windowMs: 40, max: 1 });
  check("A8 first allowed", call(tiny, "4.4.4.4").nexted === true);
  check("A9 within window denied", call(tiny, "4.4.4.4").res.code === 429);
  await sleep(60);
  check("A10 after window allowed", call(tiny, "4.4.4.4").nexted === true);

  // Missing IP -> shared 'unknown' bucket still limited (fail-safe, not bypass)
  const noIp = createAuthRateLimiter({ windowMs: 5000, max: 1 });
  call(noIp, undefined);
  const noIp2 = mkRes();
  noIp2.set = (k, v) => { noIp2.headers[k] = v; return noIp2; };
  noIp2.status = (c) => { noIp2.code = c; return noIp2; };
  noIp2.json = (b) => { noIp2.body = b; return noIp2; };
  let nexted2 = false;
  noIp({ socket: {} }, noIp2, () => { nexted2 = true; });
  check("A11 missing IP still rate-limited", noIp2.code === 429 && nexted2 === false);

  await finish();
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await finish();
});
