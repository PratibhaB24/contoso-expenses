# Plan: FEAT-1 Require a receipt for expenses over $75.00

Issue: #1
Status: Approved
Approved-by: @pratibhaB24
Author-agent: Copilot

## Goal
Require a non-blank string `receiptId` for expenses over 75.00 and retain supplied receipt IDs on expense records without changing existing routing.

## Inputs
- GitHub issue #1 and `docs/backlog.json` key `FEAT-1`: required threshold, exact error text, and storage contract.
- `docs/requirements.md`, `src/expenses.js`, `src/server.js`, `src/store.js`, and existing expense and server tests.
- User clarification: reject whitespace-only receipt IDs above 75.00; at or below 75.00, preserve any supplied JSON value without receipt validation.
- `docs/memory/decisions.md` does not exist in this checkout.

## Files in scope
- docs/plans/FEAT-1-receipt-required.md
- src/expenses.js
- test/receipts.test.js

## Steps
1. Obtain human approval and record `Status: Approved` and `Approved-by: @user` before changing product code, as required by issue #1 and the plan gate.
2. Extend expense validation in `src/expenses.js`: for numeric amounts greater than 75.00, require `receiptId` to be a string with nonzero length after trimming and add the exact contract error to the existing errors array when invalid.
3. Preserve a supplied `receiptId` in the normalized expense, including optional values at or below 75.00; leave absent fields absent. Reuse the existing server and store flow without changing routing, policy, or dependencies.
4. Add focused HTTP-level coverage in `test/receipts.test.js`; run the targeted tests and the full suite. Once approved, run the plan check and ensure changed files are in scope.
5. If a pull request is requested separately, include `Plan: docs/plans/FEAT-1-receipt-required.md` in its description.

## Tests
- POST 75.00 without `receiptId` succeeds; POST 75.01 without it returns 400 with `receiptId is required for expenses over 75.00` in `errors`.
- Above 75.00, reject an empty string, a whitespace-only string such as `"  "`, and non-string values with the same exact error.
- POST 75.01 with a non-empty string succeeds and returns it; verify it is retained by both GET `/expenses` and GET `/expenses/:id`.
- At or below 75.00, verify a supplied non-string value is preserved and an absent `receiptId` remains absent.
- Verify invalid submissions do not create records and existing validation errors remain compatible.
- Run `node --test test/receipts.test.js`, `npm test`, and, after documented approval, `npm run check-plan -- --plan docs/plans/FEAT-1-receipt-required.md`.

## Risks
- Rejecting whitespace-only IDs is stricter than the issue's literal non-empty-string wording, as requested by the user. Check trimmed content for validation but retain supplied values unchanged; do not enforce a type at lower amounts.
- The plan check requires approved status and a named approver; this draft intentionally cannot pass that gate until a human approves it.
- Existing validation collects multiple errors; add the receipt error without masking unrelated errors or altering existing routes.

## Success criteria
- The 75.00 and 75.01 boundary cases and exact 400 error match the issue contract; blank receipt IDs above 75.00 are rejected.
- Supplied receipt values persist under the confirmed rules; rejected submissions are not stored.
- Targeted tests and `npm test` pass; the plan check passes after approval.
- Only the three files listed in scope change; `src/policy.js` and dependencies remain unchanged.

## Escalate to a human if
- The contract or confirmed interpretations are ambiguous or require reconsideration.
- A change outside the listed scope becomes necessary.
- Relevant tests still fail after two attempts.
- An approved plan or named approver is unavailable before product-code changes.
