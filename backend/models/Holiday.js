const mongoose = require("mongoose");

const holidaySchema = new mongoose.Schema({
  date: { type: Date, required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  year: { type: Number, required: true, index: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

holidaySchema.index({ date: 1 }, { unique: true });
module.exports = mongoose.model("Holiday", holidaySchema);
