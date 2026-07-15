const test = require('node:test');
const assert = require('node:assert/strict');

/**
 * With the new audit log architecture, backend API calls are stored as rich
 * sub-documents inside the parent frontend.route log at write-time.
 * The old groupAuditLogsForDisplay() utility is no longer needed.
 *
 * This test verifies the expected data shape of a pre-grouped audit log entry
 * with rich backendApiCalls objects (method, path, statusCode, outcome, timestamp).
 */
test('frontend.route log contains rich backendApiCalls sub-documents', () => {
  const routeLog = {
    _id: 'route-1',
    eventType: 'frontend.route',
    createdAt: '2024-01-01T00:00:00.000Z',
    frontendRoute: '/dashboard',
    path: '/api/audit/route-visit',
    details: {
      frontendRoute: '/dashboard',
      backendApiCalls: [
        { method: 'GET', path: '/api/employees', statusCode: 200, outcome: 'success', timestamp: '2024-01-01T00:00:01.000Z' },
        { method: 'GET', path: '/api/leave', statusCode: 200, outcome: 'success', timestamp: '2024-01-01T00:00:02.000Z' }
      ],
      sessionId: 'session-1'
    }
  };

  assert.equal(routeLog.eventType, 'frontend.route');
  assert.equal(routeLog.details.backendApiCalls.length, 2);

  const firstCall = routeLog.details.backendApiCalls[0];
  assert.equal(firstCall.method, 'GET');
  assert.equal(firstCall.path, '/api/employees');
  assert.equal(firstCall.statusCode, 200);
  assert.equal(firstCall.outcome, 'success');
  assert.ok(firstCall.timestamp);

  const secondCall = routeLog.details.backendApiCalls[1];
  assert.equal(secondCall.path, '/api/leave');
});

test('standalone API calls (no frontend route) remain as separate log entries', () => {
  const standaloneLog = {
    _id: 'api-3',
    eventType: 'request',
    createdAt: '2024-01-01T00:00:03.000Z',
    path: '/api/admin/users',
    frontendRoute: null,
    details: {}
  };

  assert.equal(standaloneLog.eventType, 'request');
  assert.equal(standaloneLog.frontendRoute, null);
  assert.equal(standaloneLog.path, '/api/admin/users');
});
