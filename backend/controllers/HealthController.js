const mongoose = require("mongoose");
const { isReady: isRedisReady } = require("../utils/cache");

/**
 * GET /health
 * System Health Check & DevOps Metrics Endpoint
 * Returns real-time metrics for uptime, memory usage, MongoDB status, and Redis cache state.
 */
const getHealthMetrics = async (req, res) => {
  try {
    const memory = process.memoryUsage();

    // Map Mongoose connection states
    const dbStateMap = {
      0: "disconnected",
      1: "connected",
      2: "connecting",
      3: "disconnecting",
    };

    const dbState = mongoose.connection.readyState;
    const isDbConnected = dbState === 1;
    const redisReady = isRedisReady();

    const metrics = {
      status: isDbConnected ? "UP" : "DEGRADED",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        status: dbStateMap[dbState] || "unknown",
        connected: isDbConnected,
      },
      redisCache: {
        status: redisReady ? "ready" : "offline",
        ready: redisReady,
      },
      memory: {
        rssMB: +(memory.rss / (1024 * 1024)).toFixed(2),
        heapTotalMB: +(memory.heapTotal / (1024 * 1024)).toFixed(2),
        heapUsedMB: +(memory.heapUsed / (1024 * 1024)).toFixed(2),
        externalMB: +(memory.external / (1024 * 1024)).toFixed(2),
      },
      environment: process.env.NODE_ENV || "development",
    };

    const statusCode = isDbConnected ? 200 : 503;
    res.status(statusCode).json(metrics);
  } catch (err) {
    console.error("Health check error:", err);
    res.status(500).json({
      status: "DOWN",
      message: "Failed to collect system metrics",
    });
  }
};

module.exports = {
  getHealthMetrics,
};
