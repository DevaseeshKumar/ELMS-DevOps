// routes/EmployeeRoutes.js
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const upload = require("../middleware/uploadMiddleware");
const router = express.Router();
const {
  loginEmployee,
  forgotPasswordEmployee,
  resetPasswordEmployee,
  applyLeave,
  getLoggedInEmployee,
  getMyLeaves,
  getMyLeaveBalance,
  requestLeaveCancellation,
  getPublicHolidays,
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
router.get("/leave-balance", authorize("employee"), getMyLeaveBalance);
router.get("/public-holidays", authorize("employee"), getPublicHolidays);
router.post("/leaves/:leaveId/cancellation", authorize("employee"), requestLeaveCancellation);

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
    action: "Employee logout",
    outcome: "success",
    statusCode: 200,
    details: {
      logoutTarget: "employee"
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
