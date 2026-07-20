const express = require("express");
const router = express.Router();
const { getHealthMetrics } = require("../controllers/HealthController");

/**
 * @openapi
 * /health:
 *   get:
 *     summary: System Health Check & DevOps Metrics
 *     description: Returns real-time system metrics including process uptime, RAM usage, MongoDB database connection state, and Redis cache availability.
 *     tags:
 *       - Health & Monitoring
 *     responses:
 *       200:
 *         description: System is healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthMetrics'
 *       503:
 *         description: System component degraded (e.g. database disconnected)
 */
router.get("/", getHealthMetrics);

module.exports = router;
