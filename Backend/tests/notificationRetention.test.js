// Notification retention policy tests — isolated campuscore360_test DB.
// Rules under test (per user):
//   unread  -> never deleted (any age, any count)
//   read    -> keep newest 10 AND delete anything older than 30 days
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { assertTestUri, check, finish, Backend, sleep } = require("./helpers");

assertTestUri();

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const Notification = require(require("path").join(Backend, "models", "Notification"));
const {
  notify,
  cleanupUserNotifications,
  READ_RETENTION_COUNT,
  READ_RETENTION_DAYS,
} = require(require("path").join(Backend, "services", "notifications"));
const notifRouter = require(require("path").join(Backend, "routes", "notifications"));

const RUN = `nr${Date.now().toString(36)}`;
const E = (n) => `${n}-${RUN}@nrtest.dev`;
const created = { users: [], notifications: [] };

const DAY = 24 * 60 * 60 * 1000;
const OLD = new Date(Date.now() - (READ_RETENTION_DAYS + 10) * DAY); // 40 days ago
const RECENT = (i) => new Date(Date.now() - i * 60 * 1000); // i minutes ago

const cleanup = async () => {
  await Promise.all([
    User.deleteMany({ _id: { $in: created.users } }),
    Notification.deleteMany({ _id: { $in: created.notifications } }),
  ]);
};

// createdAt is timestamp-managed; set it via the raw driver after insert.
const setCreatedAt = (id, date) =>
  Notification.collection.updateOne({ _id: id }, { $set: { createdAt: date } });

const mkNotif = async (userId, { read = false, createdAt = null, tag = "n" }) => {
  const doc = await Notification.create({
    userId,
    title: `R-${tag}`,
    message: `retention test ${tag}`,
    type: "system",
    read,
  });
  created.notifications.push(doc._id);
  if (createdAt) await setCreatedAt(doc._id, createdAt);
  return doc._id;
};

