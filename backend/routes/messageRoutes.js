const express = require("express");
const router = express.Router();
const { authorize } = require("../middleware/auth");
const uploadMessageFile = require("../middleware/messageFileMiddleware");
const {
  sendMessage,
  getMyMessages,
  markMessageAsRead,
  viewOnceMessage,
  streamViewOnceAttachment,
  getUnreadCount,
  getMessageableUsers,
  readConversation,
  togglePinnedChat,
  updateChatPreference,
  getBlockedUsers,
  editMessage,
  deleteMessage,
  deleteChat,
  togglePinnedMessage,
  toggleStarredMessage,
  toggleReaction,
  forwardMessage,
  setTypingPresence,
  getTypingPresence,
  votePoll,
  readGroupConversation,
} = require("../controllers/messageController");

// Message Routes - Protected for all authenticated users
router.post("/", authorize(), (req, res, next) => {
  uploadMessageFile.array("files", 10)(req, res, (err) => {
    if (err) {
      const message = err.code === "LIMIT_FILE_SIZE"
        ? "File size exceeds the 25 MB limit."
        : err.message;
      return res.status(400).json({ message });
    }
    next();
  });
}, sendMessage);
router.get("/", authorize(), getMyMessages);
router.get("/users", authorize(), getMessageableUsers);
router.get("/unread-count", authorize(), getUnreadCount);
router.get("/typing", authorize(), getTypingPresence);
router.get("/:id/view-once", authorize(), viewOnceMessage);
router.get("/:id/view-once/attachment/:index", authorize(), streamViewOnceAttachment);
router.post("/typing/:recipientId", authorize(), setTypingPresence);
router.put("/chats/:userId/pin", authorize(), togglePinnedChat);
router.put("/chats/:userId/preference", authorize(), updateChatPreference);
router.get("/chats/blocked", authorize(), getBlockedUsers);
router.delete("/chats/:userId", authorize(), deleteChat);
router.put("/:id/read", authorize(), markMessageAsRead);
router.put("/read-conversation/:senderId", authorize(), readConversation);
router.put("/read-group/:groupId", authorize(), readGroupConversation);
router.patch("/:id", authorize(), editMessage);
router.delete("/:id", authorize(), deleteMessage);
router.put("/:id/pin", authorize(), togglePinnedMessage);
router.put("/:id/star", authorize(), toggleStarredMessage);
router.put("/:id/reaction", authorize(), toggleReaction);
router.put("/:id/poll/vote", authorize(), votePoll);
router.post("/:id/forward", authorize(), forwardMessage);

module.exports = router;
