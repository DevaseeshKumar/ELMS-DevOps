const User = require("../models/User");
const { getCache, setCache, delCache, delCacheByPrefix } = require("../utils/cache");
const bcrypt = require("bcryptjs");
const Leave = require("../models/Leave");
const { BCRYPT_SALT_ROUNDS, LEAVE_STATUS } = require("../utils/constants");
const { generateResetToken } = require("../utils/tokenUtils");
const { sendPasswordResetEmail, sendLeaveDecisionEmail } = require("../utils/emailService");
const { recordAuditLog } = require("../utils/auditLogger");

// ✅ HR Registration
const registerHR = async (req, res) => {
  const { username, email, phone, department } = req.body;

  try {
    const existingHR = await User.findOne({ email });
    if (existingHR) {
      return res.status(409).json({ message: "HR already registered with this email" });
    }

    const newHR = new User({
      role: "hr",
      username,
      email,
      phone,
      department,
      isApproved: false
    });

    await newHR.save();

    res.status(201).json({
      message: "HR registered successfully. Awaiting admin approval",
      hrId: newHR._id
    });
  } catch (err) {
    console.error("HR Registration Error:", err);
    res.status(500).json({ message: "Failed to register HR" });
  }
};

// ✅ HR Login
const loginHR = async (req, res) => {
  const { email, password } = req.body;

  try {
    const hr = await User.findOne({ email, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    if (!hr.isApproved) {
      return res.status(403).json({ message: "Your account has not been approved yet" });
    }

    if (!hr.password) {
      return res.status(400).json({ message: "Please set your password first" });
    }

    const isMatch = await bcrypt.compare(password, hr.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid password" });
    }

    // Generate JWT token
    const jwt = require("jsonwebtoken");
    const token = jwt.sign(
      { _id: hr._id, username: hr.username, email: hr.email, role: "hr" },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    // Temporarily set req.session for the audit log recorder to pick it up
    req.session = {
      hr: {
        _id: hr._id,
        username: hr.username,
        email: hr.email
      },
      hrId: hr._id
    };

    const cookieOptions = {
      httpOnly: true,
      maxAge: 15 * 60 * 1000, // 15 minutes
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    };

    res.cookie("token", token, cookieOptions);

    await recordAuditLog(req, {
      eventType: "auth.login",
      action: "HR login",
      outcome: "success",
      statusCode: 200,
      details: {
        loginTarget: "hr"
      }
    });
    req.auditEventHandled = true;

    res.json({ message: "HR login successful", hrId: hr._id });
  } catch (err) {
    console.error("HR Login Error:", err);
    res.status(500).json({ message: "Login failed. Please try again" });
  }
};

// ✅ HR Forgot Password
const forgotPasswordHR = async (req, res) => {
  const { email } = req.body;

  try {
    const hr = await User.findOne({ email, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    const { token, expiry } = generateResetToken();
    hr.resetToken = token;
    hr.resetTokenExpiry = expiry;
    await hr.save();
    await delCache("cache:hrs");
    await delCache("cache:hrs:pending");
    if (req.session?.hrId) {
      await delCache(`cache:hr:${req.session.hrId}`);
    }

    await sendPasswordResetEmail(email, token, "hr");

    res.json({ message: "Password reset email sent to HR" });
  } catch (err) {
    console.error("HR Forgot Password Error:", err);
    res.status(500).json({ message: "Failed to send reset email" });
  }
};

// ✅ HR Reset Password
const resetPasswordHR = async (req, res) => {
  const { token } = req.params;
  const { newPassword } = req.body;

  try {
    const hr = await User.findOne({
      resetToken: token,
      resetTokenExpiry: { $gt: Date.now() },
      role: "hr"
    });

    if (!hr) {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }

    hr.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    hr.resetToken = undefined;
    hr.resetTokenExpiry = undefined;

    await hr.save();

    res.json({ message: "Password reset successfully for HR" });
  } catch (err) {
    console.error("HR Reset Password Error:", err);
    res.status(500).json({ message: "Failed to reset password" });
  }
};

// ✅ HR Logout
const logoutHR = async (req, res) => {
  try {
    const jwt = require("jsonwebtoken");
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
        await User.updateOne(
          { _id: decoded._id },
          { $pull: { refreshTokens: { token: refreshToken } } }
        );
      } catch (err) {
        // Ignore if token is invalid
      }
    }

    recordAuditLog(req, {
      eventType: "auth.logout",
      action: "HR logout",
      outcome: "success",
      statusCode: 200,
      details: {
        logoutTarget: "hr"
      }
    });
    req.auditEventHandled = true;

    const cookieOptions = {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    };

    res.clearCookie("token", cookieOptions);
    res.clearCookie("refreshToken", cookieOptions);
    res.json({ message: "HR logged out" });
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({ message: "Failed to logout" });
  }
};

// ✅ Get HR Profile
const getHRProfile = async (req, res) => {
  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const hrCacheKey = `cache:hr:${req.session.hrId}`;
    const cachedHr = await getCache(hrCacheKey);
    if (cachedHr) return res.json(cachedHr);

    const hr = await User.findOne({ _id: req.session.hrId, role: "hr" }).select("-password");
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    await setCache(hrCacheKey, hr, 300);
    res.json(hr);
  } catch (err) {
    console.error("Get HR profile error:", err);
    res.status(500).json({ message: "Failed to load profile" });
  }
};

// ✅ Update HR Profile
const updateHRProfile = async (req, res) => {
  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const { username, phone, department, email, currentPassword, newPassword } = req.body;

    const hr = await User.findOne({ _id: req.session.hrId, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    // Handle password change
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: "Current password is required to change password" });
      }

      const isMatch = await bcrypt.compare(currentPassword, hr.password);
      if (!isMatch) {
        return res.status(400).json({ message: "Current password incorrect" });
      }

      hr.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    }

    // Check email uniqueness if email is being updated
    if (email) {
      const existingHR = await User.findOne({
        email,
        _id: { $ne: req.session.hrId }
      });

      if (existingHR) {
        return res.status(409).json({ message: "Email already in use by another HR" });
      }

      hr.email = email;
    }

    // Update other fields
    if (username) hr.username = username;
    if (phone) hr.phone = phone;
    if (department) hr.department = department;

    await hr.save();
    await delCache("cache:hrs");
    await delCache("cache:hrs:pending");
    await delCache(`cache:hr:${req.session.hrId}`);
    res.json({ message: "HR profile updated" });
  } catch (err) {
    console.error("Update HR profile error:", err);
    res.status(500).json({ message: "Failed to update profile" });
  }
};

