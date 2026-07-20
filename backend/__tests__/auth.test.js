/**
 * Auth API Integration Tests
 * Covers: POST /login, POST /forgot-password, POST /reset-password/:token,
 *         POST /refresh, GET /me
 */

// ── Environment & mocks must be set BEFORE requiring the app ─────────────────
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-for-elms";

// Mock email service — prevent real emails
jest.mock("../utils/emailService", () => ({
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  sendAdminWelcomeEmail: jest.fn().mockResolvedValue(true),
  sendHRApprovalEmail: jest.fn().mockResolvedValue(true),
  sendHRRejectionEmail: jest.fn().mockResolvedValue(true),
  sendEmployeeWelcomeEmail: jest.fn().mockResolvedValue(true),
  sendLeaveDecisionEmail: jest.fn().mockResolvedValue(true),
}));

// Mock audit logger — prevent side effects
jest.mock("../utils/auditLogger", () => ({
  recordAuditLog: jest.fn().mockResolvedValue(true),
  auditMiddleware: (req, _res, next) => next(),
  trackRouteVisit: jest.fn().mockResolvedValue(true),
}));

const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../server");
const User = require("../models/User");
const {
  TEST_PASSWORD,
  getTestAdmin,
  getTestHR,
  getTestHRUnapproved,
  getTestEmployee,
  getAdminCookie,
  getEmployeeCookie,
} = require("./setup");
const { generateTestToken, buildCookieHeader } = require("./helpers/auth");

describe("Auth API — /api/auth", () => {
  // ─── POST /api/auth/login ────────────────────────────────────────────────
  describe("POST /login", () => {
    it("should login an admin with valid credentials", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "admin@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Login successful");
      expect(res.body.role).toBe("admin");
      // Should set cookies
      const cookies = res.headers["set-cookie"];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith("token="))).toBe(true);
    });

    it("should login an employee with valid credentials", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "employee@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.role).toBe("employee");
      expect(res.body.employeeId).toBe("EMP001");
    });

    it("should login an approved HR with valid credentials", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "hr@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.role).toBe("hr");
    });

    it("should reject unapproved HR login", async () => {
      // Unapproved HR has no password, but even if they did, they should be blocked
      const unapprovedHR = getTestHRUnapproved();
      // Set a password for this test
      const bcrypt = require("bcryptjs");
      unapprovedHR.password = bcrypt.hashSync(TEST_PASSWORD, 10);
      await unapprovedHR.save();

      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "hr-unapproved@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/not been approved/i);
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app).post("/api/auth/login").send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/required/i);
    });

    it("should return 401 for wrong password", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "admin@test.com", password: "WrongPass123" });

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/invalid/i);
    });

    it("should return 401 for non-existent user", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "nobody@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(401);
    });
  });

  // ─── POST /api/auth/forgot-password ──────────────────────────────────────
  describe("POST /forgot-password", () => {
    it("should send a reset email for a valid user", async () => {
      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "admin@test.com" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/reset link sent/i);
    });

    it("should return 400 for missing email", async () => {
      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({});

      expect(res.status).toBe(400);
    });

    it("should return 404 for non-existent email", async () => {
      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "ghost@test.com" });

      expect(res.status).toBe(404);
    });
  });

  // ─── POST /api/auth/reset-password/:token ────────────────────────────────
  describe("POST /reset-password/:token", () => {
    it("should reset password with a valid token", async () => {
      // Set a reset token on the admin user
      const admin = getTestAdmin();
      admin.resetToken = "valid-reset-token-auth";
      admin.resetTokenExpiry = Date.now() + 15 * 60 * 1000;
      await admin.save();

      const res = await request(app)
        .post("/api/auth/reset-password/valid-reset-token-auth")
        .send({ newPassword: "NewPassword123" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/reset successful/i);

      // Restore original password for other tests
      const bcrypt = require("bcryptjs");
      admin.password = bcrypt.hashSync(TEST_PASSWORD, 10);
      await admin.save();
    });

    it("should return 400 for an invalid/expired token", async () => {
      const res = await request(app)
        .post("/api/auth/reset-password/invalid-token-xyz")
        .send({ newPassword: "NewPassword123" });

      expect(res.status).toBe(400);
    });

    it("should return 400 for missing new password", async () => {
      const res = await request(app)
        .post("/api/auth/reset-password/some-token")
        .send({});

      expect(res.status).toBe(400);
    });
  });

  // ─── POST /api/auth/refresh ──────────────────────────────────────────────
  describe("POST /refresh", () => {
    it("should refresh the access token with a valid refresh token", async () => {
      // Reload admin from DB to avoid Mongoose VersionError from concurrent test modifications
      const adminDoc = await User.findOne({ email: "admin@test.com" });
      const refreshToken = jwt.sign(
        { _id: adminDoc._id },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      // Store the refresh token in the user's record
      adminDoc.refreshTokens = [
        {
          token: refreshToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      ];
      await adminDoc.save();

      const res = await request(app)
        .post("/api/auth/refresh")
        .set("Cookie", `refreshToken=${refreshToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it("should return 401 when no refresh token cookie is present", async () => {
      const res = await request(app).post("/api/auth/refresh");

      expect(res.status).toBe(401);
    });

    it("should return 401 for an invalid refresh token", async () => {
      const res = await request(app)
        .post("/api/auth/refresh")
        .set("Cookie", "refreshToken=invalid-garbage-token");

      expect(res.status).toBe(401);
    });
  });

  // ─── GET /api/auth/me ────────────────────────────────────────────────────
  describe("GET /me", () => {
    it("should return the logged-in user profile", async () => {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.email).toBe("admin@test.com");
      expect(res.body.password).toBeUndefined();
    });

    it("should return 401 when not authenticated", async () => {
      const res = await request(app).get("/api/auth/me");

      expect(res.status).toBe(401);
    });
  });
});
