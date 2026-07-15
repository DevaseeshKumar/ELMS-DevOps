const test = require("node:test");
const assert = require("node:assert/strict");
const Notification = require("../models/Notification");
const notificationController = require("../controllers/notificationController");

test("Notification Controller - getNotifications", async (t) => {
  await t.test("returns 401 if user is not logged in", async () => {
    let status = null;
    let json = null;
    const req = { user: null, session: null };
    const res = {
      status(code) {
        status = code;
        return {
          json(obj) {
            json = obj;
          }
        };
      }
    };

    await notificationController.getNotifications(req, res);
    assert.strictEqual(status, 401);
    assert.strictEqual(json.message, "Not logged in");
  });

  await t.test("fetches active notifications for logged-in user", async () => {
    let json = null;
    const mockNotifications = [{ _id: "1", title: "Test", clearedAt: null }];
    
    const originalFind = Notification.find;
    Notification.find = (query) => {
      assert.strictEqual(query.recipient, "user123");
      assert.strictEqual(query.clearedAt, null);
      return {
        sort(sortQuery) {
          return mockNotifications;
        }
      };
    };

    const req = { user: { _id: "user123" } };
    const res = {
      json(obj) {
        json = obj;
      }
    };

    try {
      await notificationController.getNotifications(req, res);
      assert.deepEqual(json, mockNotifications);
    } finally {
      Notification.find = originalFind;
    }
  });
});

test("Notification Controller - getNotificationHistory", async (t) => {
  await t.test("fetches cleared notifications for logged-in user", async () => {
    let json = null;
    const mockNotifications = [{ _id: "2", title: "Cleared", clearedAt: new Date() }];

    const originalFind = Notification.find;
    Notification.find = (query) => {
      assert.strictEqual(query.recipient, "user123");
      assert.ok(query.clearedAt);
      return {
        sort(sortQuery) {
          return mockNotifications;
        }
      };
    };

    const req = { user: { _id: "user123" } };
    const res = {
      json(obj) {
        json = obj;
      }
    };

    try {
      await notificationController.getNotificationHistory(req, res);
      assert.deepEqual(json, mockNotifications);
    } finally {
      Notification.find = originalFind;
    }
  });
});

test("Notification Controller - deleteNotification", async (t) => {
  await t.test("permanently deletes a notification", async () => {
    let json = null;
    let deleted = false;

    const originalFindOneAndDelete = Notification.findOneAndDelete;
    Notification.findOneAndDelete = (query) => {
      assert.strictEqual(query._id, "notif123");
      assert.strictEqual(query.recipient, "user123");
      deleted = true;
      return { _id: "notif123" };
    };

    const req = {
      user: { _id: "user123" },
      params: { id: "notif123" }
    };
    const res = {
      json(obj) {
        json = obj;
      }
    };

    try {
      await notificationController.deleteNotification(req, res);
      assert.strictEqual(deleted, true);
      assert.strictEqual(json.message, "Notification deleted");
    } finally {
      Notification.findOneAndDelete = originalFindOneAndDelete;
    }
  });
});
