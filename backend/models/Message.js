const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  group: { type: mongoose.Schema.Types.ObjectId, ref: "ChatGroup", default: null },
  subject: {
    type: String,
    default: "",
  },
  body: {
    type: String,
    default: "",
  },
  isRead: {
    type: Boolean,
    default: false,
  },
  deliveredAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  groupReadReceipts: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    readAt: { type: Date, default: Date.now },
  }],
  fileUrl: {
    type: String,
    default: "",
  },
  fileName: {
    type: String,
    default: "",
  },
  fileType: {
    type: String,
    default: "",
  },
  fileSize: {
    type: Number,
    default: 0,
  },
  attachments: [{
    fileUrl: String,
    fileName: String,
    fileType: String,
    fileSize: Number
  }],
  editedAt: { type: Date, default: null },
  isPinned: { type: Boolean, default: false },
  pinnedAt: { type: Date, default: null },
  pinnedUntil: { type: Date, default: null },
  pinnedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  starredBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  hiddenFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  reactions: [{
    emoji: { type: String, required: true },
    users: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
  }],
  viewOnce: { type: Boolean, default: false },
  // A view-once message is consumed independently by each recipient. The
  // sender retains the original message in their sent history.
  viewedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
  forwardedFrom: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
  systemEvent: { type: String, default: "" },
  mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  poll: {
    question: String,
    options: [{ text: String, votes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }] }],
    closesAt: { type: Date, default: null },
  },
  scheduledFor: { type: Date, default: null },
  expiresAt: { type: Date, default: null },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Message", messageSchema);
