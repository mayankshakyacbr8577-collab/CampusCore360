// Temporary RBAC test seed – creates isolated test users + linked records
// NOTE: This is a TEST-ONLY script. Rerunning it intentionally resets
// test-account passwords to 'Test@123' and resets tokenVersion/mustChangePassword.
// It does NOT affect production accounts or real user credentials.
require('dotenv').config();
const connectDB = require('./config/db');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Student = require('./models/Student');
const Faculty = require('./models/Faculty');
const Course = require('./models/Course');
const Department = require('./models/Department');
const Examination = require('./models/Examination');
const Attendance = require('./models/Attendance');
const Result = require('./models/Result');

const PASSWORD = 'Test@123';

(async () => {
  await connectDB();

  const hashed = await bcrypt.hash(PASSWORD, 10);
  const upsertUser = async (email, name, role) => {
    let u = await User.findOne({ email });
    if (!u) u = await User.create({ name, email, password: hashed, role, tokenVersion: 0, mustChangePassword: false, linkedRecord: { kind: null, id: null } });
    else { u.password = hashed; u.role = role; u.tokenVersion = 0; u.mustChangePassword = false; await u.save(); }
    return u;
  };

  const admin = await upsertUser('rbac.admin@test.com', 'RBAC Admin', 'admin');
  const facUser = await upsertUser('rbac.faculty@test.com', 'RBAC Faculty', 'faculty');
  const stuUser = await upsertUser('rbac.student@test.com', 'RBAC Student', 'student');

  // Faculty records: one linked to facUser, one other (unlinked)
  let fac1 = await Faculty.findOne({ email: 'rbac.faculty@test.com' });
  if (!fac1) fac1 = await Faculty.create({ facultyId: 'FACR01', name: 'RBAC Faculty', email: 'rbac.faculty@test.com', department: 'Computer Science', designation: 'Professor' });
  fac1.userId = facUser._id; await fac1.save();

  let fac2 = await Faculty.findOne({ email: 'other.faculty@test.com' });
  if (!fac2) fac2 = await Faculty.create({ facultyId: 'FACR02', name: 'Other Faculty', email: 'other.faculty@test.com', department: 'Physics', designation: 'Lecturer' });

  // Department (required by some flows)
  let dept = await Department.findOne({ name: 'Computer Science' });
  if (!dept) dept = await Department.create({ name: 'Computer Science', code: 'CS' }).catch(async () => Department.findOne({}));

  // Courses: CS101 -> fac1 (assigned), PH101 -> fac2 (not assigned to rbac faculty)
  let c1 = await Course.findOne({ courseCode: 'CS101' });
  if (!c1) c1 = await Course.create({ courseCode: 'CS101', name: 'RBAC Course A', department: 'Computer Science', credits: 3, faculty: fac1._id, semester: '1st Semester' });
  else { c1.faculty = fac1._id; await c1.save(); }

  let c2 = await Course.findOne({ courseCode: 'PH101' });
  if (!c2) c2 = await Course.create({ courseCode: 'PH101', name: 'RBAC Course B', department: 'Physics', credits: 4, faculty: fac2._id, semester: '1st Semester' });

  // Students: own (linked) + other
  let s1 = await Student.findOne({ email: 'rbac.student@test.com' });
  if (!s1) s1 = await Student.create({ studentId: 'STUR01', name: 'RBAC Student', email: 'rbac.student@test.com', course: 'RBAC Course A', year: 1, department: 'Computer Science' });
  s1.userId = stuUser._id; await s1.save();

  let s2 = await Student.findOne({ email: 'other.student@test.com' });
  if (!s2) s2 = await Student.create({ studentId: 'STUR02', name: 'Other Student', email: 'other.student@test.com', course: 'RBAC Course B', year: 1, department: 'Physics' });

  // Exams for both courses
  let e1 = await Examination.findOne({ name: 'RBAC Midterm A' });
  if (!e1) e1 = await Examination.create({ name: 'RBAC Midterm A', course: c1._id, examType: 'Mid-term', date: new Date(Date.now() + 7 * 864e5), time: '10:00', totalMarks: 100, passingMarks: 40 });
  let e2 = await Examination.findOne({ name: 'RBAC Midterm B' });
  if (!e2) e2 = await Examination.create({ name: 'RBAC Midterm B', course: c2._id, examType: 'Mid-term', date: new Date(Date.now() + 8 * 864e5), time: '10:00', totalMarks: 100, passingMarks: 40 });

  // Attendance: s1 in c1 (present) + c2 (absent); s2 in c2
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const mk = async (student, course, status, dayOffset) => {
    const d = new Date(today); d.setDate(d.getDate() + dayOffset);
    await Attendance.findOneAndUpdate(
      { student, course, date: d },
      { student, course, date: d, status, markedBy: admin._id },
      { upsert: true, new: true }
    );
  };
  await mk(s1._id, c1._id, 'Present', -1);
  await mk(s1._id, c2._id, 'Absent', -1);
  await mk(s2._id, c2._id, 'Present', -1);

  // Results: s1 in c1 exam (pass), s2 in c2 exam
  await Result.findOneAndUpdate(
    { student: s1._id, course: c1._id, examination: e1._id },
    { student: s1._id, course: c1._id, examination: e1._id, marksObtained: 85, totalMarks: 100, percentage: 85, grade: 'A', status: 'Pass' },
    { upsert: true, new: true }
  );
  await Result.findOneAndUpdate(
    { student: s2._id, course: c2._id, examination: e2._id },
    { student: s2._id, course: c2._id, examination: e2._id, marksObtained: 72, totalMarks: 100, percentage: 72, grade: 'B+', status: 'Pass' },
    { upsert: true, new: true }
  );

  console.log('SEED DONE');
  console.log('admin:', admin.email, '| faculty:', facUser.email, '| student:', stuUser.email, '| password:', PASSWORD);
  console.log('fac1:', fac1._id, 'c1:', c1._id, 'c2:', c2._id, 's1:', s1._id, 's2:', s2._id);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
