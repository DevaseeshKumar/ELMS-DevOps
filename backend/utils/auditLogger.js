const jwt = require("jsonwebtoken");
const AuditLog = require("../models/AuditLog");

const SENSITIVE_KEYS = new Set(["password", "newPassword", "currentPassword", "token", "resetToken"]);

/**
 * Promise-based route tracking map.
 * Key: `${sessionId}:${visitId}`
 * Value: { promise: Promise<string|null>, timestamp: number }
 *
 * Each page navigation generates a unique visitId on the frontend.
 * The promise resolves to the AuditLog._id once the route visit
 * log is written to the database.
 */
const routeTrackingMap = new Map();

// Clean up stale entries every 10 minutes
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of routeTrackingMap) {
    if (now - entry.timestamp > 10 * 60 * 1000) {
      routeTrackingMap.delete(key);
    }
  }
}, 10 * 60 * 1000);
if (cleanupTimer.unref) cleanupTimer.unref();

/** Window (ms) within which duplicate route-visit requests are deduplicated. */
const DEDUP_WINDOW_MS = 5000;

const getDeviceInfo = (userAgent = "") => {
  const ua = userAgent || "";
  const lower = ua.toLowerCase();

  let device = "Desktop";
  if (/tablet|ipad/i.test(lower)) {
    device = "Tablet";
  } else if (/mobile|android|iphone|ipod|windows phone/i.test(lower)) {
    device = "Mobile";
  }

  let browser = "Unknown";
  if (/(chrome|crios)/i.test(ua)) browser = "Chrome";
  else if (/edg/i.test(ua)) browser = "Edge";
  else if (/firefox/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";
  else if (/opr|opera/i.test(ua)) browser = "Opera";

  let os = "Unknown";
  if (/android/i.test(ua)) os = "Android";
  else if (/ios|iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return {
    device,
    browser,
    os,
    userAgent: ua
  };
};

const getTokenPayload = (req) => {
  const token = req.cookies?.token || req.headers?.authorization?.replace(/^Bearer\s+/i, "") || null;
  if (!token) {
    return null;
  }

  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return null;
  }
};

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

  const tokenPayload = getTokenPayload(req);
  if (tokenPayload) {
    const roleName = tokenPayload.role === "admin"
      ? "Admin"
      : tokenPayload.role === "hr"
        ? "HR"
        : tokenPayload.role === "employee"
          ? "Employee"
          : "Guest";

    return {
      actorRole: roleName,
      actorId: tokenPayload._id?.toString?.() || null,
      actorName: tokenPayload.username || null,
      actorEmail: tokenPayload.email || null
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
  frontendRoute: req.headers["x-frontend-route"] || null,
  deviceInfo: getDeviceInfo(req.headers["user-agent"] || ""),
  sessionId: req.headers["x-audit-session-id"] || null,
  ...extraDetails
});

const recordAuditLog = async (req, { eventType, action, outcome, statusCode, details = {} }) => {
  try {
    const actor = getActorContext(req);
    const path = req.originalUrl.split("?")[0];
    const deviceInfo = getDeviceInfo(req.headers["user-agent"] || "");

    await AuditLog.create({
      eventType: getEventType(req, eventType),
      action: action || buildAction(req),
      actorRole: actor.actorRole,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorEmail: actor.actorEmail,
      method: req.method,
      path,
      frontendRoute: req.headers["x-frontend-route"] || null,
      deviceInfo,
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

/**
 * Build the tracker key from request headers.
 * Returns null if either sessionId or visitId is missing.
 */
const getTrackerKey = (req) => {
  const sessionId = req.headers["x-audit-session-id"] || req.body?.sessionId || null;
  const visitId = req.headers["x-audit-visit-id"] || req.body?.visitId || null;
  if (!sessionId || !visitId) return null;
  return `${sessionId}:${visitId}`;
};

/**
 * Record a frontend route visit as the primary audit log entry.
 *
 * Dedup: if the same tracker key (session + visitId) already exists and is
 * within DEDUP_WINDOW_MS, the existing log is reused. This handles:
 *  - React StrictMode double-fire
 *  - Middleware eager creation + frontend POST arriving later
 *
 * The promise is stored in the map SYNCHRONOUSLY (before the first await),
 * so concurrent API calls always find the entry in the map immediately.
 */
const trackRouteVisit = async (req, routePath) => {
  try {
    const actor = getActorContext(req);
    const sessionId = req.headers["x-audit-session-id"] || req.body?.sessionId || null;
    const route = routePath || req.body?.route || req.headers["x-frontend-route"] || "/";
    const deviceInfo = getDeviceInfo(req.headers["user-agent"] || "");
    const trackerKey = getTrackerKey(req);

    // ── DEDUP: if a recent log exists for this visit, reuse it ──
    if (trackerKey && routeTrackingMap.has(trackerKey)) {
      const existing = routeTrackingMap.get(trackerKey);
      if (Date.now() - existing.timestamp < DEDUP_WINDOW_MS) {
        const logId = await existing.promise;
        return logId ? { _id: logId } : null;
      }
    }

    // ── Create the DB entry inside a promise (never rejects — resolves to null on error) ──
    const createPromise = (async () => {
      try {
        const createdLog = await AuditLog.create({
          eventType: "frontend.route",
          action: "Frontend route visited",
          actorRole: actor.actorRole,
          actorId: actor.actorId,
          actorName: actor.actorName,
          actorEmail: actor.actorEmail,
          method: "POST",
          path: "/api/audit/route-visit",
          frontendRoute: route,
          deviceInfo,
          statusCode: 200,
          outcome: "success",
          ipAddress: req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || req.socket?.remoteAddress || null,
          userAgent: req.headers["user-agent"] || null,
          details: {
            frontendRoute: route,
            backendApiCalls: [],
            deviceInfo,
            sessionId
          }
        });
        return createdLog._id.toString();
      } catch (err) {
        console.error("Route visit audit log DB write failed:", err.message);
        return null;
      }
    })();

    // ── Store the promise IMMEDIATELY (synchronous, before any await) ──
    // This guarantees that concurrent API calls in the same tick will find the entry.
    if (trackerKey) {
      routeTrackingMap.set(trackerKey, { promise: createPromise, timestamp: Date.now() });
    }

    const logId = await createPromise;

    // Auto-cleanup after 5 minutes
    if (trackerKey) {
      const ttl = setTimeout(() => {
        const entry = routeTrackingMap.get(trackerKey);
        if (entry && Date.now() - entry.timestamp > 5 * 60 * 1000) {
          routeTrackingMap.delete(trackerKey);
        }
      }, 5 * 60 * 1000);
      if (ttl.unref) ttl.unref();
    }

    return logId ? { _id: logId } : null;
  } catch (err) {
    console.error("Route visit audit log failed:", err.message);
    return null;
  }
};

/**
 * Attach a backend API call to the parent frontend route log.
 *
 * Uses MongoDB $push for atomic concurrent-safe updates.
 * The map entry is guaranteed to exist (set synchronously by auditMiddleware
 * or trackRouteVisit before any API call's res.on("finish") fires).
 */
const updateRouteApiCall = async (req, apiPath, statusCode, outcome) => {
  try {
    const trackerKey = getTrackerKey(req);
    if (!trackerKey) return false;

    const entry = routeTrackingMap.get(trackerKey);
    if (!entry) return false;

    // Await the promise to get the logId (may still be writing to DB)
    const logId = await entry.promise;
    if (!logId) return false;

    // Build the rich API call sub-document
    const apiCallEntry = {
      method: req.method,
      path: apiPath,
      statusCode: statusCode || 200,
      outcome: outcome || (statusCode >= 400 ? "failure" : "success"),
      timestamp: new Date().toISOString()
    };

    // Use $push for atomic concurrent-safe array append
    await AuditLog.findByIdAndUpdate(logId, {
      $push: { "details.backendApiCalls": apiCallEntry }
    });

    return true;
  } catch (err) {
    console.error("Route API tracking failed:", err.message);
    return false;
  }
};

/**
 * Express middleware that:
 * 1. EAGERLY creates the route log on the first API call for a new visit
 *    (eliminates race condition — the map entry is set synchronously before next())
 * 2. Attaches each API call to its parent route log when the response finishes
 * 3. Falls back to standalone log for requests without visit tracking headers
 */
const auditMiddleware = (req, res, next) => {
  const path = req.originalUrl.split("?")[0];

  if (!path.startsWith("/api/")) {
    return next();
  }

  // Skip audit-log fetching and route-visit tracking endpoints
  if (path === "/api/admin/audit-logs" || path === "/api/audit/route-visit") {
    return next();
  }

  // ── Eagerly create the route log on the FIRST API call for a new visit ──
  // trackRouteVisit sets the map entry synchronously (before its first await),
  // so by the time next() runs and the response finishes, the entry is always in the map.
  const trackerKey = getTrackerKey(req);
  const frontendRoute = req.headers["x-frontend-route"] || null;
  if (trackerKey && frontendRoute && !routeTrackingMap.has(trackerKey)) {
    void trackRouteVisit(req, frontendRoute);
  }

  res.on("finish", () => {
    if (req.auditEventHandled) {
      return;
    }

    const logStatusCode = res.statusCode === 304 ? 200 : res.statusCode;
    const logOutcome = logStatusCode >= 400 ? "failure" : "success";

    // Attach this API call to the parent route log.
    // If no visit tracking headers → standalone log.
    void updateRouteApiCall(req, path, logStatusCode, logOutcome).then((attached) => {
      if (!attached) {
        recordAuditLog(req, {
          statusCode: logStatusCode,
          outcome: logOutcome
        });
      }
    });
  });

  next();
};

module.exports = {
  auditMiddleware,
  recordAuditLog,
  getDeviceInfo,
  trackRouteVisit
};