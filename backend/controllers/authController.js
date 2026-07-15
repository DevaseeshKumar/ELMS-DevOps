const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { recordAuditLog } = require("../utils/auditLogger");

const loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.role === "hr" && !user.isApproved) {
      return res.status(403).json({ message: "Your account has not been approved yet" });
    }

    if (!user.password) {
      return res.status(400).json({ message: "Please set your password first" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Generate JWT token
    const tokenPayload = {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role
    };

    if (user.role === "employee") {
      tokenPayload.employeeId = user.employeeId;
    }

    // JWT_SECRET is enforced on server start, so we can use it safely
    const token = jwt.sign(
      tokenPayload,
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    // Set session contexts for audit logging middleware to trace
    if (user.role === "admin") {
      req.session = { admin: tokenPayload };
    } else if (user.role === "hr") {
      req.session = { hr: tokenPayload, hrId: user._id };
    } else if (user.role === "employee") {
      req.session = { user: tokenPayload };
    }

    const cookieOptions = {
      httpOnly: true,
      maxAge: 15 * 60 * 1000, // 15 minutes
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    };

    res.cookie("token", token, cookieOptions);

    await recordAuditLog(req, {
      eventType: "auth.login",
      action: `${user.role.charAt(0).toUpperCase() + user.role.slice(1)} login`,
      outcome: "success",
      statusCode: 200,
      details: {
        loginTarget: user.role
      }
    });
    req.auditEventHandled = true;

    res.status(200).json({
      message: "Login successful",
      role: user.role,
      employeeId: user.employeeId || null
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Login failed. Please try again" });
  }
};

const { generateResetToken } = require("../utils/tokenUtils");
const { sendPasswordResetEmail } = require("../utils/emailService");

const forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User with this email not found" });
    }

    const { token, expiry } = generateResetToken();
    user.resetToken = token;
    user.resetTokenExpiry = expiry;
    await user.save();

    await sendPasswordResetEmail(email, token, user.role);

    res.json({ message: "Password reset link sent to your email" });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ message: "Failed to send reset email" });
  }
};

const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { newPassword } = req.body;
  try {
    if (!newPassword) {
      return res.status(400).json({ message: "New password is required" });
    }
    const user = await User.findOne({
      resetToken: token,
      resetTokenExpiry: { $gt: Date.now() }
    });
    if (!user) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();

    res.json({ message: "Password reset successful" });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ message: "Password reset failed" });
  }
};

module.exports = { loginUser, forgotPassword, resetPassword };
