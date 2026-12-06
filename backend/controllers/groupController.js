const ChatGroup = require("../models/ChatGroup");
const Message = require("../models/Message");
const User = require("../models/User");

const memberFor = (group, userId) => group.members.find((member) => member.user.toString() === userId.toString());
const canManage = (group, userId) => ["owner", "admin"].includes(memberFor(group, userId)?.role);

const createGroupSystemMessage = async (req, group, body, systemEvent) => {
  const message = await Message.create({ sender: req.user._id, group: group._id, body, systemEvent });
  group.members.forEach((member) => req.app.get("io")?.to(`user:${member.user}`).emit("message:new", { message }));
  return message;
};

const listGroups = async (req, res) => {
  const groups = await ChatGroup.find({ "members.user": req.user._id }).populate("members.user", "username profileImage role department").sort({ updatedAt: -1 });
  const user = await User.findById(req.user._id).select("pinnedGroups mutedGroups archivedGroups").lean();
  const has = (field, id) => (user?.[field] || []).some((groupId) => groupId.toString() === id.toString());
  res.json(groups.map((group) => ({ ...group.toObject(), isPinned: has("pinnedGroups", group._id), isMuted: has("mutedGroups", group._id), isArchived: has("archivedGroups", group._id) })));
};

const createGroup = async (req, res) => {
  const { name, description, memberIds = [], disappearingDuration = "off" } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ message: "Group name is required." });
  const uniqueMembers = [...new Set(memberIds.map(String).filter((id) => id !== req.user._id.toString()))];
  const users = await User.find({ _id: { $in: uniqueMembers } }).select("_id");
  const group = await ChatGroup.create({ name: name.trim(), description: description || "", disappearingDuration, members: [{ user: req.user._id, role: "owner" }, ...users.map((user) => ({ user: user._id, role: "member" }))] });
  await group.populate("members.user", "username profileImage role department");
  await createGroupSystemMessage(req, group, `${req.user.username} created this group`, "group_created");
  res.status(201).json(group);
};

const updateGroup = async (req, res) => {
  const group = await ChatGroup.findById(req.params.groupId);
  if (!group || !canManage(group, req.user._id)) return res.status(403).json({ message: "Only group owners and admins can edit this group." });
  const { name, description, disappearingDuration } = req.body || {};
  const previousDuration = group.disappearingDuration;
  if (name?.trim()) group.name = name.trim();
  if (typeof description === "string") group.description = description;
  if (["off", "24h", "7d"].includes(disappearingDuration)) group.disappearingDuration = disappearingDuration;
  await group.save();
  await group.populate("members.user", "username profileImage role department email");
  if (disappearingDuration && disappearingDuration !== previousDuration) await createGroupSystemMessage(req, group, `${req.user.username} turned disappearing messages ${disappearingDuration === "off" ? "off" : `on (${disappearingDuration === "24h" ? "24 hours" : "7 days"})`}`, "disappearing_changed");
  res.json(group);
};

const updateMember = async (req, res) => {
  const group = await ChatGroup.findById(req.params.groupId);
  if (!group || !canManage(group, req.user._id)) return res.status(403).json({ message: "Only group owners and admins can manage members." });
  const target = memberFor(group, req.params.userId);
  if (!target) return res.status(404).json({ message: "Member not found." });
  const actor = memberFor(group, req.user._id);
  if (target.role === "owner" || (actor.role !== "owner" && target.role === "admin")) return res.status(403).json({ message: "You cannot change this member's role." });
  const { action, role } = req.body || {};
  const targetName = (await User.findById(req.params.userId).select("username").lean())?.username || "A member";
  if (action === "remove") group.members = group.members.filter((member) => member.user.toString() !== req.params.userId);
  else if (["admin", "member"].includes(role)) target.role = role;
  else return res.status(400).json({ message: "Invalid member action." });
  await group.save();
  await group.populate("members.user", "username profileImage role department email");
  await createGroupSystemMessage(req, group, action === "remove" ? `${req.user.username} removed ${targetName}` : `${req.user.username} made ${targetName} ${role}`, action === "remove" ? "member_removed" : "role_changed");
  res.json(group);
};

