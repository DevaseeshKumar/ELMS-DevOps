const User = require("../models/User");
const { getCache, setCache, delCache, delCacheByPrefix } = require("../utils/cache");
const Leave = require("../models/Leave");
const bcrypt = require("bcryptjs");
const { BCRYPT_SALT_ROUNDS, LEAVE_STATUS } = require("../utils/constants");
const { generateResetToken } = require("../utils/tokenUtils");
const {
  sendAdminWelcomeEmail,
  sendPasswordResetEmail,
  sendHRApprovalEmail,
  sendHRRejectionEmail,
  sendEmployeeWelcomeEmail,
  sendLeaveDecisionEmail
} = require("../utils/emailService");
const { isValidEmail } = require("../middleware/validation");
const { recordAuditLog } = require("../utils/auditLogger");
const { LEAVE_TYPE_TO_CATEGORY, availableDays, getWorkingDays, getOrCreateBalance, getPolicy } = require("../services/leaveBalanceService");
const LeavePolicy = require("../models/LeavePolicy");
const Holiday = require("../models/Holiday");
const { withTransaction } = require("../utils/transaction");
const { reviewCancellation } = require("../services/cancellationService");
const { lockEmployeeLeave, reconcileCarryForward } = require("../services/carryForwardService");

const deleteLeavesAtomically = async (leaves, req, eventType, details) => {
  const LeaveBalance = require("../models/LeaveBalance");
  const daysById = new Map();
  for (const leave of leaves) {
    await getOrCreateBalance(leave.employee, leave.balanceYear || leave.startDate.getUTCFullYear());
    daysById.set(String(leave._id), leave.workingDays || await getWorkingDays(leave.startDate, leave.endDate));
  }
  return withTransaction(async (session) => {
    const options = session ? { session } : undefined;
    const current = await Leave.find({ _id: { $in: leaves.map((leave) => leave._id) } }).session(session);
    const employeeIds = [...new Set(current.map((leave) => String(leave.employee)))].sort();
    for (const employeeId of employeeIds) { await lockEmployeeLeave(employeeId, session); await reconcileCarryForward(employeeId, session); }
    for (const leave of current) {
      const category = LEAVE_TYPE_TO_CATEGORY[leave.leaveType];
      const field = leave.status === LEAVE_STATUS.APPROVED ? "used" : leave.status === LEAVE_STATUS.PENDING ? "pending" : null;
      if (category && field) {
        const balance = await LeaveBalance.findOne({ employee: leave.employee, year: leave.balanceYear || leave.startDate.getUTCFullYear() }).session(session);
        if (!balance) throw new Error("Leave balance not found");
        balance[category][field] = Math.max(0, balance[category][field] - daysById.get(String(leave._id)));
        await balance.save(options);
      }
      await leave.deleteOne(options);
    }
    for (const employeeId of employeeIds) await reconcileCarryForward(employeeId, session);
    await recordAuditLog(req, { eventType, action: "Deleted leave request(s)", outcome: "success", statusCode: 200, details: { ...details, deletedCount: current.length } }, { session, strict: true });
    return current.length;
  });
};

// ✅ Create Admin
const createAdmin = async (req, res) => {
  const { username, email, password } = req.body;

  try {
    const existingAdmin = await User.findOne({ email });
    if (existingAdmin) {
      return res.status(409).json({ message: "Admin already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const newAdmin = new User({ role: "admin", username, email, password: hashedPassword });
    await newAdmin.save();

    await sendAdminWelcomeEmail(email, username);

    res.status(201).json({ message: "Admin created and email sent", adminId: newAdmin._id });
  } catch (err) {
    console.error("Create Admin Error:", err);
    res.status(500).json({ message: "Failed to create admin" });
  }
};

// ✅ Admin Login
const loginAdmin = async (req, res) => {
  const { email, password } = req.body;

  try {
    const admin = await User.findOne({ email, role: "admin" });
    if (!admin) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Generate JWT token
    const jwt = require("jsonwebtoken");
    const token = jwt.sign(
      { _id: admin._id, username: admin.username, email: admin.email, role: "admin" },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    // Temporarily set req.session for the audit log recorder to pick it up
    req.session = {
      admin: {
        _id: admin._id,
        username: admin.username,
        email: admin.email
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
      action: "Admin login",
      outcome: "success",
      statusCode: 200,
      details: {
        loginTarget: "admin"
      }
    });
    req.auditEventHandled = true;

    res.json({ message: "Login successful" });
  } catch (err) {
    console.error("Admin login error:", err);
    res.status(500).json({ message: "Login failed. Please try again" });
  }
};

// ✅ Forgot Password
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const admin = await User.findOne({ email, role: "admin" });
    if (!admin) {
      return res.status(404).json({ message: "Admin not found" });
    }

    const { token, expiry } = generateResetToken();
    admin.resetToken = token;
    admin.resetTokenExpiry = expiry;
    await admin.save();

    await sendPasswordResetEmail(email, token, "admin");

    res.json({ message: "Reset email sent" });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ message: "Failed to send reset email" });
  }
};

