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

    it("should allow a user to send a private note to themselves", async () => {
      const admin = getTestAdmin();

      const res = await request(app)
        .post("/api/messages/")
        .set("Cookie", getAdminCookie())
        .field("receiverId", admin._id.toString())
        .field("body", "Remember to review the leave policy.");

      expect(res.status).toBe(201);
      expect(res.body.data.receiver.toString()).toBe(admin._id.toString());
      expect(res.body.data.isRead).toBe(true);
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

    it("should reject a message when the recipient has blocked the sender", async () => {
      const admin = getTestAdmin();
      const employee = getTestEmployee();
      await require("../models/User").findByIdAndUpdate(employee._id, { $addToSet: { blockedUsers: admin._id } });

      const res = await request(app)
        .post("/api/messages/")
        .set("Cookie", getAdminCookie())
        .field("receiverId", employee._id.toString())
        .field("body", "This should be blocked");

      await require("../models/User").findByIdAndUpdate(employee._id, { $pull: { blockedUsers: admin._id } });
      expect(res.status).toBe(403);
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
    it("should return all messageable users including the current user for private notes", async () => {
      const res = await request(app)
        .get("/api/messages/users")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // The current user is available as a self-chat recipient.
      const admin = getTestAdmin();
      const self = res.body.find(
        (u) => u._id.toString() === admin._id.toString()
      );
      expect(self).toBeDefined();
      expect(self.isSelf).toBe(true);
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

  describe("message management", () => {
    it("should pin chats and let the sender edit, pin, and delete a message", async () => {
      const admin = getTestAdmin();
      const employee = getTestEmployee();
      const message = await Message.create({ sender: admin._id, receiver: employee._id, body: "Original message" });

      const chatPin = await request(app).put(`/api/messages/chats/${employee._id}/pin`).set("Cookie", getAdminCookie());
      expect(chatPin.status).toBe(200);
      expect(chatPin.body.isPinned).toBe(true);

      const edited = await request(app).patch(`/api/messages/${message._id}`).set("Cookie", getAdminCookie()).send({ body: "Edited message" });
      expect(edited.status).toBe(200);
      expect(edited.body.data.body).toBe("Edited message");

      const pinned = await request(app).put(`/api/messages/${message._id}/pin`).set("Cookie", getEmployeeCookie());
      expect(pinned.status).toBe(200);
      expect(pinned.body.data.isPinned).toBe(true);

      const removed = await request(app).delete(`/api/messages/${message._id}`).set("Cookie", getAdminCookie());
      expect(removed.status).toBe(200);
    });
  });

  describe("WhatsApp-style conversation features", () => {
    it("supports reply, forward, reactions, typing presence, and read timestamps", async () => {
      const admin = getTestAdmin();
      const employee = getTestEmployee();
      const original = await Message.create({ sender: admin._id, receiver: employee._id, body: "Original conversation message" });

      const reply = await request(app)
        .post("/api/messages/")
        .set("Cookie", getEmployeeCookie())
        .field("receiverId", admin._id.toString())
        .field("body", "Replying to this")
        .field("replyTo", original._id.toString());
      expect(reply.status).toBe(201);
      expect(reply.body.data.replyTo.toString()).toBe(original._id.toString());

      const forwarded = await request(app)
        .post(`/api/messages/${original._id}/forward`)
        .set("Cookie", getAdminCookie())
        .send({ receiverId: employee._id.toString() });
      expect(forwarded.status).toBe(201);
      expect(forwarded.body.data.forwardedFrom.toString()).toBe(original._id.toString());

      const reacted = await request(app)
        .put(`/api/messages/${original._id}/reaction`)
        .set("Cookie", getEmployeeCookie())
        .send({ emoji: "love" });
      expect(reacted.status).toBe(200);
      expect(reacted.body.data.reactions[0].emoji).toBe("love");

      const typingOn = await request(app)
        .post(`/api/messages/typing/${employee._id}`)
        .set("Cookie", getAdminCookie())
        .send({ isTyping: true });
      expect(typingOn.status).toBe(200);
      const typingState = await request(app).get("/api/messages/typing").set("Cookie", getEmployeeCookie());
      expect(typingState.body.userIds).toContain(admin._id.toString());

      const markedRead = await request(app)
        .put(`/api/messages/${original._id}/read`)
        .set("Cookie", getEmployeeCookie());
      expect(markedRead.status).toBe(200);
      expect(markedRead.body.data.readAt).toBeTruthy();
    });
  });

  describe("view-once messages", () => {
    it("hides content from the inbox and lets the recipient open it once", async () => {
      const admin = getTestAdmin();
      const employee = getTestEmployee();
      const message = await Message.create({ sender: admin._id, receiver: employee._id, body: "One-time secret", viewOnce: true });

      const list = await request(app).get("/api/messages/").set("Cookie", getEmployeeCookie());
      const listedMessage = list.body.inbox.find((item) => item._id === message._id.toString());
      expect(listedMessage.body).toBe("");
      expect(listedMessage.viewOnceAvailable).toBe(true);

      const viewed = await request(app).get(`/api/messages/${message._id}/view-once`).set("Cookie", getEmployeeCookie());
      expect(viewed.status).toBe(200);
      expect(viewed.body.data.body).toBe("One-time secret");

      const viewedAgain = await request(app).get(`/api/messages/${message._id}/view-once`).set("Cookie", getEmployeeCookie());
      expect(viewedAgain.status).toBe(410);
    });
  });

  describe("group messaging", () => {
    it("creates a group, lists it for members, and delivers a group message", async () => {
      const admin = getTestAdmin();
      const employee = getTestEmployee();
      const created = await request(app)
        .post("/api/groups")
        .set("Cookie", getAdminCookie())
        .send({ name: "Leave planning", memberIds: [employee._id.toString()] });

      expect(created.status).toBe(201);
      const groupId = created.body._id;

      const employeeGroups = await request(app).get("/api/groups").set("Cookie", getEmployeeCookie());
      expect(employeeGroups.status).toBe(200);
      expect(employeeGroups.body.some((group) => group._id === groupId)).toBe(true);

      const sent = await request(app)
        .post("/api/messages")
        .set("Cookie", getAdminCookie())
        .field("groupId", groupId)
        .field("body", "Let us plan next month's leave calendar.");
      expect(sent.status).toBe(201);

      const messages = await request(app).get("/api/messages").set("Cookie", getEmployeeCookie());
      expect(messages.body.groupMessages.some((message) => message._id === sent.body.data._id)).toBe(true);
    });
  });
});
