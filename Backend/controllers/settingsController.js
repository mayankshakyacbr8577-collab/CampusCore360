const User = require("../models/User");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const SystemSettings = require("../models/SystemSettings");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const userResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  department: user.department,
  avatar: user.avatar,
  preferences: user.preferences,
});

// @desc    Get current user's profile + preferences
// @route   GET /api/settings/profile
// @access  Private
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.status(200).json({ success: true, data: userResponse(user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update current user's profile
// @route   PUT /api/settings/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const { name, email, phone, department, avatar } = req.body;
    const user = await User.findById(req.user._id);
    const oldEmail = user.email;
    const emailChanging = email && email.toLowerCase() !== oldEmail;

    if (emailChanging) {
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(409).json({ success: false, message: "Email already in use" });
      }
      user.email = email.toLowerCase();
    }

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (department !== undefined) user.department = department;
    if (avatar !== undefined) user.avatar = avatar;

    await user.save();

    // Reverse-sync: if the login email changed, propagate it to the linked
    // academic record (student/faculty) so the two stay consistent.
    // Resolution order mirrors roleAccess: linkedRecord.id -> userId ->
    // legacy email-only match. A found-but-unwritable record reverts the
    // User email via CAS; a missing record for student/faculty is reported
    // but does not block (nothing exists to become inconsistent).
    if (emailChanging) {
      const newEmail = user.email;
      const oldEmailLower = oldEmail;
      const linked = user.linkedRecord;
      const isAcademic = user.role === "student" || user.role === "faculty";
      const Model =
        linked?.kind === "student" ? Student
        : linked?.kind === "faculty" ? Faculty
        : user.role === "student" ? Student
        : user.role === "faculty" ? Faculty
        : null;

      if (Model && isAcademic) {
        // Resolve the academic record using OLD state (pre-change email)
        let academic = null;
        if (linked?.id) {
          academic = await Model.findById(linked.id);
        }
        if (!academic) {
          academic = await Model.findOne({ userId: user._id });
        }
        if (!academic && oldEmailLower) {
          academic = await Model.findOne({ email: oldEmailLower });
        }

        if (academic) {
          // Explicit conflict check — do not rely solely on the unique
          // index (which may be absent on fresh/restored databases).
          const clash = await Model.findOne({
            email: newEmail,
            _id: { $ne: academic._id },
          });
          if (clash) {
            await User.updateOne(
              { _id: user._id, email: newEmail },
              { $set: { email: oldEmailLower } }
            );
            return res.status(409).json({
              success: false,
              message: "Email is already used by an academic record",
            });
          }
          try {
            const wr = await Model.updateOne(
              { _id: academic._id, email: academic.email },
              { $set: { email: newEmail } }
            );
            if (!wr || wr.matchedCount !== 1) {
              throw new Error("academic email update matched 0 docs");
            }
          } catch (syncErr) {
            // CAS-guarded revert: only restore if User still holds the
            // email THIS request wrote — a concurrent change wins.
            await User.updateOne(
              { _id: user._id, email: newEmail },
              { $set: { email: oldEmailLower } }
            );
            const dup = syncErr && syncErr.code === 11000;
            return res.status(dup ? 409 : 500).json({
              success: false,
              message: dup
                ? "Email is already used by an academic record"
                : "Failed to synchronize email with academic record",
            });
          }
        } else {
          console.warn(
            `[email-sync] profile update: no linked ${user.role} record for user=${user._id} — email changed on User only`
          );
        }
      }
    }

    res.status(200).json({ success: true, message: "Profile updated", data: userResponse(user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update current user's preferences
// @route   PUT /api/settings/preferences
// @access  Private
const updatePreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const allowed = ["theme", "notifications", "emailAlerts", "twoFactorAuth", "sessionTimeout", "dateFormat", "timeFormat"];

    allowed.forEach((key) => {
      if (req.body[key] !== undefined) {
        user.preferences[key] = req.body[key];
      }
    });

    await user.save();
    res.status(200).json({ success: true, message: "Preferences saved", data: user.preferences });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Change current user's password
// @route   PUT /api/settings/password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Current and new password are required" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: "New password must be at least 8 characters" });
    }

    const user = await User.findById(req.user._id);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    // Revoke all prior JWTs and clear any pending forced-change flag.
    user.tokenVersion += 1;
    user.mustChangePassword = false;
    await user.save();

    // Return a fresh JWT — the old token is now revoked (tv bumped).
    const token = jwt.sign(
      { id: user._id, role: user.role, tv: user.tokenVersion },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.status(200).json({
      success: true,
      message: "Password changed successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        mustChangePassword: false,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get system settings (singleton, created with defaults if missing)
// @route   GET /api/settings/system
// @access  Private
const getSystemSettings = async (req, res) => {
  try {
    let settings = await SystemSettings.findOne();
    if (!settings) {
      settings = await SystemSettings.create({});
    }
    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update system settings
// @route   PUT /api/settings/system
// @access  Private (admin)
const updateSystemSettings = async (req, res) => {
  try {
    const allowed = ["institutionName", "institutionCode", "address", "contactEmail", "contactPhone", "academicYear", "timezone", "language"];
    let settings = await SystemSettings.findOne();
    if (!settings) {
      settings = await SystemSettings.create({});
    }

    allowed.forEach((key) => {
      if (req.body[key] !== undefined) {
        settings[key] = req.body[key];
      }
    });

    await settings.save();
    res.status(200).json({ success: true, message: "System settings saved", data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updatePreferences,
  changePassword,
  getSystemSettings,
  updateSystemSettings,
};