// ✅ Get all leave requests with filters
const getHRLeaveRequests = async (req, res) => {
  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const leavesCacheKey = `cache:leaves:hr:${req.query.status || ""}:${req.query.department || ""}:${req.query.search || ""}`;
    const cachedLeaves = await getCache(leavesCacheKey);
    if (cachedLeaves) return res.json(cachedLeaves);

    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }

    let leaves = await Leave.find(filter)
      .populate("employee", "username email employeeId department")
      .sort({ createdAt: -1 });

    // Filter by department if query parameter is provided
    if (req.query.department) {
      leaves = leaves.filter(
        (leave) => leave.employee?.department === req.query.department
      );
    }

    // Filter by search query (username, email, or employeeId)
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search, "i");
      leaves = leaves.filter(
        (leave) =>
          searchRegex.test(leave.employee?.username) ||
          searchRegex.test(leave.employee?.email) ||
          searchRegex.test(leave.employee?.employeeId)
      );
    }

    await setCache(leavesCacheKey, leaves, 300);
    res.json(leaves);
  } catch (err) {
    console.error("HR Leave Fetch Error:", err);
    res.status(500).json({ message: "Failed to fetch leave requests" });
  }
};

// ✅ Handle HR Leave Decision
const handleHRLeave = async (req, res) => {
  const { leaveId } = req.params;
  const { action, reason } = req.body;

  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const leave = await Leave.findById(leaveId).populate("employee");
    if (!leave) {
      return res.status(404).json({ message: "Leave not found" });
    }

    leave.status = action;

    // Set reviewedBy with HR info
    if (req.session?.hr?.username) {
      leave.reviewedBy = {
        username: req.session.hr.username,
        role: "HR"
      };
    } else {
      leave.reviewedBy = "HR"; // fallback
    }

    leave.reviewedAt = new Date();

    if (action === LEAVE_STATUS.REJECTED && reason) {
      leave.comment = reason;
    }

    await leave.save();
    await delCacheByPrefix("cache:leaves");
    await sendLeaveDecisionEmail(leave, action, reason);

    res.json({ message: `Leave ${action.toLowerCase()} and email sent` });
  } catch (err) {
    console.error("HR Leave Decision Error:", err);
    res.status(500).json({ message: "Failed to process leave request" });
  }
};

// ✅ Get All Employees (HR view)
const hrgetAllEmployees = async (req, res) => {
  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const key = "cache:employees:hr";
    const cached = await getCache(key);
    if (cached) return res.json(cached);

    const employees = await User.find({ role: "employee" });
    await setCache(key, employees, 300);
    res.json(employees);
  } catch (err) {
    console.error("Error fetching employees:", err);
    res.status(500).json({ message: "Failed to fetch employees" });
  }
};

// ✅ Upload HR Profile Picture
const uploadHRProfilePicture = async (req, res) => {
  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const hr = await User.findOne({ _id: req.session.hrId, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    hr.profileImage = `/uploads/profile-pictures/${req.file.filename}`;
    await hr.save();
    await delCache("cache:hrs");
    await delCache("cache:hrs:pending");
    await delCache(`cache:hr:${req.session.hrId}`);

    res.status(200).json({
      message: "Profile picture uploaded successfully",
      image: hr.profileImage
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ message: "Failed to upload profile picture" });
  }
};

// ✅ Remove HR Profile Picture
const removeHRProfilePicture = async (req, res) => {
  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const hr = await User.findOne({ _id: req.session.hrId, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    hr.profileImage = undefined;
    await hr.save();
    await delCache("cache:hrs");
    await delCache("cache:hrs:pending");
    await delCache(`cache:hr:${req.session.hrId}`);

    res.json({ message: "Profile picture removed" });
  } catch (err) {
    console.error("Remove HR profile picture error:", err);
    res.status(500).json({ message: "Failed to remove profile picture" });
  }
};

module.exports = {
  registerHR,
  loginHR,
  forgotPasswordHR,
  resetPasswordHR,
  logoutHR,
  getHRProfile,
  updateHRProfile,
  getHRLeaveRequests,
  handleHRLeave,
  hrgetAllEmployees,
  uploadHRProfilePicture,
  removeHRProfilePicture
};
