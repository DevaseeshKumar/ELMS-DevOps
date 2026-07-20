/**
 * Chatbot API Integration Tests
 * Covers: POST /api/chatbot/ask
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
const app = require("../server");
require("./setup");

describe("Chatbot API — /api/chatbot", () => {
  // ─── POST /api/chatbot/ask ────────────────────────────────────────────────
  describe("POST /ask", () => {
    it("should return a greeting response", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "Hello",
          user: { username: "TestUser", role: "employee", department: "IT" },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toBeDefined();
      expect(res.body.reply).toMatch(/hello/i);
      expect(res.body.suggestedQuestions).toBeDefined();
      expect(Array.isArray(res.body.suggestedQuestions)).toBe(true);
    });

    it("should return leave-related information", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "How do I apply for leave?",
          user: {
            username: "EmpUser",
            role: "employee",
            department: "Engineering",
            employeeId: "EMP100",
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toMatch(/leave/i);
    });

    it("should return leave info for HR role", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "How to handle leave requests?",
          user: { username: "HRUser", role: "hr", department: "HR" },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toMatch(/hr/i);
    });

    it("should return leave info for admin role", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "Show me pending leaves",
          user: { username: "AdminUser", role: "admin" },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toMatch(/admin/i);
    });

    it("should return password management info", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "How to reset password?",
          user: { username: "TestUser", role: "employee" },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toMatch(/password/i);
    });

    it("should return profile info", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "Show my profile details",
          user: {
            username: "TestUser",
            email: "test@test.com",
            role: "employee",
            department: "IT",
            phone: "1234567890",
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toMatch(/profile/i);
    });

    it("should return support/contact info", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "How to contact support?",
          user: { username: "TestUser", role: "employee" },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toMatch(/support|communication/i);
    });

    it("should return about/ELMS info", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "What is ELMS?",
          user: { username: "TestUser", role: "employee" },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toMatch(/elms/i);
    });

    it("should return a fallback for unrecognized queries", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({
          message: "xyzzy random gibberish 12345",
          user: { username: "TestUser", role: "employee" },
        });

      expect(res.status).toBe(200);
      expect(res.body.reply).toBeDefined();
      expect(res.body.suggestedQuestions.length).toBeGreaterThan(0);
    });

    it("should return 400 for missing message", async () => {
      const res = await request(app).post("/api/chatbot/ask").send({});

      expect(res.status).toBe(400);
    });

    it("should return 400 for non-string message", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({ message: 12345 });

      expect(res.status).toBe(400);
    });

    it("should handle missing user context gracefully", async () => {
      const res = await request(app)
        .post("/api/chatbot/ask")
        .send({ message: "Hello" });

      expect(res.status).toBe(200);
      expect(res.body.reply).toBeDefined();
    });
  });
});
