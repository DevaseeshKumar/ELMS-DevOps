const express = require("express");
const router = express.Router();
const { loginUser, forgotPassword, resetPassword } = require("../controllers/authController");
const { authLimiter } = require("../middleware/rateLimiter");

router.post("/login", authLimiter, loginUser);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password/:token", authLimiter, resetPassword);

module.exports = router;