// ✅ Reset Password
const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { newPassword } = req.body;

  try {
    const admin = await User.findOne({
      resetToken: token,
      resetTokenExpiry: { $gt: Date.now() },
      role: "admin"
    });

    if (!admin) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    admin.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    admin.resetToken = undefined;
    admin.resetTokenExpiry = undefined;
    await admin.save();

    res.json({ message: "Password reset successful" });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ message: "Failed to reset password" });
  }
};

// ✅ Get Pending HRs
const getPendingHRs = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const cacheKey = "cache:hrs:pending";
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const hrs = await User.find({ role: "hr", isApproved: false });
    await setCache(cacheKey, hrs, 300);
    res.json(hrs);
  } catch (err) {
    console.error("Fetch pending HRs error:", err);
    res.status(500).json({ message: "Failed to fetch pending HRs" });
  }
};

// ✅ Update HR Approval
const updateHRApproval = async (req, res) => {
  const { id } = req.params;
  const { approve } = req.body;

  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const hr = await User.findOne({ _id: id, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    if (approve) {
      hr.isApproved = true;

      const { token, expiry } = generateResetToken();
      hr.resetToken = token;
      hr.resetTokenExpiry = expiry;

      await hr.save();
      try {
        await sendHRApprovalEmail(hr.email, hr.username, token);
      } catch (mailErr) {
        console.error("Failed to send HR approval email:", mailErr);
      }
    } else {
      try {
        await sendHRRejectionEmail(hr.email, hr.username);
      } catch (mailErr) {
        console.error("Failed to send HR rejection email:", mailErr);
      }
      await User.deleteOne({ _id: id, role: "hr" });
    }

    await delCache("cache:hrs");
    await delCache("cache:hrs:pending");
    await delCache(`cache:hr:${id}`);
    res.json({
      message: `HR ${approve ? "approved successfully" : "rejected and removed"}`
    });
  } catch (err) {
    console.error("Update HR status error:", err);
    res.status(500).json({ message: "Failed to update HR status" });
  }
};

// ✅ Add employee and send set-password email
const addEmployee = async (req, res) => {
  const { username, employeeId, email, phone, gender, department, joiningDate } = req.body;

  if (joiningDate && Number.isNaN(new Date(joiningDate).getTime())) return res.status(400).json({ message: "Invalid joining date" });

  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: "Employee already exists with this email" });
    }

    const { token, expiry } = generateResetToken();

    const newEmp = new User({
      role: "employee",
      username,
      employeeId,
      email,
      phone,
      gender,
      department,
      joiningDate: joiningDate || null,
      resetToken: token,
      resetTokenExpiry: expiry
    });

    await newEmp.save();
    await delCache("cache:employees");
    await delCacheByPrefix("cache:employees:hr");
    
    try {
      await sendEmployeeWelcomeEmail(email, username, token);
      res.status(201).json({ message: "Employee added and email sent" });
    } catch (mailErr) {
      console.error("Failed to send employee welcome email:", mailErr);
      res.status(201).json({ message: "Employee added successfully, but setup email failed to send." });
    }
  } catch (err) {
    console.error("Add Employee Error:", err);
    res.status(500).json({ message: "Failed to add employee" });
  }
};

