# Decision log (append-only)

| Date | Tool | Decision | Why |
|---|---|---|---|
| 2026-12-12 | opencode | Archived mis-targeted `docs/agents/handoff.md` + `decisions.md` (agent-tasks board memory) to `*-agent-tasks-archive-20261212.md`; replaced with DevMachineSetup-specific memory files | Project AGENTS memory pointer must point at memory for this repo; polluted handoff/decisions caused cross-project context leak |
| 2026-12-12 | opencode | Keep MCP parity as report-only; flag serena/chrome_devtools drift (ZCode git+serena/no-timeout, npx chrome-devtools latest/900000ms; OpenCode serena-agent==2.1.0+timeouts, local chrome-devtools bin+45s+--no-performance-crux) | Config shapes differ (ZCode UI-owned) and edits risk breakage; user should reconcile via ZCode UI / deliberate config change |
