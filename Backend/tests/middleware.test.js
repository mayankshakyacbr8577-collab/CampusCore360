// Phase-1 test: auth middleware — tokenVersion revocation + forced
// password-change allowlist. Uses a stubbed User model (no DB needed).
const path = require("path");
const { Backend, check, finish } = require("./helpers");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-phase1";

const userPath = path.join(Backend, "models", "User.js");
let fakeUser = null;
require.cache[userPath] = {
  id: userPath, filename: userPath, loaded: true,
  exports: { findById: () => ({ select: () => Promise.resolve(fakeUser) }) },
};

const { protect } = require(path.join(Backend, "middleware", "auth.js"));
const jwt = require(path.join(Backend, "node_modules", "jsonwebtoken"));

const mkReq = (payload, method, baseUrl, reqPath) => ({
  headers: { authorization: `Bearer ${jwt.sign(payload, "test-secret-phase1")}` },
  method, baseUrl, path: reqPath,
});
const mkRes = () => {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

(async () => {
  fakeUser = { _id: "U1", role: "student", isActive: true, tokenVersion: 0, mustChangePassword: false };
  let res = mkRes(), nexted = false;
  await protect(mkReq({ id: "U1", role: "student" }, "GET", "/api/students", "/"), res, () => nexted = true);
  check("legacy no-tv token -> 401 token_revoked", res.statusCode === 401 && res.body.code === "token_revoked" && !nexted);

  res = mkRes(); nexted = false;
  await protect(mkReq({ id: "U1", role: "student", tv: 3 }, "GET", "/api/students", "/"), res, () => nexted = true);
  check("tv mismatch -> 401", res.statusCode === 401 && !nexted);

  res = mkRes(); nexted = false;
  await protect(mkReq({ id: "U1", role: "student", tv: 0 }, "GET", "/api/students", "/"), res, () => nexted = true);
  check("valid token -> next()", nexted === true);

  fakeUser = { _id: "U1", role: "student", isActive: true, tokenVersion: 0, mustChangePassword: true };
  for (const [m, p, b, n] of [
    ["GET", "/me", "/api/auth", "me allowed"],
    ["PUT", "/change-password", "/api/auth", "change-password allowed"],
    ["POST", "/logout", "/api/auth", "logout allowed"],
  ]) {
    res = mkRes(); nexted = false;
    await protect(mkReq({ id: "U1", role: "student", tv: 0 }, m, b, p), res, () => nexted = true);
    check(`flagged: ${n}`, nexted === true);
  }

  for (const [m, b, p, n] of [
    ["GET", "/api/students", "/", "students blocked"],
    ["PUT", "/api/settings", "/password", "settings/password blocked"],
    ["GET", "/api/auth", "/me/", "trailing slash blocked"],
    ["DELETE", "/api/auth", "/me", "wrong method blocked"],
  ]) {
    res = mkRes(); nexted = false;
    await protect(mkReq({ id: "U1", role: "student", tv: 0 }, m, b, p), res, () => nexted = true);
    check(`flagged: ${n}`, res.statusCode === 403 && res.body.code === "password_change_required" && !nexted);
  }

  fakeUser = { _id: "U1", role: "student", isActive: false, tokenVersion: 0, mustChangePassword: false };
  res = mkRes(); nexted = false;
  await protect(mkReq({ id: "U1", role: "student", tv: 0 }, "GET", "/api/students", "/"), res, () => nexted = true);
  check("inactive -> 403", res.statusCode === 403 && !nexted);

  await finish(null);
})().catch((e) => { console.error(e); process.exit(2); });
