'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

async function withServer(fn) {
  const { server } = createApp();
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

test('FEAT-3: empty export contains only the header', () => withServer(async (url) => {
  const res = await fetch(`${url}/expenses.csv`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.equal(await res.text(), 'id,employee,date,category,amount,status,route\n');
}));

test('FEAT-3: export preserves creation order, formats amounts and escapes fields', () => withServer(async (url) => {
  const expenses = [
    { employee: 'ordinary', amount: 0.01 },
    { employee: 'comma, name', amount: 1 },
    { employee: 'double "quote"', amount: 42.5 },
    { employee: 'below', amount: 99.99, receiptId: 'receipt' },
    { employee: 'line\nbreak', amount: 100, receiptId: 'receipt' },
    { employee: 'carriage\rreturn', amount: 100.01, receiptId: 'receipt' },
    { employee: 'large', amount: 1e22, receiptId: 'receipt' },
  ];
  const created = [];
  for (const expense of expenses) {
    const res = await fetch(`${url}/expenses`, {
      method: 'POST',
      body: JSON.stringify({ category: 'travel', date: '2020-01-01', ...expense }),
    });
    assert.equal(res.status, 201);
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
    created.push(await res.json());
  }

  const res = await fetch(`${url}/expenses.csv`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.equal(await res.text(), [
    'id,employee,date,category,amount,status,route',
    'exp-0001,ordinary,2020-01-01,travel,0.01,approved,auto',
    'exp-0002,"comma, name",2020-01-01,travel,1.00,approved,auto',
    'exp-0003,"double ""quote""",2020-01-01,travel,42.50,approved,auto',
    'exp-0004,below,2020-01-01,travel,99.99,approved,auto',
    'exp-0005,"line\nbreak",2020-01-01,travel,100.00,pending_approval,manager',
    'exp-0006,"carriage\rreturn",2020-01-01,travel,100.01,pending_approval,manager',
    'exp-0007,large,2020-01-01,travel,10000000000000000000000.00,pending_approval,finance',
    '',
  ].join('\n'));

  const list = await fetch(`${url}/expenses`);
  assert.equal(list.status, 200);
  assert.equal(list.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.deepEqual(await list.json(), created);
  const one = await fetch(`${url}/expenses/${created[0].id}`);
  assert.equal(one.status, 200);
  assert.equal(one.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.deepEqual(await one.json(), created[0]);
}));
