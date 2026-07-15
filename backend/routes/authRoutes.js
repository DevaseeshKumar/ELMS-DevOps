const express = require("express");
const router = express.Router();
const { loginUser } = require("../controllers/authController");
const { authLimiter } = require("../middleware/rateLimiter");

router.post("/login", authLimiter, loginUser);

module.exports = router;
