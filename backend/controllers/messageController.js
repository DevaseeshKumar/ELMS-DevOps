 const Message = require("../models/Message");
const User = require("../models/User");
const Notification = require("../models/Notification");
const ChatGroup = require("../models/ChatGroup");
const typingPresence = new Map();

const redactViewOnceMessage = (message, viewerId) => {
  const data = typeof message.toObject === "function" ? message.toObject() : { ...message };
  const hasViewed = (data.viewedBy || []).some((id) => id.toString() === viewerId.toString());
  const isSender = data.sender?._id
    ? data.sender._id.toString() === viewerId.toString()
    : data.sender?.toString() === viewerId.toString();

  if (!data.viewOnce || isSender) return data;

  // Never expose the content or storage paths in the conversation response.
  // Recipients must use the one-time viewing endpoint below.
  data.body = "";
  data.fileUrl = "";
  data.fileName = "";
  data.fileType = "";
  data.fileSize = 0;
  data.attachments = [];
  data.viewOnceAvailable = !hasViewed;
  data.viewOnceViewed = hasViewed;
  return data;
};

const setTypingPresence = (req, res) => {
  const { isTyping } = req.body || {};
  const senderId = req.user._id.toString();
  const recipientId = req.params.recipientId;
  const key = `${recipientId}:${senderId}`;
  if (isTyping) typingPresence.set(key, Date.now() + 3500);
  else typingPresence.delete(key);
  req.app.get("io")?.to(`user:${recipientId}`).emit("typing", { userId: senderId, isTyping: Boolean(isTyping) });
  res.json({ ok: true });
};

const getTypingPresence = (req, res) => {
  const recipientId = req.user._id.toString();
  const now = Date.now();
  const userIds = [];
  for (const [key, expiresAt] of typingPresence.entries()) {
    if (expiresAt <= now) { typingPresence.delete(key); continue; }
    const [targetId, senderId] = key.split(":");
    if (targetId === recipientId) userIds.push(senderId);
  }
  res.json({ userIds });
};

const releaseScheduledMessages = async (io) => {
  const ready = await Message.find({ scheduledFor: { $ne: null, $lte: new Date() } });
  for (const message of ready) {
    message.scheduledFor = null;
    await message.save();
    if (message.group) {
      const group = await ChatGroup.findById(message.group).lean();
      group?.members.forEach((member) => io?.to(`user:${member.user}`).emit("message:new", { message }));
    } else io?.to(`user:${message.receiver}`).emit("message:new", { message });
  }
};

