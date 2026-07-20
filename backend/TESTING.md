# ELMS Backend — Testing & Coverage Guide

Comprehensive guide for running tests, generating code coverage reports, and running Redis for the ELMS backend.

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Running Test Cases](#running-test-cases)
3. [Generating & Viewing Code Coverage](#generating--viewing-code-coverage)
4. [Running Redis Locally](#running-redis-locally)
5. [Test Suite Architecture](#test-suite-architecture)
6. [Troubleshooting](#troubleshooting)

---

## Quick Start

From the `backend/` directory:

```bash
# Install dependencies (if not already done)
npm install

# Run all 175 Jest & Supertest test cases
npm test

# Run tests with Code Coverage report
npm run test:coverage
```

---

## Running Test Cases

The test suite uses **Jest** + **Supertest** with an **in-memory MongoDB database** (`mongodb-memory-server`). No real database or Redis server is required to run test cases.

### Available Commands

| Command | Description |
|---|---|
| `npm test` | Runs all 175 test cases across 8 API modules |
| `npm run test:jest` | Runs tests with verbose output and open handle detection |
| `npm run test:coverage` | Runs all test cases and generates HTML/CLI coverage reports |
| `npx jest --watch` | Runs Jest in interactive watch mode (re-runs on file edit) |

### Running Specific Test Files

```bash
# Run only Auth tests
npm test -- __tests__/auth.test.js

# Run only Admin tests
npm test -- __tests__/admin.test.js

# Run only HR tests
npm test -- __tests__/hr.test.js

# Run only Employee tests
npm test -- __tests__/employee.test.js

# Run only Notification tests
npm test -- __tests__/notification.test.js

# Run only Message tests
npm test -- __tests__/message.test.js

# Run only Contact tests
npm test -- __tests__/contact.test.js

# Run only Chatbot tests
npm test -- __tests__/chatbot.test.js
```

### Running Specific Tests by Pattern

```bash
# Run only tests containing "login" in their name
npm test -- -t "login"

# Run only tests containing "leave"
npm test -- -t "leave"
```

---

## Generating & Viewing Code Coverage

### 1. Generate Coverage Report
Run the following command in `backend/`:

```bash
npm run test:coverage
```

### 2. View Interactive HTML Report in Browser

**On Windows (PowerShell):**
```powershell
Start-Process "coverage\lcov-report\index.html"
```

**Or manually:**
Open `backend/coverage/lcov-report/index.html` in Chrome, Edge, or Firefox.

### 3. Understanding Coverage Metrics

- **Statements (`% Stmts`)**: Percentage of executed code statements.
- **Branches (`% Branch`)**: Percentage of conditional paths (`if`, `else`, ternary operators) executed.
- **Functions (`% Funcs`)**: Percentage of functions/endpoints called.
- **Lines (`% Lines`)**: Percentage of executable lines covered.
- **Uncovered Line #s**: Lists line numbers in source files that were never executed.

---

## Running Redis Locally

Redis provides high-performance caching for GET APIs in development/production. Note that Redis is **automatically disabled** during unit tests (`NODE_ENV=test`) to prevent side effects.

### Option A: Docker (Recommended for All Platforms)

```bash
# Start Redis container
docker run --name redis-elms -p 6379:6379 -d redis:alpine

# Verify status
docker exec redis-elms redis-cli ping
# Output: PONG

# Stop / Start container
docker stop redis-elms
docker start redis-elms
```

### Option B: Docker Compose

```bash
# Start Redis service from root directory
docker compose up redis -d
```

### Option C: Native Platform Instructions

- **Windows (WSL)**: `sudo service redis-server start`
- **macOS**: `brew services start redis`
- **Linux (Ubuntu/Debian)**: `sudo systemctl start redis-server`

---

## Test Suite Architecture

```
backend/
├── __tests__/
│   ├── helpers/
│   │   └── auth.js           # JWT token & cookie helpers
│   ├── setup.js               # Global setup (in-memory MongoDB, user seeding)
│   ├── admin.test.js          # Admin endpoints (~49 tests)
│   ├── auth.test.js           # Auth endpoints (~18 tests)
│   ├── chatbot.test.js        # Chatbot endpoints (~12 tests)
│   ├── contact.test.js        # Contact endpoints (~12 tests)
│   ├── employee.test.js       # Employee endpoints (~20 tests)
│   ├── hr.test.js             # HR endpoints (~25 tests)
│   ├── message.test.js        # Message endpoints (~16 tests)
│   └── notification.test.js   # Notification endpoints (~10 tests)
├── jest.config.js              # Jest configuration
└── TESTING.md                  # This file
```

### Test Isolation Features

- **Database**: `mongodb-memory-server` spins up an isolated, temporary MongoDB instance for every test run.
- **Mocks**:
  - `emailService`: Emails are mocked to resolve silently without attempting real SMTP calls.
  - `auditLogger`: Audit logs are mocked to avoid polluting database logs during test runs.
  - `cache.js`: Redis connections are automatically skipped when `NODE_ENV=test`.

---

## Troubleshooting

- **Port in use error**: Ensure no active server is bound to port 8000. Supertest operates without binding to host ports.
- **Clean cache**: If tests behave unpredictably, run `npx jest --clearCache`.
- **Force exit**: If Jest hangs after tests finish, pass the `--forceExit` flag (`npm run test:jest`).