// ✅ Handle Leave Decision
const handleLeave = async (req, res) => {
  const { leaveId } = req.params;
  const { action, reason } = req.body;

  if (![LEAVE_STATUS.APPROVED, LEAVE_STATUS.REJECTED].includes(action)) {
    return res.status(400).json({ message: "Invalid action. Must be 'Approved' or 'Rejected'" });
  }

  try {
    if (!req.session?.admin) {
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
    if (policy.approvalMode === "hr") return res.status(403).json({ message: "This leave policy requires HR approval" });

    leave.status = action;

    if (req.session?.admin?.username) {
      leave.reviewedBy = {
        username: req.session.admin.username,
        role: "Admin"
      };
    } else {
      leave.reviewedBy = "Admin";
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
      await require("../models/EmailJob").create([{ to: leave.employee.email, subject: `Leave Request ${action}`, text: `Hi ${leave.employee.username},\n\nYour ${leave.leaveType} request from ${leave.startDate.toDateString()} to ${leave.endDate.toDateString()} was ${action.toLowerCase()}.${reason ? `\n\nComment: ${reason}` : ""}\n\nReviewed by: ${req.session.admin.username || "Admin"}` }], options);
      await recordAuditLog(req, { eventType: "leave.decision", action: `${action} leave request ${leave._id}`, outcome: "success", statusCode: 200, details: { leaveId: leave._id, employeeId: leave.employee._id, action } }, { session, strict: true });
    });
    await delCacheByPrefix("cache:leaves");
    req.auditEventHandled = true;
    try { await require("../models/Notification").create({ recipient: leave.employee._id, title: `Leave Request ${action}`, message: `Your leave request was ${action.toLowerCase()}.` }); } catch (err) { console.error("Leave notification failed:", err); }

    res.json({ message: `Leave ${action.toLowerCase()} updated successfully` });
  } catch (err) {
    console.error("Leave Decision Error:", err);
    res.status(err.status || 500).json({ message: err.status ? err.message : "Failed to process leave request" });
  }
};

// ✅ Get all leave requests with filters
const getAllLeaveRequests = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const leavesCacheKey = `cache:leaves:admin:${req.query.status || ""}:${req.query.department || ""}:${req.query.search || ""}`;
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
    console.error("Error fetching leave requests:", err);
    res.status(500).json({ message: "Failed to fetch leave requests" });
  }
};

// ✅ Get Admin Profile
const getAdminProfile = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const admin = await User.findById(req.session.admin._id).select("-password");
    if (!admin) {
      return res.status(404).json({ message: "Admin not found" });
    }

    res.json(admin);
  } catch (err) {
    console.error("Get admin profile error:", err);
    res.status(500).json({ message: "Failed to load admin profile" });
  }
};

// ✅ Update Admin Profile
const updateAdminProfile = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const { username, phone, email } = req.body;

    if (!username && !phone && !email) {
      return res.status(400).json({ message: "At least one field is required to update" });
    }

    const updateData = {};
    if (username) updateData.username = username;
    if (phone) updateData.phone = phone;

    // Check email uniqueness if updating email
    if (email) {
      if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Invalid email format" });
      }

      const existingAdmin = await User.findOne({
        email,
        _id: { $ne: req.session.admin._id }
      });

      if (existingAdmin) {
        return res.status(409).json({ message: "Email already in use" });
      }

      updateData.email = email;
    }

    await User.findByIdAndUpdate(req.session.admin._id, updateData);
    res.json({ message: "Profile updated successfully" });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ message: "Failed to update profile" });
  }
};

// ✅ Change Admin Password
const changeAdminPassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Both current and new passwords are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters" });
    }

    const admin = await User.findById(req.session.admin._id);
    if (!admin) {
      return res.status(404).json({ message: "Admin not found" });
    }

    const isMatch = await bcrypt.compare(currentPassword, admin.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    admin.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    await admin.save();

    res.json({ message: "Password changed successfully" });
  } catch (err) {
    console.error("Password change error:", err);
    res.status(500).json({ message: "Failed to change password" });
  }
};

