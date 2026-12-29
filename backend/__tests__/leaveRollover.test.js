process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-for-elms";

require("./setup");
const User = require("../models/User");
const LeaveBalance = require("../models/LeaveBalance");
const { getOrCreateBalance } = require("../services/leaveBalanceService");
const { rolloverLeaveBalances } = require("../services/leaveOperationsService");

describe("Earned leave rollover", () => {
  it("refreshes a future balance after previous-year leave changes", async () => {
    const employee = await User.create({ role: "employee", username: "Rollover Employee", email: "rollover-test@example.com", employeeId: "ROLLOVERTEST" });
    const currentYear = new Date().getFullYear();
    const current = await getOrCreateBalance(employee._id, currentYear);
    const next = await getOrCreateBalance(employee._id, currentYear + 1);
    expect(next.earned.carriedForward).toBe(8);
    current.earned.used = 3;
    await current.save();
    const updated = await getOrCreateBalance(employee._id, currentYear + 1);
    expect(updated.earned.carriedForward).toBe(5);
    expect(updated.sick.carriedForward).toBe(0);
    expect(updated.casual.carriedForward).toBe(0);
  });

  it("reconciles missing balances when the scheduler runs after startup", async () => {
    const employee = await User.create({ role: "employee", username: "Scheduler Employee", email: "rollover-scheduler@example.com", employeeId: "ROLLOVERSCHEDULER" });
    const year = new Date().getFullYear();
    const report = await rolloverLeaveBalances(year);
    expect(report.failed).toBe(0);
    expect(await LeaveBalance.findOne({ employee: employee._id, year })).not.toBeNull();
  });
});
