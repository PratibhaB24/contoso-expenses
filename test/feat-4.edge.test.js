'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createAuditLog } = require('../src/audit');
const { createApp } = require('../src/server');

async function withServer(fn) {
  const { server } = createApp();
  await new Promise((resolve) => server.listen(0, resolve));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const expense = {
  employee: 'ana',
  amount: 42.5,
  category: 'travel',
  date: '2000-01-01',
  receiptId: 'receipt-1',
};

async function postExpense(url, body = expense) {
  return fetch(`${url}/expenses`, { method: 'POST', body: JSON.stringify(body) });
}

test('FEAT-4: logs are isolated, newest first and defensively copied', () => {
  const log = createAuditLog();
  const other = createAuditLog();
  assert.deepEqual(log.list(), []);
  const first = { expenseId: 'exp-1', route: 'auto', decidedBy: 'policy-engine', at: '2026-01-01T00:00:00.000Z', extra: { values: [1] } };
  const second = { expenseId: 'exp-2', route: 'manager', decidedBy: 'policy-engine', at: first.at };
  log.record(first);
  first.route = 'finance';
  first.extra.values.push(2);
  log.record(second);

  const result = log.list();
  assert.deepEqual(result, [
    second,
    { expenseId: 'exp-1', route: 'auto', decidedBy: 'policy-engine', at: first.at, extra: { values: [1] } },
  ]);
  result[0].route = 'finance';
  result[1].extra.values.push(3);
  result.pop();
  assert.equal(log.list()[0].route, 'manager');
  assert.deepEqual(log.list()[1].extra.values, [1]);
  assert.equal(log.list().length, 2);
  assert.deepEqual(other.list(), []);
});

test('FEAT-4: successful decisions are audited newest first at routing boundaries', () => withServer(async (url) => {
  const empty = await fetch(`${url}/audit`);
  assert.equal(empty.status, 200);
  assert.match(empty.headers.get('content-type'), /^application\/json\b/);
  assert.deepEqual(await empty.json(), []);

  const created = [];
  for (const amount of [99.99, 100, 100.01, 999.99, 1000, 1000.01]) {
    const response = await postExpense(url, { ...expense, amount });
    assert.equal(response.status, 201);
    assert.match(response.headers.get('content-type'), /^application\/json\b/);
    created.push(await response.json());
  }

  const response = await fetch(`${url}/audit`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json\b/);
  const entries = await response.json();
  assert.equal(entries.length, created.length);
  for (const [index, entry] of entries.entries()) {
    const record = created[created.length - 1 - index];
    assert.deepEqual(Object.keys(entry).sort(), ['at', 'decidedBy', 'expenseId', 'route']);
    assert.equal(entry.expenseId, record.id);
    assert.equal(entry.route, record.route);
    assert.equal(entry.decidedBy, 'policy-engine');
    assert.equal(new Date(entry.at).toISOString(), entry.at);
  }
  const listed = await fetch(`${url}/expenses`);
  assert.equal(listed.status, 200);
  assert.deepEqual(await listed.json(), created);
  const detail = await fetch(`${url}/expenses/${created[0].id}`);
  assert.equal(detail.status, 200);
  assert.deepEqual(await detail.json(), created[0]);
}));

test('FEAT-4: rejected requests and unsupported audit mutations preserve history', () => withServer(async (url) => {
  assert.equal((await postExpense(url)).status, 201);
  const before = await (await fetch(`${url}/audit`)).json();
  const invalid = await postExpense(url, { ...expense, amount: -1 });
  assert.equal(invalid.status, 400);
  const malformed = await fetch(`${url}/expenses`, { method: 'POST', body: '{nope' });
  assert.equal(malformed.status, 400);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const response = await fetch(`${url}/audit`, { method });
    assert.equal(response.status, 404);
  }
  assert.deepEqual(await (await fetch(`${url}/audit`)).json(), before);
}));

test('FEAT-4: app instances have separate audit histories', () => withServer(async (first) => {
  await withServer(async (second) => {
    assert.equal((await postExpense(first)).status, 201);
    assert.equal((await (await fetch(`${first}/audit`)).json()).length, 1);
    assert.deepEqual(await (await fetch(`${second}/audit`)).json(), []);
  });
}));

test('FEAT-4: recording order wins over timestamps and repeated entries are retained', () => {
  const log = createAuditLog();
  const newerTimestamp = { expenseId: 'exp-1', route: 'auto', decidedBy: 'policy-engine', at: '2030-01-01T00:00:00.000Z' };
  const olderTimestamp = { expenseId: 'exp-2', route: 'manager', decidedBy: 'policy-engine', at: '2020-01-01T00:00:00.000Z' };
  log.record(newerTimestamp);
  log.record(olderTimestamp);
  log.record(olderTimestamp);
  assert.deepEqual(log.list(), [olderTimestamp, olderTimestamp, newerTimestamp]);
});

test('FEAT-4: list snapshots and their nested entries are independent', () => {
  const log = createAuditLog();
  const emptySnapshot = log.list();
  emptySnapshot.push({ forged: true });
  assert.deepEqual(log.list(), []);

  log.record({ expenseId: 'exp-1', details: { values: [1] } });
  const first = log.list();
  const second = log.list();
  first[0].details.values[0] = 9;
  first.push({ forged: true });
  assert.deepEqual(second, [{ expenseId: 'exp-1', details: { values: [1] } }]);
  assert.deepEqual(log.list(), second);
  log.record({ expenseId: 'exp-2' });
  assert.equal(second.length, 1);
});

