// Phase-3D M3 tests: AI rate limiter, ERP context TTL cache, and
// authoritative cache-scope fingerprints (resolveContextSignature).
// Limiter/cache unit tests need no DB; signature tests use the isolated
// campuscore360_test database (helpers.assertTestUri guards).
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { assertTestUri, check, finish, Backend } = require("./helpers");

assertTestUri();

const { checkAiRateLimit, resetAiRateLimits } = require(require("path").join(
  Backend, "middleware", "aiRateLimit"
));
const { createTtlCache } = require(require("path").join(
  Backend, "services", "erpContextCache"
));
const { resolveContextSignature } = require(require("path").join(
  Backend, "services", "aiContext"
));

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const Student = require(require("path").join(Backend, "models", "Student"));
const Faculty = require(require("path").join(Backend, "models", "Faculty"));
const Course = require(require("path").join(Backend, "models", "Course"));

const RUN = `rl${Date.now().toString(36)}`;
const E = (n) => `${n}-${RUN}@rltest.dev`;
const created = { users: [], students: [], faculty: [], courses: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cleanup = async () => {
  await Promise.all([
    User.deleteMany({ _id: { $in: created.users } }),
    Student.deleteMany({ _id: { $in: created.students } }),
    Faculty.deleteMany({ _id: { $in: created.faculty } }),
    Course.deleteMany({ _id: { $in: created.courses } }),
  ]);
};

(async () => {
  // ================= RATE LIMITER (no DB) =================
  resetAiRateLimits();
  const OPTS = { windowMs: 5000, assistantMax: 3, knowledgeMax: 2 };

  check("R1 allows up to max", [0, 1, 2].every(() =>
    checkAiRateLimit("u-a", "assistant", OPTS).allowed));
  const denied = checkAiRateLimit("u-a", "assistant", OPTS);
  check("R2 max+1 rejected", denied.allowed === false && denied.retryAfterSec > 0);

  resetAiRateLimits();
  for (let i = 0; i < 3; i++) checkAiRateLimit("u-a", "assistant", OPTS);
  check("R3 per-user independence", checkAiRateLimit("u-b", "assistant", OPTS).allowed === true);

  resetAiRateLimits();
  // EQUAL limits on both modes — proves counter independence, not just
  // different configured quotas.
  const EQ = { windowMs: 5000, assistantMax: 2, knowledgeMax: 2 };
  checkAiRateLimit("u-m", "knowledge", EQ);
  checkAiRateLimit("u-m", "knowledge", EQ);
  check("R4 knowledge exhausted", checkAiRateLimit("u-m", "knowledge", EQ).allowed === false);
  check("R5a knowledge exhaustion does NOT consume assistant quota",
    checkAiRateLimit("u-m", "assistant", EQ).allowed === true);

  resetAiRateLimits();
  checkAiRateLimit("u-m", "assistant", EQ);
  checkAiRateLimit("u-m", "assistant", EQ);
  check("R5b assistant exhausted", checkAiRateLimit("u-m", "assistant", EQ).allowed === false);
  check("R5c assistant exhaustion does NOT consume knowledge quota",
    checkAiRateLimit("u-m", "knowledge", EQ).allowed === true);

  resetAiRateLimits();
  for (let i = 0; i < 2; i++) {
    checkAiRateLimit("u-m", "assistant", EQ);
    checkAiRateLimit("u-m", "knowledge", EQ);
  }
  check("R5d both modes independently exhausted",
    checkAiRateLimit("u-m", "assistant", EQ).allowed === false &&
    checkAiRateLimit("u-m", "knowledge", EQ).allowed === false);

  check("R6 missing identity fails closed",
    checkAiRateLimit(null, "assistant", OPTS).allowed === false &&
    checkAiRateLimit(undefined, "assistant", OPTS).reason === "no_identity");
  check("R7 non-string identity fails closed",
    checkAiRateLimit(12345, "assistant", OPTS).allowed === false);

  const tiny = { windowMs: 40, assistantMax: 1, knowledgeMax: 1 };
  checkAiRateLimit("u-win", "assistant", tiny);
  check("R8 window still closed", checkAiRateLimit("u-win", "assistant", tiny).allowed === false);
  await sleep(60);
  check("R9 window reset allows", checkAiRateLimit("u-win", "assistant", tiny).allowed === true);

  // Independent window reset timestamps: knowledge bucket created ~60ms
  // before the assistant bucket with windowMs=100. At ~t+120ms knowledge
  // has expired (fresh window) while assistant is still inside its own
  // later window — proving separate resetAt per mode.
  resetAiRateLimits();
  const win2 = { windowMs: 100, assistantMax: 1, knowledgeMax: 1 };
  checkAiRateLimit("u-win2", "knowledge", win2); // bucket created t0
  await sleep(60);
  checkAiRateLimit("u-win2", "assistant", win2); // bucket created ~t60
  await sleep(60); // now ~t120: knowledge window (t0+100) expired, assistant (t60+100) not
  check("R10 knowledge window expired independently",
    checkAiRateLimit("u-win2", "knowledge", win2).allowed === true);
  check("R11 assistant window still enforced independently",
    checkAiRateLimit("u-win2", "assistant", win2).allowed === false);

  // ================= TTL CACHE (no DB) =================
  const cache = createTtlCache({ ttlMs: 40, maxEntries: 10 });
  cache.set("u1|student|sigA", "CTX-A");
  cache.set("u2|student|sigA", "CTX-B");
  check("C1 cache hit", cache.get("u1|student|sigA") === "CTX-A");
  check("C2 users never share entries", cache.get("u2|student|sigA") === "CTX-B" && cache.get("u1|student|sigA") !== cache.get("u2|student|sigA"));
  check("C3 distinct keys miss", cache.get("u1|student|sigB") === undefined);
  await sleep(60);
  check("C4 TTL expiry forces rebuild", cache.get("u1|student|sigA") === undefined);

  const c2 = createTtlCache({ ttlMs: 5000 });
  c2.set("u1|faculty|courses:c1,c2", "F1");
  c2.set("u1|faculty|courses:c1,c3", "F2"); // scope changed -> different key
  c2.set("u9|admin|agg", "ADM");
  c2.invalidateUser("u1");
  check("C5 invalidateUser clears only that user", c2.get("u1|faculty|courses:c1,c2") === undefined && c2.get("u1|faculty|courses:c1,c3") === undefined && c2.get("u9|admin|agg") === "ADM");

  // ================= SCOPE FINGERPRINTS (test DB) =================
  await connectDB();
  try {
    const hash = await bcrypt.hash("x".repeat(12), 10);
    const mkUser = async (role, name) => {
      const u = await User.create({ name, email: E(name), password: hash, role, isActive: true });
      created.users.push(u._id);
      return u;
    };

    // Student
    const stuUser = await mkUser("student", "SigStu");
    const stu = await Student.create({ studentId: `SS-${RUN}`, name: "Sig Student", email: E("sigstu"), course: "MCA", year: 1, userId: stuUser._id, status: "Active" });
    created.students.push(stu._id);

    const sigS1 = await resolveContextSignature(stuUser, "my attendance");
    const sigS2 = await resolveContextSignature(stuUser, "my attendance");
    check("P1 student signature deterministic", sigS1 === sigS2 && sigS1.startsWith(`${stuUser._id}|`));
    check("P2 signature embeds record id", sigS1.includes(stu._id.toString()));

    // Record version bump -> signature changes (immediate invalidation)
    await sleep(10);
    stu.name = "Sig Student Renamed"; await stu.save();
    const sigS3 = await resolveContextSignature(stuUser, "my attendance");
    check("P3 student record edit changes signature", sigS3 !== sigS1);

    // Re-link to a different academic record -> signature changes
    const stuB = await Student.create({ studentId: `SB-${RUN}`, name: "Sig Student B", email: E("sigstub"), course: "BTech", year: 2, userId: stuUser._id, status: "Active" });
    created.students.push(stuB._id);
    stu.userId = null; await stu.save();
    const sigS4 = await resolveContextSignature(stuUser, "my attendance");
    check("P4 relink changes signature", sigS4 !== sigS3 && sigS4.includes(stuB._id.toString()));

    // Unlinked student -> stable "unlinked" scope
    const orphan = await mkUser("student", "SigOrphan");
    const sigOrphan = await resolveContextSignature(orphan, "my attendance");
    check("P5 unlinked student scope", sigOrphan.includes("stu:unlinked"));

    // Faculty
    const facUser = await mkUser("faculty", "SigFac");
    const fac = await Faculty.create({ facultyId: `SF-${RUN}`, name: "Sig Faculty", email: E("sigfac"), department: "Computer Science", designation: "Professor", userId: facUser._id, status: "Active" });
    created.faculty.push(fac._id);
    const cA = await Course.create({ courseCode: `CA${RUN.slice(-3)}`, name: "Sig Course A", department: "CSE", credits: 4, semester: "3rd Semester", faculty: fac._id, status: "Active" });
    const cB = await Course.create({ courseCode: `CB${RUN.slice(-3)}`, name: "Sig Course B", department: "CSE", credits: 3, semester: "3rd Semester", faculty: null, status: "Active" });
    created.courses.push(cA._id, cB._id);

    const sigF1 = await resolveContextSignature(facUser, "my courses attendance");
    check("P6 faculty signature has course scope", sigF1.includes(cA._id.toString()) && !sigF1.includes(cB._id.toString()));

    // Course reassignment -> NEW signature (old cached entry unreachable)
    cB.faculty = fac._id; await cB.save();
    const sigF2 = await resolveContextSignature(facUser, "my courses attendance");
    check("P7 course reassignment changes signature", sigF2 !== sigF1 && sigF2.includes(cB._id.toString()));
    cB.faculty = null; await cB.save();

    // Faculty with no record -> nolink scope
    const orphanFac = await mkUser("faculty", "SigOrphFac");
    const sigFacOrphan = await resolveContextSignature(orphanFac, "my students");
    check("P8 faculty no-link scope", sigFacOrphan.includes("fac:nolink"));

    // Admin -> aggregate marker, deterministic
    const admUser = await mkUser("admin", "SigAdm");
    const sigA1 = await resolveContextSignature(admUser, "course failure rate");
    const sigA2 = await resolveContextSignature(admUser, "show marks");
    check("P9 admin agg scope", sigA1.includes("|admin|") && sigA1.includes("agg"));
    check("P10 admin flags differ by message", sigA1 !== sigA2); // xres vs -

    // Unknown role -> null -> caller bypasses cache (plain object — the
    // User.role enum would reject "wizard" on save anyway).
    const weird = { _id: new mongoose.Types.ObjectId(), role: "wizard", email: "w@x.dev" };
    check("P11 unknown role -> null (bypass)", await resolveContextSignature(weird, "hi") === null);

    // End-to-end cache/scope interaction: entry stored under sigF1 must
    // NOT be returned after scope change (sigF2 is a different key).
    const cache3 = createTtlCache({ ttlMs: 60000 });
    cache3.set(sigF1, "OLD-SCOPED-CONTEXT");
    check("P12 old scope entry unreachable after reassignment",
      cache3.get(sigF2) === undefined && cache3.get(sigF1) === "OLD-SCOPED-CONTEXT");

  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
