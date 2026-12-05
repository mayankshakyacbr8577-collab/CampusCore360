// Phase-1 test: last-admin protection under CONCURRENT deactivation.
// Isolated test DB contains EXACTLY two active admins — deterministic.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { assertTestUri, check, finish, sleep, TEST_URI } = require("./helpers");

assertTestUri();

const connectDB = require(require("path").join(__dirname, "..", "config", "db"));
const User = require(require("path").join(__dirname, "..", "models", "User"));
const { setUserActive } = require(require("path").join(__dirname, "..", "services", "adminAccountOps"));

const ROUNDS = 10;

const setActiveRetry = async (id, desired, actor) => {
  for (let i = 0; i < 40; i++) {
    const out = await setUserActive({ targetUserId: id, desired, actorUserId: actor });
    if (out.status !== 503) return out;
    await sleep(120);
  }
  return { status: 503, body: { code: "admin_lock_busy" } };
};

(async () => {
  await connectDB();
  const db = mongoose.connection.db;
  await db.collection("users").deleteMany({});
  await db.collection("adminlocks").deleteMany({});
  await db.collection("adminops").deleteMany({});

  const hash = await bcrypt.hash("TestPass123", 10);
  const actor = await User.create({ name: "Actor", email: "actor-la@test.dev", password: hash, role: "student", isActive: true });
  const admA = await User.create({ name: "AdminA", email: "adma-la@test.dev", password: hash, role: "admin", isActive: true });
  const admB = await User.create({ name: "AdminB", email: "admb-la@test.dev", password: hash, role: "admin", isActive: true });

  check("setup: exactly 2 active admins", (await User.countDocuments({ role: "admin", isActive: true })) === 2);

  let ok = 0;
  for (let round = 0; round < ROUNDS; round++) {
    await setUserActive({ targetUserId: admA._id, desired: true, actorUserId: actor._id });
    await setUserActive({ targetUserId: admB._id, desired: true, actorUserId: actor._id });

    const [ra, rb] = await Promise.all([
      setActiveRetry(admA._id, false, actor._id),
      setActiveRetry(admB._id, false, actor._id),
    ]);

    const oneOk = [ra.status, rb.status].filter((s) => s === 200).length === 1;
    const oneLastAdmin = [ra, rb].some((r) => r.status === 409 && r.body?.code === "last_admin");
    const oneRemains = (await User.countDocuments({ role: "admin", isActive: true })) === 1;

    if (oneOk && oneLastAdmin && oneRemains) ok++;
    else console.log(`  round ${round}: A=${ra.status}(${ra.body?.code}) B=${rb.status}(${rb.body?.code})`);

    const lockDoc = await db.collection("adminlocks").findOne({ _id: "account-status" });
    const opsCount = await db.collection("adminops").countDocuments({});
    if (lockDoc || opsCount > 0) console.log(`  round ${round}: RESIDUE lock=${!!lockDoc} ops=${opsCount}`);
  }

  check(`concurrent last-admin: exactly-one-success over ${ROUNDS} rounds`, ok === ROUNDS, `${ok}/${ROUNDS}`);
  check("survivor count = 1", (await User.countDocuments({ role: "admin", isActive: true })) === 1);

  await db.collection("users").deleteMany({});
  await db.collection("adminlocks").deleteMany({});
  await db.collection("adminops").deleteMany({});
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await finish(mongoose);
});
