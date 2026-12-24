# Plan: BUG-7 Inclusive approval thresholds

Issue: #7
Status: Approved
Approved-by: @PratibhaB24
Author-agent: Planner

## Goal
Route expenses of exactly 100.00 to `auto` and preserve the inclusive manager threshold at 1000.00, as required by issue #7 and FR-3 through FR-5.

## Inputs
- Issue #7: 100.00 -> `auto`; 100.01 -> `manager`; 1000.00 -> `manager`; 1000.01 -> `finance`. Add boundary tests for every threshold.
- `docs/requirements.md` FR-3 through FR-5, `docs/architecture.md`, `src/policy.js`, `test/policy.test.js`, and `eval/cases.json`.
- `.github/instructions/tests.instructions.md`: use `node:test` and `node:assert/strict`, a separate issue test file, and one-cent boundary cases.
- `.github/CODEOWNERS`: changes to `src/policy.js` require code-owner review.
- `docs/memory/decisions.md` contains placeholder review dates for D-001 through D-004; their validity cannot be established. This plan relies on the issue and requirements rather than those entries.

## Files in scope
- `docs/plans/BUG-7-inclusive-thresholds.md`
- `docs/progress/BUG-7.md`
- `src/policy.js`
- `test/bug-7.test.js`
- `test/csv-export.test.js`
- `eval/results`

## Steps
1. Obtain human approval of this plan before changing source or tests.
2. Add issue-specific tests in `test/bug-7.test.js` for both approval-routing boundaries and the associated statuses. Run them and confirm the 100.00 boundary fails.
3. Mark checklist step 1 complete in `docs/progress/BUG-7.md` and record that the next step is fixing the comparison. Stop at this checkpoint.
4. In a subsequent session, change the auto-approval comparison in `src/policy.js` to include the existing 100.00 upper bound. Do not change numeric thresholds or the manager comparison.
5. Run `npm test` and `node scripts/check-plan.js --plan docs/plans/BUG-7-inclusive-thresholds.md`.
6. Obtain code-owner review for the policy change.

## Tests
- Test 99.99 -> `auto`, 100.00 -> `auto`, and 100.01 -> `manager`.
- Test 999.99 -> `manager`, 1000.00 -> `manager`, and 1000.01 -> `finance`.
- Verify that the routes above map to `approved` for `auto` and `pending_approval` for `manager` and `finance`. Prefix test names with `BUG-7:`.

## Risks
- The 100.00 result intentionally changes; tests on both sides guard against changing adjacent routes.
- Approval policy is compliance-sensitive; retain threshold values and require human approval and code-owner review.

## Success criteria
- All six boundary routes and associated statuses match the issue and FR-3 through FR-5.
- `npm test` passes.
- After human approval, `node scripts/check-plan.js --plan docs/plans/BUG-7-inclusive-thresholds.md` passes.
- Only the files in scope change, and the code owner reviews the policy change.

## Escalate to a human if
- Does "every threshold" in issue #7 mean thresholds outside the two approval-routing thresholds in `src/policy.js`?
- Please resolve the placeholder review dates for D-001 through D-004 in `docs/memory/decisions.md`; do not treat them as verified current decisions.
- Another source or test file must change, the contract conflicts with the issue, or tests still fail after two attempts.
