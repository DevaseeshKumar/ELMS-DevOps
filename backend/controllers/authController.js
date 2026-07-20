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

    // Generate Access & Refresh JWT tokens
    const tokenPayload = {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role
    };

    if (user.role === "employee") {
      tokenPayload.employeeId = user.employeeId;
    }

    const token = jwt.sign(
      tokenPayload,
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    const refreshToken = jwt.sign(
      { _id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // Save refresh token to user record in MongoDB (filter out expired ones)
    const now = new Date();
    user.refreshTokens = (user.refreshTokens || []).filter(t => t.expiresAt > now);
    user.refreshTokens.push({
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    });
    await user.save();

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

    const refreshCookieOptions = {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    };

    res.cookie("token", token, cookieOptions);
    res.cookie("refreshToken", refreshToken, refreshCookieOptions);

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

const refreshAccessToken = async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({ message: "Refresh token not found. Please login again." });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    
    const user = await User.findOne({ 
      _id: decoded._id,
      "refreshTokens.token": refreshToken,
      "refreshTokens.expiresAt": { $gt: new Date() }
    });

    if (!user) {
      const clearOptions = {
        httpOnly: true,
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        secure: process.env.NODE_ENV === "production",
      };
      res.clearCookie("token", clearOptions);
      res.clearCookie("refreshToken", clearOptions);
      return res.status(401).json({ message: "Session expired. Please login again." });
    }

    const tokenPayload = {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role
    };

    if (user.role === "employee") {
      tokenPayload.employeeId = user.employeeId;
    }

    const newAccessToken = jwt.sign(
      tokenPayload,
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    const cookieOptions = {
      httpOnly: true,
      maxAge: 15 * 60 * 1000, // 15 minutes
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    };

    res.cookie("token", newAccessToken, cookieOptions);
    return res.json({ success: true, message: "Token refreshed successfully" });

  } catch (err) {
    const clearOptions = {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    };
    res.clearCookie("token", clearOptions);
    res.clearCookie("refreshToken", clearOptions);
    return res.status(401).json({ message: "Session expired. Please login again." });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password -refreshTokens");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (err) {
    console.error("getMe error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { loginUser, forgotPassword, resetPassword, refreshAccessToken, getMe };
