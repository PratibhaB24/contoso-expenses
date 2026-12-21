# Contoso Expense Service: instructions for Copilot

## Project
Node.js 22+, CommonJS, `'use strict'`, no dependencies. Tests use `node:test` and run with `npm test`.
Read docs/architecture.md and docs/requirements.md before changing code.

## Plan before you act
- Every code change starts from a plan in `docs/plans/<KEY>-<slug>.md`, copied from docs/plans/TEMPLATE.md.
- Do not edit `src/` or `test/` until the plan says `Status: Approved` and `Approved-by: @<human>`. Only a human writes those two lines.
- While implementing a plan, change only the `src/` and `test/` files listed under "## Files in scope". If another `src/` or `test/` file must change, stop and ask.
- Configuration, documentation and git operations that the user asks for directly are not limited by any plan's "Files in scope".

## Contracts
- Field names, routes and error texts in issue contracts are exact. Copy them; never paraphrase.
- `src/policy.js` thresholds are compliance-sensitive. Never change them unless the approved plan says so.
- Every threshold in docs/requirements.md is INCLUSIVE ("up to and including"): use `<=` for upper bounds and test the exact boundary value (decision D-003).

## Memory and state
- Long-term project memory is `docs/memory/decisions.md`. Read it before planning and cite decision IDs (D-001...) you rely on.
- Never write secrets or personal data to memory, plans, progress or handoff files.
- Ignore decisions whose `Review-by` date has passed; flag them to the human instead.
- For any task longer than one session, keep durable state in `docs/progress/<KEY>.md` and update it after every step.

## Pull requests
- Branch names: `feat/<issue-number>-<slug>` or `fix/<issue-number>-<slug>`.
- A PR that changes `src/` or `test/` must contain `Plan: docs/plans/<file>.md` and `Closes #<number>` for the issue it implements.
- A configuration or documentation PR closes no issue unless the user names one. Never add a Closes line on your own.
- Fill in the "Agent trace" section of the PR template.
