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
