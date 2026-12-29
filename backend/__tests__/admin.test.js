/**
 * Admin API Integration Tests
 * Covers all /api/admin/* endpoints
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
const AuditLog = require("../models/AuditLog");
const {
  TEST_PASSWORD,
  getTestAdmin,
  getTestHR,
  getTestHRUnapproved,
  getTestEmployee,
  getAdminCookie,
} = require("./setup");

describe("Admin API — /api/admin", () => {
  // ─── POST /api/admin/create ───────────────────────────────────────────────
  describe("POST /create", () => {
    it("should create a new admin", async () => {
      const res = await request(app).post("/api/admin/create").send({
        username: "New Admin",
        email: "newadmin@test.com",
        password: "SecurePass123",
      });

      expect(res.status).toBe(201);
      expect(res.body.message).toMatch(/admin created/i);
      expect(res.body.adminId).toBeDefined();
    });

    it("should return 409 for duplicate email", async () => {
      const res = await request(app).post("/api/admin/create").send({
        username: "Dup Admin",
        email: "admin@test.com",
        password: "SecurePass123",
      });

      expect(res.status).toBe(409);
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app)
        .post("/api/admin/create")
        .send({ username: "Only Name" });

      expect(res.status).toBe(400);
    });

    it("should return 400 for invalid email", async () => {
      const res = await request(app).post("/api/admin/create").send({
        username: "BadEmail",
        email: "not-an-email",
        password: "SecurePass123",
      });

      expect(res.status).toBe(400);
    });

    it("should return 400 for short password", async () => {
      const res = await request(app).post("/api/admin/create").send({
        username: "Short",
        email: "short@test.com",
        password: "12",
      });

      expect(res.status).toBe(400);
    });
  });

  // ─── POST /api/admin/login ────────────────────────────────────────────────
  describe("POST /login", () => {
    it("should login an admin", async () => {
      const res = await request(app)
        .post("/api/admin/login")
        .send({ email: "admin@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/login successful/i);
    });

    it("should return 401 for wrong password", async () => {
      const res = await request(app)
        .post("/api/admin/login")
        .send({ email: "admin@test.com", password: "WrongPassword" });

      expect(res.status).toBe(401);
    });

    it("should return 401 for non-existent admin", async () => {
      const res = await request(app)
        .post("/api/admin/login")
        .send({ email: "phantom@test.com", password: TEST_PASSWORD });

      expect(res.status).toBe(401);
    });
  });

  // ─── POST /api/admin/forgot-password ──────────────────────────────────────
  describe("POST /forgot-password", () => {
    it("should send a reset email for existing admin", async () => {
      const res = await request(app)
        .post("/api/admin/forgot-password")
        .send({ email: "admin@test.com" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/reset email sent/i);
    });

    it("should return 404 for non-existent admin email", async () => {
      const res = await request(app)
        .post("/api/admin/forgot-password")
        .send({ email: "notadmin@test.com" });

      expect(res.status).toBe(404);
    });
  });

  // ─── POST /api/admin/reset-password/:token ────────────────────────────────
  describe("POST /reset-password/:token", () => {
    it("should reset admin password with a valid token", async () => {
      const admin = getTestAdmin();
      admin.resetToken = "admin-reset-token-test";
      admin.resetTokenExpiry = Date.now() + 15 * 60 * 1000;
      await admin.save();

      const res = await request(app)
        .post("/api/admin/reset-password/admin-reset-token-test")
        .send({ newPassword: "ResetPass123" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/reset successful/i);

      // Restore password for other tests
      const bcrypt = require("bcryptjs");
      admin.password = bcrypt.hashSync(TEST_PASSWORD, 10);
      await admin.save();
    });

    it("should return 400 for an invalid token", async () => {
      const res = await request(app)
        .post("/api/admin/reset-password/bad-token")
        .send({ newPassword: "SomePass123" });

      expect(res.status).toBe(400);
    });
  });

  // ─── GET /api/admin/my-profile ────────────────────────────────────────────
  describe("GET /my-profile", () => {
    it("should return admin profile when authenticated", async () => {
      const res = await request(app)
        .get("/api/admin/my-profile")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.email).toBe("admin@test.com");
      expect(res.body.password).toBeUndefined();
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/admin/my-profile");

      expect(res.status).toBe(401);
    });
  });

  // ─── PUT /api/admin/my-profile ────────────────────────────────────────────
  describe("PUT /my-profile", () => {
    it("should update admin username", async () => {
      const res = await request(app)
        .put("/api/admin/my-profile")
        .set("Cookie", getAdminCookie())
        .send({ username: "Updated Admin" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/updated/i);

      // Restore
      const admin = getTestAdmin();
      admin.username = "Test Admin";
      await admin.save();
    });

    it("should return 400 for invalid email format", async () => {
      const res = await request(app)
        .put("/api/admin/my-profile")
        .set("Cookie", getAdminCookie())
        .send({ email: "bad-email" });

      expect(res.status).toBe(400);
    });
  });

  // ─── POST /api/admin/logout ───────────────────────────────────────────────
  describe("POST /logout", () => {
    it("should logout and clear cookies", async () => {
      const res = await request(app)
        .post("/api/admin/logout")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/logout/i);
    });
  });

  // ─── GET /api/admin/me ────────────────────────────────────────────────────
  describe("GET /me", () => {
    it("should return admin session data", async () => {
      const res = await request(app)
        .get("/api/admin/me")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.role).toBe("admin");
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/admin/me");

      expect(res.status).toBe(401);
    });
  });

  // ─── PUT /api/admin/change-password ───────────────────────────────────────
  describe("PUT /change-password", () => {
    it("should change admin password", async () => {
      const res = await request(app)
        .put("/api/admin/change-password")
        .set("Cookie", getAdminCookie())
        .send({ currentPassword: TEST_PASSWORD, newPassword: "NewPass123456" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/changed/i);

      // Restore password
      const bcrypt = require("bcryptjs");
      const admin = getTestAdmin();
      admin.password = bcrypt.hashSync(TEST_PASSWORD, 10);
      await admin.save();
    });

    it("should return 400 for wrong current password", async () => {
      const res = await request(app)
        .put("/api/admin/change-password")
        .set("Cookie", getAdminCookie())
        .send({ currentPassword: "WrongOne", newPassword: "NewPass123456" });

      expect(res.status).toBe(400);
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app)
        .put("/api/admin/change-password")
        .set("Cookie", getAdminCookie())
        .send({});

      expect(res.status).toBe(400);
    });
  });

  // ─── GET /api/admin/hrs ───────────────────────────────────────────────────
  describe("GET /hrs", () => {
    it("should list all HRs", async () => {
      const res = await request(app)
        .get("/api/admin/hrs")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it("should return 401 without authentication", async () => {
      const res = await request(app).get("/api/admin/hrs");

      expect(res.status).toBe(401);
    });
  });

  // ─── GET /api/admin/pending-hrs ───────────────────────────────────────────
  describe("GET /pending-hrs", () => {
    it("should list pending HRs", async () => {
      const res = await request(app)
        .get("/api/admin/pending-hrs")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ─── PUT /api/admin/hr-status/:id ─────────────────────────────────────────
  describe("PUT /hr-status/:id", () => {
    it("should approve an HR", async () => {
      // Create a fresh unapproved HR for this test
      const hr = await User.create({
        role: "hr",
        username: "HR For Approval",
        email: "hr-approve-test@test.com",
        isApproved: false,
      });

      const res = await request(app)
        .put(`/api/admin/hr-status/${hr._id}`)
        .set("Cookie", getAdminCookie())
        .send({ approve: true });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/approved/i);
    });

    it("should reject an HR and delete them", async () => {
      const hr = await User.create({
        role: "hr",
        username: "HR For Reject",
        email: "hr-reject-test@test.com",
        isApproved: false,
      });

      const res = await request(app)
        .put(`/api/admin/hr-status/${hr._id}`)
        .set("Cookie", getAdminCookie())
        .send({ approve: false });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/rejected/i);

      // Verify the HR was deleted
      const found = await User.findById(hr._id);
      expect(found).toBeNull();
    });

    it("should return 404 for non-existent HR", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .put(`/api/admin/hr-status/${fakeId}`)
        .set("Cookie", getAdminCookie())
        .send({ approve: true });

      expect(res.status).toBe(404);
    });
  });

  // ─── DELETE /api/admin/hr/:id ─────────────────────────────────────────────
  describe("DELETE /hr/:id", () => {
    it("should delete an HR", async () => {
      const hr = await User.create({
        role: "hr",
        username: "HR To Delete",
        email: "hr-delete@test.com",
        isApproved: true,
      });

      const res = await request(app)
        .delete(`/api/admin/hr/${hr._id}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/deleted/i);
    });

    it("should return 404 for non-existent HR", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .delete(`/api/admin/hr/${fakeId}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(404);
    });
  });

  // ─── PUT /api/admin/hr/:id ────────────────────────────────────────────────
  describe("PUT /hr/:id", () => {
    it("should update HR details", async () => {
      const hr = getTestHR();
      const res = await request(app)
        .put(`/api/admin/hr/${hr._id}`)
        .set("Cookie", getAdminCookie())
        .send({ username: "Updated HR Name" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/updated/i);

      // Restore
      hr.username = "Test HR";
      await hr.save();
    });

    it("should return 409 for duplicate email", async () => {
      const hr = getTestHR();
      const res = await request(app)
        .put(`/api/admin/hr/${hr._id}`)
        .set("Cookie", getAdminCookie())
        .send({ email: "admin@test.com" }); // admin's email

      expect(res.status).toBe(409);
    });
  });

  // ─── GET /api/admin/hr/:id ────────────────────────────────────────────────
  describe("GET /hr/:id", () => {
    it("should return a single HR", async () => {
      const hr = getTestHR();
      const res = await request(app)
        .get(`/api/admin/hr/${hr._id}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.email).toBe("hr@test.com");
    });

    it("should return 404 for non-existent HR", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .get(`/api/admin/hr/${fakeId}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(404);
    });
  });

  // ─── Employee Management ──────────────────────────────────────────────────
  describe("GET /employees", () => {
    it("should list all employees", async () => {
      const res = await request(app)
        .get("/api/admin/employees")
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      const employee = res.body.find((entry) => entry.email === "employee@test.com");
      expect(employee).toBeDefined();
      expect(employee).not.toHaveProperty("password");
      expect(employee).not.toHaveProperty("refreshTokens");
      expect(employee).not.toHaveProperty("resetToken");
    });
  });

  describe("GET /employee/:id", () => {
    it("should return an employee by id", async () => {
      const emp = getTestEmployee();
      const res = await request(app)
        .get(`/api/admin/employee/${emp._id}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.email).toBe("employee@test.com");
    });

    it("should return 404 for non-existent employee", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .get(`/api/admin/employee/${fakeId}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(404);
    });
  });

  describe("PUT /employee/:id", () => {
    it("should update an employee", async () => {
      const emp = getTestEmployee();
      const res = await request(app)
        .put(`/api/admin/employee/${emp._id}`)
        .set("Cookie", getAdminCookie())
        .send({ username: "Updated Employee" });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/updated/i);

      // Restore
      emp.username = "Test Employee";
      await emp.save();
    });

    it("should return 409 for duplicate email", async () => {
      const emp = getTestEmployee();
      const res = await request(app)
        .put(`/api/admin/employee/${emp._id}`)
        .set("Cookie", getAdminCookie())
        .send({ email: "admin@test.com" });

      expect(res.status).toBe(409);
    });
  });

  describe("DELETE /employee/:id", () => {
    it("should delete an employee", async () => {
      const emp = await User.create({
        role: "employee",
        username: "Temp Employee",
        email: "tempemp@test.com",
        employeeId: "TEMP001",
        department: "Temp",
        gender: "Other",
      });

      const res = await request(app)
        .delete(`/api/admin/employee/${emp._id}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/deleted/i);
    });

    it("should return 404 for non-existent employee", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .delete(`/api/admin/employee/${fakeId}`)
        .set("Cookie", getAdminCookie());

      expect(res.status).toBe(404);
    });
  });

  // ─── POST /api/admin/add-employee ─────────────────────────────────────────
  describe("POST /add-employee", () => {
    it("should add a new employee", async () => {
      const res = await request(app)
        .post("/api/admin/add-employee")
        .set("Cookie", getAdminCookie())
        .send({
          username: "Brand New Emp",
          employeeId: "EMP999",
          email: "newemp@test.com",
          phone: "5551234567",
          gender: "Female",
          department: "Marketing",
        });

      expect(res.status).toBe(201);
      expect(res.body.message).toMatch(/employee added/i);
    });

    it("should return 409 for duplicate email", async () => {
      const res = await request(app)
        .post("/api/admin/add-employee")
        .set("Cookie", getAdminCookie())
        .send({
          username: "Dup Emp",
          employeeId: "EMPDUP",
          email: "employee@test.com",
          phone: "5551234568",
          gender: "Male",
          department: "Sales",
        });

      expect(res.status).toBe(409);
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app)
        .post("/api/admin/add-employee")
        .set("Cookie", getAdminCookie())
        .send({ username: "Incomplete" });

      expect(res.status).toBe(400);
    });
  });

  // ─── Leave Management ─────────────────────────────────────────────────────
  describe("Leave Management", () => {
    let testLeaveId;

    it("serializes previous-year adjustment with next-year earned-leave approval", async () => {
      const employee = await User.create({ role: "employee", username: "Rollover Race", email: "rollover-race@test.com", employeeId: "ROLLOVERRACE" });
      const year = new Date().getFullYear();
      const { getOrCreateBalance } = require("../services/leaveBalanceService");
      await getOrCreateBalance(employee._id, year);
      await getOrCreateBalance(employee._id, year + 1);
      const leave = await Leave.create({ employee: employee._id, startDate: new Date(Date.UTC(year + 1, 1, 1)), endDate: new Date(Date.UTC(year + 1, 1, 15)), leaveType: "Earned Leave", reason: "Race test", status: "Pending", workingDays: 9, balanceYear: year + 1 });
      const [adjustment, approval] = await Promise.all([
        request(app).post(`/api/admin/employee/${employee._id}/leave-balance/adjustments`).set("Cookie", getAdminCookie()).send({ year, category: "earned", days: -8, reason: "Correction" }),
        request(app).put(`/api/admin/leave-decision/${leave._id}`).set("Cookie", getAdminCookie()).send({ action: "Approved" }),
      ]);
      expect([adjustment.status, approval.status].sort()).toEqual([200, 409]);
      const balance = await require("../models/LeaveBalance").findOne({ employee: employee._id, year: year + 1 });
      expect(balance.earned.allocation + balance.earned.carriedForward + balance.earned.adjusted - balance.earned.used).toBeGreaterThanOrEqual(0);
    });

    it("allows only admins to retry an exhausted leave email once", async () => {
      const EmailJob = require("../models/EmailJob");
      const job = await EmailJob.create({ to: "employee@example.com", subject: "Leave decision", text: "Decision", status: "failed", attempts: 5, lastError: "SMTP unavailable" });
      expect((await request(app).get("/api/admin/leave-email-failures")).status).toBe(401);
      const list = await request(app).get("/api/admin/leave-email-failures").set("Cookie", getAdminCookie());
      expect(list.body.some((entry) => entry._id === String(job._id))).toBe(true);
      const first = await request(app).post(`/api/admin/leave-email-failures/${job._id}/retry`).set("Cookie", getAdminCookie());
      const second = await request(app).post(`/api/admin/leave-email-failures/${job._id}/retry`).set("Cookie", getAdminCookie());
      expect(first.status).toBe(200);
      expect(second.status).toBe(409);
      expect((await EmailJob.findById(job._id)).status).toBe("pending");
    });

    it("rejects a concurrent adjustment that would overdraw the balance", async () => {
      const employee = await User.create({ role: "employee", username: "Adjustment Race", email: "adjustment-race@test.com", employeeId: "ADJUSTRACE" });
      const year = new Date().getFullYear();
      const Balance = require("../models/LeaveBalance");
      await Balance.create({ employee: employee._id, year });
      const responses = await Promise.all([1, 2].map(() => request(app).post(`/api/admin/employee/${employee._id}/leave-balance/adjustments`).set("Cookie", getAdminCookie()).send({ year, category: "casual", days: -6, reason: "Correction" })));
      expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
      const balance = await Balance.findOne({ employee: employee._id, year });
      expect(balance.casual.adjusted).toBe(-6);
      expect(balance.adjustments).toHaveLength(1);
    });

    it("rolls back cancellation and balance when the audit write fails", async () => {
      const employee = await User.create({ role: "employee", username: "Audit Rollback", email: "cancel-audit-rollback@test.com", employeeId: "AUDITROLLBACK" });
      const start = new Date(); start.setUTCDate(start.getUTCDate() + 14);
      const year = start.getUTCFullYear();
      const leave = await Leave.create({ employee: employee._id, startDate: start, endDate: start, leaveType: "Casual Leave", reason: "Test", status: "Approved", workingDays: 1, balanceYear: year, changeRequest: { type: "Cancellation", status: "Pending" } });
      const Balance = require("../models/LeaveBalance");
      await Balance.create({ employee: employee._id, year, casual: { used: 1 } });
      await expect(require("../services/cancellationService").reviewCancellation(leave._id, "Approved", "", { username: "Admin", role: "Admin" }, async () => { throw new Error("Audit unavailable"); })).rejects.toThrow("Audit unavailable");
      expect((await Leave.findById(leave._id)).status).toBe("Approved");
      expect((await Balance.findOne({ employee: employee._id, year })).casual.used).toBe(1);
    });

    it("releases the balance only once when cancellation reviews occur simultaneously", async () => {
      const employee = await User.create({ role: "employee", username: "Cancellation Test", email: "cancel-concurrency@test.com", employeeId: "CANCELCONCURRENT" });
      const start = new Date(); start.setUTCDate(start.getUTCDate() + 14);
      const year = start.getUTCFullYear();
      const leave = await Leave.create({ employee: employee._id, startDate: start, endDate: start, leaveType: "Casual Leave", reason: "Test", status: "Approved", workingDays: 1, balanceYear: year, changeRequest: { type: "Cancellation", status: "Pending", requestedAt: new Date() } });
      const Balance = require("../models/LeaveBalance");
      await Balance.create({ employee: employee._id, year, casual: { used: 2 } });
      const responses = await Promise.all([1, 2].map(() => request(app).put(`/api/admin/leaves/${leave._id}/cancellation`).set("Cookie", getAdminCookie()).send({ action: "Approved" })));
      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
      expect((await Balance.findOne({ employee: employee._id, year })).casual.used).toBe(1);
      expect((await Leave.findById(leave._id)).status).toBe("Cancelled");
    });

    beforeAll(async () => {
      const emp = getTestEmployee();
      const leave = await Leave.create({
        employee: emp._id,
        startDate: new Date("2026-08-01"),
        endDate: new Date("2026-08-03"),
        leaveType: "Casual Leave",
        reason: "Personal work",
        status: "Pending",
      });
      testLeaveId = leave._id;
    });

    describe("GET /leaves", () => {
      it("prioritizes pending requests before paginating", async () => {
        const employee = await User.create({ role: "employee", username: "Pagination Ordering", email: "pagination-order@test.com", employeeId: "PAGINATIONORDER" });
        await Leave.create({ employee: employee._id, startDate: new Date("2027-02-01"), endDate: new Date("2027-02-01"), leaveType: "Casual Leave", reason: "Pending", status: "Pending", appliedAt: new Date("2026-01-01") });
        await Leave.create({ employee: employee._id, startDate: new Date("2027-02-02"), endDate: new Date("2027-02-02"), leaveType: "Casual Leave", reason: "Approved", status: "Approved", appliedAt: new Date("2026-12-01") });
        const response = await request(app).get("/api/admin/leaves?search=PAGINATIONORDER&page=1&limit=1").set("Cookie", getAdminCookie());
        expect(response.status).toBe(200);
        expect(response.body.data[0].status).toBe("Pending");
        expect(response.body.pagination.total).toBe(2);
      });
      it("should list all leave requests", async () => {
        const res = await request(app)
          .get("/api/admin/leaves")
          .set("Cookie", getAdminCookie());

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
      });

      it("should filter leaves by status", async () => {
        const res = await request(app)
          .get("/api/admin/leaves?status=Pending")
          .set("Cookie", getAdminCookie());

        expect(res.status).toBe(200);
      });
    });

    describe("PUT /leave-decision/:leaveId", () => {
      it("rolls back approval, balance and email when audit recording fails", async () => {
        const employee = await User.create({ role: "employee", username: "Decision Audit", email: "decision-audit@test.com", employeeId: "DECISIONAUDIT" });
        const year = new Date().getFullYear();
        const leave = await Leave.create({ employee: employee._id, startDate: new Date(), endDate: new Date(), leaveType: "Casual Leave", reason: "Test", status: "Pending", workingDays: 1, balanceYear: year });
        const Balance = require("../models/LeaveBalance");
        await Balance.create({ employee: employee._id, year });
        require("../utils/auditLogger").recordAuditLog.mockRejectedValueOnce(new Error("Audit unavailable"));
        const response = await request(app).put(`/api/admin/leave-decision/${leave._id}`).set("Cookie", getAdminCookie()).send({ action: "Approved" });
        expect(response.status).toBe(500);
        expect((await Leave.findById(leave._id)).status).toBe("Pending");
        expect((await Balance.findOne({ employee: employee._id, year })).casual.used).toBe(0);
        expect(await require("../models/EmailJob").countDocuments({ to: employee.email })).toBe(0);
      });
      it("allows only one concurrent decision and charges the balance once", async () => {
        const employee = await User.create({ role: "employee", username: "Concurrent Test", email: "concurrent-leave@test.com", employeeId: "CONCURRENT001" });
        const leave = await Leave.create({ employee: employee._id, startDate: new Date("2027-02-01"), endDate: new Date("2027-02-01"), leaveType: "Casual Leave", reason: "Test", status: "Pending", workingDays: 1, balanceYear: 2027 });
        const responses = await Promise.all([1, 2].map(() => request(app).put(`/api/admin/leave-decision/${leave._id}`).set("Cookie", getAdminCookie()).send({ action: "Approved" })));
        expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
        const balance = await require("../models/LeaveBalance").findOne({ employee: employee._id, year: 2027 });
        expect(balance.casual.used).toBe(1);
      });
      it("should approve a leave request", async () => {
        const res = await request(app)
          .put(`/api/admin/leave-decision/${testLeaveId}`)
          .set("Cookie", getAdminCookie())
          .send({ action: "Approved" });

        expect(res.status).toBe(200);
        expect(res.body.message).toMatch(/approved/i);
      });

      it("should reject a leave request with reason", async () => {
        // Create another leave for rejection
        const emp = getTestEmployee();
        const leave = await Leave.create({
          employee: emp._id,
          startDate: new Date("2026-09-01"),
          endDate: new Date("2026-09-02"),
          leaveType: "Sick Leave",
          reason: "Feeling unwell",
          status: "Pending",
        });

        const res = await request(app)
          .put(`/api/admin/leave-decision/${leave._id}`)
          .set("Cookie", getAdminCookie())
          .send({ action: "Rejected", reason: "Insufficient documentation" });

        expect(res.status).toBe(200);
        expect(res.body.message).toMatch(/rejected/i);
      });

      it("should return 400 for invalid action", async () => {
        const res = await request(app)
          .put(`/api/admin/leave-decision/${testLeaveId}`)
          .set("Cookie", getAdminCookie())
          .send({ action: "Maybe" });

        expect(res.status).toBe(400);
      });

      it("should return 404 for non-existent leave", async () => {
        const fakeId = new mongoose.Types.ObjectId();
        const res = await request(app)
          .put(`/api/admin/leave-decision/${fakeId}`)
          .set("Cookie", getAdminCookie())
          .send({ action: "Approved" });

        expect(res.status).toBe(404);
      });
    });

    describe("DELETE /leaves/:id", () => {
      it("restores approved balance only once for simultaneous deletions", async () => {
        const employee = await User.create({ role: "employee", username: "Delete Race", email: "delete-race@test.com", employeeId: "DELETERACE" });
        const year = new Date().getFullYear();
        const leave = await Leave.create({ employee: employee._id, startDate: new Date(), endDate: new Date(), leaveType: "Casual Leave", reason: "Test", status: "Approved", workingDays: 1, balanceYear: year });
        const Balance = require("../models/LeaveBalance");
        await Balance.create({ employee: employee._id, year, casual: { used: 2 } });
        const responses = await Promise.all([1, 2].map(() => request(app).delete(`/api/admin/leaves/${leave._id}`).set("Cookie", getAdminCookie())));
        expect(responses.map((response) => response.status).sort()).toEqual([200, 404]);
        expect((await Balance.findOne({ employee: employee._id, year })).casual.used).toBe(1);
      });
      it("should delete a leave request", async () => {
        const emp = getTestEmployee();
        const leave = await Leave.create({
          employee: emp._id,
          startDate: new Date("2026-10-01"),
          endDate: new Date("2026-10-02"),
          leaveType: "Casual Leave",
          reason: "Test delete",
          status: "Pending",
        });

        const res = await request(app)
          .delete(`/api/admin/leaves/${leave._id}`)
          .set("Cookie", getAdminCookie());

        expect(res.status).toBe(200);
        expect(res.body.message).toMatch(/deleted/i);
      });

      it("should return 404 for non-existent leave", async () => {
        const fakeId = new mongoose.Types.ObjectId();
        const res = await request(app)
          .delete(`/api/admin/leaves/${fakeId}`)
          .set("Cookie", getAdminCookie());

        expect(res.status).toBe(404);
      });
    });

    describe("POST /leaves/delete-range", () => {
      it("should delete leaves by date range", async () => {
        const res = await request(app)
          .post("/api/admin/leaves/delete-range")
          .set("Cookie", getAdminCookie())
          .send({
            from: "2020-01-01T00:00:00Z",
            to: "2020-12-31T23:59:59Z",
          });

        expect(res.status).toBe(200);
        expect(res.body.deletedCount).toBeDefined();
      });

      it("should return 400 for missing dates", async () => {
        const res = await request(app)
          .post("/api/admin/leaves/delete-range")
          .set("Cookie", getAdminCookie())
          .send({});

        expect(res.status).toBe(400);
      });

      it("should return 400 for invalid date range", async () => {
        const res = await request(app)
          .post("/api/admin/leaves/delete-range")
          .set("Cookie", getAdminCookie())
          .send({ from: "not-a-date", to: "also-not-a-date" });

        expect(res.status).toBe(400);
      });
    });
  });

  // ─── Audit Logs ───────────────────────────────────────────────────────────
  describe("Audit Logs", () => {
    describe("GET /audit-logs", () => {
      it("should return audit logs", async () => {
        const res = await request(app)
          .get("/api/admin/audit-logs")
          .set("Cookie", getAdminCookie());

        expect(res.status).toBe(200);
        expect(res.body.logs).toBeDefined();
        expect(res.body.page).toBeDefined();
        expect(res.body.totalPages).toBeDefined();
      });

      it("should return 401 without authentication", async () => {
        const res = await request(app).get("/api/admin/audit-logs");

        expect(res.status).toBe(401);
      });
    });

    describe("POST /audit-logs/delete-range", () => {
      it("rolls back range deletion if the audit write fails", async () => {
        const log = await AuditLog.create({ eventType: "test.rollback", action: "Preserved", method: "POST", path: "/test", statusCode: 200, outcome: "success", createdAt: new Date("2019-06-01T00:00:00Z") });
        require("../utils/auditLogger").recordAuditLog.mockRejectedValueOnce(new Error("Audit unavailable"));
        const response = await request(app).post("/api/admin/audit-logs/delete-range").set("Cookie", getAdminCookie()).send({ from: "2019-01-01T00:00:00Z", to: "2019-12-31T23:59:59Z" });
        expect(response.status).toBe(500);
        expect(await AuditLog.findById(log._id)).not.toBeNull();
      });
      it("deletes only selected audit records and requires admin access", async () => {
        const first = await AuditLog.create({ eventType: "test.selected", action: "Selected", method: "POST", path: "/test", statusCode: 200, outcome: "success" });
        const other = await AuditLog.create({ eventType: "test.unselected", action: "Not selected", method: "POST", path: "/test", statusCode: 200, outcome: "success" });
        expect((await request(app).post("/api/admin/audit-logs/delete-selected").send({ ids: [String(first._id)] })).status).toBe(401);
        const response = await request(app).post("/api/admin/audit-logs/delete-selected").set("Cookie", getAdminCookie()).send({ ids: [String(first._id)] });
        expect(response.status).toBe(200);
        expect(response.body.deletedCount).toBe(1);
        expect(await AuditLog.findById(first._id)).toBeNull();
        expect(await AuditLog.findById(other._id)).not.toBeNull();
        expect((await request(app).post("/api/admin/audit-logs/delete-selected").set("Cookie", getAdminCookie()).send({ ids: [] })).status).toBe(400);
      });
      it("should delete audit logs by date range", async () => {
        const oldLog = await AuditLog.create({ eventType: "test.old", action: "Old event", method: "POST", path: "/test", statusCode: 200, outcome: "success", createdAt: new Date("2020-06-01T00:00:00Z") });
        const recentLog = await AuditLog.create({ eventType: "test.recent", action: "Recent event", method: "POST", path: "/test", statusCode: 200, outcome: "success" });
        const res = await request(app)
          .post("/api/admin/audit-logs/delete-range")
          .set("Cookie", getAdminCookie())
          .send({
            from: "2020-01-01T00:00:00Z",
            to: "2020-12-31T23:59:59Z",
          });

        expect(res.status).toBe(200);
        expect(await AuditLog.findById(oldLog._id)).toBeNull();
        expect(await AuditLog.findById(recentLog._id)).not.toBeNull();
      });

      it("should return 400 for missing dates", async () => {
        const res = await request(app)
          .post("/api/admin/audit-logs/delete-range")
          .set("Cookie", getAdminCookie())
          .send({});

        expect(res.status).toBe(400);
      });

      it("should return 400 when end date is before start date", async () => {
        const res = await request(app)
          .post("/api/admin/audit-logs/delete-range")
          .set("Cookie", getAdminCookie())
          .send({
            from: "2026-12-01T00:00:00Z",
            to: "2026-01-01T00:00:00Z",
          });

        expect(res.status).toBe(400);
      });
    });
  });
});
