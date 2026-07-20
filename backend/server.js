const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();
const logger = require("./utils/logger");

if (!process.env.JWT_SECRET) {
  logger.error("FATAL ERROR: JWT_SECRET is not defined in the environment.");
  process.exit(1);
}

const app = express();
app.disable('etag'); // Prevent 304 (Not Modified) status codes by disabling ETags caching
const { auditMiddleware, trackRouteVisit } = require("./utils/auditLogger");

const allowedOrigins = [
  "http://localhost:5173",
  "https://leavo.netlify.app",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));
app.use(express.json());

const cookieParser = require("cookie-parser");
app.use(cookieParser());
// ✅ session is dynamically populated from JWT in middlewares, so no express-session needed here

// HTTP Request logging transport
app.use((req, res, next) => {
  logger.http(`${req.method} ${req.originalUrl}`);
  next();
});

app.use(auditMiddleware);

const { apiLimiter } = require("./middleware/rateLimiter");
app.use("/api", apiLimiter);

const path = require("path");
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ✅ Connect MongoDB
if (process.env.NODE_ENV !== "test") {
  mongoose.connect(process.env.mongodburl)
    .then(() => logger.info("Connected to MongoDB"))
    .catch((err) => logger.error("MongoDB connection error: " + err.message));
}

// ✅ Routes
const adminRoutes = require('./routes/AdminRoutes');
const hrRoutes = require('./routes/HrRoutes');
const employeeRoutes = require('./routes/EmployeeRoutes');
const contactRoutes = require("./routes/contactRoutes");
const authRoutes = require("./routes/authRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const messageRoutes = require("./routes/messageRoutes");
const chatbotRoutes = require("./routes/chatbotRoutes");
const healthRoutes = require("./routes/HealthRoutes");
const { swaggerUi, swaggerSpec } = require("./utils/Swagger");

// ✅ Swagger UI API Documentation
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// ✅ Health Check & DevOps Metrics
app.use("/health", healthRoutes);
app.use("/api/health", healthRoutes);

app.post("/api/audit/route-visit", async (req, res) => {
  try {
    const route = req.body?.route || req.headers["x-frontend-route"] || "/";
    await trackRouteVisit(req, route);
    res.json({ success: true });
  } catch (err) {
    console.error("Route visit endpoint failed:", err.message);
    res.status(500).json({ message: "Failed to record route visit" });
  }
});

app.use('/api/admin', adminRoutes);
app.use('/api/hr', hrRoutes);
app.use("/api/employee", employeeRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/chatbot", chatbotRoutes);
// app.get("/", (req, res) => {
//   res.sendFile(path.join(__dirname, "loader.html"));
// });
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = 8000;
if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    logger.info(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
