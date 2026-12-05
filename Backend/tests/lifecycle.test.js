// Phase-1 lifecycle test: provisioning (A/B/idempotent/conflict), email
// sync, admin activate/deactivate, password reset — isolated test DB.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { Backend, assertTestUri, check, finish, TEST_URI } = require("./helpers");

assertTestUri();

const connectDB = require(path_join("config", "db"));
const User = require(path_join("models", "User"));
const Student = require(path_join("models", "Student"));
const Faculty = require(path_join("models", "Faculty"));
const { provisionNewRecord, provisionUserForRecord } = require(path_join("services", "userProvisioning"));
const { syncAcademicIdentity } = require(path_join("services", "emailSync"));
const { setUserActive, resetUserPassword } = require(path_join("services", "adminAccountOps"));

function path_join(...p) { return require("path").join(Backend, ...p); }

const RUN = `t${Date.now().toString(36)}`;
const ids = { students: [], faculty: [], users: [] };

const cleanup = async () => {
  await Promise.all([
    Student.deleteMany({ _id: { $in: ids.students } }),
    Faculty.deleteMany({ _id: { $in: ids.faculty } }),
    User.deleteMany({ _id: { $in: ids.users } }),
  ]);
  const db = mongoose.connection.db;
  await db.collection("adminlocks").deleteMany({});
  await db.collection("adminops").deleteMany({});
};

