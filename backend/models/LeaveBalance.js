const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema({
  allocation: { type: Number, required: true, default: 8, min: 0 },
  carriedForward: { type: Number, required: true, default: 0, min: 0 },
  adjusted: { type: Number, required: true, default: 0 },
  pending: { type: Number, required: true, default: 0, min: 0 },
  used: { type: Number, required: true, default: 0, min: 0 },
}, { _id: false });

const leaveBalanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  year: { type: Number, required: true, index: true },
  earned: { type: categorySchema, default: () => ({}) },
  sick: { type: categorySchema, default: () => ({}) },
  casual: { type: categorySchema, default: () => ({}) },
  adjustments: [{
    category: { type: String, enum: ["earned", "sick", "casual"], required: true },
    days: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    adjustedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    adjustedAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

leaveBalanceSchema.index({ employee: 1, year: 1 }, { unique: true });

module.exports = mongoose.model("LeaveBalance", leaveBalanceSchema);
