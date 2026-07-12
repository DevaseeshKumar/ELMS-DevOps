const winston = require("winston");
require("winston-daily-rotate-file");
const path = require("path");

const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

const colors = {
  error: "red",
  warn: "yellow",
  info: "green",
  http: "magenta",
  debug: "white",
};

winston.addColors(colors);

const consoleFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.printf(
    (info) => `[${info.timestamp}] [${info.level}]: ${info.message}`
  )
);

const fileFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.json()
);

const transports = [
  // Console Transport (colorized for dev runtime debugging)
  new winston.transports.Console({
    format: consoleFormat,
    level: "debug",
  }),

  // Daily Rotate File for Error Level logs
  new winston.transports.DailyRotateFile({
    filename: path.join(__dirname, "../logs/error-%DATE%.log"),
    datePattern: "YYYY-MM-DD",
    zippedArchive: true,
    maxSize: "20m",
    maxFiles: "14d",
    level: "error",
    format: fileFormat,
  }),

  // Daily Rotate File for Combined logs (Info level and above)
  new winston.transports.DailyRotateFile({
    filename: path.join(__dirname, "../logs/combined-%DATE%.log"),
    datePattern: "YYYY-MM-DD",
    zippedArchive: true,
    maxSize: "20m",
    maxFiles: "14d",
    format: fileFormat,
  }),
];

const logger = winston.createLogger({
  level: "info",
  levels,
  transports,
});

module.exports = logger;
