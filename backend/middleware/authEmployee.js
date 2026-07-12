const jwt = require("jsonwebtoken");

const authEmployee = (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: "Session expired. Please login again." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "elms-jwt-secret-key-12345");
    if (decoded.role === "employee") {
      req.session = { user: decoded };
      next();
    } else {
      res.status(401).json({ message: "Unauthorized. Employee access required." });
    }
  } catch (err) {
    res.status(401).json({ message: "Session expired. Please login again." });
  }
};

module.exports = authEmployee;