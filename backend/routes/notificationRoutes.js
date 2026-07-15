const express = require("express");
const router = express.Router();
const {
  getNotifications,
  getNotificationHistory,
  markAsRead,
  markAllAsRead,
  clearAllNotifications,
  deleteNotification,
} = require("../controllers/notificationController");
const { authorize } = require("../middleware/auth");

router.use(authorize()); // Require a valid logged-in session for all notification operations

router.get("/", getNotifications);
router.get("/history", getNotificationHistory);
router.post("/clear-all", clearAllNotifications);
router.put("/read-all", markAllAsRead);
router.put("/:id/read", markAsRead);
router.delete("/:id", deleteNotification);

module.exports = router;