// Send Message
const sendMessage = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { receiverId, groupId, subject, body, replyTo, poll, scheduledFor } = req.body || {};

    if (!receiverId && !groupId) {
      return res.status(400).json({ message: "Receiver or group is required." });
    }

    // A message is valid if it either contains text body OR contains a file attachment
    const hasBody = body && body.trim().length > 0;
    const files = req.files || [];
    const hasFile = files.length > 0;
    if (!hasBody && !hasFile && !poll) {
      return res.status(400).json({ message: "Message body or file attachment is required." });
    }
    if (req.body?.viewOnce === "true" && files.length > 1) {
      return res.status(400).json({ message: "A view-once message can contain only one attachment." });
    }

    const receiver = receiverId ? await User.findById(receiverId) : null;
    const group = groupId ? await ChatGroup.findOne({ _id: groupId, "members.user": senderId }) : null;
    if (receiverId && !receiver) {
      return res.status(404).json({ message: "Receiver user not found." });
    }
    if (groupId && !group) return res.status(403).json({ message: "Group not found or you are not a member." });
    if (receiver && receiver._id.toString() !== senderId.toString()) {
      const hasBlockedSender = receiver.blockedUsers?.some((id) => id.toString() === senderId.toString());
      if (hasBlockedSender) return res.status(403).json({ message: "Cannot send messages to this user." });
    }

    const messageData = {
      sender: senderId,
      receiver: receiverId || null,
      group: groupId || null,
      subject: subject || "",
      body: body || "",
      viewOnce: req.body?.viewOnce === "true",
    };
    if (scheduledFor) {
      const scheduleDate = new Date(scheduledFor);
      if (Number.isNaN(scheduleDate.getTime()) || scheduleDate <= new Date()) return res.status(400).json({ message: "Scheduled time must be in the future." });
      messageData.scheduledFor = scheduleDate;
    }
    if (group && group.disappearingDuration !== "off") messageData.expiresAt = new Date(Date.now() + (group.disappearingDuration === "24h" ? 86400000 : 604800000));
    if (poll) {
      let parsedPoll;
      try { parsedPoll = typeof poll === "string" ? JSON.parse(poll) : poll; } catch { return res.status(400).json({ message: "Invalid poll." }); }
      if (!parsedPoll?.question?.trim() || !Array.isArray(parsedPoll.options) || parsedPoll.options.filter((option) => option?.trim()).length < 2) return res.status(400).json({ message: "A poll needs a question and at least two options." });
      messageData.poll = { question: parsedPoll.question.trim(), options: parsedPoll.options.filter((option) => option?.trim()).slice(0, 10).map((text) => ({ text: text.trim(), votes: [] })) };
    }
    const usernames = (body || "").match(/@([a-zA-Z0-9_.-]+)/g) || [];
    if (usernames.length) {
      const mentioned = await User.find({ username: { $in: usernames.map((name) => name.slice(1)) } }).select("_id");
      messageData.mentions = mentioned.map((user) => user._id);
    }
    if (replyTo) {
      const original = await Message.findOne({ _id: replyTo, $or: [{ sender: senderId }, { receiver: senderId }, { group: groupId }] });
      if (!original) return res.status(404).json({ message: "The message you are replying to is unavailable." });
      messageData.replyTo = original._id;
    }

    if (hasFile) {
      messageData.attachments = files.map((file) => ({ fileUrl: `/uploads/message-files/${file.filename}`, fileName: file.originalname, fileType: file.mimetype, fileSize: file.size }));
      // Preserve the original attachment fields for existing clients.
      const [firstFile] = files;
      messageData.fileUrl = messageData.attachments[0].fileUrl;
      messageData.fileName = firstFile.originalname;
      messageData.fileType = firstFile.mimetype;
      messageData.fileSize = firstFile.size;
    }

    // A self-message is a private note. It is already read by its author.
    const isSelfMessage = receiver && senderId.toString() === receiver._id.toString();
    if (isSelfMessage) {
      messageData.isRead = true;
      messageData.readAt = new Date();
    }
    if (group) {
      messageData.readBy = [senderId];
      messageData.groupReadReceipts = [{ user: senderId, readAt: new Date() }];
    }

    const message = new Message(messageData);
    await message.save();
    if (!message.scheduledFor) {
      if (group) group.members.forEach((member) => req.app.get("io")?.to(`user:${member.user}`).emit("message:new", { message }));
      else req.app.get("io")?.to(`user:${receiverId}`).emit("message:new", { message });
    }

    // Do not create a redundant notification for private notes.
    if (group && !message.scheduledFor) {
      const recipients = group.members.filter((member) => member.user.toString() !== senderId.toString());
      await Notification.insertMany(recipients.map((member) => ({
        recipient: member.user,
        title: `New group message in ${group.name}`,
        message: hasBody ? body.substring(0, 80) : "Sent an attachment",
      })));
    }
    if (isSelfMessage || group || message.scheduledFor) {
      return res.status(201).json({ message: "Message sent successfully", data: message });
    }
    if (receiver.mutedChats?.some((id) => id.toString() === senderId.toString())) {
      return res.status(201).json({ message: "Message sent successfully", data: message });
    }

    // Create inside-app Notification for the receiver
    const safeBody = body || "";
    let notifMsg;
    if (hasFile && hasBody) {
      notifMsg = `Sent a file with caption: ${safeBody.substring(0, 40)}${safeBody.length > 40 ? "..." : ""}`;
    } else if (hasFile) {
      notifMsg = `Sent ${files.length > 1 ? `${files.length} files` : `a file: ${files[0].originalname}`}`;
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
    await Message.updateMany({ isPinned: true, pinnedUntil: { $ne: null, $lte: new Date() } }, { isPinned: false, pinnedUntil: null });
    await Message.deleteMany({ expiresAt: { $ne: null, $lte: new Date() } });
    await releaseScheduledMessages(req.app.get("io"));

    const currentUser = await User.findById(userId).select("blockedUsers").lean();
    const blockedUsers = currentUser?.blockedUsers || [];
    const inbox = await Message.find({ receiver: userId, sender: { $nin: blockedUsers }, hiddenFor: { $ne: userId }, scheduledFor: null })
      .populate("sender", "username email role")
      .populate({ path: "replyTo", select: "body fileName sender", populate: { path: "sender", select: "username" } })
      .sort({ createdAt: -1 });

    const sent = await Message.find({ sender: userId, hiddenFor: { $ne: userId }, scheduledFor: null })
      .populate("receiver", "username email role")
      .populate({ path: "replyTo", select: "body fileName sender", populate: { path: "sender", select: "username" } })
      .sort({ createdAt: -1 });

    const groups = await ChatGroup.find({ "members.user": userId }).select("_id").lean();
    const groupMessages = await Message.find({ group: { $in: groups.map((group) => group._id) }, scheduledFor: null, hiddenFor: { $ne: userId } }).populate("sender", "username email role").sort({ createdAt: -1 });
    res.json({
      inbox: inbox.map((message) => redactViewOnceMessage(message, userId)),
      sent: sent.map((message) => redactViewOnceMessage(message, userId)),
      groupMessages: groupMessages.map((message) => redactViewOnceMessage(message, userId)),
    });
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
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!message) {
      return res.status(404).json({ message: "Message not found or unauthorized" });
    }
    req.app.get("io")?.to(`user:${message.sender}`).emit("message:read", { messageId: message._id, readAt: message.readAt });

    res.json({ message: "Message marked as read", data: message });
  } catch (err) {
    console.error("Mark message read error:", err);
    res.status(500).json({ message: "Failed to update message" });
  }
};