const mkRes = () => {
  const r = { code: 200, body: null, headers: {} };
  r.set = (k, v) => { r.headers[k] = v; return r; };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

(async () => {
  await connectDB();
  try {
    const hash = await bcrypt.hash("x".repeat(12), 10);
    const userA = await User.create({ name: "NR A", email: E("a"), password: hash, role: "student", isActive: true });
    const userB = await User.create({ name: "NR B", email: E("b"), password: hash, role: "faculty", isActive: true });
    created.users.push(userA._id, userB._id);

    // ---- Seed user A ----
    // 3 unread, one of them 40 days old — must ALL survive cleanup.
    const aUnreadOld = await mkNotif(userA._id, { tag: "a-unread-old", createdAt: OLD });
    const aUnread1 = await mkNotif(userA._id, { tag: "a-unread-1", createdAt: RECENT(30) });
    const aUnread2 = await mkNotif(userA._id, { tag: "a-unread-2", createdAt: RECENT(20) });
    // 12 recent read -> only newest 10 kept.
    const aReadIds = [];
    for (let i = 0; i < 12; i++) {
      aReadIds.push(await mkNotif(userA._id, { read: true, tag: `a-read-${i}`, createdAt: RECENT(100 + i) }));
    }
    // 1 ancient read -> deleted by age rule.
    const aReadOld = await mkNotif(userA._id, { read: true, tag: "a-read-old", createdAt: OLD });

    // ---- Seed user B: fewer than 10 read, one older than 30d ----
    // The old read IS inside the newest-10 window, so only the age rule removes it.
    const bReadOld = await mkNotif(userB._id, { read: true, tag: "b-read-old", createdAt: OLD });
    const bRead1 = await mkNotif(userB._id, { read: true, tag: "b-read-1", createdAt: RECENT(10) });
    const bRead2 = await mkNotif(userB._id, { read: true, tag: "b-read-2", createdAt: RECENT(5) });
    const bRead3 = await mkNotif(userB._id, { read: true, tag: "b-read-3", createdAt: RECENT(1) });
    const bUnread = await mkNotif(userB._id, { tag: "b-unread", createdAt: OLD }); // unread + old: survives

    // ---- T1: cleanup deletes only read docs for that user ----
    await cleanupUserNotifications(userA._id);
    await sleep(50);

    const aUnreadLeft = await Notification.countDocuments({ userId: userA._id, read: false });
    const aReadLeft = await Notification.countDocuments({ userId: userA._id, read: true });
    check("R1 all unread survive (incl. >30d old)", aUnreadLeft === 3);
    check("R2 exactly newest 10 read kept", aReadLeft === READ_RETENTION_COUNT);
    check("R3 ancient read deleted", !(await Notification.exists({ _id: aReadOld })));
    const keptRead = await Notification.find({ userId: userA._id, read: true }).sort({ createdAt: -1 }).lean();
    // aReadIds[i] has createdAt = now-(100+i)min, so index 0 is newest.
    const expectedKept = aReadIds.slice(0, READ_RETENTION_COUNT).map(String).sort();
    const actualKept = keptRead.map((d) => d._id.toString()).sort();
    check("R4 kept set is the newest 10", JSON.stringify(actualKept) === JSON.stringify(expectedKept));
    check("R5 specific old unread still exists", !!(await Notification.exists({ _id: aUnreadOld })));

    // ---- T2: other users' notifications untouched by A's cleanup ----
    const bCounts = await Notification.aggregate([
      { $match: { userId: userB._id } },
      { $group: { _id: "$read", n: { $sum: 1 } } },
    ]);
    const bUnreadN = bCounts.find((g) => g._id === false)?.n || 0;
    const bReadN = bCounts.find((g) => g._id === true)?.n || 0;
    check("R6 other user docs untouched", bUnreadN === 1 && bReadN === 4);

    // ---- T3: age rule removes read doc inside newest-10 window ----
    await cleanupUserNotifications(userB._id);
    const bReadAfter = await Notification.countDocuments({ userId: userB._id, read: true });
    const bUnreadAfter = await Notification.countDocuments({ userId: userB._id, read: false });
    check("R7 old read inside top-10 deleted by age", bReadAfter === 3 && !(await Notification.exists({ _id: bReadOld })));
    check("R8 old unread survives for B too", bUnreadAfter === 1 && !!(await Notification.exists({ _id: bUnread })));

    // ---- T4: mark-all-read route then cleanup keeps only 10 read ----
    // Give B 8 more unread -> 9 unread total; after read-all + cleanup, 11 read -> 10 kept.
    const extraIds = [];
    for (let i = 0; i < 8; i++) {
      extraIds.push(await mkNotif(userB._id, { tag: `b-extra-${i}`, createdAt: RECENT(200 + i) }));
    }
    const readAllLayer = notifRouter.stack.find((l) => l.route && l.route.path === "/read-all");
    const raRes = mkRes();
    await readAllLayer.route.stack[0].handle({ user: userB }, raRes);
    check("R9 mark-all-read -> 200", raRes.code === 200);
    check("R10 mark-all-read zeroes unread", (await Notification.countDocuments({ userId: userB._id, read: false })) === 0);
    await cleanupUserNotifications(userB._id);
    const bReadFinal = await Notification.countDocuments({ userId: userB._id, read: true });
    check("R11 after read-all cleanup keeps newest 10 read", bReadFinal === READ_RETENTION_COUNT);
    check("R12 newest kept (b-read-3 is newest)", !!(await Notification.exists({ _id: bRead3 })));
    check("R13 oldest read (b-extra-7) evicted", !(await Notification.exists({ _id: extraIds[7] })));

    // ---- T5: GET / returns all unread + latest 10 read, newest first ----
    // Re-seed A: 2 unread + 12 read.
    await mkNotif(userA._id, { tag: "a2-unread-1", createdAt: RECENT(3) });
    await mkNotif(userA._id, { tag: "a2-unread-2", createdAt: OLD }); // old unread returned too
    for (let i = 0; i < 12; i++) {
      await mkNotif(userA._id, { read: true, tag: `a2-read-${i}`, createdAt: RECENT(300 + i) });
    }
    const getLayer = notifRouter.stack.find((l) => l.route && l.route.path === "/");
    const getRes = mkRes();
    await getLayer.route.stack[0].handle({ user: userA }, getRes);
    check("R14 GET -> 200", getRes.code === 200);
    const got = getRes.body.data;
    const gotUnread = got.filter((n) => !n.read).length;
    const gotRead = got.filter((n) => n.read).length;
    // A now has 5 unread (3 from T1 + 2 new) and 22 read total.
    check("R15 GET returns all unread (5)", gotUnread === 5);
    check("R16 GET returns latest 10 read", gotRead === READ_RETENTION_COUNT);
    const times = got.map((n) => new Date(n.createdAt).getTime());
    const sortedDesc = times.every((t, i) => i === 0 || times[i - 1] >= t);
    check("R17 GET sorted newest first", sortedDesc);
    check("R18 GET scoped to own user", got.every((n) => n.userId.toString() === userA._id.toString()));

    // ---- T6: notification creation still works after cleanups ----
    notify(userA._id, { title: "Post-cleanup", message: "still works", type: "system" });
    await sleep(80);
    const post = await Notification.findOne({ userId: userA._id, title: "Post-cleanup" }).lean();
    check("R19 notify() still creates after cleanup", !!post);
    if (post) created.notifications.push(post._id);

  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
