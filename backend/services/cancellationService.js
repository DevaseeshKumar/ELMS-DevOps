const Leave = require("../models/Leave");
const LeaveBalance = require("../models/LeaveBalance");
const { withTransaction } = require("../utils/transaction");
const { LEAVE_TYPE_TO_CATEGORY, getWorkingDays, getOrCreateBalance } = require("./leaveBalanceService");
const { lockEmployeeLeave, reconcileCarryForward } = require("./carryForwardService");

async function reviewCancellation(id, action, comment, reviewer, audit) {
  const initial = await Leave.findById(id);
  if (!initial) { const error = new Error("Leave request not found"); error.status = 404; throw error; }
  const category = LEAVE_TYPE_TO_CATEGORY[initial.leaveType];
  const year = initial.balanceYear || initial.startDate.getUTCFullYear();
  const existingBalance = await getOrCreateBalance(initial.employee, year);
  const days = initial.workingDays || await getWorkingDays(initial.startDate, initial.endDate);
  await withTransaction(async (session) => {
    const options = session ? { session } : undefined;
    await lockEmployeeLeave(initial.employee, session);
    await reconcileCarryForward(initial.employee, session);
    const leave = await Leave.findById(id).session(session);
    if (!leave || leave.changeRequest?.type !== "Cancellation" || leave.changeRequest?.status !== "Pending" || !["Pending", "Approved"].includes(leave.status)) { const error = new Error("No pending cancellation request found"); error.status = 409; throw error; }
    const tomorrow = new Date(); tomorrow.setHours(0, 0, 0, 0); tomorrow.setDate(tomorrow.getDate() + 1);
    if (leave.startDate < tomorrow) { const error = new Error("Cancellation can no longer be reviewed after leave starts"); error.status = 409; throw error; }
    const balance = await LeaveBalance.findById(existingBalance._id).session(session);
    if (action === "Approved") {
      const field = leave.status === "Approved" ? "used" : "pending";
      balance[category][field] = Math.max(0, balance[category][field] - days);
      leave.status = "Cancelled";
      await balance.save(options);
      await reconcileCarryForward(initial.employee, session);
    }
    leave.changeRequest.status = action;
    leave.changeRequest.reviewedAt = new Date();
    leave.changeRequest.reviewComment = String(comment || "");
    leave.changeRequest.reviewedBy = reviewer;
    await leave.save(options);
    await audit(session);
  });
}
module.exports = { reviewCancellation };
