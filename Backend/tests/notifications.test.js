// Notifications + avatar upload tests — isolated campuscore360_test DB.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const { assertTestUri, check, finish, Backend, sleep } = require("./helpers");

assertTestUri();

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const Student = require(require("path").join(Backend, "models", "Student"));
const Notification = require(require("path").join(Backend, "models", "Notification"));
const { notify, notifyAdmins, notifyResultPublished } = require(require("path").join(Backend, "services", "notifications"));
const notifRouter = require(require("path").join(Backend, "routes", "notifications"));
const { uploadAvatar, deleteAvatar, verifyImageMagic, AVATAR_DIR } = require(require("path").join(Backend, "controllers", "avatarController"));

const RUN = `nt${Date.now().toString(36)}`;
const E = (n) => `${n}-${RUN}@nttest.dev`;
const created = { users: [], students: [], notifications: [] };
const tmpFiles = [];

const cleanup = async () => {
  await Promise.all([
    User.deleteMany({ _id: { $in: created.users } }),
    Student.deleteMany({ _id: { $in: created.students } }),
    Notification.deleteMany({ _id: { $in: created.notifications } }),
  ]);
  for (const f of tmpFiles) if (fs.existsSync(f)) fs.unlinkSync(f);
};

const mkRes = () => {
  const r = { code: 200, body: null, headers: {} };
  r.set = (k, v) => { r.headers[k] = v; return r; };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};
const routeHandler = (method, suffix) => {
  const layer = notifRouter.stack.find((l) => l.route && l.route.methods[method]);
  const layers = layer.route.stack;
  const idx = suffix ? layers.findIndex((s) => s.route?.path === suffix) : 0;
  return layers[idx >= 0 ? idx : 0].handle;
};
// Simulates multer output: files land directly in AVATAR_DIR.
const tmpPng = () => {
  const p = path.join(AVATAR_DIR, `av-${RUN}-${Math.random().toString(36).slice(2)}.png`);
  fs.writeFileSync(p, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]));
  tmpFiles.push(p);
  return p;
};
const tmpFake = () => {
  const p = path.join(AVATAR_DIR, `avf-${RUN}-${Math.random().toString(36).slice(2)}.png`);
  fs.writeFileSync(p, Buffer.from("NOTAREALIMAGE"));
  tmpFiles.push(p);
  return p;
};

