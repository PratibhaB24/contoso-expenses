# Failure analysis: BUG-7

| Field | Value |
| --- | --- |
| Signal | npm run eval: golden case GC-3 (100.00 expected auto, got manager) |
| Evidence | eval/results/report.md; src/policy.js uses <; test/policy.test.js has no boundary tests |
| Root cause class | Context issue: the requirement says "up to and including", but no instruction, memory entry or test encoded it, so the comparison used < |
| Contributing | Missing boundary tests; reviewers checked "tests pass", not spec conformance |
| Not the cause | Tool misuse (no tool errors); environment (tests pass locally and in CI) |
| Fix | <= in src/policy.js plus six boundary tests |
| Tuning | Instruction in copilot-instructions.md; decision D-003; golden cases run in CI |

## Tuning applied
| Lever | Change |
| --- | --- |
| Instructions | Inclusive-threshold rule in copilot-instructions.md |
| Memory | D-003 with a Review-by date |
| Workflow | Golden cases run on every PR (eval.yml) |
| Tool usage | Scorecard runs without prompts (Lab 3 auto-approve rule for npm run eval) |