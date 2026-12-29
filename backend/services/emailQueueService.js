const EmailJob = require("../models/EmailJob");
const { transporter, EMAIL_USER } = require("../utils/emailService");
const { randomUUID } = require("crypto");
const enqueueEmail = (payload) => EmailJob.create(payload);
const processEmailQueue = async () => {
  const leaseTimeout = new Date(Date.now() - 10 * 60 * 1000);
  await EmailJob.updateMany({ status: "processing", attempts: { $gte: 5 }, updatedAt: { $lt: leaseTimeout } }, { $set: { status: "failed", lastError: "Delivery worker stopped during final attempt", claimId: null } });
  for (let i = 0; i < 20; i++) {
    const claimId = randomUUID();
    const job = await EmailJob.findOneAndUpdate({ attempts: { $lt: 5 }, $or: [{ status: { $in: ["pending", "failed"] }, nextAttemptAt: { $lte: new Date() } }, { status: "processing", updatedAt: { $lt: leaseTimeout } }] }, { $set: { status: "processing", claimId }, $inc: { attempts: 1 } }, { new: true, sort: { nextAttemptAt: 1 } });
    if (!job) break;
    try {
      await transporter.sendMail({ from: `"ELMS" <${EMAIL_USER}>`, to: job.to, subject: job.subject, text: job.text });
      await EmailJob.updateOne({ _id: job._id, status: "processing", claimId }, { $set: { status: "sent", lastError: "", claimId: null } });
    } catch (error) {
      await EmailJob.updateOne({ _id: job._id, status: "processing", claimId }, { $set: { status: "failed", lastError: error.message, nextAttemptAt: new Date(Date.now() + Math.pow(2, job.attempts) * 60000), claimId: null } });
    }
  }
};
const startEmailQueue = (logger=console) => setInterval(()=>processEmailQueue().catch(e=>logger.error(`Email queue failed: ${e.message}`)), 30000).unref();
module.exports={enqueueEmail,processEmailQueue,startEmailQueue};
