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
      it("should delete audit logs by date range", async () => {
        const res = await request(app)
          .post("/api/admin/audit-logs/delete-range")
          .set("Cookie", getAdminCookie())
          .send({
            from: "2020-01-01T00:00:00Z",
            to: "2020-12-31T23:59:59Z",
          });

        expect(res.status).toBe(200);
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