const viewOnceMessage = async (req, res) => {
  try {
    const userId = req.user._id;
    const groupIds = (await ChatGroup.find({ "members.user": userId }).select("_id").lean()).map((group) => group._id);
    const message = await Message.findOne({
      _id: req.params.id,
      viewOnce: true,
      $or: [{ receiver: userId }, { group: { $in: groupIds } }],
    });
    if (!message) return res.status(404).json({ message: "View-once message not found." });
    if (message.viewedBy.some((id) => id.toString() === userId.toString())) {
      return res.status(410).json({ message: "This view-once message has already been viewed." });
    }

    const hasAttachment = Boolean(message.fileUrl || message.attachments?.length);
    if (hasAttachment) {
      // Files are streamed through the protected route below. Do not expose
      // their public upload paths in this response.
      const data = message.toObject();
      const attachments = data.attachments?.length ? data.attachments : [{ fileUrl: data.fileUrl, fileName: data.fileName, fileType: data.fileType, fileSize: data.fileSize }];
      data.attachments = attachments.map((attachment, index) => ({
        ...attachment,
        fileUrl: `/api/messages/${message._id}/view-once/attachment/${index}`,
      }));
      data.fileUrl = data.attachments[0].fileUrl;
      // A media view-once message is consumed by the protected stream, so do
      // not reveal an accompanying caption through a repeatable JSON request.
      data.body = "";
      return res.json({ data });
    }

    // Claim a text-only message before returning sensitive content, so
    // simultaneous requests cannot retrieve it more than once.
    const claimed = await Message.findOneAndUpdate(
      { _id: message._id, viewedBy: { $ne: userId } },
      { $addToSet: { viewedBy: userId }, $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!claimed) return res.status(410).json({ message: "This view-once message has already been viewed." });
    res.json({ data: claimed });
  } catch (err) {
    console.error("View-once message error:", err);
    res.status(500).json({ message: "Unable to open view-once message." });
  }
};

const streamViewOnceAttachment = async (req, res) => {
  try {
    const userId = req.user._id;
    const groupIds = (await ChatGroup.find({ "members.user": userId }).select("_id").lean()).map((group) => group._id);
    const message = await Message.findOne({
      _id: req.params.id,
      viewOnce: true,
      $or: [{ receiver: userId }, { group: { $in: groupIds } }],
    }).lean();
    if (!message) return res.status(404).end();
    if ((message.viewedBy || []).some((id) => id.toString() === userId.toString())) return res.status(410).end();

    const attachments = message.attachments?.length ? message.attachments : (message.fileUrl ? [{ fileUrl: message.fileUrl }] : []);
    const attachment = attachments[Number(req.params.index)];
    if (!attachment?.fileUrl || !Number.isInteger(Number(req.params.index))) return res.status(404).end();

    const claimed = await Message.findOneAndUpdate(
      { _id: message._id, viewedBy: { $ne: userId } },
      { $addToSet: { viewedBy: userId }, $set: { isRead: true, readAt: new Date() } }
    );
    if (!claimed) return res.status(410).end();
    return res.sendFile(attachment.fileUrl.slice("/uploads/message-files/".length), { root: require("path").join(__dirname, "..", "uploads", "message-files") });
  } catch (err) {
    console.error("View-once attachment error:", err);
    return res.status(500).end();
  }
};

const protectViewOnceAttachment = async (req, res, next) => {
  try {
    const fileUrl = `/uploads/message-files${decodeURIComponent(req.path)}`;
    const exists = await Message.exists({ viewOnce: true, $or: [{ fileUrl }, { "attachments.fileUrl": fileUrl }] });
    if (exists) return res.status(404).end();
    return next();
  } catch (err) {
    return next(err);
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
    const currentUserId = req.user._id.toString();
    const currentUser = await User.findById(currentUserId).select("pinnedChats mutedChats archivedChats blockedUsers").lean();
    const pinnedChatIds = new Set((currentUser?.pinnedChats || []).map((id) => id.toString()));
    // Include the current user so they can use Messages as a private notes chat.
    const users = await User.find({ _id: { $nin: currentUser?.blockedUsers || [] } }, "username email phone role department profileImage lastSeen").lean();
    res.json(users.map((user) => ({
      ...user,
      isSelf: user._id.toString() === currentUserId,
      isPinned: pinnedChatIds.has(user._id.toString()),
      isMuted: (currentUser?.mutedChats || []).some((id) => id.toString() === user._id.toString()),
      isArchived: (currentUser?.archivedChats || []).some((id) => id.toString() === user._id.toString()),
      isBlocked: (currentUser?.blockedUsers || []).some((id) => id.toString() === user._id.toString()),
    })));
  } catch (err) {
    console.error("Get messageable users error:", err);
    res.status(500).json({ message: "Failed to load users" });
  }
};

const updateChatPreference = async (req, res) => {
  const { action } = req.body || {};
  const validActions = ["mute", "archive", "block"];
  if (!validActions.includes(action)) return res.status(400).json({ message: "Invalid chat preference." });
  const user = await User.findById(req.user._id);
  const chatUser = await User.findById(req.params.userId);
  if (!chatUser || user._id.equals(chatUser._id)) return res.status(404).json({ message: "Chat user not found." });
  const field = `${action === "block" ? "blockedUsers" : `${action}dChats`}`;
  const exists = user[field].some((id) => id.toString() === chatUser._id.toString());
  if (exists) user[field].pull(chatUser._id); else user[field].addToSet(chatUser._id);
  await user.save();
  res.json({ [action]: !exists });
};

const getBlockedUsers = async (req, res) => {
  const user = await User.findById(req.user._id).populate("blockedUsers", "username email role department profileImage");
  res.json((user?.blockedUsers || []).map((blockedUser) => ({ ...blockedUser.toObject(), isBlocked: true })));
};

const togglePinnedChat = async (req, res) => {
  try {
    const userId = req.user._id;
    const chatUser = await User.findById(req.params.userId);
    if (!chatUser) return res.status(404).json({ message: "Chat user not found." });
    if (userId.toString() === chatUser._id.toString()) {
      return res.json({ isPinned: false });
    }
    const user = await User.findById(userId);
    const isPinned = user.pinnedChats.some((id) => id.toString() === chatUser._id.toString());
    if (isPinned) user.pinnedChats.pull(chatUser._id);
    else user.pinnedChats.addToSet(chatUser._id);
    await user.save();
    res.json({ isPinned: !isPinned });
  } catch (err) {
    res.status(500).json({ message: "Failed to update pinned chat." });
  }
};

const editMessage = async (req, res) => {
  const body = req.body?.body?.trim();
  if (!body) return res.status(400).json({ message: "Message text is required." });
  const message = await Message.findOneAndUpdate(
    { _id: req.params.id, sender: req.user._id },
    { body, editedAt: new Date() },
    { new: true }
  );
  if (!message) return res.status(404).json({ message: "Message not found or cannot be edited." });
  res.json({ data: message });
};

const deleteMessage = async (req, res) => {
  const message = await Message.findOneAndDelete({ _id: req.params.id, sender: req.user._id });
  if (!message) return res.status(404).json({ message: "Message not found or cannot be deleted." });
  res.json({ message: "Message deleted." });
};

const deleteChat = async (req, res) => {
  const userId = req.user._id;
  const chatUserId = req.params.userId;
  await Message.updateMany({ $or: [{ sender: userId, receiver: chatUserId }, { sender: chatUserId, receiver: userId }] }, { $addToSet: { hiddenFor: userId } });
  res.json({ message: "Chat removed from your inbox." });
};

const togglePinnedMessage = async (req, res) => {
  const groupIds = (await ChatGroup.find({ "members.user": req.user._id }).select("_id").lean()).map((group) => group._id);
  const message = await Message.findOne({ _id: req.params.id, $or: [{ sender: req.user._id }, { receiver: req.user._id }, { group: { $in: groupIds } }] });
  if (!message) return res.status(404).json({ message: "Message not found." });
  const duration = req.body?.duration;
  const durationMs = { "1h": 3600000, "1d": 86400000, "1w": 604800000 }[duration];
  message.isPinned = !message.isPinned;
  message.pinnedAt = message.isPinned ? new Date() : null;
  message.pinnedBy = message.isPinned ? req.user._id : null;
  message.pinnedUntil = message.isPinned && durationMs ? new Date(Date.now() + durationMs) : null;
  await message.save();
  if (message.group) {
    const group = await ChatGroup.findById(message.group).lean();
    const log = await Message.create({
      sender: req.user._id,
      group: message.group,
      body: `${req.user.username} ${message.isPinned ? "pinned" : "unpinned"} a message`,
      systemEvent: message.isPinned ? "message_pinned" : "message_unpinned",
    });
    group?.members.forEach((member) => req.app.get("io")?.to(`user:${member.user}`).emit("message:new", { message: log }));
  }
  res.json({ data: message });
};

const toggleStarredMessage = async (req, res) => {
  const message = await Message.findOne({ _id: req.params.id, $or: [{ sender: req.user._id }, { receiver: req.user._id }] });
  if (!message) return res.status(404).json({ message: "Message not found." });
  const userId = req.user._id;
  const isStarred = message.starredBy.some((id) => id.toString() === userId.toString());
  if (isStarred) message.starredBy.pull(userId); else message.starredBy.addToSet(userId);
  await message.save();
  res.json({ data: message });
};

const toggleReaction = async (req, res) => {
  const { emoji } = req.body || {};
  if (!emoji || !["like", "love", "laugh", "surprised", "sad", "angry", "thanks"].includes(emoji)) return res.status(400).json({ message: "Invalid reaction." });
  const groupIds = (await ChatGroup.find({ "members.user": req.user._id }).select("_id").lean()).map((group) => group._id);
  const message = await Message.findOne({ _id: req.params.id, $or: [{ sender: req.user._id }, { receiver: req.user._id }, { group: { $in: groupIds } }] });
  if (!message) return res.status(404).json({ message: "Message not found." });
  let reaction = message.reactions.find((item) => item.emoji === emoji);
  if (!reaction) { message.reactions.push({ emoji, users: [req.user._id] }); }
  else if (reaction.users.some((id) => id.toString() === req.user._id.toString())) reaction.users.pull(req.user._id);
  else reaction.users.addToSet(req.user._id);
  message.reactions = message.reactions.filter((item) => item.users.length);
  await message.save();
  res.json({ data: message });
};

const readGroupConversation = async (req, res) => {
  const group = await ChatGroup.findOne({ _id: req.params.groupId, "members.user": req.user._id });
  if (!group) return res.status(404).json({ message: "Group not found." });
  const unreadMessages = await Message.find({ group: group._id, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id }, scheduledFor: null });
  const readAt = new Date();
  await Promise.all(unreadMessages.map((message) => Message.updateOne({ _id: message._id }, { $addToSet: { readBy: req.user._id, groupReadReceipts: { user: req.user._id, readAt } } })));
  res.json({ message: "Group conversation marked as read." });
};

