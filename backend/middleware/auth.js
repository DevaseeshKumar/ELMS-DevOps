const jwt = require("jsonwebtoken");

/**
 * Middleware to check authorization and user roles
 * @param {Array<string>|string} roles Allowed roles for this route (e.g., ["admin", "hr"])
 */
const authorize = (roles = []) => {
  // Convert single role string to array
  const allowedRoles = typeof roles === "string" ? [roles] : roles;

  return (req, res, next) => {
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ message: "Session expired. Please login again." });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Enforce role checking if constraints are provided
      if (allowedRoles.length && !allowedRoles.includes(decoded.role)) {
        return res.status(401).json({ message: `Unauthorized. ${allowedRoles.join(" or ")} access required.` });
      }

      // Populate session variables to ensure 100% backward-compatibility with controllers
      req.session = req.session || {};
      if (decoded.role === "admin") {
        req.session.admin = decoded;
      } else if (decoded.role === "hr") {
        req.session.hr = decoded;
        req.session.hrId = decoded._id;
      } else if (decoded.role === "employee") {
        req.session.user = decoded;
      }

      req.user = decoded; // Set user information globally
      next();
    } catch (err) {
      return res.status(401).json({ message: "Session expired. Please login again." });
    }
  };
};

module.exports = { authorize };
