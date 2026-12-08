const crypto = require("crypto");
const User = require("../models/User");
const PasswordResetToken = require("../models/PasswordResetToken");
const { sendPasswordResetEmail, getFrontendUrl } = require("../services/mailer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

// Same strength rules enforced on the frontend reset form.
const PASSWORD_RULES = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const hashResetToken = (rawToken) =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

// Register User
const registerUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Check required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    // Only an authenticated admin may create non-student accounts
    const requestedRole = role || "student";
    const isAdmin = req.user && req.user.role === "admin";
    if (requestedRole !== "student" && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Only an admin can register faculty or admin accounts",
      });
    }

    // Check existing user
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "User already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: requestedRole,
    });

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Registration failed",
      error: error.message,
    });
  }
};

// Login User
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Find user
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Check active status
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "User account is inactive",
      });
    }

    // Compare password
    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Generate JWT — `tv` snapshots tokenVersion so password changes,
    // admin resets, and isActive transitions revoke this token.
    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
        tv: user.tokenVersion,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        mustChangePassword: !!user.mustChangePassword,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Login failed",
      error: error.message,
    });
  }
};

// Get current logged-in user
const getMe = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch user",
      error: error.message,
    });
  }
};

// Logout (JWT is stateless – client discards the token)
const logout = async (req, res) => {
  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

// Forced/first-login password change.
// Verifies the current (temporary) password, sets the new one, clears
// mustChangePassword, bumps tokenVersion (revoking every prior JWT),
// and returns a FRESH JWT so the session continues immediately.
// This is the ONLY endpoint besides login that returns a token.
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current and new password are required",
      });
    }
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({ success: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.mustChangePassword = false;
    user.tokenVersion += 1;
    await user.save();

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
    res.status(500).json({
      success: false,
      message: "Password change failed",
      error: error.message,
    });
  }
};

// Forgot password — always returns the same generic response so the
// endpoint cannot be used to enumerate registered emails.
const forgotPassword = async (req, res) => {
  const genericResponse = {
    success: true,
    message: "If this email exists, a reset link has been sent.",
  };

  try {
    const email = (req.body.email || "").toLowerCase().trim();
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      console.log(`[auth] forgot-password: no account for submitted email`);
    } else if (!user.isActive) {
      console.log(`[auth] forgot-password: account inactive for ${user.email}`);
    }

    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashResetToken(rawToken);

      // Invalidate any older unused tokens for this user (single active link).
      await PasswordResetToken.updateMany(
        { user: user._id, usedAt: null },
        { $set: { usedAt: new Date() } }
      );

      await PasswordResetToken.create({
        user: user._id,
        tokenHash,
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      });
      console.log(`[auth] forgot-password: reset token issued for ${user.email}`);

      const resetUrl = `${getFrontendUrl()}/reset-password?token=${rawToken}`;

      try {
        await sendPasswordResetEmail({
          to: user.email,
          userName: user.name,
          resetUrl,
        });
      } catch (mailError) {
        // Never leak delivery failures to the client; log server-side only.
        console.error("Password reset email failed:", mailError.message);
      }
    }

    return res.status(200).json(genericResponse);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Could not process the request",
      error: error.message,
    });
  }
};

// Reset password — consumes a single-use token, updates the password with
// the same bcrypt algorithm as login, and bumps tokenVersion so all
// existing sessions/refresh tokens issued before the reset are revoked.
const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || typeof token !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset link",
      });
    }
    if (typeof newPassword !== "string" || !PASSWORD_RULES.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, a number and a special character",
      });
    }

    const tokenHash = hashResetToken(token);
    const resetToken = await PasswordResetToken.findOne({
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!resetToken) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset link",
      });
    }

    const user = await User.findById(resetToken.user);
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset link",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.mustChangePassword = false;
    user.tokenVersion += 1;
    await user.save();

    // Single use: mark this token consumed and invalidate any other
    // outstanding tokens for the same user.
    resetToken.usedAt = new Date();
    await resetToken.save();
    await PasswordResetToken.updateMany(
      { user: user._id, usedAt: null },
      { $set: { usedAt: new Date() } }
    );

    res.status(200).json({
      success: true,
      message: "Password reset successful. Please sign in.",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Password reset failed",
      error: error.message,
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getMe,
  logout,
  changePassword,
  forgotPassword,
  resetPassword,
};