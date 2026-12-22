'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');
const { validateExpense } = require('../src/expenses');

const today = new Date('2026-06-15T12:00:00Z');
const meal = {
  employee: 'ana',
  amount: 60.01,
  category: 'meals',
  date: '2020-01-10',
};
const justificationError = 'justification is required for meals over 60.00';
const receiptError = 'receiptId is required for expenses over 75.00';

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

function postExpense(url, body) {
  return fetch(`${url}/expenses`, { method: 'POST', body: JSON.stringify(body) });
}

test('FEAT-2: applies only above the $60.00 meal boundary', () => {
  assert.deepEqual(
    validateExpense({ ...meal, amount: 59.99 }, { today }),
    { valid: true, errors: [] },
  );
  assert.deepEqual(
    validateExpense({ ...meal, amount: 60 }, { today }),
    { valid: true, errors: [] },
  );
  assert.deepEqual(
    validateExpense({ ...meal, amount: 60.01 }, { today }),
    { valid: false, errors: [justificationError] },
  );
});

test('FEAT-2: rejects invalid justifications without storing expenses', () => withServer(async (url) => {
  const invalidJustifications = [
    {},
    { justification: null },
    { justification: false },
    { justification: 1234567890 },
    { justification: '' },
    { justification: '          ' },
    { justification: ' 123456789 ' },
  ];

  for (const values of invalidJustifications) {
    const res = await postExpense(url, { ...meal, ...values });
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).errors, [justificationError]);
  }

  assert.deepEqual(await (await fetch(`${url}/expenses`)).json(), []);
}));

test('FEAT-2: retains a valid justification in creation and retrieval responses', () => withServer(async (url) => {
  const justification = ' 1234567890 ';
  const res = await postExpense(url, { ...meal, justification });
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(created.justification, justification);

  const list = await (await fetch(`${url}/expenses`)).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].justification, justification);

  const one = await (await fetch(`${url}/expenses/${created.id}`)).json();
  assert.equal(one.justification, justification);
}));

test('FEAT-2: does not require justification for other categories over $60.00', () => {
  for (const category of ['travel', 'lodging', 'supplies', 'software']) {
    const result = validateExpense({ ...meal, category, amount: 75 }, { today });
    assert.deepEqual(result, { valid: true, errors: [] });
  }
});

test('FEAT-2: operates independently from the receipt requirement', () => withServer(async (url) => {
  const invalid = await postExpense(url, { ...meal, amount: 80 });
  assert.equal(invalid.status, 400);
  assert.deepEqual((await invalid.json()).errors, [receiptError, justificationError]);

  const valid = await postExpense(url, {
    ...meal,
    amount: 80,
    receiptId: 'receipt-123',
    justification: 'Client dinner meeting',
  });
  assert.equal(valid.status, 201);
}));

test('FEAT-2: collects justification errors with unrelated validation errors', () => {
  const result = validateExpense(
    { ...meal, employee: ' ', date: 'not-a-date' },
    { today },
  );
  assert.deepEqual(result.errors, [
    'employee is required',
    justificationError,
    'date must be an ISO date (YYYY-MM-DD)',
  ]);
});
