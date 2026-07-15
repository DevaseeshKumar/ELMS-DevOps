const rateLimit = (options = {}) => {
  const windowMs = options.windowMs || 15 * 60 * 1000; // default 15 minutes
  const max = options.max || 100; // limit each IP to 100 requests per windowMs
  const message = options.message || { message: "Too many requests from this IP, please try again later." };

  const requests = new Map();

  // Periodically clean up expired IPs to prevent memory leaks
  const interval = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of requests.entries()) {
      if (now > entry.resetTime) {
        requests.delete(ip);
      }
    }
  }, windowMs);
  if (interval.unref) interval.unref();

  return (req, res, next) => {
    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || req.socket?.remoteAddress;
    const now = Date.now();

    let entry = requests.get(ip);
    if (!entry || now > entry.resetTime) {
      entry = {
        count: 0,
        resetTime: now + windowMs
      };
      requests.set(ip, entry);
    }

    entry.count++;

    // Set standard rate limiting headers
    const remaining = Math.max(0, max - entry.count);
    res.setHeader("X-RateLimit-Limit", max);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", Math.ceil(entry.resetTime / 1000));

    if (entry.count > max) {
      return res.status(429).json(message);
    }

    next();
  };
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 3000, // limit each IP to 300 requests per windowMs
  message: { message: "Too many requests, please try again later." }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // stricter limit for login/auth routes
  message: { message: "Too many authentication attempts, please try again later." }
});

module.exports = {
  apiLimiter,
  authLimiter
};
