const Examination = require('../models/Examination');

// @desc    Get all examinations
// @route   GET /api/examinations
// @access  Private
const getExaminations = async (req, res) => {
  try {
    const { course, status, examType } = req.query;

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
    const examination = await Examination.create(req.body);
    const populatedExamination = await Examination.findById(examination._id)
      .populate('course', 'courseCode name department');

    res.status(201).json({
      success: true,
      data: populatedExamination
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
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
