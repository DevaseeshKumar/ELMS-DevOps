const AuditLog = require("../models/AuditLog");

const SENSITIVE_KEYS = new Set(["password", "newPassword", "currentPassword", "token", "resetToken"]);

const getActorContext = (req) => {
  const admin = req.session?.admin;
  const hr = req.session?.hr;
  const employee = req.session?.user;

  if (admin) {
    return {
      actorRole: "Admin",
      actorId: admin._id?.toString?.() || null,
      actorName: admin.username || null,
      actorEmail: admin.email || null
    };
  }

  if (hr) {
    return {
      actorRole: "HR",
      actorId: hr._id?.toString?.() || null,
      actorName: hr.username || null,
      actorEmail: hr.email || null
    };
  }

  if (employee) {
    return {
      actorRole: "Employee",
      actorId: employee._id?.toString?.() || null,
      actorName: employee.username || null,
      actorEmail: employee.email || null
    };
  }

  return {
    actorRole: "Guest",
    actorId: null,
    actorName: req.body?.email || null,
    actorEmail: req.body?.email || null
  };
};

const sanitizeObject = (value) => {
  if (!value || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeObject);
  }

  return Object.entries(value).reduce((result, [key, currentValue]) => {
    if (SENSITIVE_KEYS.has(key)) {
      result[key] = "[REDACTED]";
      return result;
    }

    result[key] = sanitizeObject(currentValue);
    return result;
  }, {});
};

const buildAction = (req) => {
  const path = req.originalUrl.split("?")[0];
  return `${req.method} ${path}`;
};

const getEventType = (req, explicitEventType) => {
  if (explicitEventType) {
    return explicitEventType;
  }

  const path = req.originalUrl.split("?")[0];
  if (path.endsWith("/login")) {
    return "auth.login";
  }

  if (path.endsWith("/logout")) {
    return "auth.logout";
  }

  return "request";
};

const getRequestDetails = (req, extraDetails = {}) => ({
  params: sanitizeObject(req.params || {}),
  query: sanitizeObject(req.query || {}),
  body: sanitizeObject(req.body || {}),
  ...extraDetails
});

const recordAuditLog = async (req, { eventType, action, outcome, statusCode, details = {} }) => {
  try {
    const actor = getActorContext(req);
    const path = req.originalUrl.split("?")[0];

    await AuditLog.create({
      eventType: getEventType(req, eventType),
      action: action || buildAction(req),
      actorRole: actor.actorRole,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorEmail: actor.actorEmail,
      method: req.method,
      path,
      statusCode: statusCode || 200,
      outcome: outcome || (statusCode >= 400 ? "failure" : "success"),
      ipAddress: req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || req.socket?.remoteAddress || null,
      userAgent: req.headers["user-agent"] || null,
      details: getRequestDetails(req, details)
    });
  } catch (err) {
    console.error("Audit log write failed:", err.message);
  }
};

const auditMiddleware = (req, res, next) => {
  const path = req.originalUrl.split("?")[0];

  if (!path.startsWith("/api/")) {
    return next();
  }

  if (path === "/api/admin/audit-logs") {
    return next();
  }

  res.on("finish", () => {
    if (req.auditEventHandled) {
      return;
    }

    const logStatusCode = res.statusCode === 304 ? 200 : res.statusCode;

    recordAuditLog(req, {
      statusCode: logStatusCode,
      outcome: logStatusCode >= 400 ? "failure" : "success"
    });
  });

  next();
};

module.exports = {
  auditMiddleware,
  recordAuditLog
};