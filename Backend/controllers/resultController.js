const Result = require('../models/Result');
const Examination = require('../models/Examination');
const { getLinkedStudent, getFacultyCourseIds, facultyOwnsCourse, isValidObjectId, normalizeCourseParam } = require('../utils/roleAccess');
const { notifyResultPublished } = require('../services/notifications');
const { evaluateResultAlert } = require('../services/academicAlerts');

// Helper function to calculate grade
const calculateGrade = (percentage) => {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  if (percentage >= 40) return 'D';
  return 'F';
};

// Helper function to calculate pass/fail
const calculateStatus = (percentage, passingMarks, totalMarks) => {
  const passingPercentage = (passingMarks / totalMarks) * 100;
  return percentage >= passingPercentage ? 'Pass' : 'Fail';
};

// @desc    Get all results
// @route   GET /api/results
// @access  Private
const getResults = async (req, res) => {
  try {
    let { student, course, examination } = req.query;
    course = normalizeCourseParam(course);

    if ((student && !isValidObjectId(student)) || (course && !isValidObjectId(course)) || (examination && !isValidObjectId(examination))) {
      return res.status(400).json({ success: false, message: 'Invalid filter.' });
    }

    let query = {};

    if (student) {
      query.student = student;
    }

    if (course) {
      query.course = course;
    }

    if (examination) {
      query.examination = examination;
    }

    // Faculty can only see results of their assigned courses
    if (req.user.role === 'faculty') {
      const courseIds = await getFacultyCourseIds(req.user);
      query.course = { $in: courseIds };
    }

    const results = await Result.find(query)
      .populate('student', 'name studentId email course year')
      .populate('course', 'courseCode name')
      .populate('examination', 'name examType')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: results.length,
      data: results
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get own results (student self-service)
// @route   GET /api/results/me
// @access  Private
const getMyResults = async (req, res) => {
  try {
    const student = await getLinkedStudent(req.user);

    if (!student) {
      return res.status(404).json({ message: 'No student record is linked to your account' });
    }

    req.params.studentId = student._id.toString();
    return getStudentResults(req, res);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get results for a specific student
// @route   GET /api/results/student/:studentId
// @access  Private (students: own record only; faculty: own courses only)
const getStudentResults = async (req, res) => {
  try {
    let studentId = req.params.studentId;

    // Students can only ever view their own results
    if (req.user.role === 'student') {
      const own = await getLinkedStudent(req.user);
      if (!own) {
        return res.status(404).json({ message: 'No student record is linked to your account' });
      }
      if (studentId !== own._id.toString()) {
        return res.status(403).json({ message: 'You can only view your own results' });
      }
      studentId = own._id.toString();
    }

    let results = await Result.find({ student: studentId })
      .populate('course', 'courseCode name')
      .populate('examination', 'name examType totalMarks passingMarks')
      .sort({ createdAt: -1 });

    // Faculty: restrict to their assigned courses
    if (req.user.role === 'faculty') {
      const courseIds = await getFacultyCourseIds(req.user);
      results = results.filter(r => courseIds.includes(r.course._id.toString()));
    }

    // Calculate overall statistics
    let totalMarksObtained = 0;
    let totalMarks = 0;
    let passedCount = 0;

    results.forEach(result => {
      totalMarksObtained += result.marksObtained;
      totalMarks += result.totalMarks;
      if (result.status === 'Pass') passedCount++;
    });

    const overallPercentage = totalMarks > 0 ? ((totalMarksObtained / totalMarks) * 100).toFixed(2) : 0;
    const overallGrade = calculateGrade(overallPercentage);

    res.status(200).json({
      success: true,
      summary: {
        totalResults: results.length,
        passed: passedCount,
        failed: results.length - passedCount,
        overallPercentage,
        overallGrade
      },
      data: results
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new result
// @route   POST /api/results
// @access  Private
const createResult = async (req, res) => {
  try {
    const { student, course, examination, marksObtained } = req.body;

    // Get examination details
    const exam = await Examination.findById(examination);
    if (!exam) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    // Faculty may only enter marks for exams of their assigned courses
    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, exam.course))) {
      return res.status(403).json({ message: 'Access denied. This exam belongs to a course not assigned to you.' });
    }

    const totalMarks = exam.totalMarks;
    const passingMarks = exam.passingMarks;

    // Calculate percentage
    const percentage = ((marksObtained / totalMarks) * 100).toFixed(2);

    // Calculate grade
    const grade = calculateGrade(parseFloat(percentage));

    // Calculate status
    const status = calculateStatus(parseFloat(percentage), passingMarks, totalMarks);

    const result = await Result.create({
      student,
      course,
      examination,
      marksObtained,
      totalMarks,
      percentage,
      grade,
      status
    });

    const populatedResult = await Result.findById(result._id)
      .populate('student', 'name studentId email')
      .populate('course', 'courseCode name')
      .populate('examination', 'name examType');

    // Notify the student their result was published (fire-and-forget).
    notifyResultPublished({
      studentId: student,
      courseCode: populatedResult?.course?.courseCode || '',
      examName: populatedResult?.examination?.name || exam.name || '',
    });

    // Low-marks alert — only for published (created) results.
    await evaluateResultAlert({
      studentId: student,
      courseId: course,
      examinationId: examination,
      status: result.status,
      percentage: result.percentage,
      marksObtained: result.marksObtained,
      totalMarks: result.totalMarks,
      courseCode: populatedResult?.course?.courseCode || '',
      examName: populatedResult?.examination?.name || exam.name || '',
    });

    res.status(201).json({
      success: true,
      data: populatedResult
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Result for this student, course, and examination already exists' });
    }
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update result
// @route   PUT /api/results/:id
// @access  Private
const updateResult = async (req, res) => {
  try {
    let result = await Result.findById(req.params.id);

    if (!result) {
      return res.status(404).json({ message: 'Result not found' });
    }

    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, result.course))) {
      return res.status(403).json({ message: 'Access denied. This result belongs to a course not assigned to you.' });
    }

    // If marks are being updated, recalculate grade and status
    if (req.body.marksObtained) {
      const exam = await Examination.findById(result.examination);
      const totalMarks = exam.totalMarks;
      const passingMarks = exam.passingMarks;

      const percentage = ((req.body.marksObtained / totalMarks) * 100).toFixed(2);
      req.body.percentage = percentage;
      req.body.grade = calculateGrade(parseFloat(percentage));
      req.body.status = calculateStatus(parseFloat(percentage), passingMarks, totalMarks);
    }

    result = await Result.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('student', 'name studentId email')
      .populate('course', 'courseCode name')
      .populate('examination', 'name examType');

    // Re-evaluate low-marks state — corrections can resolve or trigger alerts.
    await evaluateResultAlert({
      studentId: result.student?._id || result.student,
      courseId: result.course?._id || result.course,
      examinationId: result.examination?._id || result.examination,
      status: result.status,
      percentage: result.percentage,
      marksObtained: result.marksObtained,
      totalMarks: result.totalMarks,
      courseCode: result.course?.courseCode || '',
      examName: result.examination?.name || '',
    });

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete result
// @route   DELETE /api/results/:id
// @access  Private
const deleteResult = async (req, res) => {
  try {
    const result = await Result.findById(req.params.id);

    if (!result) {
      return res.status(404).json({ message: 'Result not found' });
    }

    if (req.user.role === 'faculty' && !(await facultyOwnsCourse(req.user, result.course))) {
      return res.status(403).json({ message: 'Access denied. This result belongs to a course not assigned to you.' });
    }

    await result.deleteOne();

    // Deleted result -> resolve any active low-marks alert for it.
    await evaluateResultAlert({
      studentId: result.student,
      courseId: result.course,
      examinationId: result.examination,
      status: "Pass",
      percentage: 100,
      marksObtained: result.totalMarks,
      totalMarks: result.totalMarks,
    });

    res.status(200).json({
      success: true,
      message: 'Result deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getResults,
  getMyResults,
  getStudentResults,
  createResult,
  updateResult,
  deleteResult
};