// ✅ Get All HRs
const getAllHRs = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const cacheKey = "cache:hrs";
    const cached = await getCache(cacheKey);
    if (cached) return res.status(200).json(cached);

    const hrs = await User.find({ role: "hr" });
    await setCache(cacheKey, hrs, 300);
    res.status(200).json(hrs);
  } catch (err) {
    console.error("Error fetching HRs:", err);
    res.status(500).json({ message: "Failed to fetch HRs" });
  }
};

// ✅ Delete HR
const deleteHR = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const hr = await User.findOneAndDelete({ _id: req.params.id, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    await delCache("cache:hrs");
    await delCache("cache:hrs:pending");
    await delCache(`cache:hr:${req.params.id}`);
    res.json({ message: "HR deleted successfully" });
  } catch (err) {
    console.error("Delete HR error:", err);
    res.status(500).json({ message: "Failed to delete HR" });
  }
};

// ✅ Update HR Details
const updateHRDetails = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const { username, email, phone, department } = req.body;

    // Check email uniqueness if updating
    if (email) {
      const existingHR = await User.findOne({
        email,
        _id: { $ne: req.params.id }
      });

      if (existingHR) {
        return res.status(409).json({ message: "Email already in use by another HR" });
      }
    }

    const hr = await User.findOneAndUpdate(
      { _id: req.params.id, role: "hr" },
      { username, email, phone, department },
      { new: true }
    );

    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    await delCache("cache:hrs");
    await delCache("cache:hrs:pending");
    await delCache(`cache:hr:${req.params.id}`);
    res.json({ message: "HR updated successfully", hr });
  } catch (err) {
    console.error("Update HR error:", err);
    res.status(500).json({ message: "Failed to update HR" });
  }
};

// ✅ Get Single HR
const getSingleHR = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const hrCacheKey = `cache:hr:${req.params.id}`;
    const cachedHr = await getCache(hrCacheKey);
    if (cachedHr) return res.json(cachedHr);

    const hr = await User.findOne({ _id: req.params.id, role: "hr" });
    if (!hr) {
      return res.status(404).json({ message: "HR not found" });
    }

    await setCache(hrCacheKey, hr, 300);
    res.json(hr);
  } catch (err) {
    console.error("Fetch HR error:", err);
    res.status(500).json({ message: "Failed to fetch HR" });
  }
};

// ✅ Get All Employees
const getAllEmployees = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const employees = await User.find({ role: "employee" }).select("username email employeeId department phone gender profileImage joiningDate role");
    res.json(employees);
  } catch (err) {
    console.error("Error fetching employees:", err);
    res.status(500).json({ message: "Failed to fetch employees" });
  }
};

// ✅ Get Employee by ID
const getEmployeeById = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const employee = await User.findOne({ _id: req.params.id, role: "employee" }).select("username email employeeId department phone gender profileImage joiningDate role");
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.json(employee);
  } catch (err) {
    console.error("Error fetching employee by ID:", err);
    res.status(500).json({ message: "Failed to fetch employee" });
  }
};

const getEmployeeLeaveBalance = async (req, res) => {
  try {
    if (!req.session?.admin) return res.status(401).json({ message: "Not logged in" });
    const employee = await User.findOne({ _id: req.params.id, role: "employee" }).select("_id");
    if (!employee) return res.status(404).json({ message: "Employee not found" });
    const year = Number(req.query.year) || new Date().getFullYear();
    const balance = await getOrCreateBalance(employee._id, year);
    const categories = ["earned", "sick", "casual"].reduce((result, category) => {
      result[category] = { ...balance[category].toObject(), available: availableDays(balance[category]) };
      return result;
    }, {});
    res.json({ year, categories, adjustments: balance.adjustments });
  } catch (err) {
    console.error("Get employee leave balance error:", err);
    res.status(500).json({ message: "Failed to fetch employee leave balance" });
  }
};

