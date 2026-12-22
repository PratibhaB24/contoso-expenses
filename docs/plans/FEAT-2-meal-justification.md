# Plan: FEAT-2 Meal justification

Issue: #2
Status: Approved
Approved-by:@PratibhaB24
Author-agent: Planner

## Goal
Require a trimmed string of at least 10 characters for meal expenses over $60.00, preserve accepted justifications on expense records, and leave other categories and the $60.00 boundary unaffected.

## Inputs
- FEAT-2 contract in `docs/backlog.json`.
- `docs/requirements.md`, including FR-6 validation error aggregation.
- `docs/architecture.md`, including the validation and normalization responsibility of `src/expenses.js`.
- Existing receipt validation and retention behavior in `src/expenses.js` and `test/receipts.test.js`.
- Existing test conventions in `.github/instructions/tests.instructions.md`.
- No prior decisions are defined in `docs/memory/README.md`.

## Files in scope
- `src/expenses.js`
- `test/meal-justification.test.js`

## Steps
1. Add a FEAT-2 conditional validation rule in `src/expenses.js` for `category === 'meals'` and `amount > 60.00` that requires `justification` to be a string with at least 10 characters after trimming.
2. Add the exact error `justification is required for meals over 60.00` to the collected validation errors without short-circuiting other validation rules.
3. Preserve a supplied `justification` on the normalized expense record after validation, while leaving meal and non-meal expenses below or at the threshold otherwise unchanged.
4. Add `test/meal-justification.test.js` using fixed dates and HTTP-level checks so validation, rejection, storage, and retrieval behavior are covered.

## Tests
- FEAT-2: Accept meals at $59.99, $60.00, and reject $60.01 without a justification; use the exact 400 error text for the rejection.
- FEAT-2: Reject missing, non-string, empty, whitespace-only, 9-character-after-trimming justifications for meals over $60.00; do not store rejected expenses.
- FEAT-2: Accept exactly 10 characters after trimming for a meal over $60.00 and retain the supplied value in creation, list, and retrieval responses.
- FEAT-2: Confirm a justification is not required for non-meal categories above $60.00 and their behavior remains unchanged.
- FEAT-2: Confirm an $80.00 meal with neither required field reports both the receipt and justification errors, while an $80.00 meal with both valid fields is accepted.
- FEAT-2: Confirm justification errors are collected alongside unrelated validation errors.

## Risks
- The meal rule could accidentally apply to another category or to exactly $60.00; tests will assert the category condition and both adjacent cent boundaries.
- Trimming only for the length check could be confused with normalization; the implementation will validate the trimmed length and preserve the supplied accepted value, consistent with the existing receipt behavior.
- FEAT-1 and FEAT-2 validations could be coupled incorrectly; an $80.00 meal test will verify both independent requirements and their combined error reporting.

## Success criteria
- `npm test` passes.
- `npm run check-plan` accepts the completed plan.
- Meals over $60.00 accept only strings of at least 10 characters after trimming.
- Rejections return `400` with the exact contracted justification error text, and all validation errors are retained.
- Accepted justifications are stored and returned through expense responses; other categories and meals at or below $60.00 remain unaffected.

## Escalate to a human if
- A reviewer requires accepted justifications to be stored trimmed rather than preserved exactly as supplied.
- Implementing the contract requires changes outside `src/expenses.js` and `test/meal-justification.test.js`.
- Existing FEAT-1 behavior conflicts with independent FEAT-2 validation, or required error ordering is found to be externally depended upon.
- `npm test` still fails after two implementation attempts.
