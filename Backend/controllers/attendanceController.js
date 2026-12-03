const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Course = require('../models/Course');

// @desc    Get all attendance records
// @route   GET /api/attendance
// @access  Private
const getAttendance = async (req, res) => {
  try {
    const { course, date, student } = req.query;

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

// @desc    Get attendance for a specific student
// @route   GET /api/attendance/student/:studentId
// @access  Private
const getStudentAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.find({ student: req.params.studentId })
      .populate('course', 'courseCode name')
      .sort({ date: -1 });

    // Calculate attendance percentage per course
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

    const summary = Object.values(courseStats).map(stat => ({
      course: stat.course,
      total: stat.total,
      present: stat.present,
      absent: stat.total - stat.present,
      percentage: stat.total > 0 ? ((stat.present / stat.total) * 100).toFixed(2) : 0
    }));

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

    if (!course || !date || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      return res.status(400).json({ message: 'course, date and attendanceData are required' });
    }

    // attendanceData should be an array of objects: { studentId | student, status }
    const results = [];

    for (const item of attendanceData) {
      const studentRef = item.student || item.studentId;
      try {
        const attendance = await Attendance.create({
          student: studentRef,
          course,
          date: new Date(date),
          status: item.status,
          markedBy
        });
        results.push({ success: true, data: attendance });
      } catch (error) {
        if (error.code === 11000) {
          // Duplicate attendance record, update it
          const existing = await Attendance.findOneAndUpdate(
            { student: studentRef, course, date: new Date(date) },
            { status: item.status, markedBy },
            { new: true }
          );
          results.push({ success: true, data: existing, updated: true });
        } else {
          results.push({ success: false, error: error.message });
        }
      }
    }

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
    const attendance = await Attendance.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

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

    await attendance.deleteOne();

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
  getStudentAttendance,
  getCourseAttendance,
  markAttendance,
  updateAttendance,
  deleteAttendance
};
