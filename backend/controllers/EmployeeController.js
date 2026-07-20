const User = require("../models/User");
const { getCache, setCache, delCache, delCacheByPrefix } = require("../utils/cache");
const Leave = require("../models/Leave");
const bcrypt = require("bcryptjs");
const { BCRYPT_SALT_ROUNDS, LEAVE_STATUS } = require("../utils/constants");
const { generateResetToken } = require("../utils/tokenUtils");
const { sendPasswordResetEmail } = require("../utils/emailService");
const { recordAuditLog } = require("../utils/auditLogger");

// ✅ Employee Login
const loginEmployee = async (req, res) => {
  const { email, password } = req.body;

  try {
    const employee = await User.findOne({ email, role: "employee" });
    if (!employee || !employee.password) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, employee.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Generate JWT token
    const jwt = require("jsonwebtoken");
    const token = jwt.sign(
      {
        _id: employee._id,
        employeeId: employee.employeeId,
        username: employee.username,
        email: employee.email,
        role: "employee"
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    // Temporarily set req.session for the audit log recorder to pick it up
    req.session = {
      user: {
        _id: employee._id,
        employeeId: employee.employeeId,
        username: employee.username,
        email: employee.email
      }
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
      action: "Employee login",
      outcome: "success",
      statusCode: 200,
      details: {
        loginTarget: "employee"
      }
    });
    req.auditEventHandled = true;

    res.status(200).json({
      message: "Login successful",
      employeeId: employee.employeeId
    });
  } catch (err) {
    console.error("Employee login error:", err);
    res.status(500).json({ message: "Login failed. Please try again" });
  }
};

// ✅ Forgot Password
const forgotPasswordEmployee = async (req, res) => {
  const { email } = req.body;

  try {
    const employee = await User.findOne({ email, role: "employee" });
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const { token, expiry } = generateResetToken();
    employee.resetToken = token;
    employee.resetTokenExpiry = expiry;
    await employee.save();
    await delCache("cache:employees");
    await delCacheByPrefix("cache:employees:hr");
    if (req.session?.user?._id) {
      await delCache(`cache:employee:${req.session.user._id}`);
    }

    await sendPasswordResetEmail(email, token, "employee");

    res.json({ message: "Reset link sent to employee's email" });
  } catch (err) {
    console.error("Employee forgot password error:", err);
    res.status(500).json({ message: "Failed to send reset email" });
  }
};

// ✅ Reset Password
const resetPasswordEmployee = async (req, res) => {
  const { token } = req.params;
  const { newPassword } = req.body;

  try {
    const employee = await User.findOne({
      resetToken: token,
      resetTokenExpiry: { $gt: Date.now() },
      role: "employee"
    });

    if (!employee) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    employee.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    employee.resetToken = undefined;
    employee.resetTokenExpiry = undefined;
    await employee.save();

    res.json({ message: "Password reset successful" });
  } catch (err) {
    console.error("Employee reset password error:", err);
    res.status(500).json({ message: "Failed to reset password" });
  }
};

// ✅ Apply for Leave
const applyLeave = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Session expired. Please login again" });
    }

    const { startDate, endDate, reason, leaveType, latitude, longitude } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate);

    const forwarded = req.headers['x-forwarded-for'];
    const ipAddress = forwarded ? forwarded.split(',')[0] : req.socket.remoteAddress;

    const leave = new Leave({
      employee: req.session.user._id,
      startDate: start,
      endDate: end,
      reason,
      leaveType,
      status: LEAVE_STATUS.PENDING,
      latitude: latitude || null,
      longitude: longitude || null,
      ipAddress: ipAddress || null
    });

    await leave.save();
    await delCacheByPrefix("cache:leaves");

    try {
      const staff = await User.find({ role: { $in: ["admin", "hr"] } });
      const Notification = require("../models/Notification");
      for (const person of staff) {
        const notification = new Notification({
          recipient: person._id,
          title: "New Leave Application",
          message: `${req.session.user.username} has applied for a leave starting ${start.toLocaleDateString()}.`
        });
        await notification.save();
      }
    } catch (notifErr) {
      console.error("Failed to trigger leave notification:", notifErr);
    }

    res.status(201).json({ message: "Leave applied successfully" });
  } catch (err) {
    console.error("Apply Leave Error:", err);
    res.status(500).json({ message: "Failed to apply for leave" });
  }
};

