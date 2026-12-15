const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Course = require('../models/Course');
const { getLinkedStudent, getFacultyCourseIds, facultyOwnsCourse, isValidObjectId, normalizeCourseParam } = require('../utils/roleAccess');
const { evaluateAttendanceForStudents } = require('../services/academicAlerts');

// Build per-course attendance summary from records
const buildCourseSummary = (attendance) => {
  const courseStats = {};
  attendance.forEach(record => {
    const courseId = record.course._id.toString();
    if (!courseStats[courseId]) {
      courseStats[courseId] = {
        course: record.course,
        total: 0,
        present: 0
      };
    }
    courseStats[courseId].total++;
    if (record.status === 'Present') {
      courseStats[courseId].present++;
    }
  });

  return Object.values(courseStats).map(stat => ({
    course: stat.course,
    total: stat.total,
    present: stat.present,
    absent: stat.total - stat.present,
    percentage: stat.total > 0 ? ((stat.present / stat.total) * 100).toFixed(2) : 0
  }));
};

// @desc    Get all attendance records
// @route   GET /api/attendance
// @access  Private
const getAttendance = async (req, res) => {
  try {
    let { course, date, student } = req.query;
    course = normalizeCourseParam(course);

    // Reject placeholder/invalid ObjectId filters before they reach a
    // CastError — "All Courses"/empty means no filter.
    if ((course && !isValidObjectId(course)) || (student && !isValidObjectId(student))) {
      return res.status(400).json({ success: false, message: 'Invalid filter.' });
    }

    let query = {};

    if (course) {
      query.course = course;
    }

    if (date) {
      query.date = new Date(date);
    }

    if (student) {
      query.student = student;
    }

    // Faculty can only see records of their assigned courses
    if (req.user.role === 'faculty') {
      const courseIds = await getFacultyCourseIds(req.user);
      query.course = { $in: courseIds };
    }

    const attendance = await Attendance.find(query)
      .populate('student', 'name studentId email course year')
      .populate('course', 'courseCode name')
      .populate('markedBy', 'name')
      .sort({ date: -1 });

    res.status(200).json({
      success: true,
      count: attendance.length,
      data: attendance
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get own attendance (student self-service)
// @route   GET /api/attendance/me
// @access  Private
const getMyAttendance = async (req, res) => {
  try {
    const student = await getLinkedStudent(req.user);

    if (!student) {
      return res.status(404).json({ message: 'No student record is linked to your account' });
    }

    req.params.studentId = student._id.toString();
    return getStudentAttendance(req, res);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get attendance for a specific student
// @route   GET /api/attendance/student/:studentId
// @access  Private (students: own record only; faculty: own courses only)
const getStudentAttendance = async (req, res) => {
  try {
    let studentId = req.params.studentId;

    // Students can only ever view their own attendance
    if (req.user.role === 'student') {
      const own = await getLinkedStudent(req.user);
      if (!own) {
        return res.status(404).json({ message: 'No student record is linked to your account' });
      }
      if (studentId !== own._id.toString()) {
        return res.status(403).json({ message: 'You can only view your own attendance' });
      }
      studentId = own._id.toString();
    }

    let attendance = await Attendance.find({ student: studentId })
      .populate('course', 'courseCode name')
      .sort({ date: -1 });

    // Faculty: restrict to students' records in their own courses
    if (req.user.role === 'faculty') {
      const courseIds = await getFacultyCourseIds(req.user);
      attendance = attendance.filter(a => courseIds.includes(a.course._id.toString()));
    }

    const summary = buildCourseSummary(attendance);

    res.status(200).json({
      success: true,
      summary,
      data: attendance
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get attendance for a specific course
// @route   GET /api/attendance/course/:courseId
// @access  Private
const getCourseAttendance = async (req, res) => {
  try {
    // Faculty may only view rosters of their own courses
    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, req.params.courseId))) {
      return res.status(403).json({ message: 'Access denied. This course is not assigned to you.' });
    }

    const { date } = req.query;
    let query = { course: req.params.courseId };

    if (date) {
      query.date = new Date(date);
    }

    const attendance = await Attendance.find(query)
      .populate('student', 'name studentId email')
      .sort({ date: -1 });

    res.status(200).json({
      success: true,
      count: attendance.length,
      data: attendance
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark attendance
// @route   POST /api/attendance/mark
// @access  Private
const markAttendance = async (req, res) => {
  try {
    const { course, date, attendanceData } = req.body;
    const markedBy = req.user._id;

    // Faculty may only mark attendance for their assigned courses
    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, course))) {
      return res.status(403).json({ message: 'Access denied. This course is not assigned to you.' });
    }

    if (!course || !date || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      return res.status(400).json({ message: 'course, date and attendanceData are required' });
    }

    // Enrollment advisory (non-blocking): students who have a non-empty
    // enrolledCourses list but are NOT enrolled in this course are flagged
    // with enrollmentWarning. Records are still created — marking workflows
    // are never blocked, and students without assignments are unaffected.
    const studentRefs = [
      ...new Set(
        attendanceData
          .map((i) => i.student || i.studentId)
          .filter((v) => v && isValidObjectId(v))
          .map((v) => v.toString())
      ),
    ];
    const enrolledDocs = studentRefs.length
      ? await Student.find({
          _id: { $in: studentRefs },
          "enrolledCourses.0": { $exists: true },
        }).select("enrolledCourses")
      : [];
    const notEnrolled = new Set(
      enrolledDocs
        .filter(
          (s) =>
            !s.enrolledCourses.some(
              (c) => c.toString() === course.toString()
            )
        )
        .map((s) => s._id.toString())
    );

    // attendanceData should be an array of objects: { studentId | student, status }
    const results = [];

    for (const item of attendanceData) {
      const studentRef = item.student || item.studentId;
      const enrollmentWarning = notEnrolled.has(String(studentRef));
      try {
        const attendance = await Attendance.create({
          student: studentRef,
          course,
          date: new Date(date),
          status: item.status,
          markedBy
        });
        results.push({ success: true, data: attendance, enrollmentWarning });
      } catch (error) {
        if (error.code === 11000) {
          // Duplicate attendance record, update it
          const existing = await Attendance.findOneAndUpdate(
            { student: studentRef, course, date: new Date(date) },
            { status: item.status, markedBy },
            { new: true }
          );
          results.push({ success: true, data: existing, updated: true, enrollmentWarning });
        } else {
          results.push({ success: false, error: error.message });
        }
      }
    }

    // Low-attendance evaluation for every student marked in this batch.
    // Single grouped aggregation; alert state prevents spam. Never throws.
    const courseDoc = await Course.findById(course).select('courseCode').lean();
    await evaluateAttendanceForStudents({
      courseId: course,
      studentIds: attendanceData.map((i) => i.student || i.studentId),
      courseCode: courseDoc?.courseCode || '',
    });

    res.status(201).json({
      success: true,
      data: results
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update attendance
// @route   PUT /api/attendance/:id
// @access  Private
const updateAttendance = async (req, res) => {
  try {
    const existing = await Attendance.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, existing.course))) {
      return res.status(403).json({ message: 'Access denied. This record belongs to a course not assigned to you.' });
    }

    const attendance = await Attendance.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    // Re-evaluate the affected student's course attendance (corrections
    // can push them above or below the threshold).
    const updCourse = await Course.findById(attendance.course).select('courseCode').lean();
    await evaluateAttendanceForStudents({
      courseId: attendance.course,
      studentIds: [attendance.student],
      courseCode: updCourse?.courseCode || '',
    });

    res.status(200).json({
      success: true,
      data: attendance
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete attendance
// @route   DELETE /api/attendance/:id
// @access  Private
const deleteAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, attendance.course))) {
      return res.status(403).json({ message: 'Access denied. This record belongs to a course not assigned to you.' });
    }

    await attendance.deleteOne();

    const delCourse = await Course.findById(attendance.course).select('courseCode').lean();
    await evaluateAttendanceForStudents({
      courseId: attendance.course,
      studentIds: [attendance.student],
      courseCode: delCourse?.courseCode || '',
    });

    res.status(200).json({
      success: true,
      message: 'Attendance record deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getAttendance,
  getMyAttendance,
  getStudentAttendance,
  getCourseAttendance,
  markAttendance,
  updateAttendance,
  deleteAttendance
};
