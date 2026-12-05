// Phase-1 test: settingsController.updateProfile email reverse-sync.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { assertTestUri, check, finish, TEST_URI, Backend } = require("./helpers");

assertTestUri();

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const Student = require(require("path").join(Backend, "models", "Student"));
const { updateProfile } = require(require("path").join(Backend, "controllers", "settingsController"));

const RUN = `s${Date.now().toString(36)}`;
const mkRes = () => {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};
const call = (userId, body) => updateProfile({ user: { _id: userId }, body }, mkRes());

(async () => {
  await connectDB();
  const db = mongoose.connection.db;
  await db.collection("users").deleteMany({ email: new RegExp(RUN) });
  await db.collection("students").deleteMany({ email: new RegExp(RUN) });

  const hash = await bcrypt.hash("Pass12345", 10);
  const mk = (extra = {}) => User.create({ name: "T", email: `u-${RUN}-${Math.random().toString(36).slice(2, 7)}@t.dev`, password: hash, role: "student", ...extra });

  // P1: fully linked
  const u1 = await mk();
  const s1 = await Student.create({ studentId: `S1-${RUN}`, name: "S1", email: u1.email, course: "MCA", year: 1, userId: u1._id });
  u1.linkedRecord = { kind: "student", id: s1._id }; await u1.save();
  let r = mkRes();
  await updateProfile({ user: { _id: u1._id }, body: { email: `u1n-${RUN}@t.dev` } }, r);
  check("P1 linked user email", (await User.findById(u1._id)).email === `u1n-${RUN}@t.dev`);
  check("P2 academic synced", (await Student.findById(s1._id)).email === `u1n-${RUN}@t.dev`);
  check("P3 200", r.statusCode === 200);

  // P4: duplicate academic email -> 409 + revert
  const u2 = await mk();
  const s2 = await Student.create({ studentId: `S2-${RUN}`, name: "S2", email: u2.email, course: "MCA", year: 1, userId: u2._id });
  await Student.create({ studentId: `S3-${RUN}`, name: "S3", email: `taken-${RUN}@t.dev`, course: "MCA", year: 1 });
  r = mkRes();
  await updateProfile({ user: { _id: u2._id }, body: { email: `taken-${RUN}@t.dev` } }, r);
  check("P4 duplicate -> 409", r.statusCode === 409);
  check("P5 user reverted", (await User.findById(u2._id)).email === u2.email);
  check("P6 academic untouched", (await Student.findById(s2._id)).email === u2.email);

  // P7: missing linked record -> allowed
  const u3 = await mk();
  r = mkRes();
  await updateProfile({ user: { _id: u3._id }, body: { email: `u3n-${RUN}@t.dev` } }, r);
  check("P7 no record -> 200", r.statusCode === 200);
  check("P8 email changed", (await User.findById(u3._id)).email === `u3n-${RUN}@t.dev`);

  // P9: legacy email-only link
  const u4 = await mk();
  const s4 = await Student.create({ studentId: `S4-${RUN}`, name: "S4", email: u4.email, course: "MCA", year: 1 });
  r = mkRes();
  await updateProfile({ user: { _id: u4._id }, body: { email: `u4n-${RUN}@t.dev` } }, r);
  check("P9 legacy user email", (await User.findById(u4._id)).email === `u4n-${RUN}@t.dev`);
  check("P10 legacy academic synced", (await Student.findById(s4._id)).email === `u4n-${RUN}@t.dev`);

  await db.collection("users").deleteMany({ email: new RegExp(RUN) });
  await db.collection("students").deleteMany({ email: new RegExp(RUN) });
  await finish(mongoose);
})().catch(async (e) => { console.error("TEST ERROR", e); await finish(mongoose); });