const addMembers = async (req, res) => {
  const group = await ChatGroup.findById(req.params.groupId);
  if (!group || !canManage(group, req.user._id)) return res.status(403).json({ message: "Only group owners and admins can add members." });
  const ids = [...new Set((req.body?.memberIds || []).map(String))];
  const users = await User.find({ _id: { $in: ids } }).select("_id username");
  const added = [];
  users.forEach((user) => { if (!memberFor(group, user._id)) { group.members.push({ user: user._id, role: "member" }); added.push(user); } });
  await group.save();
  await group.populate("members.user", "username profileImage role department email");
  for (const user of added) await createGroupSystemMessage(req, group, `${req.user.username} added ${user.username}`, "member_added");
  res.json(group);
};

const updateGroupPreference = async (req, res) => {
  const { action } = req.body || {};
  if (!["pin", "mute", "archive"].includes(action)) return res.status(400).json({ message: "Invalid group preference." });
  const group = await ChatGroup.findOne({ _id: req.params.groupId, "members.user": req.user._id });
  if (!group) return res.status(404).json({ message: "Group not found." });
  const user = await User.findById(req.user._id);
  const field = action === "pin" ? "pinnedGroups" : `${action}dGroups`;
  const exists = user[field].some((id) => id.toString() === group._id.toString());
  if (exists) user[field].pull(group._id); else user[field].addToSet(group._id);
  await user.save();
  res.json({ [action]: !exists });
};

const uploadGroupImage = async (req, res) => {
  const group = await ChatGroup.findById(req.params.groupId);
  if (!group || !canManage(group, req.user._id)) return res.status(403).json({ message: "Only group owners and admins can update the group photo." });
  if (!req.file) return res.status(400).json({ message: "Choose an image file." });
  if (!req.file.mimetype.startsWith("image/")) return res.status(400).json({ message: "Group photo must be an image." });
  group.image = `/uploads/message-files/${req.file.filename}`;
  await group.save();
  await group.populate("members.user", "username profileImage role department email");
  await createGroupSystemMessage(req, group, `${req.user.username} changed the group photo`, "group_photo_changed");
  res.json(group);
};

const clearGroupChat = async (req, res) => {
  const group = await ChatGroup.findOne({ _id: req.params.groupId, "members.user": req.user._id });
  if (!group) return res.status(404).json({ message: "Group not found." });
  await Message.updateMany({ group: group._id }, { $addToSet: { hiddenFor: req.user._id } });
  res.json({ message: "Group chat cleared for you." });
};

const exportGroup = async (req, res) => {
  const group = await ChatGroup.findOne({ _id: req.params.groupId, "members.user": req.user._id });
  if (!group) return res.status(404).json({ message: "Group not found." });
  const messages = await Message.find({ group: group._id, scheduledFor: null }).populate("sender", "username").sort({ createdAt: 1 }).lean();
  const format = req.query.format === "csv" ? "csv" : "json";
  if (format === "csv") {
    const safe = (value) => `"${String(value || "").replaceAll('"', '""')}"`;
    const rows = ["sent_at,sender,message,mentions", ...messages.map((message) => [message.createdAt.toISOString(), message.sender?.username, message.body || message.fileName, (message.mentions || []).join("|")].map(safe).join(","))];
    res.type("text/csv").attachment(`${group.name}-chat.csv`).send(rows.join("\n"));
  } else res.attachment(`${group.name}-chat.json`).json({ group: group.name, exportedAt: new Date(), messages });
};

module.exports = { listGroups, createGroup, updateGroup, addMembers, updateMember, updateGroupPreference, uploadGroupImage, clearGroupChat, exportGroup, memberFor, canManage, createGroupSystemMessage };
