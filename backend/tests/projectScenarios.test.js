const test = require("node:test");
const assert = require("node:assert/strict");

// Mocking dependencies if necessary, but we can import directly
const { sanitizeString, isValidEmail } = require("../middleware/validation");
const { generateResetToken } = require("../utils/tokenUtils");
const { getDeviceInfo } = require("../utils/auditLogger");
const { apiLimiter, authLimiter } = require("../middleware/rateLimiter");

// ─────────────────────────────────────────────────────────────────────────────
// 1. INPUT SANITIZATION & VALIDATION TESTS
// ─────────────────────────────────────────────────────────────────────────────
test("Input Sanitization & Validation Scenarios", async (t) => {
  await t.test("isValidEmail checks standard email patterns", () => {
    assert.strictEqual(isValidEmail("test@example.com"), true);
    assert.strictEqual(isValidEmail("test.name@sub.domain.co"), true);
    assert.strictEqual(isValidEmail("invalid-email"), false);
    assert.strictEqual(isValidEmail("test@domain"), false);
    assert.strictEqual(isValidEmail("@domain.com"), false);
  });

  await t.test("sanitizeString trims whitespaces and handles maxLength constraint", () => {
    assert.strictEqual(sanitizeString("  hello world  "), "hello world");
    assert.strictEqual(sanitizeString("hello", 3), "hel");
    assert.strictEqual(sanitizeString(""), "");
    assert.strictEqual(sanitizeString(null), null);
  });

  await t.test("validateAdminCreation middleware checks (Mock Req/Res/Next)", () => {
    const { validateAdminCreation } = require("../middleware/validation");

    // Scenario A: Missing fields
    let nextCalled = false;
    let responseStatus = null;
    let jsonResponse = null;

    const mockRes = {
      status(code) {
        responseStatus = code;
        return {
          json(obj) {
            jsonResponse = obj;
          }
        };
      }
    };

    validateAdminCreation({ body: { username: "admin" } }, mockRes, () => {
      nextCalled = true;
    });

    assert.strictEqual(responseStatus, 400);
    assert.strictEqual(jsonResponse.message, "All fields are required");
    assert.strictEqual(nextCalled, false);

    // Scenario B: Invalid email format
    responseStatus = null;
    validateAdminCreation(
      { body: { username: "admin", email: "bademail", password: "password123" } },
      mockRes,
      () => {
        nextCalled = true;
      }
    );

    assert.strictEqual(responseStatus, 400);
    assert.strictEqual(jsonResponse.message, "Invalid email format");

    // Scenario C: Short password
    responseStatus = null;
    validateAdminCreation(
      { body: { username: "admin", email: "admin@test.com", password: "123" } },
      mockRes,
      () => {
        nextCalled = true;
      }
    );

    assert.strictEqual(responseStatus, 400);
    assert.match(jsonResponse.message, /Password must be/);

    // Scenario D: Valid registration calls next() and sanitizes fields
    const req = {
      body: { username: "  CleanAdmin  ", email: "admin@test.com", password: "password123" }
    };
    validateAdminCreation(req, mockRes, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
    assert.strictEqual(req.body.username, "CleanAdmin");
  });

  await t.test("validateLeaveAction middleware checks validation rules", () => {
    const { validateLeaveAction } = require("../middleware/validation");
    let responseStatus = null;
    let jsonResponse = null;
    let nextCalled = false;

    const mockRes = {
      status(code) {
        responseStatus = code;
        return {
          json(obj) {
            jsonResponse = obj;
          }
        };
      }
    };

    validateLeaveAction({ body: { action: "Pending" } }, mockRes, () => {
      nextCalled = true;
    });

    assert.strictEqual(responseStatus, 400);
    assert.match(jsonResponse.message, /Must be 'Approved' or 'Rejected'/);
    assert.strictEqual(nextCalled, false);

    validateLeaveAction({ body: { action: "Approved" } }, mockRes, () => {
      nextCalled = true;
    });
    assert.strictEqual(nextCalled, true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. SECURE TOKEN GENERATOR TESTS
// ─────────────────────────────────────────────────────────────────────────────
test("Password Reset Token Generation Scenarios", () => {
  const { token, expiry } = generateResetToken();

  assert.ok(token);
  assert.strictEqual(typeof token, "string");
  // Check standard length of hex string generated from 32 bytes (64 characters)
  assert.strictEqual(token.length, 64);

  const now = Date.now();
  // Expiry should be roughly 15 minutes from now
  const fifteenMinutesMs = 15 * 60 * 1000;
  assert.ok(expiry > now);
  assert.ok(expiry <= now + fifteenMinutesMs + 5000); // 5 seconds margin
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. AUDIT LOGGER DEVICE INFO PARSING TESTS
// ─────────────────────────────────────────────────────────────────────────────
test("Audit Log Device parsing Scenarios", (t) => {
  const cases = [
    {
      ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      expected: { device: "Desktop", browser: "Chrome", os: "Windows" }
    },
    {
      ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      expected: { device: "Desktop", browser: "Safari", os: "macOS" }
    },
    {
      ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/605.1.15",
      expected: { device: "Mobile", browser: "Safari", os: "iOS" }
    },
    {
      ua: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
      expected: { device: "Mobile", browser: "Chrome", os: "Android" }
    }
  ];

  cases.forEach(({ ua, expected }) => {
    const parsed = getDeviceInfo(ua);
    assert.strictEqual(parsed.device, expected.device);
    assert.strictEqual(parsed.browser, expected.browser);
    assert.strictEqual(parsed.os, expected.os);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. RATE LIMITING MIDDLEWARE TESTS
// ─────────────────────────────────────────────────────────────────────────────
test("Rate Limiting Middleware Scenarios", () => {
  let nextCalled = false;
  let responseStatus = null;
  let jsonResponse = null;
  const headers = {};

  const mockReq = {
    ip: "192.168.1.1",
    headers: {}
  };

  const mockRes = {
    setHeader(name, val) {
      headers[name] = val;
    },
    status(code) {
      responseStatus = code;
      return {
        json(obj) {
          jsonResponse = obj;
        }
      };
    }
  };

  // Call authLimiter up to the limit (300 requests)
  for (let i = 0; i < 300; i++) {
    authLimiter(mockReq, mockRes, () => {
      nextCalled = true;
    });
  }

  assert.strictEqual(nextCalled, true);
  assert.strictEqual(responseStatus, null); // should not have blocked yet
  assert.strictEqual(headers["X-RateLimit-Limit"], 300);
  assert.strictEqual(headers["X-RateLimit-Remaining"], 0);

  // 301st request should be rate-limited (429 status code)
  authLimiter(mockReq, mockRes, () => {
    nextCalled = false;
  });

  assert.strictEqual(responseStatus, 429);
  assert.strictEqual(jsonResponse.message, "Too many authentication attempts, please try again later.");
});
