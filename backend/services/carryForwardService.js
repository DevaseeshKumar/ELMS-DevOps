const User = require("../models/User");
const LeaveBalance = require("../models/LeaveBalance");
const LeavePolicy = require("../models/LeavePolicy");

// All callers must hold the employee's leaveRevision write lock in the same transaction.
async function reconcileCarryForward(employeeId, session) {
  const options = session ? { session } : undefined;
  const balances = await LeaveBalance.find({ employee: employeeId }).sort({ year: 1 }).session(session);
  const years = balances.map((balance) => balance.year);
  const policies = await LeavePolicy.find({ year: { $in: years } }).session(session).lean();
  const caps = new Map(policies.map((policy) => [policy.year, policy.maxEarnedCarryForward]));
  for (let index = 1; index < balances.length; index++) {
    const previous = balances[index - 1];
    const current = balances[index];
    if (current.year !== previous.year + 1) continue;
    const previousAvailable = previous.earned.allocation + previous.earned.carriedForward + previous.earned.adjusted - previous.earned.used;
    const carriedForward = Math.min(caps.get(current.year) ?? 8, Math.max(0, previousAvailable));
    if (current.earned.carriedForward === carriedForward) continue;
    if (current.earned.allocation + carriedForward + current.earned.adjusted - current.earned.used < 0) {
      const error = new Error(`Change would overdraw earned leave in ${current.year}`);
      error.status = 409;
      throw error;
    }
    current.earned.carriedForward = carriedForward;
    await current.save(options);
  }
}

async function lockEmployeeLeave(employeeId, session) {
  await User.updateOne({ _id: employeeId }, { $inc: { leaveRevision: 1 } }, session ? { session } : undefined);
}

module.exports = { reconcileCarryForward, lockEmployeeLeave };
