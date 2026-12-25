# Contoso Expense Service (GH-600 lab repository)

A small Node.js service that validates expense claims and routes them to an approver. In the GH-600 labs a team of GitHub Copilot agents (planner, implementer, tester, reviewers, an orchestrator) extends it feature by feature, under the guardrails you configure.

## Labs

Start with **[labs/00-setup.md](labs/00-setup.md)**, then follow the labs in order: [labs/README.md](labs/README.md).

Students: do not clone this repository directly. Select **Use this template > Create a new repository** to make your own public copy, then clone that copy (the setup guide walks you through it).

## Quick start

```bash
npm ci      # no dependencies; creates nothing but proves npm works
npm test    # 20 tests should pass
npm start   # http://localhost:3000/health
```

Try it:

```bash
curl -s -X POST localhost:3000/expenses -H 'content-type: application/json' \
  -d '{"employee":"ana","amount":42.5,"category":"travel","date":"2026-01-10"}'
```

## API

Responses are JSON unless noted otherwise. Error responses have the shape
`{"errors":["message"]}`.

| Route | Request body or query parameters | Response |
| --- | --- | --- |
| `GET /health` | None | `200` with `{"status":"ok"}`. |
| `POST /expenses` | JSON expense body described below. | `201` with the created expense, including `id`, `route`, `status`, and `createdAt`. |
| `GET /expenses` | Optional `category`, `limit`, and `offset` query parameters described below; no body. | `200` with an array of expenses and an `x-total-count` header containing the count after filtering and before pagination. |
| `GET /expenses/:id` | Expense `id` in the path; no body or query parameters. | `200` with the expense, or `404` with `not found`. |
| `GET /expenses.csv` | No body or query parameters. | `200` with CSV columns `id,employee,date,category,amount,status,route`. |
| `GET /audit` | No body or query parameters. | `200` with audit entries, newest first. Entries contain `expenseId`, `route`, `decidedBy`, and `at`. |

### Creating an expense

`POST /expenses` accepts these fields:

| Field | Requirement |
| --- | --- |
| `employee` | Required non-blank string; stored trimmed. |
| `amount` | Required positive number with at most two decimal places. |
| `category` | Required: `travel`, `meals`, `lodging`, `supplies`, or `software`. |
| `date` | Required valid `YYYY-MM-DD` date, not in the future (UTC). |
| `description` | Optional string of at most 200 characters. |
| `receiptId` | Required non-blank string when `amount` is over `75.00`; otherwise optional. |
| `justification` | Required string with at least 10 characters after trimming when `category` is `meals` and `amount` is over `60.00`; otherwise optional. |

Expenses up to and including `100.00` receive `route: "auto"` and
`status: "approved"`; amounts above `100.00` through `1000.00` receive
`route: "manager"` and `status: "pending_approval"`; larger amounts receive
`route: "finance"` and `status: "pending_approval"`.

The route returns `400` with one or more of these validation errors:

- `body must be a JSON object`
- `employee is required`
- `amount must be a positive number`
- `amount must have at most 2 decimal places`
- `receiptId is required for expenses over 75.00`
- `justification is required for meals over 60.00`
- `category must be one of: travel, meals, lodging, supplies, software`
- `date must be an ISO date (YYYY-MM-DD)`
- `date cannot be in the future`
- `description must be a string of at most 200 characters`

Malformed JSON returns `400` with `invalid JSON`; a body larger than 1,000,000
characters returns `400` with `payload too large`. Other request stream errors
are returned in the same error format.

### Listing expenses

- `category`: optional, case-sensitive category from the list above; supply it at most once.
- `limit`: optional non-negative integer, default `50`, capped at `100`.
- `offset`: optional non-negative integer, default `0`.

Filtering happens before pagination. `limit` and `offset` must each occur at
most once; decimal and exponent forms representing exact non-negative integers
are accepted. URL-encode a leading `+` as `%2B`.

Invalid queries return `400` with one of:

- `multiple category parameters are not allowed`
- `unknown category: <category>` (where `<category>` is the supplied value)
- `limit and offset must be non-negative integers`

An unsupported route or method returns `404` with `not found`. An unexpected
server error returns `500` with `internal error`.

## Lab tooling

| Command | Used in | What it does |
| --- | --- | --- |
| `node scripts/seed-issues.js` | Setup | Creates the backlog issues FEAT-1 to DOCS-8 in your repository (needs `gh`) |
| `npm run check-plan -- --plan <file>` | Labs 1-2 | Validates a plan file; in CI it also checks scope against the PR diff |
| `npm run eval -- --plan <file>` | Lab 5 | Evaluation scorecard: tests, spec golden cases, secrets, plan, scope |
| `node scripts/agent-policy.js` | Lab 6 | `preToolUse` hook that blocks risky agent actions |
| `node scripts/catch-up.js <lab> --owner <login>` | Any | Copies reference solutions for labs 1..N |
| `bash instructor/verify-labs.sh` | Instructors | Replays all six labs end to end with the reference files (73 checks) |

See `docs/architecture.md` and `docs/requirements.md`.
