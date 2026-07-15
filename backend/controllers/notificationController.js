const Notification = require("../models/Notification");

const getUserId = (req) =>
  req.user?._id || req.session?.admin?._id || req.session?.hrId || req.session?.user?._id;

// ✅ Get active (non-cleared) notifications for the logged-in user
const getNotifications = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ message: "Not logged in" });

    const notifications = await Notification.find({
      recipient: userId,
      clearedAt: null,
    }).sort({ createdAt: -1 });

    res.json(notifications);
  } catch (err) {
    console.error("Get notifications error:", err);
    res.status(500).json({ message: "Failed to fetch notifications" });
  }
};

// ✅ Get notification history (cleared notifications)
const getNotificationHistory = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ message: "Not logged in" });

    const notifications = await Notification.find({
      recipient: userId,
      clearedAt: { $ne: null },
    }).sort({ clearedAt: -1 });

    res.json(notifications);
  } catch (err) {
    console.error("Get notification history error:", err);
    res.status(500).json({ message: "Failed to fetch notification history" });
  }
};

// ✅ Mark a single notification as read
const markAsRead = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ message: "Not logged in" });

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: userId },
      { isRead: true },
      { new: true }
    );

    if (!notification) return res.status(404).json({ message: "Notification not found" });
    res.json(notification);
  } catch (err) {
    console.error("Mark read error:", err);
    res.status(500).json({ message: "Failed to update notification" });
  }
};

// ✅ Mark all active notifications as read
const markAllAsRead = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ message: "Not logged in" });

    await Notification.updateMany(
      { recipient: userId, isRead: false, clearedAt: null },
      { isRead: true }
    );
    res.json({ message: "All notifications marked as read" });
  } catch (err) {
    console.error("Mark all read error:", err);
    res.status(500).json({ message: "Failed to update notifications" });
  }
};

// ✅ Clear all active notifications — marks them as read AND sets clearedAt so they
//    disappear from the dropdown but remain accessible in history
const clearAllNotifications = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ message: "Not logged in" });

    await Notification.updateMany(
      { recipient: userId, clearedAt: null },
      { isRead: true, clearedAt: new Date() }
    );
    res.json({ message: "All notifications cleared" });
  } catch (err) {
    console.error("Clear all error:", err);
    res.status(500).json({ message: "Failed to clear notifications" });
  }
};

// ✅ Delete a single notification permanently
const deleteNotification = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ message: "Not logged in" });

    const result = await Notification.findOneAndDelete({ _id: req.params.id, recipient: userId });
    if (!result) return res.status(404).json({ message: "Notification not found" });

    res.json({ message: "Notification deleted" });
  } catch (err) {
    console.error("Delete notification error:", err);
    res.status(500).json({ message: "Failed to delete notification" });
  }
};

module.exports = {
  getNotifications,
  getNotificationHistory,
  markAsRead,
  markAllAsRead,
  clearAllNotifications,
  deleteNotification,
};