const forwardMessage = async (req, res) => {
  const { receiverId } = req.body || {};
  if (!receiverId) return res.status(400).json({ message: "Choose a recipient." });
  const original = await Message.findOne({ _id: req.params.id, $or: [{ sender: req.user._id }, { receiver: req.user._id }] });
  const receiver = await User.findById(receiverId);
  if (!original || !receiver) return res.status(404).json({ message: "Message or recipient not found." });
  if (receiver.blockedUsers?.some((id) => id.toString() === req.user._id.toString())) {
    return res.status(403).json({ message: "Cannot send messages to this user." });
  }
  const message = await Message.create({
    sender: req.user._id, receiver: receiverId, body: original.body, subject: original.subject,
    fileUrl: original.fileUrl, fileName: original.fileName, fileType: original.fileType, fileSize: original.fileSize,
    attachments: original.attachments, forwardedFrom: original._id,
    isRead: req.user._id.toString() === receiverId.toString(),
  });
  req.app.get("io")?.to(`user:${receiverId}`).emit("message:new", { message });
  res.status(201).json({ data: message });
};

const votePoll = async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message?.poll?.options?.length) return res.status(404).json({ message: "Poll not found." });
  const isParticipant = message.group
    ? await ChatGroup.exists({ _id: message.group, "members.user": req.user._id })
    : [message.sender?.toString(), message.receiver?.toString()].includes(req.user._id.toString());
  if (!isParticipant) return res.status(403).json({ message: "Not allowed to vote in this poll." });
  const optionIndex = Number(req.body?.optionIndex);
  if (!Number.isInteger(optionIndex) || !message.poll.options[optionIndex]) return res.status(400).json({ message: "Invalid poll option." });
  message.poll.options.forEach((option) => option.votes.pull(req.user._id));
  message.poll.options[optionIndex].votes.addToSet(req.user._id);
  await message.save();
  if (message.group) {
    const group = await ChatGroup.findById(message.group).lean();
    group?.members.forEach((member) => req.app.get("io")?.to(`user:${member.user}`).emit("message:updated", { message }));
  } else req.app.get("io")?.to(`user:${message.sender}`).emit("message:updated", { message });
  res.json({ data: message });
};

// Mark all messages in a conversation as read
const readConversation = async (req, res) => {
  try {
    const userId = req.user._id;
    const { senderId } = req.params;

    await Message.updateMany(
      { sender: senderId, receiver: userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );
    req.app.get("io")?.to(`user:${senderId}`).emit("message:read", { readerId: userId });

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
  viewOnceMessage,
  streamViewOnceAttachment,
  protectViewOnceAttachment,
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
  releaseScheduledMessages,
  readGroupConversation,
};
