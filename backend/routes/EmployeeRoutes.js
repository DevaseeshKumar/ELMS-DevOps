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

const authEmployee = require("../middleware/authEmployee");
const { recordAuditLog } = require("../utils/auditLogger");

router.post("/login", loginEmployee);
router.post("/forgot-password", forgotPasswordEmployee);
router.post("/reset-password/:token", resetPasswordEmployee);

// ✅ Protected routes
router.post("/apply-leave", authEmployee, applyLeave);
router.get("/me", authEmployee, getLoggedInEmployee);

router.get("/my-profile", authEmployee, getMyProfile);
router.put("/my-profile", authEmployee, updateMyProfile);
router.get("/my-leaves", authEmployee, getMyLeaves);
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
  authEmployee,
  upload.single("profileImage"),
  uploadEmployeeProfilePicture
);

router.delete(
  "/remove-profile-picture",
  authEmployee,
  removeEmployeeProfilePicture
);


module.exports = router;
