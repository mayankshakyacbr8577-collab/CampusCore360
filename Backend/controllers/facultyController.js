const Faculty = require('../models/Faculty');
const { getLinkedFaculty, linkUserByEmail } = require('../utils/roleAccess');

// @desc    Get all faculty
// @route   GET /api/faculty
// @access  Private
const getFaculty = async (req, res) => {
  try {
    const { search, department, designation } = req.query;

    let query = {};

    // Search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { facultyId: { $regex: search, $options: 'i' } }
      ];
    }

    // Filter by department
    if (department) {
      query.department = department;
    }

    // Filter by designation
    if (designation) {
      query.designation = designation;
    }

    const faculty = await Faculty.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: faculty.length,
      data: faculty
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get own linked faculty profile
// @route   GET /api/faculty/me
// @access  Private (admin/faculty)
const getMyFaculty = async (req, res) => {
  try {
    const faculty = await getLinkedFaculty(req.user);

    if (!faculty) {
      return res.status(404).json({ message: 'No faculty record is linked to your account' });
    }

    res.status(200).json({
      success: true,
      data: faculty
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single faculty
// @route   GET /api/faculty/:id
// @access  Private
const getFacultyMember = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);

    if (!faculty) {
      return res.status(404).json({ message: 'Faculty not found' });
    }

    res.status(200).json({
      success: true,
      data: faculty
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new faculty
// @route   POST /api/faculty
// @access  Private
const createFaculty = async (req, res) => {
  try {
    const data = { ...req.body };

    // Auto-generate facultyId when not provided
    if (!data.facultyId) {
      const count = await Faculty.countDocuments();
      data.facultyId = `FAC${String(count + 1).padStart(3, "0")}`;
    }

    let faculty = await Faculty.create(data);
    faculty = await linkUserByEmail(Faculty, faculty);

    res.status(201).json({
      success: true,
      data: faculty
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Faculty ID or email already exists' });
    }
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update faculty
// @route   PUT /api/faculty/:id
// @access  Private
const updateFaculty = async (req, res) => {
  try {
    let faculty = await Faculty.findById(req.params.id);

    if (!faculty) {
      return res.status(404).json({ message: 'Faculty not found' });
    }

    faculty = await Faculty.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      data: faculty
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete faculty
// @route   DELETE /api/faculty/:id
// @access  Private
const deleteFaculty = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);

    if (!faculty) {
      return res.status(404).json({ message: 'Faculty not found' });
    }

    await faculty.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Faculty deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getFaculty,
  getFacultyMember,
  getMyFaculty,
  createFaculty,
  updateFaculty,
  deleteFaculty
};