const adjustEmployeeLeaveBalance = async (req, res) => {
  try {
    if (!req.session?.admin?._id) return res.status(401).json({ message: "Not logged in" });
    const { category, days, reason, year } = req.body;
    const parsedDays = Number(days);
    const balanceYear = Number(year) || new Date().getFullYear();
    if (!["earned", "sick", "casual"].includes(category) || !Number.isInteger(parsedDays) || !parsedDays || !String(reason || "").trim()) {
      return res.status(400).json({ message: "Category, a non-zero whole number of days, and a reason are required" });
    }
    const employee = await User.findOne({ _id: req.params.id, role: "employee" }).select("_id");
    if (!employee) return res.status(404).json({ message: "Employee not found" });
    const balance = await getOrCreateBalance(employee._id, balanceYear);
    await withTransaction(async (session) => {
      await lockEmployeeLeave(employee._id, session);
      await reconcileCarryForward(employee._id, session);
      const current = await require("../models/LeaveBalance").findById(balance._id).session(session);
      if (availableDays(current[category]) + parsedDays < 0) { const error = new Error("Adjustment would make the available balance negative"); error.status = 400; throw error; }
      current[category].adjusted += parsedDays;
      current.adjustments.push({ category, days: parsedDays, reason: reason.trim(), adjustedBy: req.session.admin._id });
      await current.save(session ? { session } : undefined);
      await reconcileCarryForward(employee._id, session);
      await recordAuditLog(req, { eventType: "leave.balance_adjustment", action: `Adjusted ${category} leave by ${parsedDays} day(s)`, outcome: "success", statusCode: 200, details: { employeeId: employee._id, year: balanceYear, category, days: parsedDays, reason: reason.trim() } }, { session, strict: true });
    });
    req.auditEventHandled = true;
    res.json({ message: "Leave balance adjusted successfully" });
  } catch (err) {
    console.error("Adjust employee leave balance error:", err);
    res.status(err.status || 500).json({ message: err.status ? err.message : "Failed to adjust leave balance" });
  }
};

const reviewLeaveCancellation = async (req, res) => {
  try {
    if (!req.session?.admin) return res.status(401).json({ message: "Not logged in" });
    const { action, comment } = req.body;
    if (!["Approved", "Rejected"].includes(action)) return res.status(400).json({ message: "Action must be Approved or Rejected" });
    await reviewCancellation(req.params.leaveId, action, comment, { username: req.session.admin.username || "Admin", role: "Admin" }, (session) => recordAuditLog(req, { eventType: "leave.cancellation_decision", action: `${action} leave cancellation`, outcome: "success", statusCode: 200, details: { leaveId: req.params.leaveId, decision: action } }, { session, strict: true }));
    await delCacheByPrefix("cache:leaves");
    req.auditEventHandled = true;
    res.json({ message: `Cancellation ${action.toLowerCase()}` });
  } catch (err) { res.status(err.status || 500).json({ message: err.status ? err.message : "Failed to review cancellation" }); }
};

const getLeavePolicy = async (req, res) => {
  try {
    if (!req.session?.admin) return res.status(401).json({ message: "Not logged in" });
    const year = Number(req.query.year) || new Date().getFullYear();
    let policy = await LeavePolicy.findOne({ year });
    if (!policy) policy = await LeavePolicy.create({ year });
    res.json(policy);
  } catch (err) { res.status(500).json({ message: "Failed to fetch leave policy" }); }
};

const updateLeavePolicy = async (req, res) => {
  try {
    if (!req.session?.admin?._id) return res.status(401).json({ message: "Not logged in" });
    const year = Number(req.body.year) || new Date().getFullYear();
    const { allocations, maxEarnedCarryForward, approvalMode } = req.body;
    if (!allocations || ["earned", "sick", "casual"].some((key) => !Number.isInteger(Number(allocations[key])) || Number(allocations[key]) < 0) || !Number.isInteger(Number(maxEarnedCarryForward)) || Number(maxEarnedCarryForward) < 0 || !["either", "admin", "hr"].includes(approvalMode)) return res.status(400).json({ message: "Invalid leave policy" });
    const policy = await LeavePolicy.findOneAndUpdate({ year }, { year, allocations, maxEarnedCarryForward, approvalMode }, { new: true, upsert: true, runValidators: true });
    await recordAuditLog(req, { eventType: "leave.policy_update", action: `Updated leave policy for ${year}`, outcome: "success", statusCode: 200, details: { year, allocations, maxEarnedCarryForward, approvalMode } });
    req.auditEventHandled = true;
    res.json(policy);
  } catch (err) { res.status(500).json({ message: "Failed to update leave policy" }); }
};

