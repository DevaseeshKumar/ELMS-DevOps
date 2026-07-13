const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();
const logger = require("./utils/logger");

const app = express();
app.disable('etag'); // Prevent 304 (Not Modified) status codes by disabling ETags caching
const { auditMiddleware } = require("./utils/auditLogger");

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
const path = require("path");
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ✅ Connect MongoDB
mongoose.connect(process.env.mongodburl)
  .then(() => logger.info("Connected to MongoDB"))
  .catch((err) => logger.error("MongoDB connection error: " + err.message));

// ✅ Routes
const adminRoutes = require('./routes/AdminRoutes');
const hrRoutes = require('./routes/HrRoutes');
const employeeRoutes = require('./routes/EmployeeRoutes');
const contactRoutes = require("./routes/contactRoutes");

app.use('/api/admin', adminRoutes);
app.use('/api/hr', hrRoutes);
app.use("/api/employee", employeeRoutes);
app.use("/api/contact", contactRoutes);
// app.get("/", (req, res) => {
//   res.sendFile(path.join(__dirname, "loader.html"));
// });
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = 8000;
app.listen(PORT, () => {
  logger.info(`Server running at http://localhost:${PORT}`);
});
