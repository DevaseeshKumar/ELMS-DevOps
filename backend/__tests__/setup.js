/**
 * Global test setup for ELMS backend API tests.
 *
 * - Starts an in-memory MongoDB instance (mongodb-memory-server)
 * - Sets required environment variables
 * - Connects Mongoose to the in-memory database
 * - Seeds test users (admin, HR, employee)
 * - Provides helper functions for test authentication
 */

const { MongoMemoryReplSet } = require("mongodb-memory-server");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { generateTestToken, buildCookieHeader } = require("./helpers/auth");

let mongoServer;

// ─── Test constants ──────────────────────────────────────────────────────────
const TEST_PASSWORD = "TestPassword123";
const HASHED_PASSWORD = bcrypt.hashSync(TEST_PASSWORD, 10);

// Will be populated after seeding
let testAdmin, testHR, testHRUnapproved, testEmployee;

// ─── Before All Tests ────────────────────────────────────────────────────────
beforeAll(async () => {
  // Start in-memory MongoDB
  mongoServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = mongoServer.getUri();

  // Disconnect any existing connection from server.js auto-connect
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  await mongoose.connect(uri);

  // Seed test users
  testAdmin = await User.create({
    role: "admin",
    username: "Test Admin",
    email: "admin@test.com",
    password: HASHED_PASSWORD,
    phone: "1234567890",
  });

  testHR = await User.create({
    role: "hr",
    username: "Test HR",
    email: "hr@test.com",
    password: HASHED_PASSWORD,
    phone: "1234567891",
    department: "Human Resources",
    isApproved: true,
  });

  testHRUnapproved = await User.create({
    role: "hr",
    username: "Unapproved HR",
    email: "hr-unapproved@test.com",
    phone: "1234567892",
    department: "Human Resources",
    isApproved: false,
  });

  testEmployee = await User.create({
    role: "employee",
    username: "Test Employee",
    email: "employee@test.com",
    password: HASHED_PASSWORD,
    phone: "1234567893",
    employeeId: "EMP001",
    department: "Engineering",
    gender: "Male",
  });
});

// ─── After All Tests ─────────────────────────────────────────────────────────
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

// ─── Helper: get authenticated cookie for a role ──────────────────────────────
const getAdminCookie = () => {
  const token = generateTestToken({
    _id: testAdmin._id,
    username: testAdmin.username,
    email: testAdmin.email,
    role: "admin",
  });
  return buildCookieHeader(token);
};

const getHRCookie = () => {
  const token = generateTestToken({
    _id: testHR._id,
    username: testHR.username,
    email: testHR.email,
    role: "hr",
  });
  return buildCookieHeader(token);
};

const getEmployeeCookie = () => {
  const token = generateTestToken({
    _id: testEmployee._id,
    username: testEmployee.username,
    email: testEmployee.email,
    role: "employee",
    employeeId: testEmployee.employeeId,
  });
  return buildCookieHeader(token);
};

// ─── Exports ─────────────────────────────────────────────────────────────────
module.exports = {
  TEST_PASSWORD,
  getTestAdmin: () => testAdmin,
  getTestHR: () => testHR,
  getTestHRUnapproved: () => testHRUnapproved,
  getTestEmployee: () => testEmployee,
  getAdminCookie,
  getHRCookie,
  getEmployeeCookie,
};
