const express = require("express");
const router = express.Router();
const HR = require("../models/HR");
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

} = require("../controllers/AdminController");

const checkAdminSession = require("../middleware/checkAdminSession");
const { recordAuditLog } = require("../utils/auditLogger");
// Admin routes
router.post("/create", createAdmin);
router.post("/login", loginAdmin);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.get("/my-profile", checkAdminSession, getAdminProfile);
router.put("/my-profile", checkAdminSession, updateAdminProfile);
router.post("/logout", async (req, res) => {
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

  res.clearCookie("token");
  res.json({ message: "Logout successful" });
});
// in AdminRoutes.js
router.get("/me", checkAdminSession, (req, res) => {
  res.json(req.session.admin);
});
router.get("/audit-logs", checkAdminSession, getAuditLogs);
router.post("/audit-logs/delete-range", checkAdminSession, deleteAuditLogs);
router.put("/change-password", checkAdminSession, changeAdminPassword);
router.get("/hrs", checkAdminSession, getAllHRs);

// HR approval routes
router.get("/pending-hrs", checkAdminSession, getPendingHRs);
router.put("/hr-status/:id", checkAdminSession, updateHRApproval);

router.delete("/hr/:id", checkAdminSession, deleteHR);
router.put("/hr/:id", checkAdminSession, updateHRDetails);
router.get("/hr/:id", checkAdminSession, getSingleHR);
router.get("/employees", checkAdminSession, getAllEmployees);
router.get("/employee/:id", checkAdminSession, getEmployeeById);
router.put("/employee/:id", checkAdminSession, updateEmployee);
router.delete("/employee/:id", checkAdminSession, deleteEmployee);

// Employee management routes
router.post("/add-employee", checkAdminSession, addEmployee);

router.put("/leave-decision/:leaveId", checkAdminSession, handleLeave);
router.get("/leaves", checkAdminSession, getAllLeaveRequests);

router.post(
  "/upload-profile-picture",
  checkAdminSession,
  upload.single("profileImage"),
  uploadAdminProfilePicture
);
router.delete(
  "/remove-profile-picture",
  checkAdminSession,
  removeAdminProfilePicture
);

module.exports = router;
