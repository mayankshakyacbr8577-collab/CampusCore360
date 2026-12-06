const Student = require("../models/Student");
const { getLinkedStudent } = require("../utils/roleAccess");
const { provisionNewRecord, ProvisioningError } = require("../services/userProvisioning");
const { syncAcademicIdentity } = require("../services/emailSync");
const { audit } = require("../services/activityLog");
const { notifyAdmins } = require("../services/notifications");

const sendProvisioningError = (res, err) => {
  if (err instanceof ProvisioningError) {
    return res.status(err.status).json({
      success: false,
      code: err.code,
      message: err.message,
    });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      code: "conflict",
      message: "Student ID or email already exists",
    });
  }
  return res.status(500).json({
    success: false,
    message: "Operation failed",
    error: err && err.message,
  });
};

// ===============================
// Get all students
// ===============================
const getStudents = async (req, res) => {
  try {
    const students = await Student.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: students.length,
      students,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch students",
      error: error.message,
    });
  }
};

// ===============================
// Get single student
// ===============================
const getStudentById = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    res.status(200).json({
      success: true,
      student,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch student",
      error: error.message,
    });
  }
};

// ===============================
// Get own linked student profile
// ===============================
const getMyStudent = async (req, res) => {
  try {
    const student = await getLinkedStudent(req.user);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "No student record is linked to your account",
      });
    }

    res.status(200).json({
      success: true,
      student,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch student profile",
      error: error.message,
    });
  }
};

// ===============================
// Create student
// ===============================
const createStudent = async (req, res) => {
  try {
    const data = { ...req.body };
    // userId is managed exclusively by the provisioning service.
    delete data.userId;
    delete data._id;

    // Auto-generate studentId when not provided
    if (!data.studentId) {
      const count = await Student.countDocuments();
      data.studentId = `STU${String(count + 1).padStart(3, "0")}`;
    }

    // Create record + provision linked login account atomically-ish.
    // Case A returns a one-time temporaryPassword; Case B links an
    // existing same-role account and never exposes credentials.
    const result = await provisionNewRecord(Student, data, "student", "student");

    audit({
      actor: req.user,
      action: "student.create",
      entityType: "Student",
      entityId: result.doc._id,
      metadata: { ref: result.doc.studentId, accountCreated: !!result.accountCreated },
    });
    notifyAdmins({
      title: "New student account",
      message: `Student ${result.doc.studentId || result.doc.name || ""} was created.`,
    });

    res.status(201).json({
      success: true,
      message: "Student created successfully",
      student: result.doc,
      account: result.accountCreated
        ? { created: true, temporaryPassword: result.temporaryPassword }
        : { created: false, message: "Existing student account linked" },
    });
  } catch (error) {
    sendProvisioningError(res, error);
  }
};

// ===============================
// Update student
// ===============================
const updateStudent = async (req, res) => {
  try {
    // Resolves linked User via userId / linkedRecord / legacy email,
    // syncs User.email+name, backfills legacy links, and compensates
    // BOTH sides on failure (transaction on replica sets).
    const { doc } = await syncAcademicIdentity(
      Student,
      req.params.id,
      "student",
      "student",
      req.body
    );

    audit({
      actor: req.user,
      action: "student.update",
      entityType: "Student",
      entityId: doc._id,
      metadata: { ref: doc.studentId, fields: Object.keys(req.body).slice(0, 20) },
    });

    res.status(200).json({
      success: true,
      message: "Student updated successfully",
      student: doc,
    });
  } catch (error) {
    sendProvisioningError(res, error);
  }
};

// ===============================
// Delete student
// ===============================
// Soft-deactivate ONLY the academic record. The linked User's isActive
// is intentionally NOT touched — academic status and login status are
// independent; login is managed via /api/users account endpoints.
const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    student.status = "Inactive";
    await student.save();

    audit({
      actor: req.user,
      action: "student.deactivate",
      entityType: "Student",
      entityId: student._id,
      metadata: { ref: student.studentId },
    });

    res.status(200).json({
      success: true,
      message: "Student deactivated successfully",
      student,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete student",
      error: error.message,
    });
  }
};

module.exports = {
  getStudents,
  getStudentById,
  getMyStudent,
  createStudent,
  updateStudent,
  deleteStudent,
};