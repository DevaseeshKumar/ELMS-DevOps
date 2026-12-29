const Leave = require("../models/Leave");
const LeaveBalance = require("../models/LeaveBalance");
const LeavePolicy = require("../models/LeavePolicy");
const Holiday = require("../models/Holiday");
const User = require("../models/User");

const LEAVE_TYPE_TO_CATEGORY = {
  "Earned Leave": "earned",
  "Sick Leave": "sick",
  "Casual Leave": "casual",
};

const PUBLIC_HOLIDAYS = new Set([
  "2026-01-26", "2026-03-04", "2026-03-20", "2026-03-27", "2026-04-01", "2026-04-03", "2026-05-01", "2026-05-27", "2026-06-25", "2026-08-15", "2026-09-04", "2026-09-25", "2026-10-02", "2026-10-20", "2026-11-08", "2026-11-24", "2026-12-25",
  "2027-01-26", "2027-03-22", "2027-03-26", "2027-05-19", "2027-08-15", "2027-09-15", "2027-10-02", "2027-10-09", "2027-10-29", "2027-11-13", "2027-12-25",
]);

const toDateKey = (date) => new Date(date).toISOString().slice(0, 10);

const getWorkingDays = async (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const configuredHolidays = await Holiday.find({ date: { $gte: start, $lte: end }, isActive: true }).select("date").lean();
  const holidayDates = new Set([...PUBLIC_HOLIDAYS, ...configuredHolidays.map((holiday) => toDateKey(holiday.date))]);
  let days = 0;
  for (const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate())); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6 && !holidayDates.has(toDateKey(date))) days += 1;
  }
  return days;
};

// Pending requests are shown separately, but only approved/used leave reduces remaining balance.
const availableDays = (category) => category.allocation + category.carriedForward + category.adjusted - category.used;

const getPolicy = async (year) => {
  let policy = await LeavePolicy.findOne({ year });
  if (!policy) {
    try { policy = await LeavePolicy.create({ year }); }
    catch (error) {
      if (error?.code !== 11000) throw error;
      policy = await LeavePolicy.findOne({ year });
    }
  }
  return policy;
};

const getOrCreateBalance = async (employeeId, year) => {
  if (!Number.isInteger(year) || year < 2000 || year > new Date().getFullYear() + 1) throw new Error("Invalid leave year");
  const existing = await LeaveBalance.findOne({ employee: employeeId, year });
  const [employee, policy] = await Promise.all([User.findById(employeeId).select("joiningDate createdAt").lean(), getPolicy(year)]);
  if (!employee) throw new Error("Employee not found");
  const startDate = employee.joiningDate || employee.createdAt;
  const startYear = startDate ? new Date(startDate).getUTCFullYear() : year;
  let previous = await LeaveBalance.findOne({ employee: employeeId, year: year - 1 });
  if (!previous && year > startYear) previous = await getOrCreateBalance(employeeId, year - 1);
  const carriedForward = previous ? Math.min(policy.maxEarnedCarryForward, Math.max(0, availableDays(previous.earned))) : 0;
  if (existing) {
    const { withTransaction } = require("../utils/transaction");
    const { lockEmployeeLeave, reconcileCarryForward } = require("./carryForwardService");
    await withTransaction(async (session) => { await lockEmployeeLeave(employeeId, session); await reconcileCarryForward(employeeId, session); });
    return LeaveBalance.findById(existing._id);
  }
  const leaves = await Leave.find({
    employee: employeeId,
    startDate: { $gte: new Date(Date.UTC(year, 0, 1)), $lt: new Date(Date.UTC(year + 1, 0, 1)) },
  });
  const balance = new LeaveBalance({ employee: employeeId, year });
  balance.earned.allocation = policy.allocations.earned;
  balance.sick.allocation = policy.allocations.sick;
  balance.casual.allocation = policy.allocations.casual;
  balance.earned.carriedForward = carriedForward;

  for (const leave of leaves) {
    const category = LEAVE_TYPE_TO_CATEGORY[leave.leaveType];
    if (!category) continue;
    const days = leave.workingDays || await getWorkingDays(leave.startDate, leave.endDate);
    if (leave.status === "Pending") balance[category].pending += days;
    if (leave.status === "Approved") balance[category].used += days;
  }

  try {
    await balance.save();
    const { withTransaction } = require("../utils/transaction");
    const { lockEmployeeLeave, reconcileCarryForward } = require("./carryForwardService");
    await withTransaction(async (session) => { await lockEmployeeLeave(employeeId, session); await reconcileCarryForward(employeeId, session); });
    return LeaveBalance.findById(balance._id);
  } catch (error) {
    if (error?.code === 11000) return LeaveBalance.findOne({ employee: employeeId, year });
    throw error;
  }
};

module.exports = { LEAVE_TYPE_TO_CATEGORY, getWorkingDays, availableDays, getOrCreateBalance, getPolicy };
