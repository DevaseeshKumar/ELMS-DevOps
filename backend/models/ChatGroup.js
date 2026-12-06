const mongoose = require("mongoose");

const groupMemberSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  role: { type: String, enum: ["owner", "admin", "member"], default: "member" },
}, { _id: false });

const chatGroupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, default: "", maxlength: 500 },
  image: { type: String, default: "" },
  members: { type: [groupMemberSchema], validate: [(members) => members.length > 0, "A group needs a member."] },
  disappearingDuration: { type: String, enum: ["off", "24h", "7d"], default: "off" },
}, { timestamps: true });

module.exports = mongoose.model("ChatGroup", chatGroupSchema);
