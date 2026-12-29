const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const upload = require("../middleware/uploadMiddleware");
const {
  createAdmin,
  loginAdmin,
  forgotPassword,
  resetPassword,
  updateHRApproval,
  getPendingHRs,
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
  deleteLeaveById,
} = require("../controllers/AdminController");

const { recordAuditLog } = require("../utils/auditLogger");
const { authLimiter } = require("../middleware/rateLimiter");
const {
  validateAdminCreation,
  validateEmployeeCreation,
  validateProfileUpdate,
  validatePasswordChange,
  validateLeaveAction
} = require("../middleware/validation");
const { authorize } = require("../middleware/auth");
const EmailJob = require("../models/EmailJob");
const { withTransaction } = require("../utils/transaction");

router.get("/leave-email-failures", authorize("admin"), async (req, res) => {
  try {
    const jobs = await EmailJob.find({ status: "failed", attempts: { $gte: 5 } }).select("to subject attempts lastError updatedAt").sort({ updatedAt: -1 }).limit(100).lean();
    res.json(jobs);
  } catch (error) { res.status(500).json({ message: "Failed to load email failures" }); }
});

router.post("/leave-email-failures/:id/retry", authorize("admin"), async (req, res) => {
  try {
    await withTransaction(async (session) => {
      const options = session ? { session } : undefined;
      const job = await EmailJob.findOneAndUpdate({ _id: req.params.id, status: "failed", attempts: { $gte: 5 } }, { $set: { status: "pending", attempts: 0, lastError: "", nextAttemptAt: new Date(), claimId: null } }, { ...options, new: true });
      if (!job) { const error = new Error("Failed email not found or already retried"); error.status = 409; throw error; }
      await recordAuditLog(req, { eventType: "leave.email_retry", action: "Retried failed leave decision email", outcome: "success", statusCode: 200, details: { emailJobId: job._id } }, { session, strict: true });
    });
    req.auditEventHandled = true;
    res.json({ message: "Email queued for retry" });
  } catch (error) { res.status(error.status || 500).json({ message: error.status ? error.message : "Failed to retry email" }); }
});

// Admin routes
router.post("/create", authLimiter, validateAdminCreation, createAdmin);
router.post("/login", authLimiter, loginAdmin);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password/:token", authLimiter, resetPassword);
router.get("/my-profile", authorize("admin"), getAdminProfile);
router.put("/my-profile", authorize("admin"), validateProfileUpdate, updateAdminProfile);
router.post("/logout", async (req, res) => {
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

  await recordAuditLog(req, {
    eventType: "auth.logout",
    action: "Admin logout",
    outcome: "success",
    statusCode: 200,
    details: {
      logoutTarget: "admin"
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
  res.json({ message: "Logout successful" });
});
// in AdminRoutes.js
router.get("/me", authorize("admin"), (req, res) => {
  res.json(req.session.admin);
});
router.get("/audit-logs", authorize("admin"), getAuditLogs);
router.post("/audit-logs/delete-range", authorize("admin"), deleteAuditLogs);
router.post("/audit-logs/delete-selected", authorize("admin"), async (req, res) => {
  const mongoose = require("mongoose");
  const AuditLog = require("../models/AuditLog");
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100 || ids.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id))) return res.status(400).json({ message: "Select between 1 and 100 valid log entries" });
  try {
    const deletedCount = await withTransaction(async (session) => {
      const result = await AuditLog.deleteMany({ _id: { $in: ids } }, session ? { session } : undefined);
      await recordAuditLog(req, { eventType: "audit.delete_selected", action: "Deleted selected audit logs", outcome: "success", statusCode: 200, details: { deletedCount: result.deletedCount, deletedIds: ids } }, { session, strict: true });
      return result.deletedCount;
    });
    req.auditEventHandled = true;
    await require("../utils/cache").delCacheByPrefix("cache:audit_logs");
    res.json({ deletedCount });
  } catch (error) { res.status(500).json({ message: "Failed to delete selected audit logs" }); }
});
router.put("/change-password", authorize("admin"), validatePasswordChange, changeAdminPassword);
router.get("/hrs", authorize("admin"), getAllHRs);

// HR approval routes
router.get("/pending-hrs", authorize("admin"), getPendingHRs);
router.put("/hr-status/:id", authorize("admin"), updateHRApproval);

// Employee management routes
router.delete("/hr/:id", authorize("admin"), deleteHR);
router.put("/hr/:id", authorize("admin"), updateHRDetails);
router.get("/hr/:id", authorize("admin"), getSingleHR);
router.get("/employees", authorize("admin"), getAllEmployees);
router.get("/employee/:id", authorize("admin"), getEmployeeById);
router.get("/employee/:id/leave-balance", authorize("admin"), getEmployeeLeaveBalance);
router.post("/employee/:id/leave-balance/adjustments", authorize("admin"), adjustEmployeeLeaveBalance);
router.get("/leave-policy", authorize("admin"), getLeavePolicy);
router.put("/leave-policy", authorize("admin"), updateLeavePolicy);
router.get("/holidays", authorize("admin"), listHolidays);
router.post("/holidays", authorize("admin"), createHoliday);
router.put("/leaves/:leaveId/cancellation", authorize("admin"), reviewLeaveCancellation);
router.put("/employee/:id", authorize("admin"), updateEmployee);
router.delete("/employee/:id", authorize("admin"), deleteEmployee);

// Employee management routes
router.post("/add-employee", authorize("admin"), validateEmployeeCreation, addEmployee);

router.put("/leave-decision/:leaveId", authorize("admin"), validateLeaveAction, handleLeave);
router.get("/leaves", authorize("admin"), getAllLeaveRequests);
router.post("/leaves/delete-range", authorize("admin"), deleteLeaveRequestsRange);
router.delete("/leaves/:id", authorize("admin"), deleteLeaveById);

router.post(
  "/upload-profile-picture",
  authorize("admin"),
  upload.single("profileImage"),
  uploadAdminProfilePicture
);
router.delete(
  "/remove-profile-picture",
  authorize("admin"),
  removeAdminProfilePicture
);

module.exports = router;
