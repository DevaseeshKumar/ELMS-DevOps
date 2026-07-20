/**
 * Health Check & DevOps Metrics API Integration Tests
 * Covers GET /health and GET /api/health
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

describe("Health API — /health & /api/health", () => {
  it("should return 200 and health metrics for GET /health", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("UP");
    expect(res.body.timestamp).toBeDefined();
    expect(res.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(res.body.database).toBeDefined();
    expect(res.body.database.connected).toBe(true);
    expect(res.body.redisCache).toBeDefined();
    expect(res.body.memory).toBeDefined();
    expect(res.body.memory.heapUsedMB).toBeGreaterThan(0);
  });

  it("should return 200 and health metrics for GET /api/health", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("UP");
  });
});
