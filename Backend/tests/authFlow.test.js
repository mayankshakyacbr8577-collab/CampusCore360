// Phase-1 test: authController login/changePassword — JWT tv claim,
// mustChangePassword flag, forced-change endpoint, token revocation.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { assertTestUri, check, finish, TEST_URI, Backend } = require("./helpers");

assertTestUri();
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-phase1";

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const { loginUser, changePassword } = require(require("path").join(Backend, "controllers", "authController"));
const { protect } = require(require("path").join(Backend, "middleware", "auth.js"));

const RUN = `a${Date.now().toString(36)}`;
const mkRes = () => {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

(async () => {
  await connectDB();
  const db = mongoose.connection.db;
  await db.collection("users").deleteMany({ email: new RegExp(RUN) });

  const tempPw = "TempPass123";
  const user = await User.create({
    name: "Auth T", email: `auth-${RUN}@t.dev`,
    password: await bcrypt.hash(tempPw, 10), role: "student",
    mustChangePassword: true, tokenVersion: 0, isActive: true,
  });

  // Login -> JWT carries tv + flag
  let r = mkRes();
  await loginUser({ body: { email: user.email, password: tempPw } }, r);
  check("L1 login 200", r.statusCode === 200);
  const decoded = jwt.verify(r.body.token, process.env.JWT_SECRET);
  check("L2 jwt has tv=0", decoded.tv === 0);
  check("L3 mustChangePassword flag", r.body.user.mustChangePassword === true);

  // change-password -> clears flag, bumps tv, returns fresh JWT
  r = mkRes();
  await changePassword({
    user: { _id: user._id },
    body: { currentPassword: tempPw, newPassword: "NewSecurePass1" },
  }, r);
  check("L4 change 200", r.statusCode === 200);
  check("L5 fresh token returned", !!r.body.token);
  const uAfter = await User.findById(user._id);
  check("L6 flag cleared tv=1", uAfter.mustChangePassword === false && uAfter.tokenVersion === 1);

  // Old token (tv=0) now revoked by protect
  const oldToken = jwt.sign({ id: user._id, role: "student", tv: 0 }, process.env.JWT_SECRET);
  const req = { headers: { authorization: `Bearer ${oldToken}` }, method: "GET", baseUrl: "/api/students", path: "/" };
  r = mkRes(); let nexted = false;
  await protect(req, r, () => nexted = true);
  check("L7 old JWT revoked", r.statusCode === 401 && r.body.code === "token_revoked" && !nexted);

  // New token passes; flagged=false so no allowlist restriction
  const newToken = jwt.sign({ id: user._id, role: "student", tv: 1 }, process.env.JWT_SECRET);
  const req2 = { headers: { authorization: `Bearer ${newToken}` }, method: "GET", baseUrl: "/api/students", path: "/" };
  r = mkRes(); nexted = false;
  await protect(req2, r, () => nexted = true);
  check("L8 new JWT passes", nexted === true);

  // Wrong current password rejected
  r = mkRes();
  await changePassword({ user: { _id: user._id }, body: { currentPassword: "wrong", newPassword: "AnotherPass1" } }, r);
  check("L9 wrong current pw -> 401", r.statusCode === 401);

  // Short password rejected
  r = mkRes();
  await changePassword({ user: { _id: user._id }, body: { currentPassword: "NewSecurePass1", newPassword: "short" } }, r);
  check("L10 short pw -> 400", r.statusCode === 400);

  await db.collection("users").deleteMany({ email: new RegExp(RUN) });
  await finish(mongoose);
})().catch(async (e) => { console.error("TEST ERROR", e); await finish(mongoose); });
