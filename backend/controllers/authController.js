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

module.exports = { loginUser };
