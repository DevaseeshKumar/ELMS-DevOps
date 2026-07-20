const express = require("express");
const router = express.Router();
const { loginUser, forgotPassword, resetPassword, refreshAccessToken, getMe } = require("../controllers/authController");
const { authLimiter } = require("../middleware/rateLimiter");
const { authorize } = require("../middleware/auth");

router.post("/login", authLimiter, loginUser);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password/:token", authLimiter, resetPassword);
router.post("/refresh", refreshAccessToken);
router.get("/me", authorize(), getMe);

module.exports = router;
