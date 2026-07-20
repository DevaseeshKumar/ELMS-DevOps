const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ["admin", "hr", "employee"],
    required: true
  },
  username: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String
  },
  profileImage: {
    type: String,
    default: ""
  },
  phone: {
    type: String
  },
  department: {
    type: String
  },
  gender: {
    type: String
  },
  
  // HR Specific
  isApproved: {
    type: Boolean,
    default: function() {
      // Admins and Employees don't need approval, HR does
      return this.role !== "hr";
    }
  },

  // Employee Specific
  employeeId: {
    type: String,
    unique: true,
    sparse: true // Allows multiple Admins/HRs without employeeId, but keeps uniqueness for employees
  },
  totalLeavesPerYear: {
    type: Number,
    default: 20
  },
  approvedLeavesCount: {
    type: Number,
    default: 0
  },
  unapprovedLeavesCount: {
    type: Number,
    default: 0
  },
  remainingLeaves: {
    type: Number,
    default: 20
  },
  leaveBalance: {
    earned: {
      taken: { type: Number, default: 0 },
      pending: { type: Number, default: 0 }
    },
    sick: {
      taken: { type: Number, default: 0 },
      pending: { type: Number, default: 0 }
    },
    casual: {
      taken: { type: Number, default: 0 },
      pending: { type: Number, default: 0 }
    }
  },

  // Password reset fields
  resetToken: {
    type: String
  },
  resetTokenExpiry: {
    type: Date
  },
  refreshTokens: [
    {
      token: { type: String, required: true },
      expiresAt: { type: Date, required: true }
    }
  ]
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