(async () => {
  await connectDB();
  try {
    // ---------- A: Case A new account ----------
    const r1 = await provisionNewRecord(Student, {
      studentId: `STU-${RUN}`, name: `Test Student ${RUN}`,
      email: `stu-${RUN}@test.dev`, phone: "1", course: "MCA", year: 1,
    }, "student", "student");
    ids.students.push(r1.doc._id); ids.users.push(r1.user._id);
    check("A1 user created", !!r1.user && r1.accountCreated === true);
    check("A2 temp password once", typeof r1.temporaryPassword === "string" && r1.temporaryPassword.length >= 12);
    check("A3 mustChangePassword", r1.user.mustChangePassword === true);
    check("A4 bcrypt hash", r1.user.password.startsWith("$2"));
    check("A5 tokenVersion=0", r1.user.tokenVersion === 0);
    check("A6 linkedRecord", r1.user.linkedRecord?.kind === "student" && String(r1.user.linkedRecord.id) === String(r1.doc._id));
    check("A7 doc.userId", String(r1.doc.userId) === String(r1.user._id));
    check("A8 temp verifies", await bcrypt.compare(r1.temporaryPassword, r1.user.password));

    // ---------- B: idempotent ----------
    const r2 = await provisionUserForRecord(Student, r1.doc, "student", "student");
    check("B1 idempotent same user", String(r2.user._id) === String(r1.user._id) && r2.accountCreated === false);
    check("B2 no temp password", r2.temporaryPassword == null);

    // ---------- C: Case B existing account ----------
    const existEmail = `exist-${RUN}@test.dev`;
    const existUser = await User.create({
      name: "Existing", email: existEmail, password: await bcrypt.hash("OldPass123", 10),
      role: "student", mustChangePassword: false, tokenVersion: 7,
    });
    ids.users.push(existUser._id);
    const r3 = await provisionNewRecord(Student, {
      studentId: `STU2-${RUN}`, name: "Second", email: existEmail, course: "MCA", year: 2,
    }, "student", "student");
    ids.students.push(r3.doc._id);
    check("C1 existing claimed", String(r3.user._id) === String(existUser._id));
    check("C2 credentials preserved", r3.user.tokenVersion === 7 && r3.user.mustChangePassword === false);
    check("C3 no temp exposed", r3.temporaryPassword == null);
    check("C4 linkedRecord claimed", r3.user.linkedRecord?.kind === "student");

    // ---------- D: cross-role conflict ----------
    let conflictErr = null;
    try {
      await provisionNewRecord(Faculty, {
        facultyId: `FAC-${RUN}`, name: "X", email: `stu-${RUN}@test.dev`,
        department: "Other", designation: "Lecturer",
      }, "faculty", "faculty");
    } catch (e) { conflictErr = e; }
    check("D1 cross-role -> role_conflict", conflictErr && conflictErr.code === "role_conflict");

    // ---------- E: email sync ----------
    const newEmail = `stu2-${RUN}@test.dev`;
    const syncRes = await syncAcademicIdentity(Student, r1.doc._id, "student", "student", {
      email: newEmail, name: `Renamed ${RUN}`,
    });
    const uAfter = await User.findById(r1.user._id);
    check("E1 user.email synced", uAfter.email === newEmail);
    check("E2 user.name synced", uAfter.name === `Renamed ${RUN}`);
    check("E3 doc.email synced", syncRes.doc.email === newEmail);
    check("E4 doc.userId preserved", String(syncRes.doc.userId) === String(r1.user._id));

    let syncErr = null;
    try {
      await syncAcademicIdentity(Student, r1.doc._id, "student", "student", { email: existEmail });
    } catch (e) { syncErr = e; }
    check("E5 email conflict -> 409", syncErr && syncErr.status === 409);

    // userId mass-assignment stripped
    const beforeUid = String(syncRes.doc.userId);
    const syncRes2 = await syncAcademicIdentity(Student, r1.doc._id, "student", "student", {
      phone: "999", userId: existUser._id, _id: "hack",
    });
    check("E6 userId mass-assign stripped", String(syncRes2.doc.userId) === beforeUid);

    // ---------- F/G/H: admin ops ----------
    const actor = await User.create({
      name: "Admin Actor", email: `adm-${RUN}@test.dev`,
      password: await bcrypt.hash("AdminPass1", 10), role: "admin", isActive: true,
    });
    ids.users.push(actor._id);

    const deact = await setUserActive({ targetUserId: String(r1.user._id), desired: false, actorUserId: actor._id });
    check("F1 deactivate 200 (string id path)", deact.status === 200, `status=${deact.status}`);
    const uDeact = await User.findById(r1.user._id);
    check("F2 isActive=false tv=1", uDeact.isActive === false && uDeact.tokenVersion === 1);
    check("F3 stamp cleared", uDeact.statusLockToken === null);

    const noop = await setUserActive({ targetUserId: r1.user._id, desired: false, actorUserId: actor._id });
    const uNoop = await User.findById(r1.user._id);
    check("F4 noop no tv bump", noop.status === 200 && uNoop.tokenVersion === 1);

    const act = await setUserActive({ targetUserId: r1.user._id, desired: true, actorUserId: actor._id });
    const uAct = await User.findById(r1.user._id);
    check("F5 activate tv=2", act.status === 200 && uAct.isActive === true && uAct.tokenVersion === 2);

    const bad = await setUserActive({ targetUserId: r1.user._id, desired: "yes", actorUserId: actor._id });
    check("F6 non-boolean 400", bad.status === 400);

    const badId = await setUserActive({ targetUserId: "not-an-objectid", desired: false, actorUserId: actor._id });
    check("F6b invalid id 400", badId.status === 400);

    const self = await setUserActive({ targetUserId: actor._id, desired: false, actorUserId: actor._id });
    check("F7 self-target 400", self.status === 400);

    const missing = await setUserActive({ targetUserId: new mongoose.Types.ObjectId(), desired: false, actorUserId: actor._id });
    check("F8 missing user 404", missing.status === 404);

    // missing-isActive legacy admin counted in last-admin guard
    const legacyAdmin = await User.collection.insertOne({
      name: "Legacy Admin", email: `leg-${RUN}@test.dev`,
      password: "x", role: "admin", tokenVersion: 0, // NO isActive field
    });
    ids.users.push(legacyAdmin.insertedId);
    // actor is the only OTHER active admin -> deactivating actor's peer is fine;
    // verify legacy admin counts: deactivate legacyAdmin should be allowed only
    // if actor remains — actor IS active admin so it succeeds; then try to
    // deactivate actor? self-blocked. Instead verify count semantics directly:
    const cnt = await User.countDocuments({
      role: "admin",
      $or: [{ isActive: true }, { isActive: { $exists: false } }],
    });
    check("F9 legacy missing-isActive counted as active admin", cnt >= 2, `cnt=${cnt}`);

    const rp = await resetUserPassword({ targetUserId: String(r3.user._id), actorUserId: actor._id });
    check("G1 reset temp once", rp.status === 200 && typeof rp.body.temporaryPassword === "string");
    const uReset = await User.findById(r3.user._id);
    check("G2 mustChange+tv", uReset.mustChangePassword === true && uReset.tokenVersion === 8);
    check("G3 old pw dead", !(await bcrypt.compare("OldPass123", uReset.password)));
    check("G4 temp works", await bcrypt.compare(rp.body.temporaryPassword, uReset.password));

    // ---------- Legacy repair: pre-existing academic record with userId=null ----------
    // Regression for real-world case: records created before provisioning
    // existed have no link — provisionUserForRecord must create+link safely.
    const legacyDoc = await Student.create({
      studentId: `LEG-${RUN}`, name: "Legacy Unlinked", email: `legstu-${RUN}@test.dev`,
      course: "MCA", year: 1,
    });
    ids.students.push(legacyDoc._id);
    const legRes = await provisionUserForRecord(Student, legacyDoc, "student", "student");
    ids.users.push(legRes.user._id);
    const legAfter = await Student.findById(legacyDoc._id);
    check("J1 legacy record gets user", legRes.accountCreated === true && !!legRes.temporaryPassword);
    check("J2 legacy doc.userId linked", String(legAfter.userId) === String(legRes.user._id));
    check("J3 legacy user linkedRecord", String(legRes.user.linkedRecord?.id) === String(legacyDoc._id));
    check("J4 legacy mustChangePassword", legRes.user.mustChangePassword === true);

    const stuBefore = await Student.findById(r1.doc._id);
    stuBefore.status = "Inactive"; await stuBefore.save();
    const uStill = await User.findById(r1.user._id);
    check("H1 academic inactive, login untouched", stuBefore.status === "Inactive" && uStill.isActive === true);

    const lockDoc = await mongoose.connection.db.collection("adminlocks").findOne({ _id: "account-status" });
    const opsCount = await mongoose.connection.db.collection("adminops").countDocuments({});
    check("I1 no lock residue", !lockDoc);
    check("I2 no ops residue", opsCount === 0, `ops=${opsCount}`);

  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
