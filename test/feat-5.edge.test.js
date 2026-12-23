'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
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

async function getJson(url, status = 200) {
  const response = await fetch(url);
  assert.equal(response.status, status, url);
  assert.match(response.headers.get('content-type'), /^application\/json\b/, url);
  return response.json();
}

async function createExpense(url, category, employee) {
  const response = await fetch(`${url}/expenses`, {
    method: 'POST',
    body: JSON.stringify({
      employee,
      amount: 42.5,
      category,
      date: '2000-01-01',
      description: `claim for ${employee}`,
    }),
  });
  assert.equal(response.status, 201);
  return response.json();
}

test('FEAT-5: empty store distinguishes absent, valid, and empty categories', () => withServer(async (url) => {
  assert.deepEqual(await getJson(`${url}/expenses`), []);
  assert.deepEqual(await getJson(`${url}/expenses?other=value`), []);
  assert.deepEqual(await getJson(`${url}/expenses?category=travel`), []);
  for (const query of ['category', 'category=']) {
    assert.deepEqual(await getJson(`${url}/expenses?${query}`, 400), {
      errors: ['unknown category: '],
    }, query);
  }
}));

test('FEAT-5: all allowed categories return exact matches in insertion order', () => withServer(async (url) => {
  const categories = ['travel', 'meals', 'lodging', 'supplies', 'software', 'travel'];
  const records = [];
  for (const [index, category] of categories.entries()) {
    records.push(await createExpense(url, category, `employee-${index}`));
  }
  for (const category of ['travel', 'meals', 'lodging', 'supplies', 'software']) {
    assert.deepEqual(
      await getJson(`${url}/expenses?category=${category}`),
      records.filter((record) => record.category === category),
      category,
    );
  }
  assert.deepEqual(await getJson(`${url}/expenses`), records);
  assert.deepEqual(await getJson(`${url}/expenses?other=value&other=again`), records);
}));

test('FEAT-5: an unrepresented valid category returns an empty list', () => withServer(async (url) => {
  const record = await createExpense(url, 'travel', 'ana');
  assert.deepEqual(await getJson(`${url}/expenses?category=software`), []);
  assert.deepEqual(await getJson(`${url}/expenses`), [record]);
}));

test('FEAT-5: unknown, case-varied, whitespace, and type-like values preserve decoded error text', () => withServer(async (url) => {
  const cases = [
    ['golf', 'golf'],
    ['Travel', 'Travel'],
    ['TRAVEL', 'TRAVEL'],
    ['%20travel', ' travel'],
    ['travel%20', 'travel '],
    ['travel%09', 'travel\t'],
    ['travel+meals', 'travel meals'],
    ['%E2%98%83', '☃'],
    ['null', 'null'],
    ['true', 'true'],
    ['0', '0'],
    ['%5B%5D', '[]'],
  ];
  for (const [encoded, decoded] of cases) {
    assert.deepEqual(await getJson(`${url}/expenses?category=${encoded}`, 400), {
      errors: [`unknown category: ${decoded}`],
    }, encoded);
  }
}));

test('FEAT-5: valid encoded category and key are decoded exactly once', () => withServer(async (url) => {
  const record = await createExpense(url, 'travel', 'ana');
  assert.deepEqual(await getJson(`${url}/expenses?%63ategory=tr%61vel&other=value`), [record]);
  assert.deepEqual(await getJson(`${url}/expenses?category=tr%2561vel`, 400), {
    errors: ['unknown category: tr%61vel'],
  });
}));

test('FEAT-5: duplicate category parameters take precedence over individual validation', () => withServer(async (url) => {
  const queries = [
    'category=travel&category=meals',
    'category=travel&category=travel',
    'category=&category=travel',
    'category=travel&category',
    'category=golf&category=travel',
    'category=golf&category=',
    'category=travel&other=x&%63ategory=meals',
    'category=travel&category=meals&category=lodging',
  ];
  for (const query of queries) {
    assert.deepEqual(await getJson(`${url}/expenses?${query}`, 400), {
      errors: ['multiple category parameters are not allowed'],
    }, query);
  }
}));

test('FEAT-5: successful and rejected filters leave lists, details, and CSV unchanged', () => withServer(async (url) => {
  const first = await createExpense(url, 'travel', 'ana');
  const second = await createExpense(url, 'meals', 'bea');
  const records = [first, second];
  const csvBefore = await fetch(`${url}/expenses.csv`);
  assert.equal(csvBefore.status, 200);
  assert.match(csvBefore.headers.get('content-type'), /^text\/csv\b/);
  const csv = await csvBefore.text();

  assert.deepEqual(await getJson(`${url}/expenses?category=meals`), [second]);
  assert.deepEqual(await getJson(`${url}/expenses?category=software`), []);
  assert.deepEqual(await getJson(`${url}/expenses?category=golf`, 400), {
    errors: ['unknown category: golf'],
  });
  assert.deepEqual(await getJson(`${url}/expenses?category=travel&category=meals`, 400), {
    errors: ['multiple category parameters are not allowed'],
  });
  assert.deepEqual(await getJson(`${url}/expenses`), records);
  assert.deepEqual(await getJson(`${url}/expenses?unused=1`), records);
  for (const record of records) {
    assert.deepEqual(await getJson(`${url}/expenses/${record.id}`), record);
  }
  const csvAfter = await fetch(`${url}/expenses.csv`);
  assert.equal(csvAfter.status, 200);
  assert.match(csvAfter.headers.get('content-type'), /^text\/csv\b/);
  assert.equal(await csvAfter.text(), csv);
}));
