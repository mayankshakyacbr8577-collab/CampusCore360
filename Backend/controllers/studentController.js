const Student = require("../models/Student");
const Course = require("../models/Course");
const { getLinkedStudent, isValidObjectId } = require("../utils/roleAccess");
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

// Validate an optional enrolledCourses payload: must be an array of
// ObjectIds referencing existing ACTIVE Course documents. Returns
// { provided, ids } — ids are plain strings ready for Mongoose casting.
// Throws ProvisioningError(400) on any invalid input.
const normalizeEnrolledCourses = async (value) => {
  if (value === undefined) return { provided: false };
  if (!Array.isArray(value)) {
    throw new ProvisioningError(
      400,
      "invalid_enrolled_courses",
      "enrolledCourses must be an array of course IDs"
    );
  }
  const ids = [...new Set(value.map((v) => String(v).trim()))];
  for (const id of ids) {
    if (!id || !isValidObjectId(id)) {
      throw new ProvisioningError(
        400,
        "invalid_enrolled_courses",
        `Invalid course ID: ${id}`
      );
    }
  }
  if (ids.length) {
    const found = await Course.find({
      _id: { $in: ids },
      status: "Active",
    }).select("_id");
    if (found.length !== ids.length) {
      throw new ProvisioningError(
        400,
        "invalid_enrolled_courses",
        "One or more selected courses do not exist or are inactive"
      );
    }
  }
  return { provided: true, ids };
};

// ===============================
// Get all students
// ===============================
const getStudents = async (req, res) => {
  try {
    const students = await Student.find()
      .populate("enrolledCourses", "courseCode name")
      .sort({ createdAt: -1 });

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
    const student = await Student.findById(req.params.id)
      .populate("enrolledCourses", "courseCode name");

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

    await student.populate("enrolledCourses", "courseCode name");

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

    const enrolled = await normalizeEnrolledCourses(data.enrolledCourses);
    if (enrolled.provided) data.enrolledCourses = enrolled.ids;
    else delete data.enrolledCourses;

    // Auto-generate studentId when not provided
    if (!data.studentId) {
      const count = await Student.countDocuments();
      data.studentId = `STU${String(count + 1).padStart(3, "0")}`;
    }

    // Create record + provision linked login account atomically-ish.
    // Case A returns a one-time temporaryPassword; Case B links an
    // existing same-role account and never exposes credentials.
    const result = await provisionNewRecord(Student, data, "student", "student");
    await result.doc.populate("enrolledCourses", "courseCode name");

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
    const payload = { ...req.body };
    const enrolled = await normalizeEnrolledCourses(payload.enrolledCourses);
    if (enrolled.provided) payload.enrolledCourses = enrolled.ids;
    else delete payload.enrolledCourses;

    // Resolves linked User via userId / linkedRecord / legacy email,
    // syncs User.email+name, backfills legacy links, and compensates
    // BOTH sides on failure (transaction on replica sets).
    const { doc } = await syncAcademicIdentity(
      Student,
      req.params.id,
      "student",
      "student",
      payload
    );
    await doc.populate("enrolledCourses", "courseCode name");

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