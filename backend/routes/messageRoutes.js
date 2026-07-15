const express = require("express");
const router = express.Router();
const { authorize } = require("../middleware/auth");
const uploadMessageFile = require("../middleware/messageFileMiddleware");
const {
  sendMessage,
  getMyMessages,
  markMessageAsRead,
  getUnreadCount,
  getMessageableUsers,
  readConversation,
} = require("../controllers/messageController");

// Message Routes - Protected for all authenticated users
router.post("/", authorize(), (req, res, next) => {
  uploadMessageFile.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
}, sendMessage);
router.get("/", authorize(), getMyMessages);
router.get("/users", authorize(), getMessageableUsers);
router.get("/unread-count", authorize(), getUnreadCount);
router.put("/:id/read", authorize(), markMessageAsRead);
router.put("/read-conversation/:senderId", authorize(), readConversation);

module.exports = router;
