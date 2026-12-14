# Handoff
> Last updated: 2026-12-15   By: opencode

## State
- 2026-12-12: agent-sync audit/fix. Previous handoff/decisions content was agent-tasks board memory (wrong repo target); archived to `docs/agents/handoff.agent-tasks-archive-20261212.md` and `docs/agents/decisions.agent-tasks-archive-20261212.md`. Repo = DevMachineSetup (Mac setup docs). No sibling repos. OpenCode/ZCode global symlinks + skills links OK. MCP names match (5) but serena/chrome_devtools config drift reported (see decisions).
- agent-sync 2026-12-14: AGENTS.md ok, handoff/decisions ok, global rules + skills links ok (14/14), MCP parity unchanged (serena/chrome_devtools drift).

## In flight
- agent-tasks board (separate repo `~/.agents/tasks`, not this repo's memory): 2026-12-15 filed `C-20261215-001` in `company/todo/` — developer portal must gate non-subscribed accounts and send them to www-uat plan confirmation. Notion row `42cd1dd6-8a74-80b5-b33a-de0880bf151b` ("Flow Redirection Across Sign-Up, Sign-In, and Subscription") was reopened by QA 2026-12-14 ("still able to access the portal"); storefront-side fix C-20261208-009 never gated the portal. Details live in the task file and board events; no DevMachineSetup changes this session.

## Notes
- Build/validate: `npx --yes json5 opencode/opencode.jsonc`, `npx --yes json5 opencode/cli.json`, `bash -n opencode/install.sh`; `brew bundle check --file=Brewfile --verbose`.
