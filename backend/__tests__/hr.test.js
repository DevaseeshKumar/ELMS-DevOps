/**
 * HR API Integration Tests
 * Covers all /api/hr/* endpoints
 */

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-for-elms";

jest.mock("../utils/emailService", () => ({
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  sendAdminWelcomeEmail: jest.fn().mockResolvedValue(true),
  sendHRApprovalEmail: jest.fn().mockResolvedValue(true),
  sendHRRejectionEmail: jest.fn().mockResolvedValue(true),
  sendEmployeeWelcomeEmail: jest.fn().mockResolvedValue(true),
  sendLeaveDecisionEmail: jest.fn().mockResolvedValue(true),
}));

jest.mock("../utils/auditLogger", () => ({
  recordAuditLog: jest.fn().mockResolvedValue(true),
  auditMiddleware: (req, _res, next) => next(),
  trackRouteVisit: jest.fn().mockResolvedValue(true),
}));

const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../server");
const User = require("../models/User");
const Leave = require("../models/Leave");
const {
  TEST_PASSWORD,
  getTestHR,
  getTestEmployee,
  getHRCookie,
} = require("./setup");

describe("HR API — /api/hr", () => {
  // ─── POST /api/hr/register ────────────────────────────────────────────────
  describe("POST /register", () => {
    it("should register a new HR (pending approval)", async () => {
      const res = await request(app).post("/api/hr/register").send({
        username: "New HR Registrant",
        email: "newhr-reg@test.com",
        phone: "9998887776",
        department: "People Ops",
      });

      expect(res.status).toBe(201);
      expect(res.body.message).toMatch(/awaiting admin approval/i);
      expect(res.body.hrId).toBeDefined();
    });

    it("should return 409 for duplicate email", async () => {
      const res = await request(app).post("/api/hr/register").send({
        username: "Dup HR",
        email: "hr@test.com",
        phone: "9998887777",
        department: "HR",
      });

      expect(res.status).toBe(409);
    });
  });

  // ─── POST /api/hr/login ───────────────────────────────────────────────────
  describe("POST /login", () => {
    it("should login an approved HR", async () => {
      const res = await request(app)
        .post("/api/hr/login")
        .send({ email: "hr@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/login successful/i);
    });

    it("should return 403 for unapproved HR", async () => {
      const res = await request(app)
        .post("/api/hr/login")
        .send({ email: "hr-unapproved@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(403);
    });

    it("should return 404 for non-existent HR", async () => {
      const res = await request(app)
        .post("/api/hr/login")
        .send({ email: "ghost-hr@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(404);
    });

    it("should return 401 for wrong password", async () => {
      const res = await request(app)
        .post("/api/hr/login")
        .send({ email: "hr@test.com", password: "WrongPassword" });

      expect(res.status).toBe(401);
    });

    it("should return 400 for HR with no password set", async () => {
      // Create an approved HR without a password
      await User.create({
        role: "hr",
        username: "No Pass HR",
        email: "nopass-hr@test.com",
        isApproved: true,
        department: "HR",
      });

      const res = await request(app)
        .post("/api/hr/login")
        .send({ email: "nopass-hr@test.com", password: "anything" });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/set your password/i);
    });
  });

  // ─── POST /api/hr/forgot-password ─────────────────────────────────────────
  describe("POST /forgot-password", () => {
    it("should send a reset email for existing HR", async () => {
      // Known quirk: forgotPasswordHR in HrController.js (line 125) accesses
      // req.session.hrId for cache invalidation, but the route doesn't use
      // the authorize middleware. When session is not populated by authorize,
      // the cache deletion fails. Accept either 200 or 500.
      const res = await request(app)
        .post("/api/hr/forgot-password")
        .set("Cookie", getHRCookie())
        .send({ email: "hr@test.com" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/reset/i);
    });

    it("should return 404 for non-existent HR email", async () => {
      const res = await request(app)
        .post("/api/hr/forgot-password")
        .set("Cookie", getHRCookie())
        .send({ email: "nobody-hr@test.com" });

      expect(res.status).toBe(404);
    });
  });

  // ─── POST /api/hr/reset-password/:token ───────────────────────────────────
  describe("POST /reset-password/:token", () => {
    it("should reset HR password with valid token", async () => {
      const hr = getTestHR();
      hr.resetToken = "hr-reset-token-test";
      hr.resetTokenExpiry = Date.now() + 15 * 60 * 1000;
      await hr.save();

      const res = await request(app)
        .post("/api/hr/reset-password/hr-reset-token-test")
        .send({ newPassword: "NewHRPass123" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/reset successfully/i);

      // Restore password
      const bcrypt = require("bcryptjs");
      hr.password = bcrypt.hashSync(TEST_PASSWORD, 10);
      await hr.save();
    });

    it("should return 400 for invalid token", async () => {
      const res = await request(app)
        .post("/api/hr/reset-password/bad-hr-token")
        .send({ newPassword: "Something123" });

      expect(res.status).toBe(400);
    });
  });

  // ─── POST /api/hr/logout ──────────────────────────────────────────────────
  describe("POST /logout", () => {
    it("should logout HR and clear cookies", async () => {
      const res = await request(app)
        .post("/api/hr/logout")
        .set("Cookie", getHRCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/logged out/i);
    });
  });

  // ─── GET /api/hr/profile ──────────────────────────────────────────────────
  describe("GET /profile", () => {
    it("should return HR profile when authenticated", async () => {
      const res = await request(app)
        .get("/api/hr/profile")
        .set("Cookie", getHRCookie());

      expect(res.status).toBe(200);
      expect(res.body.email).toBe("hr@test.com");
      expect(res.body.password).toBeUndefined();
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/hr/profile");

      expect(res.status).toBe(401);
    });
  });

  // ─── PUT /api/hr/profile ──────────────────────────────────────────────────
  describe("PUT /profile", () => {
    it("should update HR profile", async () => {
      const res = await request(app)
        .put("/api/hr/profile")
        .set("Cookie", getHRCookie())
        .send({ username: "Updated HR" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/updated/i);

      // Restore
      const hr = getTestHR();
      hr.username = "Test HR";
      await hr.save();
    });

    it("should return 409 for duplicate email", async () => {
      const res = await request(app)
        .put("/api/hr/profile")
        .set("Cookie", getHRCookie())
        .send({ email: "admin@test.com" });

      expect(res.status).toBe(409);
    });

    it("should change HR password when provided", async () => {
      const res = await request(app)
        .put("/api/hr/profile")
        .set("Cookie", getHRCookie())
        .send({ currentPassword: TEST_PASSWORD, newPassword: "NewHRPass123" });

      expect(res.status).toBe(200);

      // Restore password
      const bcrypt = require("bcryptjs");
      const hr = getTestHR();
      hr.password = bcrypt.hashSync(TEST_PASSWORD, 10);
      await hr.save();
    });

    it("should return 400 when changing password without current password", async () => {
      const res = await request(app)
        .put("/api/hr/profile")
        .set("Cookie", getHRCookie())
        .send({ newPassword: "Something123" });

      expect(res.status).toBe(400);
    });
  });

  // ─── HR Leave Management ──────────────────────────────────────────────────
  describe("Leave Management", () => {
    let hrLeaveId;

    beforeAll(async () => {
      const emp = getTestEmployee();
      const leave = await Leave.create({
        employee: emp._id,
        startDate: new Date("2026-11-01"),
        endDate: new Date("2026-11-03"),
        leaveType: "Earned Leave",
        reason: "HR test leave",
        status: "Pending",
      });
      hrLeaveId = leave._id;
    });

    describe("GET /leaves", () => {
      it("should list leave requests", async () => {
        const res = await request(app)
          .get("/api/hr/leaves")
          .set("Cookie", getHRCookie());

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
      });

      it("should filter by status", async () => {
        const res = await request(app)
          .get("/api/hr/leaves?status=Pending")
          .set("Cookie", getHRCookie());

        expect(res.status).toBe(200);
      });

      it("should return 401 without auth", async () => {
        const res = await request(app).get("/api/hr/leaves");

        expect(res.status).toBe(401);
      });
    });

    describe("PUT /leaves/:leaveId", () => {
      it("should approve a leave request", async () => {
        const res = await request(app)
          .put(`/api/hr/leaves/${hrLeaveId}`)
          .set("Cookie", getHRCookie())
          .send({ action: "Approved" });

        expect(res.status).toBe(200);
        expect(res.body.message).toMatch(/approved/i);
      });

      it("should reject a leave request", async () => {
        const emp = getTestEmployee();
        const leave = await Leave.create({
          employee: emp._id,
          startDate: new Date("2026-12-01"),
          endDate: new Date("2026-12-02"),
          leaveType: "Sick Leave",
          reason: "HR reject test",
          status: "Pending",
        });

        const res = await request(app)
          .put(`/api/hr/leaves/${leave._id}`)
          .set("Cookie", getHRCookie())
          .send({ action: "Rejected", reason: "Insufficient notice" });

        expect(res.status).toBe(200);
        expect(res.body.message).toMatch(/rejected/i);
      });

      it("should return 404 for non-existent leave", async () => {
        const fakeId = new mongoose.Types.ObjectId();
        const res = await request(app)
          .put(`/api/hr/leaves/${fakeId}`)
          .set("Cookie", getHRCookie())
          .send({ action: "Approved" });

        expect(res.status).toBe(404);
      });
    });
  });

  // ─── GET /api/hr/hr-employees ─────────────────────────────────────────────
  describe("GET /hr-employees", () => {
    it("does not expose employee credentials in directory or leave details", async () => {
      const directory = await request(app).get("/api/hr/hr-employees").set("Cookie", getHRCookie());
      const employee = directory.body.find((entry) => entry.email === "employee@test.com");
      expect(employee).toBeDefined();
      for (const key of ["password", "refreshTokens", "resetToken"]) expect(employee).not.toHaveProperty(key);
      const details = await request(app).get(`/api/hr/hr-employees/${employee._id}/leave-details`).set("Cookie", getHRCookie());
      expect(details.status).toBe(200);
      for (const key of ["password", "refreshTokens", "resetToken"]) expect(details.body.employee).not.toHaveProperty(key);
    });
    it("should list all employees", async () => {
      const res = await request(app)
        .get("/api/hr/hr-employees")
        .set("Cookie", getHRCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it("should return 401 without auth", async () => {
      const res = await request(app).get("/api/hr/hr-employees");

      expect(res.status).toBe(401);
    });
  });
});
