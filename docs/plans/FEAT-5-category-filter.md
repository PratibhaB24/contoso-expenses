# Plan: FEAT-5 Filter expenses by category

Issue: #5
Status: Approved
Approved-by: @PratibhaB24
Author-agent: Planner

## Goal
Support `GET /expenses?category=<name>` to return only expenses in that category, without changing behavior when the parameter is absent.

## Inputs
- GitHub issue #5: an unknown category returns `400` with error text exactly `unknown category: <name>`; no parameter leaves behavior unchanged. The issue has no comments.
- `docs/requirements.md`: allowed categories are `travel`, `meals`, `lodging`, `supplies`, `software`; invalid requests use `{ "errors": [ ... ] }`.
- `docs/architecture.md`, `src/server.js`, `src/store.js`, `src/expenses.js`, and `test/server.test.js`: current request flow, exported category list, storage and HTTP test patterns.
- `.github/copilot-instructions.md` and `.github/instructions/tests.instructions.md`: approval, scope and test conventions. `docs/memory/decisions.md` is absent.

## Files in scope
- `docs/plans/FEAT-5-category-filter.md`
- `src/server.js`
- `test/feat-5.edge.test.js`

## Steps
1. Obtain human approval of the amended plan before changing product code or tests.
2. In the `GET /expenses` handler, reject repeated category parameters with HTTP 400 and `multiple category parameters are not allowed` in the standard errors array.
3. Validate a single decoded category value exactly against the existing exported `CATEGORIES` list, without case or whitespace normalization; for an empty or unknown value return HTTP 400 with `unknown category: <name>` using the original decoded value.
4. Filter the existing store list by the requested valid category; retain the current unfiltered response when the parameter is absent.
5. Add HTTP tests in `test/feat-5.edge.test.js` for valid and unknown categories, list boundaries, unchanged behavior and the specified query edge cases.
6. Run the full test suite and plan check after approval; fix failures within scope or escalate.

## Tests
- Prefix test names with `FEAT-5:` and use `node:test` and `node:assert/strict`; use stable valid expense dates and fixed `today` if calling `validateExpense`.
- Test zero, one and multiple matching records, including mixed-category records and multiple records in the same category; assert exact returned records and order.
- Cover all five allowed categories, including the first and last values in the list, and a valid category with no matching records.
- Assert an unknown category such as `golf` returns HTTP 400 and `{ "errors": ["unknown category: golf"] }`, with JSON content type.
- Assert an absent category returns the same complete array, order and record fields as before, including an empty store and a request with an unrelated query parameter.
- Assert `?category=` and `?category` return HTTP 400 with `{ "errors": ["unknown category: "] }`, distinct from an absent parameter.
- Assert case-varied and whitespace-containing values return HTTP 400 with the exact unknown-category error containing the original decoded value, including percent-encoded whitespace.
- Assert repeated category parameters, including two valid values and an empty value paired with a valid value, return HTTP 400 with `{ "errors": ["multiple category parameters are not allowed"] }`.
- Check that filtering does not mutate stored records or change subsequent unfiltered lists, `GET /expenses/:id`, or `GET /expenses.csv`.

## Risks
- Duplicating the allowed categories could drift from validation; reuse `CATEGORIES` without changing expense validation or `src/policy.js`.
- Filtering could alter ordering or storage; compare complete records and subsequent unfiltered responses.
- FEAT-6 also changes the list handler; coordinate any merge conflict without assuming pagination behavior in this issue.

## Success criteria
- Valid category requests return only matching expenses; empty, case-varied, whitespace-containing and other unknown values return 400 with the exact error text and original decoded value. Repeated category parameters return 400 with the specified error in the standard errors array; requests without the parameter retain existing behavior.
- `npm test` passes; after human approval, `node scripts/check-plan.js --plan docs/plans/FEAT-5-category-filter.md` passes.
- Only the listed files change; no dependencies are added.

## Escalate to a human if
- A change outside the listed scope is needed, the contract conflicts with existing behavior, or tests still fail after two attempts.
