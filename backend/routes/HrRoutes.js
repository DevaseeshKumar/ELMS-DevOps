const express = require("express");
const router = express.Router();
const upload = require("../middleware/uploadMiddleware");

const {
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
  removeHRProfilePicture,
} = require("../controllers/HrController");

const { authLimiter } = require("../middleware/rateLimiter");
const { validateProfileUpdate, validateLeaveAction } = require("../middleware/validation");
const { authorize } = require("../middleware/auth");

// Public routes
router.post("/register", authLimiter, registerHR);
router.post("/login", authLimiter, loginHR);
router.post("/forgot-password", authLimiter, forgotPasswordHR);
router.post("/reset-password/:token", authLimiter, resetPasswordHR);
router.post("/logout", logoutHR);

// Protected HR session routes
router.get("/profile", authorize("hr"), getHRProfile);
router.put("/profile", authorize("hr"), validateProfileUpdate, updateHRProfile);

// Leave request handling
router.get("/leaves", authorize("hr"), getHRLeaveRequests);
router.put("/leaves/:leaveId", authorize("hr"), validateLeaveAction, handleHRLeave);
router.get("/hr-employees", authorize("hr"), hrgetAllEmployees);
router.get("/hr-employees/:id/leave-details", authorize("hr"), getHREmployeeLeaveDetails);
router.put("/leaves/:leaveId/cancellation", authorize("hr"), reviewHRLeaveCancellation);

router.post(
  "/upload-profile-picture",
  authorize("hr"),
  upload.single("profileImage"),
  uploadHRProfilePicture
);
router.delete(
  "/remove-profile-picture",
  authorize("hr"),
  removeHRProfilePicture
);
module.exports = router;
