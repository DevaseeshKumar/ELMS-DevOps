process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-for-elms";

jest.mock("../utils/emailService", () => ({ transporter: { sendMail: jest.fn() }, EMAIL_USER: "test@example.com" }));
require("./setup");
const EmailJob = require("../models/EmailJob");
const { transporter } = require("../utils/emailService");
const { processEmailQueue } = require("../services/emailQueueService");

describe("leave decision email queue", () => {
  beforeEach(async () => { await EmailJob.deleteMany({}); transporter.sendMail.mockReset(); });

  it("claims a pending message once across concurrent workers", async () => {
    transporter.sendMail.mockResolvedValue({});
    const job = await EmailJob.create({ to: "employee@example.com", subject: "Decision", text: "Approved" });
    await Promise.all([processEmailQueue(), processEmailQueue()]);
    expect(transporter.sendMail).toHaveBeenCalledTimes(1);
    expect((await EmailJob.findById(job._id)).status).toBe("sent");
  });

  it("records a failure and schedules a retry", async () => {
    transporter.sendMail.mockRejectedValue(new Error("SMTP unavailable"));
    const job = await EmailJob.create({ to: "employee@example.com", subject: "Decision", text: "Approved" });
    await processEmailQueue();
    const saved = await EmailJob.findById(job._id);
    expect(saved.status).toBe("failed");
    expect(saved.attempts).toBe(1);
    expect(saved.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
  });
});
