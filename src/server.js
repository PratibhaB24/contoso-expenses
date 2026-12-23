'use strict';

const http = require('node:http');
const { CATEGORIES, normalizeExpense, ValidationError } = require('./expenses');
const { approvalRoute, statusForRoute } = require('./policy');
const { createStore } = require('./store');
const { createAuditLog } = require('./audit');

function send(res, status, body, headers = {}) {
  const isText = typeof body === 'string';
  res.writeHead(status, {
    'content-type': isText ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    ...headers,
  });
  res.end(isText ? body : JSON.stringify(body));
}

function csvField(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) reject(new Error('payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new SyntaxError('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// Return a value capped at bound, or null for an invalid decimal integer.
function paginationValue(params, name, fallback, bound) {
  const values = params.getAll(name);
  if (values.length === 0) return fallback;
  if (values.length !== 1) return null;

  const match = /^([+-]?)(?:([0-9]+)(?:\.([0-9]*))?|\.([0-9]+))(?:[eE]([+-]?[0-9]+))?$/.exec(values[0]);
  if (!match || match[0].length !== values[0].length) return null;

  const fraction = match[3] === undefined ? (match[4] || '') : match[3];
  const digits = `${match[2] || ''}${fraction}`.replace(/^0+/, '');
  if (!digits) return 0;
  if (match[1] === '-') return null;

  let end = digits.length;
  while (end > 0 && digits[end - 1] === '0') end--;
  const significant = digits.slice(0, end);
  const scale = BigInt(match[5] || '0') - BigInt(fraction.length)
    + BigInt(digits.length - significant.length);
  if (scale < 0n) return null;
  if (BigInt(significant.length) + scale > BigInt(String(bound).length)) return bound;

  return Math.min(bound, Number(significant + '0'.repeat(Number(scale))));
}

function createApp({ store = createStore() } = {}) {
  const audit = createAuditLog();

  async function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;

    if (req.method === 'GET' && path === '/health') {
      return send(res, 200, { status: 'ok' });
    }

    if (req.method === 'GET' && path === '/expenses') {
      const categories = url.searchParams.getAll('category');
      if (categories.length > 1) {
        return send(res, 400, { errors: ['multiple category parameters are not allowed'] });
      }
      if (categories.length === 1 && !CATEGORIES.includes(categories[0])) {
        return send(res, 400, { errors: [`unknown category: ${categories[0]}`] });
      }
      const allItems = store.list();
      const items = categories.length ? allItems.filter((item) => item.category === categories[0]) : allItems;
      const bound = Math.max(100, items.length);
      const limit = paginationValue(url.searchParams, 'limit', 50, bound);
      const offset = paginationValue(url.searchParams, 'offset', 0, bound);
      if (limit === null || offset === null) {
        return send(res, 400, { errors: ['limit and offset must be non-negative integers'] });
      }
      return send(res, 200, items.slice(offset, offset + Math.min(limit, 100)), {
        'x-total-count': String(items.length),
      });
    }

    if (req.method === 'GET' && path === '/audit') {
      return send(res, 200, audit.list());
    }

    if (req.method === 'GET' && path === '/expenses.csv') {
      const lines = ['id,employee,date,category,amount,status,route'];
      for (const item of store.list()) {
        const amount = item.amount >= 1e21 ? `${BigInt(item.amount)}.00` : item.amount.toFixed(2);
        lines.push([item.id, item.employee, item.date, item.category, amount, item.status, item.route]
          .map(csvField).join(','));
      }
      return send(res, 200, `${lines.join('\n')}\n`, { 'content-type': 'text/csv; charset=utf-8' });
    }

    if (req.method === 'POST' && path === '/expenses') {
      let body;
      try {
        body = await readJson(req);
      } catch (err) {
        return send(res, 400, { errors: [err.message] });
      }
      try {
        const expense = normalizeExpense(body);
        const route = approvalRoute(expense);
        const record = store.add({ ...expense, route, status: statusForRoute(route) });
        audit.record({ expenseId: record.id, route, decidedBy: 'policy-engine', at: new Date().toISOString() });
        return send(res, 201, record);
      } catch (err) {
        if (err instanceof ValidationError) return send(res, 400, { errors: err.errors });
        throw err;
      }
    }

    const match = path.match(/^\/expenses\/([\w-]+)$/);
    if (req.method === 'GET' && match) {
      const record = store.get(match[1]);
      return record ? send(res, 200, record) : send(res, 404, { errors: ['not found'] });
    }

    return send(res, 404, { errors: ['not found'] });
  }

  const server = http.createServer((req, res) => {
    handler(req, res).catch((err) => {
      console.error(err);
      send(res, 500, { errors: ['internal error'] });
    });
  });
  return { server, store };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp().server.listen(port, () => {
    console.log(`Contoso Expense Service listening on http://localhost:${port}`);
  });
}

module.exports = { createApp };
