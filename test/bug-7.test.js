'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { approvalRoute, statusForRoute } = require('../src/policy');

const cases = [
  { amount: 99.99, route: 'auto', status: 'approved' },
  { amount: 100.00, route: 'auto', status: 'approved' },
  { amount: 100.01, route: 'manager', status: 'pending_approval' },
  { amount: 999.99, route: 'manager', status: 'pending_approval' },
  { amount: 1000.00, route: 'manager', status: 'pending_approval' },
  { amount: 1000.01, route: 'finance', status: 'pending_approval' },
];

for (const { amount, route, status } of cases) {
  test(`BUG-7: ${amount.toFixed(2)} routes to ${route}`, () => {
    const actualRoute = approvalRoute({ amount });
    assert.equal(actualRoute, route);
    assert.equal(statusForRoute(actualRoute), status);
  });
}
