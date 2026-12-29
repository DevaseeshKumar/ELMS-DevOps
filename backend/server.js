const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const ChatGroup = require("./models/ChatGroup");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();
const logger = require("./utils/logger");

if (!process.env.JWT_SECRET) {
  logger.error("FATAL ERROR: JWT_SECRET is not defined in the environment.");
  process.exit(1);
}

const app = express();
const server = http.createServer(app);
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
const io = new Server(server, { cors: { origin: allowedOrigins, credentials: true } });
app.set("io", io);
const typingTimers = new Map();
io.use((socket, next) => {
  const token = socket.handshake.headers.cookie?.match(/(?:^|; )token=([^;]+)/)?.[1];
  try { socket.user = jwt.verify(decodeURIComponent(token || ""), process.env.JWT_SECRET); next(); }
  catch { next(new Error("Unauthorized")); }
});
io.on("connection", (socket) => {
  const userId = socket.user._id.toString();
  socket.join(`user:${userId}`);
  const onlineUsers = [...io.sockets.adapter.rooms.entries()]
    .filter(([room]) => room.startsWith("user:"))
    .map(([room]) => room.slice(5));
  socket.emit("presence:list", onlineUsers);
  io.emit("presence:update", { userId, online: true });
  socket.on("typing", async ({ recipientId, groupId, isTyping }) => {
    if (!recipientId && !groupId) return;
    const targetId = groupId || recipientId;
    const timerKey = `${socket.id}:${targetId}`;
    clearTimeout(typingTimers.get(timerKey));
    const emitTyping = async (value) => {
      if (groupId) {
        const group = await ChatGroup.findOne({ _id: groupId, "members.user": userId }).lean();
        group?.members.filter((member) => member.user.toString() !== userId).forEach((member) => io.to(`user:${member.user}`).emit("typing", { userId, groupId, isTyping: value }));
      } else io.to(`user:${recipientId}`).emit("typing", { userId, isTyping: value });
    };
    await emitTyping(Boolean(isTyping));
    if (isTyping) {
      typingTimers.set(timerKey, setTimeout(async () => {
        await emitTyping(false);
        typingTimers.delete(timerKey);
      }, 2500));
    }
  });
  socket.on("disconnect", async () => {
    for (const [timerKey, timer] of typingTimers.entries()) {
      if (timerKey.startsWith(`${socket.id}:`)) {
        clearTimeout(timer);
        typingTimers.delete(timerKey);
        io.to(`user:${timerKey.slice(socket.id.length + 1)}`).emit("typing", { userId, isTyping: false });
      }
    }
    const otherConnections = (await io.in(`user:${userId}`).fetchSockets()).length;
    if (otherConnections) return;
    const lastSeen = new Date();
    await mongoose.models.User?.findByIdAndUpdate(userId, { lastSeen }).catch(() => {});
    io.emit("presence:update", { userId, online: false, lastSeen });
  });
});
app.use(express.json());

const cookieParser = require("cookie-parser");
app.use(cookieParser());
// ✅ session is dynamically populated from JWT in middlewares, so no express-session needed here

// HTTP Request logging transport
app.use((req, res, next) => {
  const safeUrl = req.originalUrl.split("?")[0].replace(/(\/reset-password\/)[^/]+/gi, "$1[REDACTED]");
  logger.http(`${req.method} ${safeUrl}`);
  next();
});

app.use(auditMiddleware);

const { apiLimiter } = require("./middleware/rateLimiter");
app.use("/api", apiLimiter);

const path = require("path");
const { protectViewOnceAttachment } = require("./controllers/messageController");
app.use("/uploads/message-files", protectViewOnceAttachment, express.static(path.join(__dirname, "uploads", "message-files")));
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
const groupRoutes = require("./routes/groupRoutes");
const chatbotRoutes = require("./routes/chatbotRoutes");
const healthRoutes = require("./routes/HealthRoutes");
const { swaggerUi, swaggerSpec } = require("./utils/Swagger");
const { releaseScheduledMessages } = require("./controllers/messageController");
const { startLeaveRolloverScheduler, startPrivacyRetentionScheduler } = require("./services/leaveOperationsService");
const { startEmailQueue } = require("./services/emailQueueService");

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
app.use("/api/groups", groupRoutes);
app.use("/api/chatbot", chatbotRoutes);
setInterval(() => releaseScheduledMessages(io).catch((err) => logger.error(`Scheduled message release failed: ${err.message}`)), 30000).unref();
if (process.env.NODE_ENV !== "test") startLeaveRolloverScheduler(logger);
startPrivacyRetentionScheduler(logger);
startEmailQueue(logger);
// app.get("/", (req, res) => {
//   res.sendFile(path.join(__dirname, "loader.html"));
// });
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = 8000;
if (process.env.NODE_ENV !== "test") {
  server.listen(PORT, () => {
    logger.info(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