// ✅ Get Logged In Employee Info
const getLoggedInEmployee = async (req, res) => {
  try {
    if (!req.session?.user) {
      return res.status(401).json({ message: "Not logged in" });
    }

    res.json({
      employeeId: req.session.user.employeeId,
      username: req.session.user.username,
      email: req.session.user.email
    });
  } catch (err) {
    console.error("Get logged in employee error:", err);
    res.status(500).json({ message: "Failed to get employee info" });
  }
};

// ✅ Get My Leaves
const getMyLeaves = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const key = `cache:leaves:employee:${req.session.user._id}`;
    const cached = await getCache(key);
    if (cached) return res.json(cached);

    const leaves = await Leave.find({ employee: req.session.user._id }).sort({ createdAt: -1 });
    await setCache(key, leaves, 300);
    res.json(leaves);
  } catch (err) {
    console.error("Error fetching employee leaves:", err);
    res.status(500).json({ message: "Failed to fetch leaves" });
  }
};

// ✅ Get My Profile
const getMyProfile = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const key = `cache:employee:${req.session.user._id}`;
    const cached = await getCache(key);
    if (cached) return res.json(cached);

    const employee = await User.findOne({ _id: req.session.user._id, role: "employee" }).select("-password -resetToken -resetTokenExpiry");
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    await setCache(key, employee, 300);
    res.json(employee);
  } catch (err) {
    console.error("Get Profile Error:", err);
    res.status(500).json({ message: "Failed to load profile" });
  }
};

// ✅ Update My Profile
const updateMyProfile = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const { username, phone, department, email, currentPassword, newPassword } = req.body;

    const employee = await User.findOne({ _id: req.session.user._id, role: "employee" });
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // Handle password change
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: "Current password is required to change password" });
      }

      const isMatch = await bcrypt.compare(currentPassword, employee.password);
      if (!isMatch) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      employee.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);

      await employee.save();
      return res.json({ message: "Password changed successfully. Please login again" });
    }

    // Check email uniqueness if email is being updated
    if (email) {
      const existingEmployee = await User.findOne({
        email,
        _id: { $ne: req.session.user._id }
      });

      if (existingEmployee) {
        return res.status(409).json({ message: "Email already in use by another employee" });
      }

      employee.email = email;
    }

    // Update other profile fields
    if (username) employee.username = username;
    if (phone) employee.phone = phone;
    if (department) employee.department = department;

    await employee.save();
    await delCache("cache:employees");
    await delCacheByPrefix("cache:employees:hr");
    await delCache(`cache:employee:${req.session.user._id}`);

    res.json({ message: "Profile updated successfully" });
  } catch (err) {
    console.error("Employee Profile Update Error:", err);
    res.status(500).json({ message: "Failed to update profile" });
  }
};

// ✅ Upload Employee Profile Picture
const uploadEmployeeProfilePicture = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const employee = await User.findOne({ _id: req.session.user._id, role: "employee" });
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    employee.profileImage = `/uploads/profile-pictures/${req.file.filename}`;
    await employee.save();
    await delCache("cache:employees");
    await delCacheByPrefix("cache:employees:hr");
    await delCache(`cache:employee:${req.session.user._id}`);

    res.status(200).json({
      message: "Profile picture uploaded successfully",
      image: employee.profileImage
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ message: "Failed to upload profile picture" });
  }
};

// ✅ Remove Employee Profile Picture
const removeEmployeeProfilePicture = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const employee = await User.findOne({ _id: req.session.user._id, role: "employee" });
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    employee.profileImage = undefined;
    await employee.save();
    await delCache("cache:employees");
    await delCacheByPrefix("cache:employees:hr");
    await delCache(`cache:employee:${req.session.user._id}`);

    res.json({ message: "Profile picture removed" });
  } catch (err) {
    console.error("Remove profile picture error:", err);
    res.status(500).json({ message: "Failed to remove profile picture" });
  }
};

module.exports = {
  loginEmployee,
  forgotPasswordEmployee,
  resetPasswordEmployee,
  applyLeave,
  getLoggedInEmployee,
  getMyLeaves,
  getMyProfile,
  updateMyProfile,
  uploadEmployeeProfilePicture,
  removeEmployeeProfilePicture
};