const listHolidays = async (req, res) => {
  try {
    if (!req.session?.admin) return res.status(401).json({ message: "Not logged in" });
    // Preserve the application's existing published holiday calendar when moving to database-backed management.
    const defaults = [
      ["2026-01-26","Republic Day"],["2026-03-04","Holi"],["2026-03-20","Eid al-Fitr"],["2026-03-27","Ram Navami"],["2026-04-01","Mahavir Jayanti"],["2026-04-03","Good Friday"],["2026-05-01","Buddha Purnima"],["2026-05-27","Eid al-Adha"],["2026-06-25","Muharram"],["2026-08-15","Independence Day"],["2026-09-04","Janmashtami"],["2026-09-25","Milad-un-Nabi"],["2026-10-02","Gandhi Jayanti"],["2026-10-20","Dussehra"],["2026-11-08","Diwali"],["2026-11-24","Guru Nanak Jayanti"],["2026-12-25","Christmas Day"],
      ["2027-01-26","Republic Day"],["2027-03-22","Holi"],["2027-03-26","Good Friday"],["2027-05-19","Buddha Purnima"],["2027-08-15","Independence Day"],["2027-09-15","Milad-un-Nabi"],["2027-10-02","Gandhi Jayanti"],["2027-10-09","Dussehra"],["2027-10-29","Diwali"],["2027-11-13","Guru Nanak Jayanti"],["2027-12-25","Christmas Day"]
    ].map(([date, name]) => ({ date: new Date(`${date}T00:00:00.000Z`), name, year: Number(date.slice(0, 4)) }));
    await Holiday.bulkWrite(defaults.map((holiday) => ({ updateOne: { filter: { date: holiday.date }, update: { $setOnInsert: holiday }, upsert: true } })));
    const year = Number(req.query.year);
    const filter = year ? { year } : {};
    res.json(await Holiday.find(filter).sort({ date: 1 }));
  } catch (err) { res.status(500).json({ message: "Failed to fetch holidays" }); }
};

const createHoliday = async (req, res) => {
  try {
    if (!req.session?.admin?._id) return res.status(401).json({ message: "Not logged in" });
    const date = new Date(req.body.date);
    if (Number.isNaN(date.getTime()) || !String(req.body.name || "").trim()) return res.status(400).json({ message: "Holiday name and date are required" });
    const holiday = await Holiday.create({ date, name: req.body.name.trim(), year: date.getUTCFullYear() });
    await recordAuditLog(req, { eventType: "holiday.create", action: `Created holiday ${holiday.name}`, outcome: "success", statusCode: 201, details: { holidayId: holiday._id } });
    req.auditEventHandled = true;
    res.status(201).json(holiday);
  } catch (err) { res.status(err?.code === 11000 ? 409 : 500).json({ message: err?.code === 11000 ? "A holiday already exists on this date" : "Failed to create holiday" }); }
};

// ✅ Update Employee
const updateEmployee = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const { username, email, phone, department, gender, joiningDate } = req.body;
    if (joiningDate && Number.isNaN(new Date(joiningDate).getTime())) return res.status(400).json({ message: "Invalid joining date" });

    // Check email uniqueness if updating
    if (email) {
      const existingEmployee = await User.findOne({
        email,
        _id: { $ne: req.params.id }
      });

      if (existingEmployee) {
        return res.status(409).json({ message: "Email already in use by another employee" });
      }
    }

    const updated = await User.findOneAndUpdate(
      { _id: req.params.id, role: "employee" },
      { username, email, phone, department, gender, ...(joiningDate !== undefined ? { joiningDate: joiningDate || null } : {}) },
      { new: true, projection: "username email employeeId department phone gender profileImage joiningDate role" }
    );

    if (!updated) {
      return res.status(404).json({ message: "Employee not found" });
    }

    await delCache("cache:employees");
    await delCacheByPrefix("cache:employees:hr");
    await delCache(`cache:employee:${req.params.id}`);
    res.json({ message: "Employee updated successfully", employee: updated });
  } catch (err) {
    console.error("Error updating employee:", err);
    res.status(500).json({ message: "Failed to update employee" });
  }
};