test('FEAT-4: empty and wrong-type requests leave no audit entries and retain exact errors', () => withServer(async (url) => {
  const cases = [
    { body: 'null', errors: ['body must be a JSON object'] },
    { body: '"expense"', errors: ['body must be a JSON object'] },
    { body: JSON.stringify({ ...expense, amount: '42.50' }), errors: ['amount must be a positive number'] },
    { body: '{', errors: ['invalid JSON'] },
    {
      body: '',
      errors: ['employee is required', 'amount must be a positive number', 'category must be one of: travel, meals, lodging, supplies, software', 'date must be an ISO date (YYYY-MM-DD)'],
    },
  ];
  for (const { body, errors } of cases) {
    const response = await fetch(`${url}/expenses`, { method: 'POST', body });
    assert.equal(response.status, 400, `body: ${body}`);
    assert.deepEqual(await response.json(), { errors }, `body: ${body}`);
    assert.deepEqual(await (await fetch(`${url}/audit`)).json(), [], `body: ${body}`);
  }
  const accepted = await postExpense(url);
  assert.equal(accepted.status, 201);
  const created = await accepted.json();
  const entries = await (await fetch(`${url}/audit`)).json();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].expenseId, created.id);
  assert.equal(entries[0].route, created.route);
}));

test('FEAT-4: receipt threshold rejection between successful decisions does not add an entry', () => withServer(async (url) => {
  const withoutReceipt = { ...expense, amount: 75 };
  delete withoutReceipt.receiptId;
  const firstResponse = await postExpense(url, withoutReceipt);
  assert.equal(firstResponse.status, 201);
  const first = await firstResponse.json();

  const rejected = await postExpense(url, { ...withoutReceipt, amount: 75.01 });
  assert.equal(rejected.status, 400);
  assert.deepEqual(await rejected.json(), { errors: ['receiptId is required for expenses over 75.00'] });
  assert.equal((await (await fetch(`${url}/audit`)).json()).length, 1);

  const secondResponse = await postExpense(url, { ...expense, amount: 75.01 });
  assert.equal(secondResponse.status, 201);
  const second = await secondResponse.json();
  const entries = await (await fetch(`${url}/audit`)).json();
  assert.deepEqual(entries.map(({ expenseId, route }) => ({ expenseId, route })), [
    { expenseId: second.id, route: second.route },
    { expenseId: first.id, route: first.route },
  ]);
}));

test('FEAT-4: forged update and delete requests cannot alter or append history', () => withServer(async (url) => {
  const created = await (await postExpense(url)).json();
  const before = await (await fetch(`${url}/audit`)).json();
  const forged = JSON.stringify({ expenseId: created.id, route: 'forged', decidedBy: 'someone-else', at: '2000-01-01T00:00:00.000Z' });
  for (const path of ['/audit', `/audit/${created.id}`]) {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await fetch(`${url}${path}`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: forged,
      });
      assert.equal(response.status, 404, `${method} ${path}`);
      assert.deepEqual(await response.json(), { errors: ['not found'] });
      assert.deepEqual(await (await fetch(`${url}/audit`)).json(), before, `${method} ${path}`);
    }
  }
}));

test('FEAT-4: invalid amount boundaries leave existing audit history unchanged', () => withServer(async (url) => {
  assert.equal((await postExpense(url)).status, 201);
  const before = await (await fetch(`${url}/audit`)).json();
  for (const [amount, error] of [
    [0, 'amount must be a positive number'],
    [-0.01, 'amount must be a positive number'],
    [1.001, 'amount must have at most 2 decimal places'],
  ]) {
    const response = await postExpense(url, { ...expense, amount });
    assert.equal(response.status, 400, `amount: ${amount}`);
    assert.deepEqual(await response.json(), { errors: [error] }, `amount: ${amount}`);
    assert.deepEqual(await (await fetch(`${url}/audit`)).json(), before, `amount: ${amount}`);
  }
}));

test('FEAT-4: meal justification threshold rejection does not add an audit entry', () => withServer(async (url) => {
  const firstResponse = await postExpense(url, { ...expense, category: 'meals', amount: 60 });
  assert.equal(firstResponse.status, 201);
  const first = await firstResponse.json();

  const rejected = await postExpense(url, { ...expense, category: 'meals', amount: 60.01 });
  assert.equal(rejected.status, 400);
  assert.deepEqual(await rejected.json(), { errors: ['justification is required for meals over 60.00'] });
  const before = await (await fetch(`${url}/audit`)).json();
  assert.deepEqual(before.map(({ expenseId, route }) => ({ expenseId, route })), [
    { expenseId: first.id, route: first.route },
  ]);

  const secondResponse = await postExpense(url, {
    ...expense, category: 'meals', amount: 60.01, justification: 'Business meeting',
  });
  assert.equal(secondResponse.status, 201);
  const second = await secondResponse.json();
  const after = await (await fetch(`${url}/audit`)).json();
  assert.deepEqual(after.map(({ expenseId, route }) => ({ expenseId, route })), [
    { expenseId: second.id, route: second.route },
    { expenseId: first.id, route: first.route },
  ]);
}));
