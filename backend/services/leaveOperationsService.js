const User = require("../models/User");
const Leave = require("../models/Leave");
const { getOrCreateBalance } = require("./leaveBalanceService");

// Reconcile the current year even if the server was offline on New Year's Day.
const rolloverLeaveBalances = async (year = new Date().getFullYear()) => {
  let processed = 0;
  let failed = 0;
  const employees = User.find({ role: "employee" }).select("_id").lean().cursor();
  for await (const employee of employees) {
    try { await getOrCreateBalance(employee._id, year); processed += 1; }
    catch (error) { failed += 1; console.error(`Leave rollover failed for employee ${employee._id}:`, error.message); }
  }
  return { processed, failed, year };
};

const startLeaveRolloverScheduler = (logger = console) => {
  const run = async () => {
    const report = await rolloverLeaveBalances(new Date().getFullYear());
    logger.info(`Leave rollover reconciled: ${report.processed} processed, ${report.failed} failed for ${report.year}`);
  };
  run().catch((error) => logger.error(`Leave rollover failed: ${error.message}`));
  setInterval(() => run().catch((error) => logger.error(`Leave rollover failed: ${error.message}`)), 24 * 60 * 60 * 1000).unref();
};

const purgeExpiredLocationMetadata = async () => {
  const retentionDays = Math.max(1, Number(process.env.LOCATION_METADATA_RETENTION_DAYS) || 365);
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  return Leave.updateMany({ appliedAt: { $lt: cutoff }, latitude: { $ne: null } }, { $set: { latitude: null, longitude: null, ipAddress: null, locationName: null } });
};

const startPrivacyRetentionScheduler = (logger = console) => {
  setInterval(() => purgeExpiredLocationMetadata().catch((error) => logger.error(`Location metadata retention failed: ${error.message}`)), 24 * 60 * 60 * 1000).unref();
};

module.exports = { rolloverLeaveBalances, startLeaveRolloverScheduler, purgeExpiredLocationMetadata, startPrivacyRetentionScheduler };
