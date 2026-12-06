const Examination = require('../models/Examination');
const { getFacultyCourseIds, facultyOwnsCourse, isValidObjectId, normalizeCourseParam } = require('../utils/roleAccess');
const { notifyExamScheduled } = require('../services/notifications');

// @desc    Get all examinations
// @route   GET /api/examinations
// @access  Private
const getExaminations = async (req, res) => {
  try {
    let { course, status, examType } = req.query;
    course = normalizeCourseParam(course);

    if (course && !isValidObjectId(course)) {
      return res.status(400).json({ success: false, message: 'Invalid course filter.' });
    }

    let query = {};

    if (course) {
      query.course = course;
    }

    if (status) {
      query.status = status;
    }

    if (examType) {
      query.examType = examType;
    }

    // Faculty sees only exams of their assigned courses
    if (req.user.role === 'faculty') {
      const courseIds = await getFacultyCourseIds(req.user);
      query.course = { $in: courseIds };
    }

    const examinations = await Examination.find(query)
      .populate('course', 'courseCode name department')
      .sort({ date: -1 });

    res.status(200).json({
      success: true,
      count: examinations.length,
      data: examinations
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single examination
// @route   GET /api/examinations/:id
// @access  Private
const getExamination = async (req, res) => {
  try {
    const examination = await Examination.findById(req.params.id)
      .populate('course', 'courseCode name department');

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    // Faculty may only view exams of their assigned courses
    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, examination.course._id))) {
      return res.status(403).json({ message: 'Access denied. This exam belongs to a course not assigned to you.' });
    }

    res.status(200).json({
      success: true,
      data: examination
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new examination
// @route   POST /api/examinations
// @access  Private
const createExamination = async (req, res) => {
  try {
    // Faculty may only schedule exams for their assigned courses
    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, req.body.course))) {
      return res.status(403).json({ message: 'Access denied. This course is not assigned to you.' });
    }

    const examination = await Examination.create(req.body);
    const populatedExamination = await Examination.findById(examination._id)
      .populate('course', 'courseCode name department');

    // Notify assigned faculty + students with records in this course
    // (fire-and-forget; recipients resolved from DB relationships only).
    notifyExamScheduled({
      courseId: req.body.course,
      examName: examination.name || '',
      examDate: examination.date ? new Date(examination.date).toDateString() : '',
    });

    res.status(201).json({
      success: true,
      data: populatedExamination
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Update examination
// @route   PUT /api/examinations/:id
// @access  Private
const updateExamination = async (req, res) => {
  try {
    let examination = await Examination.findById(req.params.id);

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    if (req.user.role === 'faculty') {
      if (!(await facultyOwnsCourse(req.user, examination.course))) {
        return res.status(403).json({ message: 'Access denied. This exam belongs to a course not assigned to you.' });
      }
      // If re-assigning to another course, that course must also be theirs
      if (req.body.course && !(await facultyOwnsCourse(req.user, req.body.course))) {
        return res.status(403).json({ message: 'Access denied. Target course is not assigned to you.' });
      }
    }

    examination = await Examination.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('course', 'courseCode name department');

    res.status(200).json({
      success: true,
      data: examination
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete examination
// @route   DELETE /api/examinations/:id
// @access  Private
const deleteExamination = async (req, res) => {
  try {
    const examination = await Examination.findById(req.params.id);

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, examination.course))) {
      return res.status(403).json({ message: 'Access denied. This exam belongs to a course not assigned to you.' });
    }

    await examination.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Examination deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getExaminations,
  getExamination,
  createExamination,
  updateExamination,
  deleteExamination
};
