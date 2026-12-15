const Course = require('../models/Course');
const { getLinkedStudent } = require('../utils/roleAccess');

// @desc    Get all courses
// @route   GET /api/courses
// @access  Private (students see only their enrolledCourses)
const getCourses = async (req, res) => {
  try {
    const { search, department, semester } = req.query;

    let query = {};

    // Students only see courses assigned to them via enrolledCourses.
    // An empty enrollment list matches nothing ($in: []).
    if (req.user && req.user.role === 'student') {
      const student = await getLinkedStudent(req.user);
      const ids = (student?.enrolledCourses || []).map((c) => c.toString());
      query._id = { $in: ids };
    }

    // Search functionality
    if (search) {
      query.$or = [
        { courseCode: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } }
      ];
    }

    // Filter by department
    if (department) {
      query.department = department;
    }

    // Filter by semester
    if (semester) {
      query.semester = semester;
    }

    const courses = await Course.find(query).populate('faculty', 'name email').sort({ courseCode: 1 });

    res.status(200).json({
      success: true,
      count: courses.length,
      data: courses
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single course
// @route   GET /api/courses/:id
// @access  Private
const getCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate('faculty', 'name email');

    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    // Students may only open courses assigned to them.
    if (req.user && req.user.role === 'student') {
      const student = await getLinkedStudent(req.user);
      const enrolled = (student?.enrolledCourses || []).map((c) => c.toString());
      if (!enrolled.includes(course._id.toString())) {
        return res.status(403).json({ message: 'This course is not assigned to you' });
      }
    }

    res.status(200).json({
      success: true,
      data: course
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new course
// @route   POST /api/courses
// @access  Private
const createCourse = async (req, res) => {
  try {
    const course = await Course.create(req.body);
    const populatedCourse = await Course.findById(course._id).populate('faculty', 'name email');

    res.status(201).json({
      success: true,
      data: populatedCourse
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Course code already exists' });
    }
    res.status(400).json({ message: error.message });
  }
};

// @desc    Update course
// @route   PUT /api/courses/:id
// @access  Private
const updateCourse = async (req, res) => {
  try {
    let course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    course = await Course.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('faculty', 'name email');

    res.status(200).json({
      success: true,
      data: course
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete course
// @route   DELETE /api/courses/:id
// @access  Private
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    await course.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Course deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse
};
