const jwt = require("jsonwebtoken");

const TEST_JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-for-elms";

/**
 * Generate a signed JWT token for test authentication.
 * @param {Object} payload - Token payload with _id, username, email, role, etc.
 * @param {string} [expiresIn="1h"] - Token expiry
 * @returns {string} Signed JWT token
 */
const generateTestToken = (payload, expiresIn = "1h") => {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn });
};

/**
 * Build the Cookie header string for supertest requests.
 * @param {string} token - JWT access token
 * @param {string} [refreshToken] - Optional refresh token
 * @returns {string} Cookie header value
 */
const buildCookieHeader = (token, refreshToken) => {
  let cookie = `token=${token}`;
  if (refreshToken) {
    cookie += `; refreshToken=${refreshToken}`;
  }
  return cookie;
};

module.exports = {
  generateTestToken,
  buildCookieHeader,
  TEST_JWT_SECRET,
};
