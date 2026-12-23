# Plan: FEAT-6 Paginate the expense list

Issue: #6
Status: Approved
Approved-by: @PratibhaB24
Author-agent: Planner

## Goal
Paginate `GET /expenses` while retaining a JSON array and reporting the total matching expenses in `x-total-count`.

## Inputs
- [GitHub issue #6: FEAT-6](https://github.com/PratibhaB24/contoso-expenses/issues/6): defaults `limit=50`, `offset=0`; cap `limit` at 100; non-integer or negative values return 400 with error text exactly `limit and offset must be non-negative integers`; `x-total-count` is the total number of matching expenses.
- `docs/requirements.md`, `docs/architecture.md`, `.github/copilot-instructions.md`, and `.github/instructions/tests.instructions.md`: JSON error envelope, architecture, approval gate, and test conventions.
- `src/server.js`, `src/store.js`, `test/server.test.js`, and `test/feat-4.edge.test.js`: current list ordering, routing, and HTTP test patterns.
- `labs/04-multi-agent-orchestration.md`: when FEAT-5 is integrated, filter by category first, then paginate; count filtered items. FEAT-5 is not present in this workspace.
- `docs/memory/decisions.md` is absent.

## Files in scope
- `docs/plans/FEAT-6-paginate-expense-list.md`
- `src/server.js`
- `test/feat-6.edge.test.js`

## Recommended parameter behavior
- Apply defaults only when the parameter is absent. A present empty or whitespace-containing value is invalid. Decode query values normally; encode a literal plus as `%2B`.
- Each parameter must occur at most once. Repeats, including identical values or an empty occurrence, are invalid.
- Accept a decoded value only if it matches the ASCII decimal grammar `[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?` and its exact mathematical value is a non-negative integer. Thus `+1`, `01`, `1.0`, `1e2`, and `-0` are valid; `1.5`, `-1`, `0x10`, `Infinity`, and `NaN` are invalid. No surrounding whitespace is trimmed.
- Evaluate integrality and sign exactly, without floating-point rounding or an arbitrary safe-integer cutoff. Apply the limit cap of 100 to every valid value above 100. An offset at or beyond the list length returns an empty array. Compare large values without expanding huge exponents or converting them to imprecise JavaScript numbers.
- For any invalid parameter, including a malformed or repeated value, return HTTP 400 with `{ "errors": ["limit and offset must be non-negative integers"] }`. These parsing details are recommendations for human review; issue #6 specifies the defaults, cap, and error for non-integer or negative values, but not every representation.

## Steps
1. Obtain human review and approval of this revised plan before changing product code or tests.
2. In the `GET /expenses` handler, validate parameters according to the recommended behavior and return the exact contract error in the existing JSON errors envelope for invalid values.
3. Apply defaults and the 100-item limit cap, then slice the current ordered list and return it as a JSON array with the pre-slice total in `x-total-count`.
4. Have the Tester add HTTP edge tests in `test/feat-6.edge.test.js`, including regression checks for unrelated endpoints.
5. If FEAT-5 is integrated, preserve its filter and errors, filter before pagination, and test the combined behavior and filtered total in the same FEAT-6 test file.
6. After approval and implementation, run `npm test` and `node scripts/check-plan.js --plan docs/plans/FEAT-6-paginate-expense-list.md`; escalate unresolved failures or scope changes.

## Tests
- FEAT-6: Empty store returns an empty JSON array and total `0`; with more than 100 records, omitted parameters return the first 50 and the full total.
- FEAT-6: Check limits 0, 1, 49, 50, 51, 99, 100, and 101; above 100 is capped, and `x-total-count` remains the unsliced total.
- FEAT-6: Check offsets 0, 1, the last index, exactly the list length, and beyond it; verify array contents and existing order, including a partial final page and a zero limit.
- FEAT-6: For each parameter, negative integers, fractional values, and nonnumeric strings return 400 with `{ "errors": ["limit and offset must be non-negative integers"] }`; test either or both invalid.
- FEAT-6: For each parameter, distinguish absent from `?limit`/`?limit=` and `?offset`/`?offset=`; reject spaces, encoded whitespace, and surrounding whitespace. Reject repeated identical, conflicting, and empty values, even when the other parameter is valid.
- FEAT-6: For each parameter accept encoded `+1`, `01`, `1.0`, `1.`, `.0`, `1e2`, and `-0`; reject `-1`, `1.5`, `1e-1`, `0x10`, `Infinity`, `NaN`, and `1.0000000000000001`. Check decoded `+` versus `%2B`.
- FEAT-6: Check exact values `9007199254740991`, `9007199254740992`, and `9007199254740993`, plus `1e1000`, for both parameters: limits cap at 100 and offsets return empty arrays with unchanged totals. Reject huge negative and fractional values, and accept zero with a huge exponent without expanding it.
- FEAT-6: When FEAT-5 is integrated, combine category, limit, and offset; check filtered counts including zero matches and preserve unknown-category errors.
- FEAT-6: Verify expense creation, detail, CSV export and audit behavior remain unaffected. Use `node:test` and `node:assert/strict`, prefix test names with FEAT-6, and use fixed historical dates.

## Risks
- The default changes lists longer than 50; boundary tests check the intentional truncation and total.
- Parsing can silently accept malformed or imprecise numbers; use exact comparisons and review the recommended interpretations with a human.
- FEAT-5 modifies the same handler; preserve both contracts during integration and count after filtering, before slicing.

## Success criteria
- Issue #6's pagination, status, exact error text, JSON array, and total-count contracts hold.
- Boundary and regression tests pass with `npm test`; after approval the direct plan check passes.
- Only the files in scope change, with no new dependencies.

## Escalate to a human if
- Does a human disagree with the recommended handling of empty or whitespace values, repeats, numeric representations, or arbitrarily large values, or does the issue owner clarify a different contract?
- Is a change outside scope needed, or do tests still fail after two attempts?
