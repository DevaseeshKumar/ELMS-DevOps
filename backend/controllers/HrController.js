const User = require("../models/User");
const { getCache, setCache, delCache, delCacheByPrefix } = require("../utils/cache");
const bcrypt = require("bcryptjs");
const Leave = require("../models/Leave");
const { BCRYPT_SALT_ROUNDS, LEAVE_STATUS } = require("../utils/constants");
const { generateResetToken } = require("../utils/tokenUtils");
const { sendPasswordResetEmail, sendLeaveDecisionEmail } = require("../utils/emailService");
const { LEAVE_TYPE_TO_CATEGORY, getWorkingDays, availableDays, getOrCreateBalance, getPolicy } = require("../services/leaveBalanceService");
const { recordAuditLog } = require("../utils/auditLogger");
const { withTransaction } = require("../utils/transaction");
const { reviewCancellation } = require("../services/cancellationService");
const { lockEmployeeLeave, reconcileCarryForward } = require("../services/carryForwardService");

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
    if (cachedLeaves && !req.query.page) return res.json(cachedLeaves);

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
      const searchRegex = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      leaves = leaves.filter(
        (leave) =>
          searchRegex.test(leave.employee?.username) ||
          searchRegex.test(leave.employee?.email) ||
          searchRegex.test(leave.employee?.employeeId)
      );
    }

    const order = { Pending: 0, Approved: 1, Rejected: 2, Cancelled: 3 };
    leaves.sort((a, b) => (order[a.status] ?? 4) - (order[b.status] ?? 4) || new Date(b.appliedAt || b.createdAt || 0) - new Date(a.appliedAt || a.createdAt || 0) || String(b._id).localeCompare(String(a._id)));
    const page = Number(req.query.page);
    if (page) {
      if (!Number.isInteger(page) || page < 1) return res.status(400).json({ message: "Page must be a positive integer" });
      const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
      const total = leaves.length;
      return res.json({ data: leaves.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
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
    if (leave.status !== LEAVE_STATUS.PENDING) {
      return res.status(409).json({ message: "Only pending leave requests can be decided" });
    }
    const policy = await getPolicy(leave.balanceYear || leave.startDate.getUTCFullYear());
    if (policy.approvalMode === "admin") return res.status(403).json({ message: "This leave policy requires admin approval" });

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

    const category = LEAVE_TYPE_TO_CATEGORY[leave.leaveType];
    const balance = await getOrCreateBalance(leave.employee._id, leave.balanceYear || leave.startDate.getUTCFullYear());
    const days = leave.workingDays || await getWorkingDays(leave.startDate, leave.endDate);
    await withTransaction(async (session) => {
      const options = session ? { session } : undefined;
      await lockEmployeeLeave(leave.employee._id, session);
      await reconcileCarryForward(leave.employee._id, session);
      const freshLeave = await Leave.findById(leaveId).session(session);
      const freshBalance = await require("../models/LeaveBalance").findById(balance._id).session(session);
      if (!freshLeave || freshLeave.status !== LEAVE_STATUS.PENDING) { const error = new Error("Only pending leave requests can be decided"); error.status = 409; throw error; }
      if (action === LEAVE_STATUS.APPROVED && availableDays(freshBalance[category]) < days) { const error = new Error("Insufficient leave balance for approval"); error.status = 409; throw error; }
      freshLeave.status = action; freshLeave.reviewedBy = leave.reviewedBy; freshLeave.reviewedAt = leave.reviewedAt; freshLeave.comment = leave.comment;
      freshBalance[category].pending = Math.max(0, freshBalance[category].pending - days);
      if (action === LEAVE_STATUS.APPROVED) freshBalance[category].used += days;
      await freshLeave.save(options);
      await freshBalance.save(options);
      await reconcileCarryForward(leave.employee._id, session);
      await require("../models/EmailJob").create([{ to: leave.employee.email, subject: `Leave Request ${action}`, text: `Hi ${leave.employee.username},\n\nYour ${leave.leaveType} request from ${leave.startDate.toDateString()} to ${leave.endDate.toDateString()} was ${action.toLowerCase()}.${reason ? `\n\nComment: ${reason}` : ""}\n\nReviewed by: ${req.session.hr?.username || "HR"}` }], options);
      await recordAuditLog(req, { eventType: "leave.decision", action: `${action} leave request ${leave._id}`, outcome: "success", statusCode: 200, details: { leaveId: leave._id, employeeId: leave.employee._id, action } }, { session, strict: true });
    });
    await delCacheByPrefix("cache:leaves");
    req.auditEventHandled = true;
    try { await require("../models/Notification").create({ recipient: leave.employee._id, title: `Leave Request ${action}`, message: `Your leave request was ${action.toLowerCase()}.` }); } catch (err) { console.error("Leave notification failed:", err); }

    res.json({ message: `Leave ${action.toLowerCase()} successfully` });
  } catch (err) {
    console.error("HR Leave Decision Error:", err);
    res.status(err.status || 500).json({ message: err.status ? err.message : "Failed to process leave request" });
  }
};

// ✅ Get All Employees (HR view)
const hrgetAllEmployees = async (req, res) => {
  try {
    if (!req.session?.hrId) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const employees = await User.find({ role: "employee" }).select("username email employeeId department phone gender profileImage joiningDate role");
    res.json(employees);
  } catch (err) {
    console.error("Error fetching employees:", err);
    res.status(500).json({ message: "Failed to fetch employees" });
  }
};

const getHREmployeeLeaveDetails = async (req, res) => {
  try {
    if (!req.session?.hrId) return res.status(401).json({ message: "Not logged in" });
    const employee = await User.findOne({ _id: req.params.id, role: "employee" }).select("username email employeeId department phone gender profileImage joiningDate role");
    if (!employee) return res.status(404).json({ message: "Employee not found" });
    const year = Number(req.query.year) || new Date().getFullYear();
    const balance = await getOrCreateBalance(employee._id, year);
    const categories = ["earned", "sick", "casual"].reduce((result, category) => {
      result[category] = { ...balance[category].toObject(), available: availableDays(balance[category]) };
      return result;
    }, {});
    const leaveHistory = await Leave.find({
      employee: employee._id,
      status: { $in: [LEAVE_STATUS.APPROVED, LEAVE_STATUS.REJECTED] },
    }).select("leaveType status startDate endDate reason comment workingDays appliedAt reviewedAt reviewedBy").sort({ appliedAt: -1, createdAt: -1 });
    res.json({ employee, year, categories, leaveHistory });
  } catch (err) {
    console.error("Get HR employee leave details error:", err);
    res.status(500).json({ message: "Failed to fetch employee leave details" });
  }
};

const reviewHRLeaveCancellation = async (req, res) => {
  try {
    if (!req.session?.hrId) return res.status(401).json({ message: "Not logged in" });
    const { action, comment } = req.body;
    if (!["Approved", "Rejected"].includes(action)) return res.status(400).json({ message: "Action must be Approved or Rejected" });
    await reviewCancellation(req.params.leaveId, action, comment, { username: req.session.hr?.username || "HR", role: "HR" }, (session) => recordAuditLog(req, { eventType: "leave.cancellation_decision", action: `${action} leave cancellation`, outcome: "success", statusCode: 200, details: { leaveId: req.params.leaveId, decision: action } }, { session, strict: true }));
    await delCacheByPrefix("cache:leaves");
    req.auditEventHandled = true;
    res.json({ message: `Cancellation ${action.toLowerCase()}` });
  } catch (err) { res.status(err.status || 500).json({ message: err.status ? err.message : "Failed to review cancellation" }); }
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
  getHREmployeeLeaveDetails,
  reviewHRLeaveCancellation,
  uploadHRProfilePicture,
  removeHRProfilePicture
};
