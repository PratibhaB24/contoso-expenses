# Plan: FEAT-3 Export expenses as CSV

Issue: #3
Status: Approved 
Approved-by:@PratibhaB24 
Author-agent: Planner

## Goal
Add `GET /expenses.csv` so finance can export all stored expenses in creation order as spreadsheet-friendly CSV with the exact header, two-decimal amounts, RFC 4180 field quoting, required content type, and `\n` line endings.

## Inputs
- GitHub issue #3, including the exact route, header, response content type, field quoting, amount, ordering, and line-ending contract.
- `docs/requirements.md` for expense validation and the no-dependencies constraint.
- `docs/architecture.md` for the routing responsibilities of `src/server.js` and insertion-order behavior of `src/store.js`.
- `src/server.js`, `src/store.js`, and `test/server.test.js` for the existing HTTP, response, and storage patterns.
- `.github/instructions/tests.instructions.md` for issue-specific `node:test` conventions.

## Files in scope
- `src/server.js`
- `test/csv-export.test.js`

## Steps
1. Add RFC 4180 CSV-field escaping in `src/server.js`: convert each selected value to a string, wrap it in double quotes when it contains a comma, double quote, or newline, and double each embedded double quote.
2. Add `GET /expenses.csv` in `src/server.js` before the generic expense lookup route. Read records from `store.list()` to retain creation order.
3. Render the exact header `id,employee,date,category,amount,status,route`, followed by one row for each expense. Format `amount` with exactly two decimal places and terminate every line, including the header-only empty-store response, with `\n`.
4. Return the CSV body with status `200` and the exact `content-type: text/csv; charset=utf-8` header, while leaving existing JSON and text responses unchanged.
5. Add `test/csv-export.test.js` with HTTP-level checks for the complete contract and boundary formatting/escaping cases.

## Tests
- FEAT-3: `GET /expenses.csv` on an empty store returns `200`, `content-type: text/csv; charset=utf-8`, and exactly `id,employee,date,category,amount,status,route\n`.
- FEAT-3: Create expenses in a known sequence and assert rows appear in that creation order with the exact `id,employee,date,category,amount,status,route` column values.
- FEAT-3: Assert the smallest valid monetary amount `0.01`, an integer amount, and a one-decimal amount are rendered as `0.01`, `1.00`, and `42.50` respectively.
- FEAT-3: Assert employee values containing a comma, a double quote, and an embedded newline are quoted as required, with embedded double quotes doubled; assert ordinary values remain unquoted.
- FEAT-3: Assert every CSV line ends with `\n` and the response ends with `\n`.
- FEAT-3: Confirm existing JSON routes still return their prior content type and payload behavior.

## Risks
- Manual CSV construction can produce invalid quoting or omit columns; tests will cover every special character named by the contract and compare the full response text.
- General response helpers currently choose plain text for string bodies; the route must explicitly override the response content type so existing responses are unaffected.
- Amount formatting can expose JavaScript floating-point output; values will be formatted at serialization to exactly two decimals, with cent and whole-number cases covered.
- A generic or catch-all route could intercept `/expenses.csv`; tests and route placement will verify the CSV endpoint is selected directly.

## Success criteria
- `npm test` passes.
- `GET /expenses.csv` matches the exact status, header, column order, row order, amount formatting, RFC 4180 escaping, and `\n` line-ending contract.
- The empty store produces only the header line.
- `src/server.js` and `test/csv-export.test.js` are the only product/test files changed.
- After human approval, `npm run check-plan -- --plan docs/plans/FEAT-3-csv-export.md` passes.

## Escalate to a human if
- The contract is clarified to require CRLF instead of the currently explicit `\n` line endings.
- Fields beyond `id,employee,date,category,amount,status,route` or spreadsheet formula mitigation are requested.
- Implementing the route requires changing a file outside the listed scope.
- `npm test` remains failing after two implementation attempts.