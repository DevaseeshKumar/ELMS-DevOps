// routes/EmployeeRoutes.js
const express = require("express");

const upload = require("../middleware/uploadMiddleware");
const router = express.Router();
const {
  loginEmployee,
  forgotPasswordEmployee,
  resetPasswordEmployee,
  applyLeave,
  getLoggedInEmployee,
  getMyLeaves,
  getMyProfile,
  updateMyProfile,
  uploadEmployeeProfilePicture,
  removeEmployeeProfilePicture,
} = require("../controllers/EmployeeController");

const { recordAuditLog } = require("../utils/auditLogger");
const { authLimiter } = require("../middleware/rateLimiter");
const { validateProfileUpdate } = require("../middleware/validation");
const { authorize } = require("../middleware/auth");

router.post("/login", authLimiter, loginEmployee);
router.post("/forgot-password", authLimiter, forgotPasswordEmployee);
router.post("/reset-password/:token", authLimiter, resetPasswordEmployee);

// ✅ Protected routes
router.post("/apply-leave", authorize("employee"), applyLeave);
router.get("/me", authorize("employee"), getLoggedInEmployee);

router.get("/my-profile", authorize("employee"), getMyProfile);
router.put("/my-profile", authorize("employee"), validateProfileUpdate, updateMyProfile);
router.get("/my-leaves", authorize("employee"), getMyLeaves);
router.post("/logout", async (req, res) => {
  await recordAuditLog(req, {
    eventType: "auth.logout",
    action: "Employee logout",
    outcome: "success",
    statusCode: 200,
    details: {
      logoutTarget: "employee"
    }
  });
  req.auditEventHandled = true;

  res.clearCookie("token");
  res.json({ message: "Logged out successfully" });
});
router.post(
  "/upload-profile-picture",
  authorize("employee"),
  upload.single("profileImage"),
  uploadEmployeeProfilePicture
);

router.delete(
  "/remove-profile-picture",
  authorize("employee"),
  removeEmployeeProfilePicture
);


module.exports = router;
