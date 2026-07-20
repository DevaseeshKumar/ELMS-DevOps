/**
 * Message API Integration Tests
 * Covers all /api/messages/* endpoints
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
const Message = require("../models/Message");
const {
  getTestAdmin,
  getTestEmployee,
  getAdminCookie,
  getEmployeeCookie,
} = require("./setup");

describe("Message API — /api/messages", () => {
  let sentMessageId;

  // ─── POST /api/messages/ ──────────────────────────────────────────────────
  describe("POST /", () => {
    it("should send a text message successfully", async () => {
      const admin = getTestAdmin();
      const emp = getTestEmployee();

      const res = await request(app)
        .post("/api/messages/")
        .set("Cookie", getAdminCookie())
        .field("receiverId", emp._id.toString())
        .field("subject", "Test Subject")
        .field("body", "Hello employee, this is a test message.");

      expect(res.status).toBe(201);
      expect(res.body.message).toMatch(/sent successfully/i);
      expect(res.body.data).toBeDefined();
      sentMessageId = res.body.data._id;
    });

    it("should return 400 for missing receiverId", async () => {
      const res = await request(app)
        .post("/api/messages/")
        .set("Cookie", getAdminCookie())
        .field("body", "No receiver specified");

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/receiver/i);
    });

    it("should return 400 for empty body and no file", async () => {
      const emp = getTestEmployee();
      const res = await request(app)
        .post("/api/messages/")
        .set("Cookie", getAdminCookie())
        .field("receiverId", emp._id.toString())
        .field("body", "");

      expect(res.status).toBe(400);
    });

    it("should return 401 without authentication", async () => {
      const emp = getTestEmployee();
      const res = await request(app)
        .post("/api/messages/")
        .field("receiverId", emp._id.toString())
        .field("body", "Unauthorized message");

      expect(res.status).toBe(401);
    });

    it("should return 404 for non-existent receiver", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .post("/api/messages/")
        .set("Cookie", getAdminCookie())
        .field("receiverId", fakeId.toString())
        .field("body", "Hello ghost");

      expect(res.status).toBe(404);
    });
  });

  // ─── GET /api/messages/ ───────────────────────────────────────────────────
  describe("GET /", () => {
    it("should return inbox and sent messages", async () => {
      const res = await request(app)
        .get("/api/messages/")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.inbox).toBeDefined();
      expect(res.body.sent).toBeDefined();
      expect(Array.isArray(res.body.inbox)).toBe(true);
      expect(Array.isArray(res.body.sent)).toBe(true);
    });

    it("should return employee messages", async () => {
      const res = await request(app)
        .get("/api/messages/")
        .set("Cookie", getEmployeeCookie());

      expect(res.status).toBe(200);
      // Employee should see the message admin sent in inbox
      expect(res.body.inbox.length).toBeGreaterThan(0);
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/messages/");

      expect(res.status).toBe(401);
    });
  });

  // ─── GET /api/messages/users ──────────────────────────────────────────────
  describe("GET /users", () => {
    it("should return all messageable users excluding the current user", async () => {
      const res = await request(app)
        .get("/api/messages/users")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // Should not include the current user
      const admin = getTestAdmin();
      const self = res.body.find(
        (u) => u._id.toString() === admin._id.toString()
      );
      expect(self).toBeUndefined();
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/messages/users");

      expect(res.status).toBe(401);
    });
  });

  // ─── GET /api/messages/unread-count ───────────────────────────────────────
  describe("GET /unread-count", () => {
    it("should return unread count for employee", async () => {
      const res = await request(app)
        .get("/api/messages/unread-count")
        .set("Cookie", getEmployeeCookie());

      expect(res.status).toBe(200);
      expect(typeof res.body.count).toBe("number");
      expect(res.body.count).toBeGreaterThanOrEqual(1);
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/messages/unread-count");

      expect(res.status).toBe(401);
    });
  });

  // ─── PUT /api/messages/:id/read ───────────────────────────────────────────
  describe("PUT /:id/read", () => {
    it("should mark a message as read", async () => {
      // The employee has a message from admin — find it
      const emp = getTestEmployee();
      const msg = await Message.findOne({ receiver: emp._id, isRead: false });

      if (!msg) {
        // If no unread message exists, skip gracefully
        return;
      }

      const res = await request(app)
        .put(`/api/messages/${msg._id}/read`)
        .set("Cookie", getEmployeeCookie());

      expect(res.status).toBe(200);
      expect(res.body.data.isRead).toBe(true);
    });

    it("should return 404 for non-existent message", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .put(`/api/messages/${fakeId}/read`)
        .set("Cookie", getEmployeeCookie());

      expect(res.status).toBe(404);
    });

    it("should return 404 when message belongs to a different receiver", async () => {
      // Admin tries to mark employee's inbox message as read
      const emp = getTestEmployee();
      const msg = await Message.findOne({ receiver: emp._id });

      if (!msg) return;

      const res = await request(app)
        .put(`/api/messages/${msg._id}/read`)
        .set("Cookie", getAdminCookie()); // Admin is NOT the receiver

      expect(res.status).toBe(404);
    });
  });

  // ─── PUT /api/messages/read-conversation/:senderId ────────────────────────
  describe("PUT /read-conversation/:senderId", () => {
    it("should mark all messages in a conversation as read", async () => {
      const admin = getTestAdmin();
      const emp = getTestEmployee();

      // Send another message from admin to employee so there's something to mark
      await Message.create({
        sender: admin._id,
        receiver: emp._id,
        subject: "Convo Test",
        body: "Read this whole conversation",
        isRead: false,
      });

      const res = await request(app)
        .put(`/api/messages/read-conversation/${admin._id}`)
        .set("Cookie", getEmployeeCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/conversation marked as read/i);
    });
  });
});
