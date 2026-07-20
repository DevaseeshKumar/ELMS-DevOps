const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "ELMS (Employee Leave Management System) API",
      version: "1.0.0",
      description:
        "Comprehensive API documentation for ELMS — full-stack Employee Leave Management System with real-time approvals, Redis caching, authentication, chatbot, messages, and audit logging.",
      contact: {
        name: "Devaseesh Kumar",
        url: "https://github.com/DevaseeshKumar/ELMS-DevOps",
      },
    },
    servers: [
      {
        url: "http://localhost:8000",
        description: "Local Development Server",
      },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "token",
          description: "HTTP-only JWT access token cookie",
        },
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        User: {
          type: "object",
          properties: {
            _id: { type: "string", example: "60d5ecb8b5c9c123456789ab" },
            username: { type: "string", example: "John Doe" },
            email: { type: "string", example: "john@example.com" },
            role: { type: "string", enum: ["admin", "hr", "employee"], example: "employee" },
            employeeId: { type: "string", example: "EMP001" },
            department: { type: "string", example: "Engineering" },
            phone: { type: "string", example: "1234567890" },
            isApproved: { type: "boolean", example: true },
          },
        },
        Leave: {
          type: "object",
          properties: {
            _id: { type: "string", example: "60d5ecb8b5c9c123456789ac" },
            employee: { type: "string", example: "60d5ecb8b5c9c123456789ab" },
            startDate: { type: "string", format: "date", example: "2026-08-01" },
            endDate: { type: "string", format: "date", example: "2026-08-05" },
            leaveType: {
              type: "string",
              enum: ["Earned Leave", "Sick Leave", "Casual Leave"],
              example: "Casual Leave",
            },
            reason: { type: "string", example: "Personal work" },
            status: {
              type: "string",
              enum: ["Pending", "Approved", "Rejected"],
              example: "Pending",
            },
          },
        },
        HealthMetrics: {
          type: "object",
          properties: {
            status: { type: "string", example: "UP" },
            timestamp: { type: "string", format: "date-time" },
            uptimeSeconds: { type: "number", example: 3600 },
            database: {
              type: "object",
              properties: {
                status: { type: "string", example: "connected" },
                connected: { type: "boolean", example: true },
              },
            },
            redisCache: {
              type: "object",
              properties: {
                status: { type: "string", example: "ready" },
                ready: { type: "boolean", example: true },
              },
            },
            memory: {
              type: "object",
              properties: {
                rssMB: { type: "number", example: 45.2 },
                heapTotalMB: { type: "number", example: 30.1 },
                heapUsedMB: { type: "number", example: 22.4 },
              },
            },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            message: { type: "string", example: "Error message details" },
          },
        },
      },
    },
    security: [{ cookieAuth: [] }],
  },
  apis: ["./routes/*.js", "./controllers/*.js"],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = {
  swaggerUi,
  swaggerSpec,
};
