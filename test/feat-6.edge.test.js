'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

const expense = { employee: 'ana', amount: 42.5, category: 'travel', date: '2000-01-01' };
const error = { errors: ['limit and offset must be non-negative integers'] };

async function withServer(count, fn) {
  const { server, store } = createApp();
  const records = Array.from({ length: count }, (_, i) => store.add({
    ...expense, employee: `employee-${i}`, route: 'auto', status: 'approved',
  }));
  await new Promise((resolve) => server.listen(0, resolve));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`, records);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function page(url, query, expected, total) {
  const response = await fetch(`${url}/expenses${query}`);
  assert.equal(response.status, 200, query);
  assert.match(response.headers.get('content-type'), /^application\/json\b/, query);
  assert.equal(response.headers.get('x-total-count'), String(total), query);
  assert.deepEqual(await response.json(), expected, query);
}

async function invalid(url, query) {
  const response = await fetch(`${url}/expenses${query}`);
  assert.equal(response.status, 400, query);
  assert.match(response.headers.get('content-type'), /^application\/json\b/, query);
  assert.deepEqual(await response.json(), error, query);
}

test('FEAT-6: empty list and independently defaulted parameters', () => withServer(0, async (url) => {
  for (const query of ['', '?limit=0', '?offset=1', '?limit=100&offset=0']) {
    await page(url, query, [], 0);
  }
}));

test('FEAT-6: default and limit boundaries preserve order and total', () => withServer(111, async (url, records) => {
  await page(url, '', records.slice(0, 50), records.length);
  await page(url, '?offset=1', records.slice(1, 51), records.length);
  for (const limit of [0, 1, 49, 50, 51, 99, 100, 101, 1000]) {
    await page(url, `?limit=${limit}`, records.slice(0, Math.min(limit, 100)), records.length);
  }
}));

test('FEAT-6: offset boundaries, partial pages and zero limit', () => withServer(111, async (url, records) => {
  for (const offset of [0, 1, 99, 110, 111, 112]) {
    await page(url, `?limit=12&offset=${offset}`, records.slice(offset, offset + 12), records.length);
  }
  await page(url, '?limit=0&offset=110', [], records.length);
  await page(url, '?limit=101&offset=10', records.slice(10, 110), records.length);
}));

test('FEAT-6: category filtering precedes pagination and determines the total', () => withServer(0, async (url) => {
  const records = [];
  for (const category of ['supplies', 'travel', 'supplies', 'travel']) {
    const response = await fetch(`${url}/expenses`, {
      method: 'POST', body: JSON.stringify({ ...expense, category }),
    });
    assert.equal(response.status, 201);
    records.push(await response.json());
  }
  await page(url, '?category=travel&limit=1', [records[1]], 2);
  await page(url, '?category=travel&limit=1&offset=1', [records[3]], 2);
  await page(url, '?category=lodging&limit=1', [], 0);
  const unknown = await fetch(`${url}/expenses?category=unknown&limit=1`);
  assert.equal(unknown.status, 400);
  assert.deepEqual(await unknown.json(), { errors: ['unknown category: unknown'] });
}));

test('FEAT-6: absent differs from empty, whitespace and repeated parameters', () => withServer(2, async (url, records) => {
  await page(url, '?limit=1', records.slice(0, 1), 2);
  await page(url, '?offset=1', records.slice(1), 2);
  for (const name of ['limit', 'offset']) {
    const other = name === 'limit' ? 'offset' : 'limit';
    const encodedName = name === 'limit' ? '%6cimit' : '%6fffset';
    for (const query of [
      `?${name}`, `?${name}=`, `?${name}=+`, `?${name}=%20`, `?${name}=%09`,
      `?${name}=%0A`, `?${name}=%201`, `?${name}=1%20`, `?${name}=1+`,
      `?${name}=1&${name}=1&${other}=1`, `?${name}=1&${name}=2&${other}=1`,
      `?${name}=&${name}=1&${other}=1`, `?${name}=1&${name}&${other}=1`,
      `?${name}=1&${encodedName}=1`, `?${encodedName}=`,
    ]) await invalid(url, query);
  }
}));

test('FEAT-6: exact decimal integers and URL-decoded signs are accepted', () => withServer(111, async (url, records) => {
  const values = [
    ['%2B1', 1], ['01', 1], ['1.0', 1], ['1.', 1], ['.0', 0],
    ['1e2', 100], ['-0', 0], ['-0.000e%2B1000', 0],
    ['.10e1', 1], ['1000e-3', 1], ['00012.00e1', 120],
    ['1E%2B2', 100], ['0e-1000', 0],
  ];
  for (const [value, number] of values) {
    await page(url, `?limit=${value}&offset=1`, records.slice(1, 1 + Math.min(number, 100)), 111);
    await page(url, `?limit=2&offset=${value}`, records.slice(number, number + 2), 111);
  }
  await invalid(url, '?limit=+1');
  await invalid(url, '?offset=+1');
}));

test('FEAT-6: invalid values return the exact JSON error for either or both parameters', () => withServer(1, async (url) => {
  const values = [
    '-1', '1.5', '1e-1', '0x10', 'Infinity', 'NaN', '1.0000000000000001',
    '-0.0000000000000001', '1e-1000', '1.00000000000000001e0',
    'true', 'null', '%5B1%5D', '%EF%BC%91', '1_0', '.', '%2B', '1e', '1%002',
  ];
  for (const value of values) {
    await invalid(url, `?limit=${value}&offset=0`);
    await invalid(url, `?limit=1&offset=${value}`);
  }
  await invalid(url, '?limit=-1&offset=1.5');
}));

test('FEAT-6: large exact integers cap limits and exhaust offsets without rounding', () => withServer(111, async (url, records) => {
  for (const value of ['9007199254740991', '9007199254740992', '9007199254740993', '1e1000']) {
    await page(url, `?limit=${value}`, records.slice(0, 100), 111);
    await page(url, `?offset=${value}`, [], 111);
  }
  for (const value of ['-1e1000', '-9007199254740993', '9007199254740993.1', '1e-1000']) {
    await invalid(url, `?limit=${value}`);
    await invalid(url, `?offset=${value}`);
  }
}));

test('FEAT-6: long zero runs followed by a nonzero digit parse correctly', () => withServer(2, async (url, records) => {
  const digits = `1${'0'.repeat(12000)}1`;
  for (const name of ['limit', 'offset']) {
    await page(url, `?${name}=${digits}`, name === 'limit' ? records : [], 2);
    await invalid(url, `?${name}=0.${digits}`);
  }
}));

test('FEAT-6: pagination does not mutate creation, detail, CSV or audit behavior', () => withServer(0, async (url) => {
  const created = [];
  for (const employee of ['first', 'second', 'third']) {
    const response = await fetch(`${url}/expenses`, {
      method: 'POST', body: JSON.stringify({ ...expense, employee }),
    });
    assert.equal(response.status, 201);
    created.push(await response.json());
  }
  const auditBefore = await (await fetch(`${url}/audit`)).json();
  assert.deepEqual(auditBefore.map((entry) => entry.expenseId), created.map((item) => item.id).reverse());
  await page(url, '?limit=1&offset=1', [created[1]], 3);
  await invalid(url, '?limit=1.5');
  const detail = await fetch(`${url}/expenses/${created[2].id}?limit=0`);
  assert.equal(detail.status, 200);
  assert.deepEqual(await detail.json(), created[2]);
  const csv = await fetch(`${url}/expenses.csv?limit=0&offset=100`);
  assert.equal(csv.status, 200);
  assert.equal(csv.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.equal(await csv.text(), [
    'id,employee,date,category,amount,status,route',
    ...created.map((item) => `${item.id},${item.employee},2000-01-01,travel,42.50,approved,auto`),
    '',
  ].join('\n'));
  const audit = await fetch(`${url}/audit?limit=0`);
  assert.equal(audit.status, 200);
  assert.deepEqual(await audit.json(), auditBefore);
  await page(url, '', created, 3);
}));
