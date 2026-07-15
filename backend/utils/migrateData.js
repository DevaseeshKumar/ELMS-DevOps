const mongoose = require("mongoose");
const User = require("../models/User");
const logger = require("./logger");
require("dotenv").config();

const migrate = async () => {
  try {
    const mongoUrl = process.env.mongodburl || "mongodb://localhost:27017/elms";
    await mongoose.connect(mongoUrl);
    logger.info("Connected to MongoDB for migration");

    const db = mongoose.connection.db;

    // Migrate Admins
    const adminsCol = db.collection("admins");
    const adminsCount = await adminsCol.countDocuments().catch(() => 0);
    if (adminsCount > 0) {
      logger.info(`Found ${adminsCount} admins to migrate`);
      const admins = await adminsCol.find().toArray();
      for (const admin of admins) {
        const exists = await User.findOne({ email: admin.email });
        if (!exists) {
          const userDoc = new User({
            role: "admin",
            username: admin.username,
            email: admin.email,
            password: admin.password,
            profileImage: admin.profileImage || "",
            resetToken: admin.resetToken,
            resetTokenExpiry: admin.resetTokenExpiry
          });
          await userDoc.save();
          logger.info(`Migrated admin: ${admin.email}`);
        }
      }
    } else {
      logger.info("No legacy admin documents found to migrate.");
    }

    // Migrate HRs
    const hrsCol = db.collection("hrs");
    const hrsCount = await hrsCol.countDocuments().catch(() => 0);
    if (hrsCount > 0) {
      logger.info(`Found ${hrsCount} HRs to migrate`);
      const hrs = await hrsCol.find().toArray();
      for (const hr of hrs) {
        const exists = await User.findOne({ email: hr.email });
        if (!exists) {
          const userDoc = new User({
            role: "hr",
            username: hr.username,
            email: hr.email,
            password: hr.password,
            profileImage: hr.profileImage || "",
            phone: hr.phone,
            department: hr.department,
            isApproved: hr.isApproved !== undefined ? hr.isApproved : false,
            resetToken: hr.resetToken,
            resetTokenExpiry: hr.resetTokenExpiry
          });
          await userDoc.save();
          logger.info(`Migrated HR: ${hr.email}`);
        }
      }
    } else {
      logger.info("No legacy HR documents found to migrate.");
    }

    // Migrate Employees
    const empsCol = db.collection("employees");
    const empsCount = await empsCol.countDocuments().catch(() => 0);
    if (empsCount > 0) {
      logger.info(`Found ${empsCount} employees to migrate`);
      const emps = await empsCol.find().toArray();
      for (const emp of emps) {
        const exists = await User.findOne({ email: emp.email });
        if (!exists) {
          const userDoc = new User({
            role: "employee",
            username: emp.username,
            email: emp.email,
            password: emp.password,
            profileImage: emp.profileImage || "",
            phone: emp.phone,
            department: emp.department,
            gender: emp.gender,
            employeeId: emp.employeeId,
            totalLeavesPerYear: emp.totalLeavesPerYear !== undefined ? emp.totalLeavesPerYear : 20,
            approvedLeavesCount: emp.approvedLeavesCount || 0,
            unapprovedLeavesCount: emp.unapprovedLeavesCount || 0,
            remainingLeaves: emp.remainingLeaves !== undefined ? emp.remainingLeaves : 20,
            leaveBalance: emp.leaveBalance || {
              earned: { taken: 0, pending: 0 },
              sick: { taken: 0, pending: 0 },
              casual: { taken: 0, pending: 0 }
            },
            resetToken: emp.resetToken,
            resetTokenExpiry: emp.resetTokenExpiry
          });
          await userDoc.save();
          logger.info(`Migrated employee: ${emp.email}`);
        }
      }
    } else {
      logger.info("No legacy employee documents found to migrate.");
    }

    logger.info("Data migration process finished.");
  } catch (err) {
    logger.error("Migration failed: " + err.message);
  } finally {
    await mongoose.connection.close();
    logger.info("Database connection closed");
  }
};

migrate();
