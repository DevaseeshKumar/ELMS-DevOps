/**
 * Contact API Integration Tests
 * Covers: POST /inquiry, POST /report-bug, POST /support-request
 */

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-for-elms";
process.env.EMAIL_USER = "test@test.com";
process.env.EMAIL_PASS = "testpass";

// Mock nodemailer used directly in contactController
jest.mock("nodemailer", () => ({
  createTransport: jest.fn().mockReturnValue({
    sendMail: jest.fn().mockResolvedValue({ messageId: "test-id" }),
  }),
}));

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
const app = require("../server");
require("./setup");

describe("Contact API — /api/contact", () => {
  // ─── POST /api/contact/inquiry ────────────────────────────────────────────
  describe("POST /inquiry", () => {
    it("should send an inquiry successfully", async () => {
      const res = await request(app).post("/api/contact/inquiry").send({
        name: "John Doe",
        email: "john@example.com",
        message: "I have a question about ELMS.",
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toMatch(/inquiry sent/i);
    });

    it("should return 400 for missing name", async () => {
      const res = await request(app).post("/api/contact/inquiry").send({
        email: "john@example.com",
        message: "Hello",
      });

      expect(res.status).toBe(400);
    });

    it("should return 400 for missing email", async () => {
      const res = await request(app).post("/api/contact/inquiry").send({
        name: "John",
        message: "Hello",
      });

      expect(res.status).toBe(400);
    });

    it("should return 400 for missing message", async () => {
      const res = await request(app).post("/api/contact/inquiry").send({
        name: "John",
        email: "john@example.com",
      });

      expect(res.status).toBe(400);
    });

    it("should return 400 for empty body", async () => {
      const res = await request(app).post("/api/contact/inquiry").send({});

      expect(res.status).toBe(400);
    });
  });

  // ─── POST /api/contact/report-bug ─────────────────────────────────────────
  describe("POST /report-bug", () => {
    it("should submit a bug report successfully", async () => {
      const res = await request(app).post("/api/contact/report-bug").send({
        name: "Jane Doe",
        email: "jane@example.com",
        bug: "The leave calendar doesn't load on mobile.",
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toMatch(/bug report sent/i);
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app).post("/api/contact/report-bug").send({
        name: "Jane",
      });

      expect(res.status).toBe(400);
    });

    it("should return 400 for missing bug description", async () => {
      const res = await request(app).post("/api/contact/report-bug").send({
        name: "Jane",
        email: "jane@test.com",
      });

      expect(res.status).toBe(400);
    });
  });

  // ─── POST /api/contact/support-request ────────────────────────────────────
  describe("POST /support-request", () => {
    it("should submit a support request successfully", async () => {
      const res = await request(app)
        .post("/api/contact/support-request")
        .send({
          name: "Bob Smith",
          email: "bob@example.com",
          phone: "9876543210",
          reason: "Cannot access my employee dashboard.",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toMatch(/support request sent/i);
    });

    it("should return 400 for missing phone", async () => {
      const res = await request(app)
        .post("/api/contact/support-request")
        .send({
          name: "Bob",
          email: "bob@test.com",
          reason: "Need help",
        });

      expect(res.status).toBe(400);
    });

    it("should return 400 for missing reason", async () => {
      const res = await request(app)
        .post("/api/contact/support-request")
        .send({
          name: "Bob",
          email: "bob@test.com",
          phone: "9876543210",
        });

      expect(res.status).toBe(400);
    });

    it("should return 400 for completely empty body", async () => {
      const res = await request(app)
        .post("/api/contact/support-request")
        .send({});

      expect(res.status).toBe(400);
    });
  });
});
