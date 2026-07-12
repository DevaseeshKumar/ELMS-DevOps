const jwt = require("jsonwebtoken");

const checkHRSession = (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: "Session expired. Please login again." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "elms-jwt-secret-key-12345");
    if (decoded.role === "hr") {
      req.session = {
        hr: decoded,
        hrId: decoded._id
      };
      next();
    } else {
      res.status(401).json({ message: "Unauthorized: HR access required" });
    }
  } catch (err) {
    res.status(401).json({ message: "Session expired. Please login again." });
  }
};

module.exports = checkHRSession;
