'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

async function withServer(fn) {
  const { server } = createApp();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const expense = { employee: 'ana', amount: 75.01, category: 'travel', date: '2020-01-10' };
const receiptError = 'receiptId is required for expenses over 75.00';

function postExpense(url, body) {
  return fetch(`${url}/expenses`, { method: 'POST', body: JSON.stringify(body) });
}

test('receipt is optional at 75.00 and optional values are preserved', () => withServer(async (url) => {
  const absent = await postExpense(url, { ...expense, amount: 75 });
  assert.equal(absent.status, 201);
  assert.equal(Object.hasOwn(await absent.json(), 'receiptId'), false);

  for (const receiptId of [null, false, 0, { reference: '123' }]) {
    const res = await postExpense(url, { ...expense, amount: 75, receiptId });
    assert.equal(res.status, 201);
    assert.deepEqual((await res.json()).receiptId, receiptId);
  }
  const list = await (await fetch(`${url}/expenses`)).json();
  assert.equal(Object.hasOwn(list[0], 'receiptId'), false);
  assert.deepEqual(list.slice(1).map((item) => item.receiptId), [null, false, 0, { reference: '123' }]);
}));

test('expenses over 75.00 reject missing, blank, and non-string receipts without storing them', () => withServer(async (url) => {
  for (const receipt of [{}, ...['', '  ', null, false, 123, [], {}].map((receiptId) => ({ receiptId }))]) {
    const res = await postExpense(url, { ...expense, ...receipt });
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).errors, [receiptError]);
  }
  const list = await (await fetch(`${url}/expenses`)).json();
  assert.deepEqual(list, []);
}));

test('receipt errors are collected alongside existing validation errors', () => withServer(async (url) => {
  const res = await postExpense(url, { ...expense, employee: ' ', category: 'invalid' });
  assert.equal(res.status, 400);
  assert.deepEqual((await res.json()).errors, [
    'employee is required',
    receiptError,
    'category must be one of: travel, meals, lodging, supplies, software',
  ]);
  assert.deepEqual(await (await fetch(`${url}/expenses`)).json(), []);
}));

test('valid receipt is retained unchanged in creation and retrieval responses', () => withServer(async (url) => {
  const receiptId = ' receipt-123 ';
  const res = await postExpense(url, { ...expense, receiptId });
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(created.receiptId, receiptId);
  assert.equal(created.route, 'auto');

  const list = await (await fetch(`${url}/expenses`)).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].receiptId, receiptId);
  const one = await fetch(`${url}/expenses/${created.id}`);
  assert.equal(one.status, 200);
  assert.equal((await one.json()).receiptId, receiptId);
}));