// ✅ Delete Employee
const deleteEmployee = async (req, res) => {
  try {
    if (!req.session?.admin) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const deleted = await User.findOneAndDelete({ _id: req.params.id, role: "employee" });
    if (!deleted) {
      return res.status(404).json({ message: "Employee not found" });
    }

    await delCache("cache:employees");
    await delCacheByPrefix("cache:employees:hr");
    await delCache(`cache:employee:${req.params.id}`);
    res.json({ message: "Employee deleted successfully" });
  } catch (err) {
    console.error("Error deleting employee:", err);
    res.status(500).json({ message: "Failed to delete employee" });
  }
};

// ✅ Upload Admin Profile Picture
const uploadAdminProfilePicture = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const admin = await User.findById(req.session.admin._id);
    if (!admin) {
      return res.status(404).json({ message: "Admin not found" });
    }

    admin.profileImage = `/uploads/profile-pictures/${req.file.filename}`;
    await admin.save();

    res.status(200).json({
      message: "Profile picture uploaded successfully",
      image: admin.profileImage
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ message: "Failed to upload profile picture" });
  }
};

// ✅ Remove Admin Profile Picture
const removeAdminProfilePicture = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const admin = await User.findById(req.session.admin._id);
    if (!admin) {
      return res.status(404).json({ message: "Admin not found" });
    }

    admin.profileImage = undefined;
    await admin.save();

    res.json({ message: "Profile picture removed" });
  } catch (err) {
    console.error("Remove profile picture error:", err);
    res.status(500).json({ message: "Failed to remove profile picture" });
  }
};

// ✅ Get audit logs for admin
const getAuditLogs = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const AuditLog = require("../models/AuditLog");

    const auditCacheKey = `cache:audit_logs:${req.query.page || 1}:${req.query.limit || 50}:${req.query.actorRole || ""}:${req.query.eventType || ""}:${req.query.outcome || ""}:${req.query.search || ""}`;
    const cachedAudit = await getCache(auditCacheKey);
    if (cachedAudit) return res.json(cachedAudit);

    const pageValue = Number(req.query.page);
    const limitValue = Number(req.query.limit);
    const page = Math.max(Number.isFinite(pageValue) && pageValue > 0 ? Math.floor(pageValue) : 1, 1);
    const limit = Math.min(Math.max(Number.isFinite(limitValue) && limitValue > 0 ? Math.floor(limitValue) : 50, 1), 200);
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.actorRole) filter.actorRole = req.query.actorRole;
    if (req.query.eventType) filter.eventType = req.query.eventType;
    if (req.query.outcome) filter.outcome = req.query.outcome;
    if (req.query.search) {
      filter.$or = [
        { action: { $regex: req.query.search, $options: "i" } },
        { actorName: { $regex: req.query.search, $options: "i" } },
        { actorEmail: { $regex: req.query.search, $options: "i" } },
        { path: { $regex: req.query.search, $options: "i" } },
        { frontendRoute: { $regex: req.query.search, $options: "i" } },
        { "details.backendApiCalls.path": { $regex: req.query.search, $options: "i" } }
      ];
    }

    const [logs, total, roleTotals] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      AuditLog.countDocuments(filter),
      AuditLog.aggregate([
        { $match: filter },
        { $group: { _id: "$actorRole", count: { $sum: 1 } } }
      ])
    ]);

    const counts = {
      Admin: 0,
      HR: 0,
      Employee: 0,
      Guest: 0
    };

    roleTotals.forEach((item) => {
      if (item._id && item._id in counts) {
        counts[item._id] = item.count;
      }
    });

    const responseData = {
      logs,
      page,
      limit,
      total,
      counts,
      totalPages: Math.max(Math.ceil(total / limit), 1)
    };
    await setCache(auditCacheKey, responseData, 30);
    res.json(responseData);
  } catch (err) {
    console.error("Fetch audit logs error:", err);
    res.status(500).json({ message: "Failed to fetch audit logs" });
  }
};

