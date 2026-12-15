const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Examination = require('../models/Examination');
const Attendance = require('../models/Attendance');
const Result = require('../models/Result');
const { getLinkedStudent } = require('../utils/roleAccess');

// @desc    Get dashboard stats and recent activity
// @route   GET /api/dashboard/stats
// @access  Private
const getDashboardStats = async (req, res) => {
  try {
    // ---- Counts ----
    const [totalStudents, totalFaculty, totalCourses, totalDepartments] =
      await Promise.all([
        Student.countDocuments({ status: 'Active' }),
        Faculty.countDocuments({ status: 'Active' }),
        Course.countDocuments({ status: 'Active' }),
        Department.countDocuments(),
      ]);

    // ---- Attendance (today + overall) ----
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [todayPresent, todayAbsent, overallPresent, overallTotal] =
      await Promise.all([
        Attendance.countDocuments({ date: { $gte: startOfToday, $lte: endOfToday }, status: 'Present' }),
        Attendance.countDocuments({ date: { $gte: startOfToday, $lte: endOfToday }, status: 'Absent' }),
        Attendance.countDocuments({ status: 'Present' }),
        Attendance.countDocuments(),
      ]);

    const todayTotal = todayPresent + todayAbsent;
    const attendance = {
      today: {
        present: todayPresent,
        absent: todayAbsent,
        total: todayTotal,
        percentage: todayTotal > 0 ? ((todayPresent / todayTotal) * 100).toFixed(1) : 0,
      },
      overall: {
        present: overallPresent,
        absent: overallTotal - overallPresent,
        total: overallTotal,
        percentage: overallTotal > 0 ? ((overallPresent / overallTotal) * 100).toFixed(1) : 0,
      },
    };

    // ---- Upcoming exams ----
    const upcomingExams = await Examination.find({
      status: 'Scheduled',
      date: { $gte: startOfToday },
    })
      .populate('course', 'courseCode name')
      .sort({ date: 1 })
      .limit(5)
      .lean();

    // ---- Recent activity ----
    const [recentStudents, recentFaculty, recentCourses, recentExams] =
      await Promise.all([
        Student.find().sort({ createdAt: -1 }).limit(4).select('name studentId createdAt').lean(),
        Faculty.find().sort({ createdAt: -1 }).limit(4).select('name facultyId createdAt').lean(),
        Course.find().sort({ createdAt: -1 }).limit(4).select('name courseCode createdAt').lean(),
        Examination.find().sort({ createdAt: -1 }).limit(4).select('name examType createdAt').lean(),
      ]);

    const recentActivity = [
      ...recentStudents.map((s) => ({
        type: 'student',
        title: `New student registered: ${s.name}`,
        subtitle: `Student Management • ${s.studentId}`,
        createdAt: s.createdAt,
      })),
      ...recentFaculty.map((f) => ({
        type: 'faculty',
        title: `Faculty profile added: ${f.name}`,
        subtitle: `Faculty Management • ${f.facultyId}`,
        createdAt: f.createdAt,
      })),
      ...recentCourses.map((c) => ({
        type: 'course',
        title: `New course added: ${c.name}`,
        subtitle: `Courses • ${c.courseCode}`,
        createdAt: c.createdAt,
      })),
      ...recentExams.map((e) => ({
        type: 'exam',
        title: `Exam scheduled: ${e.name}`,
        subtitle: `Examinations • ${e.examType}`,
        createdAt: e.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 8);

    res.status(200).json({
      success: true,
      data: {
        counts: {
          students: totalStudents,
          faculty: totalFaculty,
          courses: totalCourses,
          departments: totalDepartments,
        },
        attendance,
        upcomingExams,
        recentActivity,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Personal dashboard stats for student users (own data only)
// @route   GET /api/dashboard/student
// @access  Private
const getStudentDashboard = async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ success: false, message: 'This endpoint is for student accounts.' });
    }

    const student = await getLinkedStudent(req.user);
    if (!student) {
      return res.status(404).json({ success: false, message: 'No student record is linked to your account.' });
    }
    await student.populate('enrolledCourses', 'courseCode name');

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    // Own attendance
    const [attTotal, attPresent, attToday] = await Promise.all([
      Attendance.countDocuments({ student: student._id }),
      Attendance.countDocuments({ student: student._id, status: 'Present' }),
      Attendance.countDocuments({ student: student._id, status: 'Present', date: { $gte: startOfToday } }),
    ]);

    // Own results
    const results = await Result.find({ student: student._id })
      .populate('course', 'courseCode name')
      .populate('examination', 'name examType date')
      .sort({ createdAt: -1 });

    const totalMarksObtained = results.reduce((s, r) => s + (r.marksObtained || 0), 0);
    const totalMarks = results.reduce((s, r) => s + (r.totalMarks || 0), 0);
    const passed = results.filter(r => r.status === 'Pass').length;

    // Upcoming exams for courses the student has results/attendance in
    const courseIds = [...new Set(results.map(r => r.course?._id?.toString()).filter(Boolean))];
    const upcomingExams = await Examination.find({
      status: 'Scheduled',
      date: { $gte: startOfToday },
      ...(courseIds.length ? { course: { $in: courseIds } } : {}),
    })
      .populate('course', 'courseCode name')
      .sort({ date: 1 })
      .limit(5)
      .lean();

    res.status(200).json({
      success: true,
      data: {
        student: {
          id: student._id,
          name: student.name,
          studentId: student.studentId,
          course: student.course,
          enrolledCourses: student.enrolledCourses,
          year: student.year,
          department: student.department,
          status: student.status,
        },
        attendance: {
          total: attTotal,
          present: attPresent,
          percentage: attTotal > 0 ? ((attPresent / attTotal) * 100).toFixed(1) : 0,
          presentToday: attToday,
        },
        results: {
          total: results.length,
          passed,
          failed: results.length - passed,
          averagePercentage: totalMarks > 0 ? ((totalMarksObtained / totalMarks) * 100).toFixed(1) : 0,
          recent: results.slice(0, 5),
        },
        upcomingExams,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getDashboardStats, getStudentDashboard };
