const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      required: true,
      trim: true
    },
    action: {
      type: String,
      required: true,
      trim: true
    },
    actorRole: {
      type: String,
      enum: ["Admin", "HR", "Employee", "Guest"],
      default: "Guest"
    },
    actorId: {
      type: String,
      default: null
    },
    actorName: {
      type: String,
      default: null
    },
    actorEmail: {
      type: String,
      default: null
    },
    method: {
      type: String,
      required: true
    },
    path: {
      type: String,
      required: true
    },
    frontendRoute: {
      type: String,
      default: null
    },
    deviceInfo: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    statusCode: {
      type: Number,
      required: true
    },
    outcome: {
      type: String,
      enum: ["success", "failure"],
      required: true
    },
    ipAddress: {
      type: String,
      default: null
    },
    userAgent: {
      type: String,
      default: null
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorRole: 1, createdAt: -1 });
auditLogSchema.index({ eventType: 1, createdAt: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);