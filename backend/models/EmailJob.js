const mongoose = require("mongoose");
const emailJobSchema = new mongoose.Schema({
  to: { type: String, required: true }, subject: { type: String, required: true }, text: { type: String, required: true },
  status: { type: String, enum: ["pending", "processing", "sent", "failed"], default: "pending", index: true },
  attempts: { type: Number, default: 0 }, lastError: { type: String, default: "" }, nextAttemptAt: { type: Date, default: Date.now, index: true },
  claimId: { type: String, default: null }
}, { timestamps: true });
module.exports = mongoose.model("EmailJob", emailJobSchema);
