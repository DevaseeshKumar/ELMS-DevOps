process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-for-elms";
require("./setup");
const { EventEmitter } = require("events");
const AuditLog = require("../models/AuditLog");
const { recordAuditLog, auditMiddleware, trackRouteVisit } = require("../utils/auditLogger");

describe("accountable audit privacy", () => {
  it("does not store request bodies, coordinates or reset tokens in URLs", async () => {
    const req = { method: "POST", originalUrl: "/api/employee/reset-password/secret-token?x=1", headers: { "x-frontend-route": "/employee/reset-password/secret-token" }, body: { password: "password-value", reason: "private reason", latitude: 12 }, params: {}, query: {}, ip: "127.0.0.1" };
    await recordAuditLog(req, { eventType: "auth.reset", action: "POST /api/employee/reset-password/secret-token", outcome: "success", statusCode: 200, details: { reason: "private reason", latitude: 12, leaveId: "abc" } });
    const log = await AuditLog.findOne({ eventType: "auth.reset" }).lean();
    const serialized = JSON.stringify(log);
    expect(serialized).not.toContain("secret-token");
    expect(serialized).not.toContain("private reason");
    expect(serialized).not.toContain("password-value");
    expect(log.details.leaveId).toBe("abc");
  });

  it("does not create entries for reads or route visits", async () => {
    const before = await AuditLog.countDocuments();
    const req = { method: "GET", originalUrl: "/api/employee/my-leaves", headers: {} };
    const res = new EventEmitter(); res.statusCode = 200;
    auditMiddleware(req, res, () => {});
    res.emit("finish");
    await trackRouteVisit(req, "/employee/dashboard");
    expect(await AuditLog.countDocuments()).toBe(before);
  });
});
