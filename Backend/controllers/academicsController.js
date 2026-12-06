const Department = require('../models/Department');
const Program = require('../models/Program');
const Semester = require('../models/Semester');
const AcademicSession = require('../models/AcademicSession');
const { audit } = require('../services/activityLog');

// ============ DEPARTMENTS ============

// @desc    Get all departments
// @route   GET /api/academics/departments
// @access  Private
const getDepartments = async (req, res) => {
  try {
    const departments = await Department.find().sort({ name: 1 });
    res.status(200).json({
      success: true,
      count: departments.length,
      data: departments
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create department
// @route   POST /api/academics/departments
// @access  Private
const createDepartment = async (req, res) => {
  try {
    const department = await Department.create(req.body);
    audit({ actor: req.user, action: 'department.create', entityType: 'Department', entityId: department._id, metadata: { ref: department.name || department.code || '' } });
    res.status(201).json({
      success: true,
      data: department
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Department name or code already exists' });
    }
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update department
// @route   PUT /api/academics/departments/:id
// @access  Private
const updateDepartment = async (req, res) => {
  try {
    const department = await Department.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }
    audit({ actor: req.user, action: 'department.update', entityType: 'Department', entityId: department._id, metadata: { ref: department.name || department.code || '' } });
    res.status(200).json({ success: true, data: department });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete department
// @route   DELETE /api/academics/departments/:id
// @access  Private
const deleteDepartment = async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }
    await department.deleteOne();
    audit({ actor: req.user, action: 'department.delete', entityType: 'Department', entityId: department._id, metadata: { ref: department.name || department.code || '' } });
    res.status(200).json({ success: true, message: 'Department deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============ PROGRAMS ============

// @desc    Get all programs
// @route   GET /api/academics/programs
// @access  Private
const getPrograms = async (req, res) => {
  try {
    const programs = await Program.find().populate('department', 'name code').sort({ name: 1 });
    res.status(200).json({
      success: true,
      count: programs.length,
      data: programs
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create program
// @route   POST /api/academics/programs
// @access  Private
const createProgram = async (req, res) => {
  try {
    const program = await Program.create(req.body);
    const populatedProgram = await Program.findById(program._id).populate('department', 'name code');
    audit({ actor: req.user, action: 'program.create', entityType: 'Program', entityId: program._id, metadata: { ref: program.name || program.code || '' } });
    res.status(201).json({
      success: true,
      data: populatedProgram
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Program name or code already exists' });
    }
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update program
// @route   PUT /api/academics/programs/:id
// @access  Private
const updateProgram = async (req, res) => {
  try {
    const program = await Program.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('department', 'name code');
    if (!program) {
      return res.status(404).json({ message: 'Program not found' });
    }
    audit({ actor: req.user, action: 'program.update', entityType: 'Program', entityId: program._id, metadata: { ref: program.name || program.code || '' } });
    res.status(200).json({ success: true, data: program });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete program
// @route   DELETE /api/academics/programs/:id
// @access  Private
const deleteProgram = async (req, res) => {
  try {
    const program = await Program.findById(req.params.id);
    if (!program) {
      return res.status(404).json({ message: 'Program not found' });
    }
    await program.deleteOne();
    audit({ actor: req.user, action: 'program.delete', entityType: 'Program', entityId: program._id, metadata: { ref: program.name || program.code || '' } });
    res.status(200).json({ success: true, message: 'Program deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============ SEMESTERS ============

// @desc    Get all semesters
// @route   GET /api/academics/semesters
// @access  Private
const getSemesters = async (req, res) => {
  try {
    const semesters = await Semester.find().populate('program', 'name code').sort({ number: 1 });
    res.status(200).json({
      success: true,
      count: semesters.length,
      data: semesters
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create semester
// @route   POST /api/academics/semesters
// @access  Private
const createSemester = async (req, res) => {
  try {
    const semester = await Semester.create(req.body);
    const populatedSemester = await Semester.findById(semester._id).populate('program', 'name code');
    audit({ actor: req.user, action: 'semester.create', entityType: 'Semester', entityId: semester._id, metadata: { ref: String(semester.number ?? semester.name ?? '') } });
    res.status(201).json({
      success: true,
      data: populatedSemester
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update semester
// @route   PUT /api/academics/semesters/:id
// @access  Private
const updateSemester = async (req, res) => {
  try {
    const semester = await Semester.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('program', 'name code');
    if (!semester) {
      return res.status(404).json({ message: 'Semester not found' });
    }
    audit({ actor: req.user, action: 'semester.update', entityType: 'Semester', entityId: semester._id, metadata: { ref: String(semester.number ?? semester.name ?? '') } });
    res.status(200).json({ success: true, data: semester });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete semester
// @route   DELETE /api/academics/semesters/:id
// @access  Private
const deleteSemester = async (req, res) => {
  try {
    const semester = await Semester.findById(req.params.id);
    if (!semester) {
      return res.status(404).json({ message: 'Semester not found' });
    }
    await semester.deleteOne();
    audit({ actor: req.user, action: 'semester.delete', entityType: 'Semester', entityId: semester._id, metadata: { ref: String(semester.number ?? semester.name ?? '') } });
    res.status(200).json({ success: true, message: 'Semester deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============ ACADEMIC SESSIONS ============

// @desc    Get all academic sessions
// @route   GET /api/academics/sessions
// @access  Private
const getSessions = async (req, res) => {
  try {
    const sessions = await AcademicSession.find().sort({ startDate: -1 });
    res.status(200).json({
      success: true,
      count: sessions.length,
      data: sessions
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create academic session
// @route   POST /api/academics/sessions
// @access  Private
const createSession = async (req, res) => {
  try {
    const session = await AcademicSession.create(req.body);
    audit({ actor: req.user, action: 'session.create', entityType: 'AcademicSession', entityId: session._id, metadata: { ref: session.name || '' } });
    res.status(201).json({
      success: true,
      data: session
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Session name already exists' });
    }
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update academic session
// @route   PUT /api/academics/sessions/:id
// @access  Private
const updateSession = async (req, res) => {
  try {
    const session = await AcademicSession.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    audit({ actor: req.user, action: 'session.update', entityType: 'AcademicSession', entityId: session._id, metadata: { ref: session.name || '' } });
    res.status(200).json({ success: true, data: session });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete academic session
// @route   DELETE /api/academics/sessions/:id
// @access  Private
const deleteSession = async (req, res) => {
  try {
    const session = await AcademicSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    await session.deleteOne();
    audit({ actor: req.user, action: 'session.delete', entityType: 'AcademicSession', entityId: session._id, metadata: { ref: session.name || '' } });
    res.status(200).json({ success: true, message: 'Session deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  // Departments
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  // Programs
  getPrograms,
  createProgram,
  updateProgram,
  deleteProgram,
  // Semesters
  getSemesters,
  createSemester,
  updateSemester,
  deleteSemester,
  // Sessions
  getSessions,
  createSession,
  updateSession,
  deleteSession
};
