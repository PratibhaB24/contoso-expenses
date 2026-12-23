# Plan: FEAT-4 Audit trail for approval decisions

Issue: #4
Status: Approved
Approved-by: @PratibhaB24
Author-agent: Planner

## Goal
Record each successful expense routing decision and expose the append-only audit trail through `GET /audit`, newest first.

## Inputs
- GitHub issue #4: audit module, entry fields, successful POST and GET contracts.
- `docs/requirements.md` and `docs/architecture.md`: validation, routing, in-memory architecture and no runtime dependencies.
- `src/server.js`, `src/store.js`, `src/policy.js`, `src/expenses.js` and `test/server.test.js`: current request flow, store, policy and HTTP test patterns.
- `.github/instructions/tests.instructions.md`: Node test conventions and boundary cases. `docs/memory/decisions.md` is absent.

## Files in scope
- `docs/plans/FEAT-4-audit-trail.md`
- `src/audit.js`
- `src/server.js`
- `test/feat-4.edge.test.js`

## Steps
1. Obtain human approval of this draft before changing product code or tests.
2. Add `createAuditLog()` in `src/audit.js` with `record(entry)` and `list()`, independent in-memory logs, append order and defensive copies so callers cannot mutate recorded entries.
3. Give each app instance its own audit log in `src/server.js`; after each successful expense store insertion, record its ID, actual policy route, `decidedBy: "policy-engine"` and an ISO timestamp.
4. Add `GET /audit` returning a JSON array in reverse recording order, including when timestamps coincide; expose no audit update or delete route.
5. Add module and HTTP tests in `test/feat-4.edge.test.js` for the contract, isolation, failed requests, ordering and boundary amounts.
6. After implementation, run the tests and plan check; resolve failures within scope or escalate.

## Tests
- FEAT-4: A new log and `GET /audit` return an empty array; recording one and multiple entries preserves every field and returns newest first, including entries with equal timestamps.
- FEAT-4: Mutating the input after `record` or entries and arrays returned by `list` cannot change stored history; separate logs and app instances do not share entries.
- FEAT-4: Each successful POST produces exactly one entry with the returned expense ID and route, exact `decidedBy`, and a parseable ISO timestamp; verify response status and JSON content type.
- FEAT-4: Test amounts 99.99, 100.00, 100.01, 999.99, 1000.00 and 1000.01 with required receipts. Compare audit routes to the actual POST response rather than changing the separate policy bug.
- FEAT-4: Invalid expenses and malformed JSON produce no audit entries; existing expense endpoints remain unchanged.
- FEAT-4: Unsupported update and delete requests to `/audit` do not modify history.

## Risks
- Mutable references could rewrite history; test defensive copies and absence of mutation APIs.
- Equal timestamps could make sorting unstable; use recording order rather than timestamp sorting.
- The existing $100 routing defect is tracked by BUG-7; audit the actual decision without modifying policy.
- In-memory audit history is lost on restart; escalate if durable compliance storage is required.

## Success criteria
- Every successful expense POST has exactly one matching audit entry; rejected requests have none.
- `GET /audit` returns status 200 and a newest-first JSON array with the specified fields and ISO timestamps.
- `npm test` passes, and after human approval `npm run check-plan -- --plan docs/plans/FEAT-4-audit-trail.md` passes.
- Changes are limited to the listed files and introduce no dependencies.

## Escalate to a human if
- Durable storage, retention, access control, or audit behavior across restarts is required; the issue does not specify these.
- Atomic recovery or rollback behavior is required when audit recording fails after expense insertion; the issue does not define failure semantics.
- The contract requires different ordering for simultaneous entries or different handling of mutable audit entries.
- A change outside the listed scope is needed, or tests still fail after two attempts.
