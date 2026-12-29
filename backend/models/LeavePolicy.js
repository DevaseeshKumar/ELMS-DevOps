const mongoose = require("mongoose");

const leavePolicySchema = new mongoose.Schema({
  year: { type: Number, required: true, unique: true, index: true },
  allocations: {
    earned: { type: Number, default: 8, min: 0 },
    sick: { type: Number, default: 8, min: 0 },
    casual: { type: Number, default: 8, min: 0 },
  },
  maxEarnedCarryForward: { type: Number, default: 8, min: 0 },
  approvalMode: { type: String, enum: ["either", "admin", "hr"], default: "either" },
}, { timestamps: true });

module.exports = mongoose.model("LeavePolicy", leavePolicySchema);
