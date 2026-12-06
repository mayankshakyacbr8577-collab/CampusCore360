const User = require("../models/User");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const { setUserActive, resetUserPassword } = require("../services/adminAccountOps");
const { ProvisioningError } = require("../services/userProvisioning");
const { audit } = require("../services/activityLog");

const handleOpError = (res, err) => {
  if (err instanceof ProvisioningError) {
    return res.status(err.status).json({ success: false, code: err.code, message: err.message });
  }
  return res.status(500).json({ success: false, message: "Operation failed", error: err && err.message });
};

// GET /api/users — list accounts. NEVER selects password or statusLockToken.
const getUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password -statusLockToken")
      .sort({ createdAt: -1 });

    // Resolve linked academic record names for display
    const studentIds = users.filter((u) => u.linkedRecord?.kind === "student" && u.linkedRecord?.id)
      .map((u) => u.linkedRecord.id);
    const facultyIds = users.filter((u) => u.linkedRecord?.kind === "faculty" && u.linkedRecord?.id)
      .map((u) => u.linkedRecord.id);

    const [students, faculty] = await Promise.all([
      studentIds.length ? Student.find({ _id: { $in: studentIds } }).select("name studentId status") : [],
      facultyIds.length ? Faculty.find({ _id: { $in: facultyIds } }).select("name facultyId status") : [],
    ]);
    const stuMap = new Map(students.map((s) => [s._id.toString(), s]));
    const facMap = new Map(faculty.map((f) => [f._id.toString(), f]));

    const data = users.map((u) => {
      const rec =
        u.linkedRecord?.kind === "student"
          ? stuMap.get(u.linkedRecord.id?.toString())
          : u.linkedRecord?.kind === "faculty"
            ? facMap.get(u.linkedRecord.id?.toString())
            : null;
      return {
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive !== false,
        mustChangePassword: !!u.mustChangePassword,
        linkedRecord: u.linkedRecord || null,
        linkedRecordName: rec ? rec.name : null,
        linkedRecordStatus: rec ? rec.status : null,
        createdAt: u.createdAt,
      };
    });

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch users", error: error.message });
  }
};

// PATCH /api/users/:id/active — { isActive: boolean }
const setActive = async (req, res) => {
  try {
    const out = await setUserActive({
      targetUserId: req.params.id,
      desired: req.body.isActive,
      actorUserId: req.user._id,
    });
    if (out.status === 200 && !out.body.noop) {
      audit({
        actor: req.user,
        action: req.body.isActive ? "user.activate" : "user.deactivate",
        entityType: "User",
        entityId: req.params.id,
        metadata: { desired: !!req.body.isActive },
      });
    }
    return res.status(out.status).json(out.body);
  } catch (err) {
    return handleOpError(res, err);
  }
};

// POST /api/users/:id/reset-password — one-time temp password
const resetPassword = async (req, res) => {
  try {
    const out = await resetUserPassword({
      targetUserId: req.params.id,
      actorUserId: req.user._id,
    });
    if (out.status === 200) {
      // NEVER log the temporary password — only the fact of the reset.
      audit({
        actor: req.user,
        action: "user.reset-password",
        entityType: "User",
        entityId: req.params.id,
        metadata: {},
      });
    }
    return res.status(out.status).json(out.body);
  } catch (err) {
    return handleOpError(res, err);
  }
};

module.exports = { getUsers, setActive, resetPassword };
