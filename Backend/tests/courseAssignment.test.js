// Course assignment tests: Student.enrolledCourses validation on
// create/update, backward compatibility for unassigned students, and the
// non-blocking attendance enrollment advisory. Isolated test DB only.
const mongoose = require("mongoose");
const path = require("path");
const { Backend, assertTestUri, check, finish } = require("./helpers");

assertTestUri();

const pj = (...p) => path.join(Backend, ...p);
const connectDB = require(pj("config", "db"));
const User = require(pj("models", "User"));
const Student = require(pj("models", "Student"));
const Course = require(pj("models", "Course"));
const Attendance = require(pj("models", "Attendance"));
const studentController = require(pj("controllers", "studentController"));
const attendanceController = require(pj("controllers", "attendanceController"));
const courseController = require(pj("controllers", "courseController"));

const RUN = `ca${Date.now().toString(36)}`;
const ids = { students: [], courses: [], users: [], attendance: [] };

// Minimal Express req/res mocks for controller-level tests.
const mockRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

const cleanup = async () => {
  await Promise.all([
    Student.deleteMany({ _id: { $in: ids.students } }),
    Course.deleteMany({ _id: { $in: ids.courses } }),
    User.deleteMany({ _id: { $in: ids.users } }),
    Attendance.deleteMany({ _id: { $in: ids.attendance } }),
  ]);
};

const makeCourse = async (suffix, status = "Active") => {
  const c = await Course.create({
    courseCode: `CA${RUN}${suffix}`.toUpperCase(),
    name: `Course ${suffix} ${RUN}`,
    department: "Computer Science",
    credits: 3,
    semester: "1st Semester",
    status,
  });
  ids.courses.push(c._id);
  return c;
};

const callCreate = async (body, user) => {
  const res = mockRes();
  await studentController.createStudent({ body, user, params: {} }, res);
  return res;
};

const callUpdate = async (id, body, user) => {
  const res = mockRes();
  await studentController.updateStudent({ body, user, params: { id } }, res);
  return res;
};