(async () => {
  await connectDB();
  try {
    const hash = await bcrypt.hash("x".repeat(12), 10);
    const userA = await User.create({ name: "NT A", email: E("a"), password: hash, role: "student", isActive: true });
    const userB = await User.create({ name: "NT B", email: E("b"), password: hash, role: "faculty", isActive: true });
    const admin = await User.create({ name: "NT Adm", email: E("adm"), password: hash, role: "admin", isActive: true });
    created.users.push(userA._id, userB._id, admin._id);
    const stu = await Student.create({ studentId: `NS-${RUN}`, name: "NT Stu", email: E("stu"), course: "MCA", year: 1, userId: userA._id, status: "Active" });
    created.students.push(stu._id);

    // ---- notify() direct ----
    notify([userA._id, userB._id], { title: "T1", message: "M1", type: "academic" });
    await sleep(80);
    let docs = await Notification.find({ title: "T1" }).lean();
    check("N1 notify creates per-user docs", docs.length === 2);
    docs.forEach((d) => created.notifications.push(d._id));

    // ---- Trigger: result published -> linked student only ----
    await notifyResultPublished({ studentId: stu._id, courseCode: "CS101", examName: "Midterm" });
    await sleep(80);
    const resNotif = await Notification.findOne({ title: "New result published" }).lean();
    check("N2 result trigger notifies student user", !!resNotif && resNotif.userId.toString() === userA._id.toString());
    if (resNotif) created.notifications.push(resNotif._id);
    check("N3 result notif content", resNotif && resNotif.message.includes("Midterm") && resNotif.message.includes("CS101"));

    // ---- Trigger: notifyAdmins -> admins only ----
    await notifyAdmins({ title: "AdminEvent", message: "test" });
    await sleep(80);
    const admDocs = await Notification.find({ title: "AdminEvent" }).lean();
    check("N4 admins notified", admDocs.length === 1 && admDocs[0].userId.toString() === admin._id.toString());
    admDocs.forEach((d) => created.notifications.push(d._id));

    // ---- Route handlers: own-data isolation ----
    const getAll = routeHandler("get");
    const resA = mkRes();
    await getAll({ user: userA, query: {} }, resA);
    check("N5 user A sees own notifs", resA.body.data.every((n) => n.userId.toString() === userA._id.toString()));
    const countA = resA.body.data.length;
    const resB = mkRes();
    await getAll({ user: userB, query: {} }, resB);
    check("N6 user B sees only own", resB.body.data.every((n) => n.userId.toString() === userB._id.toString()) && resB.body.data.length === 1);

    const unreadH = routeHandler("get", "/unread-count");
    // find correct layer: route stack has paths '/', '/unread-count', '/:id/read', '/read-all'
    const unreadLayer = notifRouter.stack.find((l) => l.route && l.route.path === "/unread-count");
    const unreadRes = mkRes();
    await unreadLayer.route.stack[0].handle({ user: userA }, unreadRes);
    check("N7 unread count own only", unreadRes.body.unread === countA);

    // Mark read: B cannot mark A's notification
    const aNotif = await Notification.findOne({ userId: userA._id, read: false }).lean();
    const markLayer = notifRouter.stack.find((l) => l.route && l.route.path === "/:id/read");
    const markRes = mkRes();
    await markLayer.route.stack[0].handle({ user: userB, params: { id: aNotif._id } }, markRes);
    check("N8 cross-user mark-read -> 404", markRes.code === 404);
    const markRes2 = mkRes();
    await markLayer.route.stack[0].handle({ user: userA, params: { id: aNotif._id } }, markRes2);
    check("N9 own mark-read -> 200", markRes2.code === 200);

    const readAllLayer = notifRouter.stack.find((l) => l.route && l.route.path === "/read-all");
    const raRes = mkRes();
    await readAllLayer.route.stack[0].handle({ user: userA }, raRes);
    check("N10 mark-all-read own scope", raRes.code === 200 && (await Notification.countDocuments({ userId: userA._id, read: false })) === 0 && (await Notification.countDocuments({ userId: userB._id, read: false })) === 1);

    // ---- Avatar: magic-byte verification ----
    check("V1 valid PNG magic passes", await verifyImageMagic(tmpPng()) === true);
    check("V2 fake image rejected", await verifyImageMagic(tmpFake()) === false);

    // ---- Avatar: upload/replace/remove own only ----
    const freshUser = await User.findById(userA._id);
    const pngPath = tmpPng();
    const upRes = mkRes();
    await uploadAvatar({ user: freshUser, file: { path: pngPath } }, upRes);
    check("V3 upload sets avatar", upRes.code === 200 && typeof freshUser.avatar === "string" && freshUser.avatar.startsWith("/uploads/avatars/"));
    const avatarFile = path.join(AVATAR_DIR, path.basename(freshUser.avatar));
    check("V4 avatar file exists", fs.existsSync(avatarFile));
    tmpFiles.push(avatarFile); // ensure cleanup deletes it

    // Second upload replaces + removes old file
    const png2 = tmpPng();
    const upRes2 = mkRes();
    await uploadAvatar({ user: freshUser, file: { path: png2 } }, upRes2);
    check("V5 replace works", upRes2.code === 200 && freshUser.avatar !== upRes.body.avatar);
    check("V6 old avatar file removed", !fs.existsSync(avatarFile));
    const avatarFile2 = path.join(AVATAR_DIR, path.basename(freshUser.avatar));
    tmpFiles.push(avatarFile2);

    // Fake content rejected + file unlinked
    const fakePath = tmpFake();
    const upRes3 = mkRes();
    await uploadAvatar({ user: freshUser, file: { path: fakePath } }, upRes3);
    check("V7 fake image -> 400", upRes3.code === 400);
    check("V8 fake file cleaned up", !fs.existsSync(fakePath));

    // Delete removes file + clears field
    const delRes = mkRes();
    await deleteAvatar({ user: freshUser }, delRes);
    check("V9 delete clears avatar", delRes.code === 200 && freshUser.avatar === "");
    check("V10 avatar file removed", !fs.existsSync(avatarFile2));

    // User B untouched throughout
    const userBFresh = await User.findById(userB._id).lean();
    check("V11 other user avatar untouched", !userBFresh.avatar);

  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
