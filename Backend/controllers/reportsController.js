const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Result = require('../models/Result');
const Course = require('../models/Course');
const { getFacultyCourseIds, isValidObjectId, normalizeCourseParam } = require('../utils/roleAccess');

// @desc    Get student performance report
// @route   GET /api/reports/students
// @access  Private
const getStudentReports = async (req, res) => {
  try {
    const { course } = req.query;

    let students = await Student.find({ status: 'Active' });

    if (course) {
      students = students.filter(s => s.course === course);
    }

    const reports = await Promise.all(
      students.map(async (student) => {
        // Get attendance
        const attendanceRecords = await Attendance.find({ student: student._id });
        const totalAttendance = attendanceRecords.length;
        const presentAttendance = attendanceRecords.filter(a => a.status === 'Present').length;
        const attendancePercentage = totalAttendance > 0
          ? ((presentAttendance / totalAttendance) * 100).toFixed(2)
          : 0;

        // Get results
        const resultRecords = await Result.find({ student: student._id })
          .populate('examination', 'name examType');
        const totalResults = resultRecords.length;
        const passedResults = resultRecords.filter(r => r.status === 'Pass').length;
        const averageMarks = totalResults > 0
          ? (resultRecords.reduce((sum, r) => sum + r.percentage, 0) / totalResults).toFixed(2)
          : 0;

        return {
          student: {
            id: student._id,
            name: student.name,
            studentId: student.studentId,
            email: student.email,
            course: student.course,
            year: student.year,
            status: student.status
          },
          attendance: {
            total: totalAttendance,
            present: presentAttendance,
            absent: totalAttendance - presentAttendance,
            percentage: attendancePercentage
          },
          results: {
            total: totalResults,
            passed: passedResults,
            failed: totalResults - passedResults,
            averagePercentage: averageMarks
          }
        };
      })
    );

    // Calculate summary statistics
    const summary = {
      totalStudents: reports.length,
      averageAttendance: reports.length > 0
        ? (reports.reduce((sum, r) => sum + parseFloat(r.attendance.percentage), 0) / reports.length).toFixed(2)
        : 0,
      averageResults: reports.length > 0
        ? (reports.reduce((sum, r) => sum + parseFloat(r.results.averagePercentage), 0) / reports.length).toFixed(2)
        : 0
    };

    res.status(200).json({
      success: true,
      summary,
      data: reports
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get attendance report
// @route   GET /api/reports/attendance
// @access  Private
const getAttendanceReports = async (req, res) => {
  try {
    let { course, startDate, endDate } = req.query;
    course = normalizeCourseParam(course);

    // Reject placeholder/invalid course filters before they reach an
    // ObjectId query — "All Courses"/empty means no filter.
    if (course && !isValidObjectId(course)) {
      return res.status(400).json({ success: false, message: 'Invalid course filter.' });
    }

    let query = {};

    if (course) {
      query.course = course;
    }

    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    // Faculty reports are restricted to their assigned courses
    if (req.user.role === 'faculty') {
      const courseIds = await getFacultyCourseIds(req.user);
      // A specifically requested course must be one of theirs
      if (course && !courseIds.includes(course.toString())) {
        return res.status(403).json({ message: 'Access denied. This course is not assigned to you.' });
      }
      query.course = { $in: courseIds };
    }

    const attendanceRecords = await Attendance.find(query)
      .populate('student', 'name studentId course year')
      .populate('course', 'courseCode name')
      .sort({ date: -1 });

    // Group by course
    const courseStats = {};
    attendanceRecords.forEach(record => {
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

    const courseReports = Object.values(courseStats).map(stat => ({
      course: stat.course,
      total: stat.total,
      present: stat.present,
      absent: stat.total - stat.present,
      percentage: stat.total > 0 ? ((stat.present / stat.total) * 100).toFixed(2) : 0
    }));

    // Calculate overall summary
    const totalRecords = attendanceRecords.length;
    const totalPresent = attendanceRecords.filter(a => a.status === 'Present').length;
    const overallPercentage = totalRecords > 0
      ? ((totalPresent / totalRecords) * 100).toFixed(2)
      : 0;

    const summary = {
      totalRecords,
      totalPresent,
      totalAbsent: totalRecords - totalPresent,
      overallPercentage
    };

    res.status(200).json({
      success: true,
      summary,
      courseReports,
      data: attendanceRecords
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get examination report
// @route   GET /api/reports/examinations
// @access  Private
const getExaminationReports = async (req, res) => {
  try {
    let { course } = req.query;
    course = normalizeCourseParam(course);

    if (course && !isValidObjectId(course)) {
      return res.status(400).json({ success: false, message: 'Invalid course filter.' });
    }

    let query = {};

    if (course) {
      query.course = course;
    }

    // Faculty reports are restricted to their assigned courses
    if (req.user.role === 'faculty') {
      const courseIds = await getFacultyCourseIds(req.user);
      if (course && !courseIds.includes(course.toString())) {
        return res.status(403).json({ message: 'Access denied. This course is not assigned to you.' });
      }
      query.course = { $in: courseIds };
    }

    const results = await Result.find(query)
      .populate('student', 'name studentId course year')
      .populate('course', 'courseCode name')
      .populate('examination', 'name examType totalMarks passingMarks date')
      .sort({ createdAt: -1 });

    // Group by course
    const courseStats = {};
    results.forEach(result => {
      const courseId = result.course._id.toString();
      if (!courseStats[courseId]) {
        courseStats[courseId] = {
          course: result.course,
          total: 0,
          passed: 0,
          totalMarks: 0,
          highest: 0,
          lowest: 100
        };
      }
      courseStats[courseId].total++;
      if (result.status === 'Pass') {
        courseStats[courseId].passed++;
      }
      courseStats[courseId].totalMarks += result.percentage;
      if (result.percentage > courseStats[courseId].highest) {
        courseStats[courseId].highest = result.percentage;
      }
      if (result.percentage < courseStats[courseId].lowest) {
        courseStats[courseId].lowest = result.percentage;
      }
    });

    const courseReports = Object.values(courseStats).map(stat => ({
      course: stat.course,
      total: stat.total,
      passed: stat.passed,
      failed: stat.total - stat.passed,
      passRate: stat.total > 0 ? ((stat.passed / stat.total) * 100).toFixed(2) : 0,
      averagePercentage: stat.total > 0 ? (stat.totalMarks / stat.total).toFixed(2) : 0,
      highest: stat.highest,
      lowest: stat.lowest
    }));

    // Calculate overall summary
    const totalResults = results.length;
    const totalPassed = results.filter(r => r.status === 'Pass').length;
    const overallAverage = totalResults > 0
      ? (results.reduce((sum, r) => sum + r.percentage, 0) / totalResults).toFixed(2)
      : 0;
    const highest = results.length > 0 ? Math.max(...results.map(r => r.percentage)) : 0;
    const lowest = results.length > 0 ? Math.min(...results.map(r => r.percentage)) : 0;

    const summary = {
      totalResults,
      totalPassed,
      totalFailed: totalResults - totalPassed,
      overallPassRate: totalResults > 0 ? ((totalPassed / totalResults) * 100).toFixed(2) : 0,
      overallAverage,
      highest,
      lowest
    };

    res.status(200).json({
      success: true,
      summary,
      courseReports,
      data: results
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getStudentReports,
  getAttendanceReports,
  getExaminationReports
};