(async () => {
  await connectDB();
  try {
    const admin = await User.create({
      name: `CA Admin ${RUN}`,
      email: `ca-adm-${RUN}@test.dev`,
      password: "TestPass123",
      role: "admin",
      isActive: true,
    });
    ids.users.push(admin._id);

    const courseA = await makeCourse("A");
    const courseB = await makeCourse("B");
    const courseInactive = await makeCourse("C", "Inactive");

    // ---------- Create with valid assignments ----------
    const res1 = await callCreate(
      {
        name: `Assigned ${RUN}`,
        email: `ca-stu1-${RUN}@test.dev`,
        course: "MCA",
        year: 1,
        enrolledCourses: [courseA._id.toString(), courseB._id.toString()],
      },
      admin
    );
    check("A1 create 201", res1.statusCode === 201, `status=${res1.statusCode}`);
    const stu1 = res1.body?.student;
    if (stu1) ids.students.push(stu1._id);
    check(
      "A2 enrolledCourses persisted",
      Array.isArray(stu1?.enrolledCourses) &&
        stu1.enrolledCourses.length === 2 &&
        stu1.enrolledCourses.every((c) => typeof c === "object" && c.courseCode)
    );

    // ---------- Create without enrolledCourses (backward compat) ----------
    const res2 = await callCreate(
      {
        name: `Plain ${RUN}`,
        email: `ca-stu2-${RUN}@test.dev`,
        course: "BCA",
        year: 2,
      },
      admin
    );
    check("B1 create without courses 201", res2.statusCode === 201);
    const stu2 = res2.body?.student;
    if (stu2) ids.students.push(stu2._id);
    check(
      "B2 enrolledCourses defaults to empty",
      Array.isArray(stu2?.enrolledCourses) && stu2.enrolledCourses.length === 0
    );
    check("B3 legacy course field intact", stu2?.course === "BCA");

    // ---------- Invalid assignments rejected ----------
    const resBad1 = await callCreate(
      {
        name: "Bad", email: `ca-bad1-${RUN}@test.dev`, course: "MCA", year: 1,
        enrolledCourses: [courseInactive._id.toString()],
      },
      admin
    );
    check("C1 inactive course -> 400", resBad1.statusCode === 400);
    check("C2 error code", resBad1.body?.code === "invalid_enrolled_courses");

    const resBad2 = await callCreate(
      {
        name: "Bad", email: `ca-bad2-${RUN}@test.dev`, course: "MCA", year: 1,
        enrolledCourses: [new mongoose.Types.ObjectId().toString()],
      },
      admin
    );
    check("C3 nonexistent course -> 400", resBad2.statusCode === 400);

    const resBad3 = await callCreate(
      {
        name: "Bad", email: `ca-bad3-${RUN}@test.dev`, course: "MCA", year: 1,
        enrolledCourses: ["not-an-objectid"],
      },
      admin
    );
    check("C4 malformed id -> 400", resBad3.statusCode === 400);

    const resBad4 = await callCreate(
      {
        name: "Bad", email: `ca-bad4-${RUN}@test.dev`, course: "MCA", year: 1,
        enrolledCourses: courseA._id.toString(), // not an array
      },
      admin
    );
    check("C5 non-array -> 400", resBad4.statusCode === 400);

    // Failed creates must not leave orphan student docs
    const orphanCount = await Student.countDocuments({ email: /ca-bad/ });
    check("C6 no orphan docs on failure", orphanCount === 0, `orphans=${orphanCount}`);

    // ---------- Update assignments ----------
    const resUpd1 = await callUpdate(
      stu1._id.toString(),
      { enrolledCourses: [courseB._id.toString()] },
      admin
    );
    check("D1 update 200", resUpd1.statusCode === 200, `status=${resUpd1.statusCode}`);
    const stu1After = await Student.findById(stu1._id);
    check(
      "D2 assignment replaced",
      stu1After.enrolledCourses.length === 1 &&
        stu1After.enrolledCourses[0].toString() === courseB._id.toString()
    );

    const resUpdBad = await callUpdate(
      stu1._id.toString(),
      { enrolledCourses: [courseInactive._id.toString()] },
      admin
    );
    check("D3 invalid update -> 400", resUpdBad.statusCode === 400);
    const stu1Still = await Student.findById(stu1._id);
    check(
      "D4 assignment unchanged after rejection",
      stu1Still.enrolledCourses.length === 1 &&
        stu1Still.enrolledCourses[0].toString() === courseB._id.toString()
    );

    // Update WITHOUT enrolledCourses must not clear existing assignments
    const resUpd2 = await callUpdate(
      stu1._id.toString(),
      { phone: "12345" },
      admin
    );
    check("D5 partial update 200", resUpd2.statusCode === 200);
    const stu1Final = await Student.findById(stu1._id);
    check(
      "D6 enrolledCourses preserved when omitted",
      stu1Final.enrolledCourses.length === 1 &&
        stu1Final.enrolledCourses[0].toString() === courseB._id.toString() &&
        stu1Final.phone === "12345"
    );

    // Empty array clears assignments
    const resUpd3 = await callUpdate(
      stu1._id.toString(),
      { enrolledCourses: [] },
      admin
    );
    check("D7 clear assignments 200", resUpd3.statusCode === 200);
    const stu1Cleared = await Student.findById(stu1._id);
    check("D8 assignments cleared", stu1Cleared.enrolledCourses.length === 0);

    // Duplicate IDs in one payload collapse to a single assignment
    const resDup = await callUpdate(
      stu1._id.toString(),
      { enrolledCourses: [courseA._id.toString(), courseA._id.toString()] },
      admin
    );
    check("D9 duplicate payload accepted", resDup.statusCode === 200);
    const stu1Dedup = await Student.findById(stu1._id);
    check(
      "D10 duplicates stored once",
      stu1Dedup.enrolledCourses.length === 1 &&
        stu1Dedup.enrolledCourses[0].toString() === courseA._id.toString()
    );

    // ---------- Attendance enrollment advisory ----------
    // Re-assign stu1 to courseA only, then mark attendance in courseB
    // (not enrolled) and courseA (enrolled).
    await Student.updateOne(
      { _id: stu1._id },
      { $set: { enrolledCourses: [courseA._id] } }
    );

    const markRes = mockRes();
    await attendanceController.markAttendance(
      {
        body: {
          course: courseB._id.toString(),
          date: "2026-12-01",
          attendanceData: [
            { studentId: stu1._id.toString(), status: "Present" },
            { studentId: stu2._id.toString(), status: "Present" },
          ],
        },
        user: admin,
        params: {},
      },
      markRes
    );
    check("E1 mark 201", markRes.statusCode === 201, `status=${markRes.statusCode}`);
    const results = markRes.body?.data || [];
    const stu1Result = results.find(
      (r) => r.data && String(r.data.student) === String(stu1._id)
    );
    const stu2Result = results.find(
      (r) => r.data && String(r.data.student) === String(stu2._id)
    );
    check("E2 non-enrolled student warned", stu1Result?.enrollmentWarning === true);
    check("E3 unenrolled-list student not warned", stu2Result?.enrollmentWarning === false);
    check("E4 records still created", results.every((r) => r.success === true));
    ids.attendance.push(...results.map((r) => r.data?._id).filter(Boolean));

    const markRes2 = mockRes();
    await attendanceController.markAttendance(
      {
        body: {
          course: courseA._id.toString(),
          date: "2026-12-02",
          attendanceData: [{ studentId: stu1._id.toString(), status: "Present" }],
        },
        user: admin,
        params: {},
      },
      markRes2
    );
    const resA = markRes2.body?.data?.[0];
    check("E5 enrolled course no warning", resA?.enrollmentWarning === false);
    if (resA?.data?._id) ids.attendance.push(resA.data._id);

    // ---------- Student-scoped course visibility ----------
    // stu1 is enrolled in courseA only; stu2 has no assignments.
    const stu1User = await User.findById(stu1.userId);
    const stu2User = stu2.userId ? await User.findById(stu2.userId) : null;
    if (stu1User) ids.users.push(stu1User._id);
    if (stu2User) ids.users.push(stu2User._id);

    const stuList = mockRes();
    await courseController.getCourses(
      { query: { search: RUN }, user: stu1User, params: {} },
      stuList
    );
    const stuCourses = stuList.body?.data || [];
    check(
      "F1 student list = enrolled only",
      stuList.statusCode === 200 &&
        stuCourses.length === 1 &&
        String(stuCourses[0]._id) === String(courseA._id),
      `count=${stuCourses.length}`
    );

    const emptyList = mockRes();
    await courseController.getCourses(
      { query: { search: RUN }, user: stu2User, params: {} },
      emptyList
    );
    check(
      "F2 student w/o assignments sees none",
      emptyList.statusCode === 200 && (emptyList.body?.data || []).length === 0
    );

    const adminList = mockRes();
    await courseController.getCourses(
      { query: { search: RUN }, user: admin, params: {} },
      adminList
    );
    check(
      "F3 admin/faculty see full catalog",
      (adminList.body?.data || []).length === 3,
      `count=${(adminList.body?.data || []).length}`
    );

    const gOk = mockRes();
    await courseController.getCourse(
      { params: { id: courseA._id.toString() }, user: stu1User },
      gOk
    );
    check("F4 enrolled course detail 200", gOk.statusCode === 200);

    const gDenied = mockRes();
    await courseController.getCourse(
      { params: { id: courseB._id.toString() }, user: stu1User },
      gDenied
    );
    check("F5 non-enrolled course detail 403", gDenied.statusCode === 403);
  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
