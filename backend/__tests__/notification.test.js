/**
 * Notification API Integration Tests
 * Covers all /api/notifications/* endpoints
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
const Notification = require("../models/Notification");
const {
  getTestAdmin,
  getAdminCookie,
  getEmployeeCookie,
} = require("./setup");

describe("Notification API — /api/notifications", () => {
  let notifId;

  // Seed some notifications before tests
  beforeAll(async () => {
    const admin = getTestAdmin();

    // Active notification
    const notif = await Notification.create({
      recipient: admin._id,
      title: "Test Notification",
      message: "This is a test notification.",
      isRead: false,
      clearedAt: null,
    });
    notifId = notif._id;

    // Second unread notification
    await Notification.create({
      recipient: admin._id,
      title: "Another Notification",
      message: "Second notification for read-all test.",
      isRead: false,
      clearedAt: null,
    });

    // Cleared notification (for history)
    await Notification.create({
      recipient: admin._id,
      title: "Old Notification",
      message: "This was cleared.",
      isRead: true,
      clearedAt: new Date(),
    });
  });

  // ─── GET /api/notifications/ ──────────────────────────────────────────────
  describe("GET /", () => {
    it("should return active notifications for the logged-in user", async () => {
      const res = await request(app)
        .get("/api/notifications/")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // Should only return non-cleared notifications
      const cleared = res.body.filter((n) => n.clearedAt !== null);
      expect(cleared.length).toBe(0);
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/notifications/");

      expect(res.status).toBe(401);
    });
  });

  // ─── GET /api/notifications/history ───────────────────────────────────────
  describe("GET /history", () => {
    it("should return cleared notifications", async () => {
      const res = await request(app)
        .get("/api/notifications/history")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // All should be cleared
      res.body.forEach((n) => {
        expect(n.clearedAt).not.toBeNull();
      });
    });
  });

  // ─── PUT /api/notifications/:id/read ──────────────────────────────────────
  describe("PUT /:id/read", () => {
    it("should mark a notification as read", async () => {
      const res = await request(app)
        .put(`/api/notifications/${notifId}/read`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.isRead).toBe(true);
    });

    it("should return 404 for non-existent notification", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .put(`/api/notifications/${fakeId}/read`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(404);
    });

    it("should return 404 when notification belongs to another user", async () => {
      // Try to mark admin's notification as read using employee's cookie
      const res = await request(app)
        .put(`/api/notifications/${notifId}/read`)
        .set("Cookie", getEmployeeCookie());

      expect(res.status).toBe(404);
    });
  });

  // ─── PUT /api/notifications/read-all ──────────────────────────────────────
  describe("PUT /read-all", () => {
    it("should mark all notifications as read", async () => {
      const res = await request(app)
        .put("/api/notifications/read-all")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/marked as read/i);
    });
  });

  // ─── POST /api/notifications/clear-all ────────────────────────────────────
  describe("POST /clear-all", () => {
    it("should clear all active notifications", async () => {
      // First create a fresh notification to clear
      const admin = getTestAdmin();
      await Notification.create({
        recipient: admin._id,
        title: "To Be Cleared",
        message: "Clear me.",
        isRead: false,
        clearedAt: null,
      });

      const res = await request(app)
        .post("/api/notifications/clear-all")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/cleared/i);
    });
  });

  // ─── DELETE /api/notifications/:id ────────────────────────────────────────
  describe("DELETE /:id", () => {
    it("should delete a notification permanently", async () => {
      const admin = getTestAdmin();
      const notif = await Notification.create({
        recipient: admin._id,
        title: "Delete Me",
        message: "This should be deleted.",
      });

      const res = await request(app)
        .delete(`/api/notifications/${notif._id}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/deleted/i);

      // Confirm it's gone
      const found = await Notification.findById(notif._id);
      expect(found).toBeNull();
    });

    it("should return 404 for non-existent notification", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .delete(`/api/notifications/${fakeId}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(404);
    });
  });
});