// ✅ Delete audit logs by date/time range
const deleteAuditLogs = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const AuditLog = require("../models/AuditLog");
    const { from, to } = req.body;

    if (!from || !to) {
      return res.status(400).json({ message: "Both from and to date/time values are required" });
    }

    const fromDate = new Date(from);
    const toDate = new Date(to);

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      return res.status(400).json({ message: "Invalid date/time range" });
    }

    if (toDate < fromDate) {
      return res.status(400).json({ message: "End date/time must be on or after start date/time" });
    }

    const deletedCount = await withTransaction(async (session) => {
      const result = await AuditLog.deleteMany({ createdAt: { $gte: fromDate, $lte: toDate } }, session ? { session } : undefined);
      await recordAuditLog(req, {
        eventType: "audit.delete",
        action: `Deleted audit logs from ${fromDate.toISOString()} to ${toDate.toISOString()}`,
        outcome: "success",
        statusCode: 200,
        details: { from: fromDate.toISOString(), to: toDate.toISOString(), deletedCount: result.deletedCount }
      }, { session, strict: true });
      return result.deletedCount;
    });
    req.auditEventHandled = true;

    await delCacheByPrefix("cache:audit_logs");
    res.json({
      message: "Audit logs deleted successfully",
      deletedCount
    });
  } catch (err) {
    console.error("Delete audit logs error:", err);
    res.status(500).json({ message: "Failed to delete audit logs" });
  }
};

// ✅ Delete leave requests by date/time range
const deleteLeaveRequestsRange = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const { from, to } = req.body;

    if (!from || !to) {
      return res.status(400).json({ message: "Both from and to date values are required" });
    }

    const fromDate = new Date(from);
    const toDate = new Date(to);

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      return res.status(400).json({ message: "Invalid date range" });
    }

    if (toDate < fromDate) {
      return res.status(400).json({ message: "End date must be on or after start date" });
    }

    const leaves = await Leave.find({
      appliedAt: {
        $gte: fromDate,
        $lte: toDate
      }
    });
    const deletedCount = await deleteLeavesAtomically(leaves, req, "leave.delete_range", { from: fromDate.toISOString(), to: toDate.toISOString() });
    req.auditEventHandled = true;

    await delCacheByPrefix("cache:leaves");
    res.json({
      message: "Leave requests deleted successfully",
      deletedCount
    });
  } catch (err) {
    console.error("Delete leaves range error:", err);
    res.status(500).json({ message: "Failed to delete leave requests" });
  }
};

// ✅ Delete leave request by ID
const deleteLeaveById = async (req, res) => {
  try {
    if (!req.session?.admin?._id) {
      return res.status(401).json({ message: "Not logged in" });
    }

    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ message: "Leave request not found" });
    }
    const deletedCount = await deleteLeavesAtomically([leave], req, "leave.delete_single", { leaveId: req.params.id });
    if (!deletedCount) return res.status(404).json({ message: "Leave request not found" });
    req.auditEventHandled = true;

    await delCacheByPrefix("cache:leaves");
    res.json({ message: "Leave request deleted successfully" });
  } catch (err) {
    console.error("Delete leave by ID error:", err);
    res.status(500).json({ message: "Failed to delete leave request" });
  }
};

module.exports = {
  createAdmin,
  loginAdmin,
  forgotPassword,
  resetPassword,
  getPendingHRs,
  updateHRApproval,
  addEmployee,
  handleLeave,
  getAllLeaveRequests,
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword,
  getAllHRs,
  deleteHR,
  updateHRDetails,
  getSingleHR,
  getAllEmployees,
  getEmployeeById,
  getEmployeeLeaveBalance,
  adjustEmployeeLeaveBalance,
  getLeavePolicy,
  updateLeavePolicy,
  listHolidays,
  createHoliday,
  reviewLeaveCancellation,
  updateEmployee,
  deleteEmployee,
  uploadAdminProfilePicture,
  removeAdminProfilePicture,
  getAuditLogs,
  deleteAuditLogs,
  deleteLeaveRequestsRange,
  deleteLeaveById
};
