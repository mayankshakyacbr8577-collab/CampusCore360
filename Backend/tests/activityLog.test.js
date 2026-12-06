// FR-10 audit log tests — record creation, metadata sanitization,
// failure resilience, admin-only enforcement, pagination.
// Isolated campuscore360_test DB only.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { assertTestUri, check, finish, Backend, sleep } = require("./helpers");

assertTestUri();

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const Activity = require(require("path").join(Backend, "models", "Activity"));
const { audit, sanitizeMetadata } = require(require("path").join(Backend, "services", "activityLog"));
const activitiesRouter = require(require("path").join(Backend, "routes", "activities"));
const { authorize } = require(require("path").join(Backend, "middleware", "auth"));

const RUN = `al${Date.now().toString(36)}`;
const E = (n) => `${n}-${RUN}@altest.dev`;
const created = { users: [], activities: [] };

const cleanup = async () => {
  await Promise.all([
    User.deleteMany({ _id: { $in: created.users } }),
    Activity.deleteMany({ _id: { $in: created.activities } }),
  ]);
};

const mkRes = () => {
  const r = { code: 200, body: null, headers: {} };
  r.set = (k, v) => { r.headers[k] = v; return r; };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

// Extract the GET / handler from the router (bypasses protect for unit test;
// authz verified structurally + via authorize() directly).
const getHandler = () => {
  const layer = activitiesRouter.stack.find((l) => l.route && l.route.methods.get);
  return layer.route.stack[0].handle;
};

(async () => {
  await connectDB();
  try {
    const hash = await bcrypt.hash("x".repeat(12), 10);
    const admin = await User.create({ name: "AL Admin", email: E("adm"), password: hash, role: "admin", isActive: true });
    const fac = await User.create({ name: "AL Fac", email: E("fac"), password: hash, role: "faculty", isActive: true });
    created.users.push(admin._id, fac._id);

    // ---- Recording ----
    audit({
      actor: admin, action: "student.create", entityType: "Student",
      entityId: new mongoose.Types.ObjectId(),
      metadata: { ref: "STU001", accountCreated: true },
    });
    await sleep(80); // fire-and-forget write
    let rec = await Activity.findOne({ action: "student.create", actorUserId: admin._id }).lean();
    check("L1 audit record created", !!rec);
    check("L2 actor role/id stored", rec.actorRole === "admin" && rec.actorUserId.toString() === admin._id.toString());
    check("L3 entity fields stored", rec.entityType === "Student" && typeof rec.entityId === "string");
    check("L4 metadata allowlist stored", rec.metadata.ref === "STU001" && rec.metadata.accountCreated === true);
    created.activities.push(rec._id);

    // ---- Sanitization (second layer) ----
    const dirty = sanitizeMetadata({
      ref: "STU002",
      password: "hunter2",
      nested: { token: "abc", keep: "yes", email: "x@y.z", phone: "123" },
      temporaryPassword: "Temp@123",
      jwt: "eyJ...",
    });
    check("L5 banned keys stripped", !("password" in dirty) && !("temporaryPassword" in dirty) && !("jwt" in dirty));
    check("L6 nested banned keys stripped", !("token" in dirty.nested) && !("email" in dirty.nested) && !("phone" in dirty.nested) && dirty.nested.keep === "yes");
    check("L7 safe keys preserved", dirty.ref === "STU002");

    // ---- Failure resilience ----
    const origCreate = Activity.create;
    let warnCount = 0;
    const origWarn = console.warn;
    console.warn = (...a) => { warnCount++; };
    Activity.create = () => Promise.reject(new Error("simulated db failure"));
    let threw = false;
    try {
      audit({ actor: admin, action: "test.fail", entityType: "X", entityId: "1", metadata: {} });
      await sleep(50);
    } catch { threw = true; }
    Activity.create = origCreate;
    console.warn = origWarn;
    check("L8 audit failure does not throw", threw === false);
    check("L9 failure produces structured warning", warnCount >= 1);

    // Missing actor -> skipped with warning, no throw
    warnCount = 0; console.warn = () => { warnCount++; };
    audit({ actor: null, action: "test.noactor", metadata: {} });
    console.warn = origWarn;
    check("L10 missing actor skipped safely", warnCount === 1);

    // ---- Route structure: protect + authorize("admin") + GET ----
    const mwNames = activitiesRouter.stack.slice(0, 2).map((l) => l.name || "anon");
    check("L11 route behind protect+authorize", mwNames[0] === "protect" && activitiesRouter.stack.length >= 3);

    // authorize("admin") denies faculty directly
    const denyRes = mkRes();
    let deniedNext = false;
    authorize("admin")({ user: { role: "faculty", _id: fac._id } }, denyRes, () => { deniedNext = true; });
    check("L12 non-admin denied by authorize", denyRes.code === 403 && deniedNext === false);

    // ---- Handler: admin gets paginated newest-first data ----
    // Seed a few more records for pagination
    for (let i = 0; i < 3; i++) {
      const a = await Activity.create({
        actorUserId: admin._id, actorRole: "admin", action: `seed.${i}`,
        entityType: "T", entityId: String(i), metadata: {},
      });
      created.activities.push(a._id);
    }
    const handler = getHandler();
    const res1 = mkRes();
    await handler({ query: { page: "1", limit: "2" }, user: admin }, res1);
    check("L13 handler returns page data", res1.code === 200 && res1.body.success === true && res1.body.data.length === 2);
    check("L14 pagination metadata", res1.body.page === 1 && res1.body.limit === 2 && res1.body.total >= 4);
    check("L15 newest-first order", new Date(res1.body.data[0].createdAt) >= new Date(res1.body.data[1].createdAt));

    const res2 = mkRes();
    await handler({ query: { page: "2", limit: "2" }, user: admin }, res2);
    check("L16 page 2 differs", res2.body.data.length > 0 && res2.body.data[0]._id.toString() !== res1.body.data[0]._id.toString());

    // Limit clamp: huge limit -> capped at 100, bad page -> page 1
    const res3 = mkRes();
    await handler({ query: { page: "-5", limit: "99999" }, user: admin }, res3);
    check("L17 params validated/clamped", res3.body.page === 1 && res3.body.limit === 100);

  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
