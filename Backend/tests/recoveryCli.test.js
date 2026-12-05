// Phase-1 test: recovery CLI — dry-run, gated apply, CAS mutations,
// ambiguous preservation, idempotency. Isolated test DB only.
const { execFileSync } = require("child_process");
const path = require("path");
const mongoose = require("mongoose");
const { assertTestUri, check, finish, TEST_URI, Backend } = require("./helpers");

assertTestUri();
const CLI = path.join(Backend, "scripts", "release-admin-lock.js");

const runCli = (args) => {
  try {
    const out = execFileSync("node", [CLI, ...args], {
      env: { ...process.env, MONGO_URI: TEST_URI }, encoding: "utf8",
    });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status ?? 1, out: (e.stdout || "") + (e.stderr || "") };
  }
};

const snap = async () => {
  const db = mongoose.connection.db;
  const [users, ops, locks] = await Promise.all([
    db.collection("users").find({}).project({ email: 1, isActive: 1, tokenVersion: 1, statusLockToken: 1 }).toArray(),
    db.collection("adminops").find({}).toArray(),
    db.collection("adminlocks").find({}).toArray(),
  ]);
  return {
    users: users.map((u) => ({ email: u.email, isActive: u.isActive, tv: u.tokenVersion, stamp: u.statusLockToken ?? null })),
    ops: ops.map((o) => ({ id: o._id, stage: o.stage })),
    locks: locks.map((l) => ({ owner: l.owner })),
  };
};

(async () => {
  await mongoose.connect(TEST_URI);
  const db = mongoose.connection.db;
  await db.collection("users").deleteMany({ email: /cli-test/ });
  await db.collection("adminops").deleteMany({});
  await db.collection("adminlocks").deleteMany({});

  const now = new Date(), past = new Date(Date.now() - 60000);
  const uAcq = await db.collection("users").insertOne({ name: "a", email: "cli-test-acq@t.dev", role: "student", isActive: true, tokenVersion: 0 });
  const uComp = await db.collection("users").insertOne({ name: "c", email: "cli-test-comp@t.dev", role: "student", isActive: false, tokenVersion: 3, statusLockToken: "op-completed" });
  const uStamp = await db.collection("users").insertOne({ name: "s", email: "cli-test-stamp@t.dev", role: "student", isActive: true, tokenVersion: 1, statusLockToken: "op-stamped" });
  const uGhost = await db.collection("users").insertOne({ name: "g", email: "cli-test-ghost@t.dev", role: "student", isActive: true, tokenVersion: 5, statusLockToken: "ghost-token" });

  await db.collection("adminops").insertMany([
    { _id: "op-acquired", targetUserId: uAcq.insertedId, prevIsActive: true, prevIsActiveWasMissing: false, prevTokenVersion: 0, desiredIsActive: false, stage: "acquired", createdAt: now },
    { _id: "op-completed", targetUserId: uComp.insertedId, prevIsActive: true, prevIsActiveWasMissing: false, prevTokenVersion: 2, desiredIsActive: false, stage: "completed", createdAt: now },
    { _id: "op-stamped", targetUserId: uStamp.insertedId, prevIsActive: true, prevIsActiveWasMissing: false, prevTokenVersion: 0, desiredIsActive: false, stage: "stamped", createdAt: now },
  ]);
  await db.collection("adminlocks").insertOne({ _id: "account-status", owner: "op-acquired", userId: uAcq.insertedId, expiresAt: past, released: false });

  const before = await snap();

  // Dry-run
  const dry = runCli([]);
  check("dry-run zero mutations", JSON.stringify(before) === JSON.stringify(await snap()));
  check("dry-run classifications", dry.out.includes("safe_cleanup") && dry.out.includes("safe_cleanup_verified") && dry.out.includes('"ambiguous"') && dry.out.includes("unexplained_stamp"));
  check("dry-run exit 2", dry.code === 2);

  // Apply without flags
  const noFlags = runCli(["--apply"]);
  check("apply-no-flags zero mutations", JSON.stringify(before) === JSON.stringify(await snap()));

  // Apply full
  runCli(["--apply", "--confirm", "--confirm-instances-stopped"]);
  const after = await snap();
  const opsIds = after.ops.map((o) => o.id);
  check("completed adminops deleted", !opsIds.includes("op-completed"));
  check("acquired adminops deleted", !opsIds.includes("op-acquired"));
  check("stamped adminops remains", opsIds.includes("op-stamped"));
  const comp = after.users.find((u) => u.email === "cli-test-comp@t.dev");
  check("completed stamp cleared", comp && comp.stamp === null);
  check("completed isActive/tv preserved", comp && comp.isActive === false && comp.tv === 3);
  const stamp = after.users.find((u) => u.email === "cli-test-stamp@t.dev");
  check("stamped user untouched", stamp && stamp.stamp === "op-stamped" && stamp.isActive === true && stamp.tv === 1);
  const ghost = after.users.find((u) => u.email === "cli-test-ghost@t.dev");
  check("ghost stamp preserved", ghost && ghost.stamp === "ghost-token" && ghost.tv === 5);
  check("lock released", after.locks.length === 0);

  // Orphan lock phase
  await db.collection("adminlocks").insertOne({ _id: "account-status", owner: "orphan-xyz", userId: uGhost.insertedId, expiresAt: past, released: false });
  runCli(["--apply", "--confirm", "--confirm-instances-stopped"]);
  const postOrphan = await snap();
  check("orphan lock released", postOrphan.locks.length === 0);
  check("orphan: stamped op remains", postOrphan.ops.some((o) => o.id === "op-stamped"));

  // Idempotent rerun
  const pre = await snap();
  const rerun = runCli(["--apply", "--confirm", "--confirm-instances-stopped"]);
  check("idempotent state unchanged", JSON.stringify(pre) === JSON.stringify(await snap()));
  check("idempotent no mutations", (rerun.out.match(/"action":/g) || []).length === 0);

  // Cleanup
  await db.collection("users").deleteMany({ email: /cli-test/ });
  await db.collection("adminops").deleteMany({});
  await db.collection("adminlocks").deleteMany({});
  await finish(mongoose);
})().catch(async (e) => { console.error("TEST ERROR", e); await finish(mongoose); });
