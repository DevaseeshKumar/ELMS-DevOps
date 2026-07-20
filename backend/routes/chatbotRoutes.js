const express = require("express");
const router = express.Router();
const { getChatbotResponse } = require("../controllers/chatbotController");

// POST /api/chatbot/ask
router.post("/ask", getChatbotResponse);

module.exports = router;
