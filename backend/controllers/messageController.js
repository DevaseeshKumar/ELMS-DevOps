const Message = require("../models/Message");
const User = require("../models/User");
const Notification = require("../models/Notification");

// Send Message
const sendMessage = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { receiverId, subject, body } = req.body || {};

    if (!receiverId) {
      return res.status(400).json({ message: "Receiver ID is required." });
    }

    // A message is valid if it either contains text body OR contains a file attachment
    const hasBody = body && body.trim().length > 0;
    const hasFile = !!req.file;
    if (!hasBody && !hasFile) {
      return res.status(400).json({ message: "Message body or file attachment is required." });
    }

    const receiver = await User.findById(receiverId);
    if (!receiver) {
      return res.status(404).json({ message: "Receiver user not found." });
    }

    const messageData = {
      sender: senderId,
      receiver: receiverId,
      subject: subject || "",
      body: body || "",
    };

    if (req.file) {
      messageData.fileUrl = `/uploads/message-files/${req.file.filename}`;
      messageData.fileName = req.file.originalname;
      messageData.fileType = req.file.mimetype;
    }

    const message = new Message(messageData);
    await message.save();

    // Create inside-app Notification for the receiver
    const safeBody = body || "";
    let notifMsg;
    if (hasFile && hasBody) {
      notifMsg = `Sent a file with caption: ${safeBody.substring(0, 40)}${safeBody.length > 40 ? "..." : ""}`;
    } else if (hasFile) {
      notifMsg = `Sent a file: ${req.file.originalname}`;
    } else {
      notifMsg = safeBody.substring(0, 80) + (safeBody.length > 80 ? "..." : "");
    }

    const notification = new Notification({
      recipient: receiverId,
      title: `New Message from ${req.user.username}`,
      message: notifMsg,
    });
    await notification.save();

    res.status(201).json({ message: "Message sent successfully", data: message });
  } catch (err) {
    console.error("Send message error:", err);
    res.status(500).json({ message: "Failed to send message" });
  }
};

// Get all messages for the current user (inbox and sent)
const getMyMessages = async (req, res) => {
  try {
    const userId = req.user._id;

    const inbox = await Message.find({ receiver: userId })
      .populate("sender", "username email role")
      .sort({ createdAt: -1 });

    const sent = await Message.find({ sender: userId })
      .populate("receiver", "username email role")
      .sort({ createdAt: -1 });

    res.json({ inbox, sent });
  } catch (err) {
    console.error("Get messages error:", err);
    res.status(500).json({ message: "Failed to load messages" });
  }
};

// Mark message as read
const markMessageAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const message = await Message.findOneAndUpdate(
      { _id: req.params.id, receiver: userId },
      { isRead: true },
      { new: true }
    );

    if (!message) {
      return res.status(404).json({ message: "Message not found or unauthorized" });
    }

    res.json({ message: "Message marked as read", data: message });
  } catch (err) {
    console.error("Mark message read error:", err);
    res.status(500).json({ message: "Failed to update message" });
  }
};

// Get unread count
const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user._id;
    const count = await Message.countDocuments({ receiver: userId, isRead: false });
    res.json({ count });
  } catch (err) {
    console.error("Get unread count error:", err);
    res.status(500).json({ message: "Failed to get unread count" });
  }
};

// Get all active users to message them with profile pictures
const getMessageableUsers = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    // Return all users except current user, including profileImage
    const users = await User.find({ _id: { $ne: currentUserId } }, "username email role department profileImage");
    res.json(users);
  } catch (err) {
    console.error("Get messageable users error:", err);
    res.status(500).json({ message: "Failed to load users" });
  }
};

// Mark all messages in a conversation as read
const readConversation = async (req, res) => {
  try {
    const userId = req.user._id;
    const { senderId } = req.params;

    await Message.updateMany(
      { sender: senderId, receiver: userId, isRead: false },
      { isRead: true }
    );

    res.json({ message: "Conversation marked as read" });
  } catch (err) {
    console.error("Read conversation error:", err);
    res.status(500).json({ message: "Failed to read conversation" });
  }
};

module.exports = {
  sendMessage,
  getMyMessages,
  markMessageAsRead,
  getUnreadCount,
  getMessageableUsers,
  readConversation,
};
