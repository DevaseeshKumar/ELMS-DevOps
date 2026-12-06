const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Use absolute path to ensure the folder is always found regardless of CWD
const folder = path.join(__dirname, "..", "uploads", "message-files");

if (!fs.existsSync(folder)) {
  fs.mkdirSync(folder, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, folder);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    // Sanitize the original name for safety
    const safeName = uniqueSuffix + ext;
    cb(null, safeName);
  },
});

const uploadMessageFile = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
  fileFilter: (req, file, cb) => {
    const allowedExtensions = /jpeg|jpg|png|gif|webp|mp4|webm|mov|mp3|wav|ogg|m4a|pdf|doc|docx|xls|xlsx|ppt|pptx|txt/;
    const extOk = allowedExtensions.test(
      path.extname(file.originalname).toLowerCase().replace(".", "")
    );

    if (extOk) {
      return cb(null, true);
    }
    // Pass false (not an error) so multer skips file but doesn't crash
    cb(new Error("Unsupported file format. Allowed: images, video, audio, PDF, Office documents, and text files."));
  },
});

module.exports = uploadMessageFile;
