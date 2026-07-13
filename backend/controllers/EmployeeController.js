const Employee = require("../models/Employee");
const Leave = require("../models/Leave");
const bcrypt = require("bcryptjs");
const { BCRYPT_SALT_ROUNDS, LEAVE_STATUS } = require("../utils/constants");
const { generateResetToken } = require("../utils/tokenUtils");
const { sendPasswordResetEmail } = require("../utils/emailService");
const { isValidEmail } = require("../middleware/validation");
const { recordAuditLog } = require("../utils/auditLogger");

// ✅ Employee Login
const loginEmployee = async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const employee = await Employee.findOne({ email });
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
      process.env.JWT_SECRET || "elms-jwt-secret-key-12345",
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
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const employee = await Employee.findOne({ email });
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const { token, expiry } = generateResetToken();
    employee.resetToken = token;
    employee.resetTokenExpiry = expiry;
    await employee.save();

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
    if (!newPassword) {
      return res.status(400).json({ message: "New password is required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const employee = await Employee.findOne({
      resetToken: token,
      resetTokenExpiry: { $gt: Date.now() }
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
    // ✅ Proper session null check
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Session expired. Please login again" });
    }

    const { startDate, endDate, reason, leaveType, latitude, longitude } = req.body;

    if (!startDate || !endDate || !reason || !leaveType) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // ✅ Validate date range
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: "Invalid date format" });
    }

    if (end < start) {
      return res.status(400).json({ message: "End date must be on or after start date" });
    }

    // ✅ Get IP address from request headers or socket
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
    res.status(201).json({ message: "Leave applied successfully" });
  } catch (err) {
    console.error("Apply Leave Error:", err);
    res.status(500).json({ message: "Failed to apply for leave" });
  }
};

// ✅ Get Logged In Employee Info
const getLoggedInEmployee = async (req, res) => {
  try {
    // ✅ Proper session null check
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
    // ✅ Proper session null check
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const leaves = await Leave.find({ employee: req.session.user._id }).sort({ createdAt: -1 });
    res.json(leaves);
  } catch (err) {
    console.error("Error fetching employee leaves:", err);
    res.status(500).json({ message: "Failed to fetch leaves" });
  }
};

// ✅ Get My Profile
const getMyProfile = async (req, res) => {
  try {
    // ✅ Proper session null check
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const employee = await Employee.findById(req.session.user._id).select("-password -resetToken -resetTokenExpiry");
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.json(employee);
  } catch (err) {
    console.error("Get Profile Error:", err);
    res.status(500).json({ message: "Failed to load profile" });
  }
};

// ✅ Update My Profile
const updateMyProfile = async (req, res) => {
  try {
    // ✅ Proper session null check
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const { username, phone, department, designation, email, currentPassword, newPassword } = req.body;

    const employee = await Employee.findById(req.session.user._id);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // ✅ Handle password change
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: "Current password is required to change password" });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters" });
      }

      const isMatch = await bcrypt.compare(currentPassword, employee.password);
      if (!isMatch) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      employee.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);

      // Force logout after password change
      await employee.save();
      req.session.destroy(err => {
        if (err) {
          console.error("Session destroy error:", err);
        }
      });

      return res.json({ message: "Password changed successfully. Please login again" });
    }

    // ✅ Validate that at least one field is provided
    if (!username && !phone && !department && !designation && !email) {
      return res.status(400).json({ message: "At least one field is required to update" });
    }

    // ✅ Check email uniqueness if email is being updated
    if (email) {
      if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Invalid email format" });
      }

      const existingEmployee = await Employee.findOne({
        email,
        _id: { $ne: req.session.user._id }
      });

      if (existingEmployee) {
        return res.status(409).json({ message: "Email already in use by another employee" });
      }

      employee.email = email;
    }

    // ✅ Update other profile fields
    if (username) employee.username = username;
    if (phone) employee.phone = phone;
    if (department) employee.department = department;
    if (designation) employee.designation = designation;

    await employee.save();

    res.json({ message: "Profile updated successfully" });
  } catch (err) {
    console.error("Employee Profile Update Error:", err);
    res.status(500).json({ message: "Failed to update profile" });
  }
};

// ✅ Upload Employee Profile Picture
const uploadEmployeeProfilePicture = async (req, res) => {
  try {
    // ✅ Proper session null check
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const employee = await Employee.findById(req.session.user._id);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    employee.profileImage = `/uploads/profile-pictures/${req.file.filename}`;
    await employee.save();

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
    // ✅ Proper session null check
    if (!req.session?.user?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const employee = await Employee.findById(req.session.user._id);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    employee.profileImage = undefined;
    await employee.save();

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
