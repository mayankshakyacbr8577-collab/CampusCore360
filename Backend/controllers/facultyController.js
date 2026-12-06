const Faculty = require('../models/Faculty');
const { getLinkedFaculty } = require('../utils/roleAccess');
const { provisionNewRecord, ProvisioningError } = require('../services/userProvisioning');
const { syncAcademicIdentity } = require('../services/emailSync');
const { audit } = require('../services/activityLog');
const { notifyAdmins } = require('../services/notifications');

const sendProvisioningError = (res, err) => {
  if (err instanceof ProvisioningError) {
    return res.status(err.status).json({ success: false, code: err.code, message: err.message });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ success: false, code: 'conflict', message: 'Faculty ID or email already exists' });
  }
  return res.status(500).json({ success: false, message: 'Operation failed', error: err && err.message });
};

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
    // userId is managed exclusively by the provisioning service.
    delete data.userId;
    delete data._id;

    // Auto-generate facultyId when not provided
    if (!data.facultyId) {
      const count = await Faculty.countDocuments();
      data.facultyId = `FAC${String(count + 1).padStart(3, "0")}`;
    }

    const result = await provisionNewRecord(Faculty, data, 'faculty', 'faculty');

    audit({
      actor: req.user,
      action: 'faculty.create',
      entityType: 'Faculty',
      entityId: result.doc._id,
      metadata: { ref: result.doc.facultyId, accountCreated: !!result.accountCreated }
    });
    notifyAdmins({
      title: 'New faculty account',
      message: `Faculty ${result.doc.facultyId || result.doc.name || ''} was created.`
    });

    res.status(201).json({
      success: true,
      data: result.doc,
      account: result.accountCreated
        ? { created: true, temporaryPassword: result.temporaryPassword }
        : { created: false, message: 'Existing faculty account linked' }
    });
  } catch (error) {
    sendProvisioningError(res, error);
  }
};

// @desc    Update faculty
// @route   PUT /api/faculty/:id
// @access  Private
const updateFaculty = async (req, res) => {
  try {
    const { doc } = await syncAcademicIdentity(
      Faculty, req.params.id, 'faculty', 'faculty', req.body
    );

    audit({
      actor: req.user,
      action: 'faculty.update',
      entityType: 'Faculty',
      entityId: doc._id,
      metadata: { ref: doc.facultyId, fields: Object.keys(req.body).slice(0, 20) }
    });

    res.status(200).json({
      success: true,
      data: doc
    });
  } catch (error) {
    sendProvisioningError(res, error);
  }
};

// @desc    Delete faculty
// @route   DELETE /api/faculty/:id
// @access  Private
// Soft-deactivate ONLY the academic record. User.isActive is untouched —
// academic status and login status are managed independently.
const deleteFaculty = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);

    if (!faculty) {
      return res.status(404).json({ message: 'Faculty not found' });
    }

    faculty.status = 'Inactive';
    await faculty.save();

    audit({
      actor: req.user,
      action: 'faculty.deactivate',
      entityType: 'Faculty',
      entityId: faculty._id,
      metadata: { ref: faculty.facultyId }
    });

    res.status(200).json({
      success: true,
      message: 'Faculty deactivated successfully',
      data: faculty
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
