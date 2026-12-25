# Production readiness review: Contoso Expense Service agents

| # | Control | Evidence (link or path) | Status |
| --- | --- | --- | --- |
| 1 | Autonomy levels defined | [Autonomy matrix](./autonomy.md) | |
| 2 | Plans required and approved by a human | [Plan-check workflow](../../.github/workflows/plan-check.yml); [successful BUG-7 plan check](https://github.com/PratibhaB24/contoso-expenses/actions/runs/51532474449); [approved BUG-7 plan](../plans/BUG-7-inclusive-thresholds.md) | |
| 3 | Branch protection on main | [Active protect-main ruleset](https://github.com/PratibhaB24/contoso-expenses/rules/30202088) | |
| 4 | Code owners for sensitive paths | [CODEOWNERS](../../.github/CODEOWNERS) | |
| 5 | Least-privilege agent tools | [Agent definitions](../../.github/agents/); [tool matrix](../agents/tool-matrix.md) | |
| 6 | Read-only GitHub MCP for planning | [MCP configuration](../../.vscode/mcp.json); [Planner tool access](../../.github/agents/planner.agent.md) | |
| 7 | Deterministic guardrails (hooks) | [Hook configuration](../../.github/hooks/policy.json); [policy rules](../../config/agent-policy.json); local `.agent-audit/hook-log.jsonl` (Git-ignored) | |
| 8 | Least-privilege GITHUB_TOKEN | `contents: read` in [CI](../../.github/workflows/ci.yml), [plan check](../../.github/workflows/plan-check.yml), [evaluation](../../.github/workflows/eval.yml), [deploy](../../.github/workflows/deploy.yml), and [Copilot setup](../../.github/workflows/copilot-setup-steps.yml) | |
| 9 | Human approval for production | [Production deployment history](https://github.com/PratibhaB24/contoso-expenses/deployments/activity_log?environments_filter=production); [approved Deploy run](https://github.com/PratibhaB24/contoso-expenses/actions/runs/51730670746) | |
| 10 | Evaluation signals in CI | [Agent evaluation run and artifact](https://github.com/PratibhaB24/contoso-expenses/actions/runs/51731239156); [CodeQL run](https://github.com/PratibhaB24/contoso-expenses/actions/runs/51731326570); [open code-scanning alerts](https://api.github.com/repos/PratibhaB24/contoso-expenses/code-scanning/alerts?state=open) | |
| 11 | Traceability of multi-agent work | [FEAT-6 handoff](../handoffs/FEAT-6.md); [PR #16 agent trace](https://github.com/PratibhaB24/contoso-expenses/pull/16) | |
| 12 | Agent lifecycle managed | [Agent changelog](../agents/CHANGELOG.md); [retired Reviewer](../agents-retired/reviewer.agent.md) | |