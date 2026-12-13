# OpenCode — portable setup

Global OpenCode configuration from the Mac mini, packaged for a fresh Mac
(MacBook Air). Uses OpenCode V2 config shapes.

## What gets installed

| File | Purpose |
|---|---|
| `opencode.jsonc` | Global config: default model, custom providers, subagents, plugin, MCP servers |
| `cli.json` | TUI preferences (theme, diffs, session layout) |
| `AGENTS.md` | Global instructions (caveman response style, operating boundaries) |
| `install.sh` | Installs OpenCode via Homebrew, pinned `chrome-devtools-mcp` under `~/.local`, and copies the three files above |
| `bin/gmail` | Read-only Gmail CLI for agents (IMAP + keychain app password) |
| `bin/qwen-image`, `bin/qwen-edit` | Image generation and reference-image editing on the Panoptic gateway |
| `env.example` | Names of the environment variables providers need |

Installed to `~/.config/opencode/` (or `$XDG_CONFIG_HOME/opencode`).

## Prerequisites

- macOS on Apple Silicon or Intel
- [Homebrew](https://brew.sh)
- Node.js/npm (for `zai-mcp-server` and the pinned Chrome MCP install) and [uv](https://docs.astral.sh/uv/) (for Serena):
  `brew install node uv`

## Setup

```bash
git clone git@github.com:eddy-lau/DevMachineSetup.git
cd DevMachineSetup/opencode
./install.sh --dry-run   # optional preview
./install.sh
```

Then:

```bash
opencode auth login      # OpenCode Go, GitHub Copilot, Z.AI, others
opencode                 # TUI → /models to pick a default
opencode mcp list        # check zai-mcp-server and serena connect
```

Provider keys for custom endpoints are environment variables, not config values.
Set them in your shell or secret manager (1Password, Keychain) before starting
OpenCode:

```bash
export PANOPTICLLM_APIKEY=...
export Z_AI_API_KEY=...
```

Only the Panoptic custom endpoint needs a key here. Cloud providers come from
`opencode auth login`; Mistral keys may still be used by other harnesses, not
by OpenCode. `env.example` is the template. Never commit filled-in values.

## Included

- Default model `opencode-go/deepseek-v4.1-flash` (same as the mini; change via `/models` if unavailable)
- Providers: Panoptic LLM only as a custom endpoint; cloud providers auto-discovered from auth
- `disabled_providers: ["ollama"]` hides the auto-discovered local Ollama models even when the server runs for Hermes/OpenClaw
- Subagents: `vision` (Kimi K3), `architect` (GLM-5.3)
- Plugin: `github:eddy-lau/opencode-file-viewer`
- MCP servers: `zai-mcp-server` (npx), `serena` (pinned `uvx --from serena-agent==2.1.0`, MCP `2026-07-28`, 120 s startup timeout)
- CLI tools in `~/.local/bin`: `gmail` (read-only Gmail), `qwen-image`, `qwen-edit`

## Kanban TUI plugin

`plugins/agent-tasks-kanban` ([`plugins/agent-tasks-kanban/tui.tsx`](plugins/agent-tasks-kanban/tui.tsx))
adds a read-only kanban board to the OpenCode TUI. Run `/kanban` (or the
palette entry "Kanban: open side panel") to open it beside the current session:
status tabs, task cards, detail on Enter, refresh, archive toggle and a jump to
the web board. Inside a session the board occupies the right-hand panel; with no
session open it falls back to a full-screen route with a toast.
"Kanban: open full board" in the palette always opens the full route.

- Data comes from the local kanban server at `http://127.0.0.1:8765/api/data`
  (LaunchAgent `ai.agenttasks.kanban` in the agent-tasks repo). If it is down the
  board shows the error instead of failing.
- Read-only: moves and prompts stay in the web app.
- Side panel keys: `h`/`l` status, `↑↓`/`j`/`k` card, Enter detail, `r` refresh,
  `a` archive, `f` fullscreen, `o` web board, `q`/Esc close.
- Loaded by discovery from `~/.config/opencode/plugins/`; `install.sh` creates
  the symlink. TUI plugins load when the terminal UI starts — restart `opencode`
  after installing.

## Gmail (read-only)

`~/.local/bin/gmail` ([`bin/gmail`](bin/gmail)) lets any agent read the mailbox
for a task: search, read a message or thread, list and extract attachments.

```bash
gmail check
gmail search "from:hksu.org.hk newer_than:30d" --max 10
gmail read 1883343997714181929
gmail thread 1883343997714181929
gmail attachments 1883343997714181929 --dest /tmp/mail
```

Every mailbox opens with IMAP `EXAMINE`, so the tool cannot mark mail read,
move, label, delete, or send — a bug in a calling agent cannot damage the
account. It reads one app password from the login keychain
(`service gmail-imap`, `account eddy.lau@gmail.com`); nothing is stored in this
repo or in the OpenCode config:

```bash
security add-generic-password -U -s gmail-imap -a eddy.lau@gmail.com -w '<app password>'
```

Searches run on two engines because Gmail's `X-GM-RAW` syntax rejects non-ASCII
criteria: ASCII queries get full Gmail syntax (`has:attachment`,
`newer_than:7d`, `label:`), while CJK queries go through
`SEARCH CHARSET UTF-8`. Mixing the two needs two calls — see the `gmail` skill.

The hourly task-board ingest keeps its own reader
(`~/.agents/tasks/system/scripts/gmail_fetch.py`) with cursors and redaction.
They share the keychain item but not code: one is a stateless reader, the other
feeds the board.


## Panoptic LLM (office)

Kristian's office gateway serves two models on one OpenAI-compatible endpoint:

| Model | Kind | Notes |
|---|---|---|
| `qwen3.8-27b` | chat | llama.cpp, 128K ctx, text + image + PDF input, reasoning |
| `qwen-image-2.1` | image | ComfyUI behind `/v1/images/generations` |

Image generation is wired for OpenCode natively and for every other harness
through `~/.local/bin/qwen-image`:

```bash
qwen-image a red cube on white background -o ~/Desktop/cube.png
qwen-image "neon cafe sign" --size 1536 -n 2 --seed 42
```

Source of truth is [`bin/qwen-image`](bin/qwen-image) (stdlib Python, no
deps); `install.sh` symlinks it into `~/.local/bin`. It reads the key from
`PANOPTICLLM_APIKEY` or `~/.config/opencode/panoptic-api-key`, and the base
URL from `PANOPTIC_BASE_URL` (default tailnet IP).

Gateway limits, measured 2026-11-17:

- `size` must be 512-1536 and is rounded to a **square**; aspect ratios are not
  available (generate large, crop downstream).
- `n` ≤ 4, `seed` and `negative_prompt` supported; ~30-80 s warm at 1024²,
  plus ~150 s when swapping away from the chat model.
- The queue is serial and chat preempts images — a slow run is normal; the
  wrapper waits up to 900 s and retries once on the VRAM-swap reset.
- There is **no `/v1/images/edits`**: no reference-image editing, inpainting,
  or RGBA output. That would need a ComfyUI workflow over the `/comfy/*`
  passthrough.

OpenCode uses the `experimental_image_generate` tool with
`panoptic/qwen-image-2.1`; ZCode has no native image tool, so it gets the
`panoptic-image` skill plus an `/image <prompt>` command that calls the
wrapper.

### Editing and reference images

The OpenAI-compatible endpoint cannot edit. `qwen-edit`
([`bin/qwen-edit`](bin/qwen-edit)) drives the gateway's ComfyUI passthrough
instead — it reuses the same 2.1 checkpoint through `TextEncodeQwenImage21`
with reference slots (up to 16), so the edit keeps the subject instead of
re-rolling it:

```bash
qwen-edit --list                                 # references available on the server
qwen-edit gateway_00039_.png -p "same triangle, blue with a thick black outline" -o out.png
```

Verified 2026-11-17: green triangle → blue with black outline (1024², 100 s);
orange hexagon icon → teal gradient with rounded corners (768², 63 s) and →
navy with a thin gold outline (896², 76 s), both keeping the hexagon+chevron
shape.

Memory matters: reference latents ride on top of the cached model, and the
gateway's two 9.65 GiB cards run out around 1024 px. The default is 896 px;
the CLI retries once at 768 on an out-of-VRAM failure. Do not ask for 1024+
edits on the shared box unless you know it is idle.

Two gateway constraints shape this:

- **Upload is blocked.** The passthrough allows `POST /comfy/prompt` and
  `/comfy/interrupt` only; `/comfy/upload/image` returns 400. References must
  already sit in the server's ComfyUI output folder, which is where every
  gateway generation lands. `qwen-image … --url --json` emits
  `server_filename` for chaining; a local PNG from this Mac cannot be
  referenced until the operator allowlists the upload route.
- **No alpha.** Asking for a transparent background still returns an opaque
  image (measured alpha mean 0.999). Layered/alpha output would need a custom
  workflow using `EmptyQwenImageLayeredLatentImage`.

Autogrow reference slots are the easy trap here: they must be written as flat
dotted keys (`"images.image_1": ["101", 0]`). A nested `images` dict is
dropped silently and the job degrades to plain text-to-image with no error.

```bash
opencode run --model panoptic/qwen3.8-27b "explain RAID levels briefly"
```

Endpoint is the tailnet IP, so it works on the office LAN and off-site:
`http://100.110.22.90:9000/v1`. Alternatives: `http://192.168.1.230:9000/v1`
(LAN), `https://llm.panoptic.ai/v1` (TLS).

Caveats:

- Chat and image generation share VRAM. Generating an image stops the chat
  model (~150 s cold swap), and the next chat pays the cold start again.
- One slot, requests are queued and served in order; chat is prioritised
  over images. Expect ~9-19 tok/s and 8-60 s cold-start latency.
- Thinking text arrives in `reasoning_content`; the `no-thinking` variant
  sends `X-Disable-Thinking: 1` to skip it.
- The background service does not inherit shell exports. If `{env:...}`
  resolves empty, point `apiKey` at a file instead:
  `"apiKey": "{file:~/.config/opencode/panoptic-api-key}"`.
- The first image request after a chat session can fail with `ECONNRESET`
  while the gateway swaps VRAM. Retry once — it succeeds on the second try.

## Shared Chrome for browser automation

OpenCode, ZCode, OpenClaw, and Hermes attach to one supervised Chrome instance.
The shared profile gives Teams and WhatsApp one login/session across all four
harnesses instead of a profile copy per harness.

| Piece | Path / endpoint |
|---|---|
| LaunchAgent | `~/Library/LaunchAgents/ai.chrome.shared.plist` |
| Browser binary | `~/.local/share/chrome-for-testing/current/chrome-mac-arm64/Google Chrome for Testing.app` |
| Chrome profile | `~/.cache/chrome-devtools-mcp/chrome-profile` |
| CDP endpoint | `http://127.0.0.1:9229` (loopback only) |
| Manual login helper | `~/.local/bin/chrome-shared-login` |
| Profile backup | `~/.cache/chrome-devtools-mcp/chrome-profile.backup-<stamp>` |

The LaunchAgent runs Chrome for Testing (CfT) headless with `--user-data-dir=...`,
`--remote-debugging-port=9229`, `--remote-debugging-address=127.0.0.1`,
`--remote-allow-origins=*`, and a real Chrome `--user-agent`. Chrome allows one
process per user-data-dir, so the LaunchAgent is the sole owner; never start
another Chrome on that profile. Port 9229 is used because the daily Chrome already
holds 9222.

The agent also passes `--disable-features=Glic,OmniboxEverywhere`. Chrome 157 puts
a menu-bar status icon for Omnibox Everywhere (and, when enabled, for Gemini) in
the macOS menu bar; Chrome for Testing draws the Omnibox Everywhere icon blank, so
it shows up as an empty 24 pt slot. The feature is off in the Chromium source but
turned on by a Finch field trial, so the command line is the only reliable switch.

Keep this as the **single** `--disable-features=` switch in the plist — Chrome
honours only the last one, so a second switch silently cancels the first. After
editing the plist, reload the definition; `launchctl kickstart -k` reuses the
cached one:

```bash
launchctl bootout "gui/$(id -u)/ai.chrome.shared"
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/ai.chrome.shared.plist"
```

Restarting closes every open tab in the shared browser; the WhatsApp and Teams
tabs are reopened by their skills on the next tick.

Why CfT instead of `/Applications/Google Chrome.app`: the automation browser must
have its own bundle identity. When the headless instance was the real Chrome app,
macOS treated Chrome as already running, so clicking the Dock icon only activated
the windowless headless process and no window ever opened. CfT has bundle id
`com.google.chrome.for.testing`, so the Dock icon always launches the normal
Chrome. The `--user-agent` override is required because WhatsApp Web rejects the
`HeadlessChrome/...` UA string.

Update CfT (no auto-update) and repoint the `current` symlink:

```bash
npx --yes @puppeteer/browsers install chrome@stable \
  --path "$HOME/.local/share/chrome-for-testing"
ls "$HOME/.local/share/chrome-for-testing/chrome"   # note the new version dir
ln -sfn "$HOME/.local/share/chrome-for-testing/chrome/<new-version>" \
  "$HOME/.local/share/chrome-for-testing/current"
launchctl kickstart -k "gui/$(id -u)/ai.chrome.shared"
```

Bump the `--user-agent` major in the plist when you update if you care about the
advertised version; any value ≥ Chrome 100 satisfies WhatsApp and Teams.

| Harness | Wiring |
|---|---|
| OpenCode | `~/.local/bin/chrome-devtools-mcp --browserUrl http://127.0.0.1:9229 --no-usage-statistics --no-performance-crux`; 45 s startup / 30 s catalog / 10 min execution |
| ZCode | `npx -y chrome-devtools-mcp@latest --browserUrl http://127.0.0.1:9229 --no-usage-statistics` in `~/.zcode/cli/config.json`; restart ZCode or start a new session |
| OpenClaw | `browser.attachOnly=true`, `browser.defaultProfile=shared`, `browser.profiles.shared.cdpUrl=http://127.0.0.1:9229`; MCP uses the ZCode command |
| Hermes | `browser.cdp_url=http://127.0.0.1:9229`; `skills.external_dirs: ["~/.agents/skills"]`; MCP uses the ZCode command |

OpenCode uses a pinned local install instead of `npx @latest`, so an external DNS
or npm-registry outage cannot stall MCP startup. Install or update it while online:

```bash
npm install -g --prefix "$HOME/.local" --no-audit --no-fund \
  chrome-devtools-mcp@1.14.0
```

Then run `/reload` in OpenCode. `--no-performance-crux` also prevents performance
tools from sending trace URLs to Google's CrUX API.

`chrome-devtools-mcp` is stdio, so each harness runs its own MCP process. The
shared state is the Chrome profile and its tabs, not the MCP server. Teams uses
one tab per harness, tagged in page state (`sessionStorage.shared_agent`), because
Teams strips URL markers. WhatsApp permits one active tab per profile, so all
harnesses reuse the single `web.whatsapp.com` tab.

Manual login: run `chrome-shared-login`. It stops the LaunchAgent, opens the same
profile headed in Chrome for Testing with Teams and WhatsApp already loaded, and
waits while you complete Teams MFA or scan the WhatsApp QR. Quit that browser
completely when finished; the helper restarts the headless instance and verifies
`9229` answers. One login covers all four harnesses. If the helper is interrupted
while Chrome is still open, it leaves the LaunchAgent stopped and prints the
`launchctl bootstrap` command to recover.

Tabs do not survive a Chrome restart. Each harness recreates its own Teams tab on
demand (tagged with its `shared_agent` marker), and the first WhatsApp caller
recreates the single `web.whatsapp.com` tab. The login session itself lives in the
profile and does survive.

The profile contains Teams, WhatsApp, and Z.ai cookies. Treat it and port 9229 as
secrets; any local process that can reach the port can control the browser.

## ZCode remote worker (Start Plan)

The mini can delegate tasks from OpenCode to the ZCode desktop app through
Chrome DevTools MCP. This uses ZCode's official Remote Control page, so it spends
the free **Start Plan** quota (`account:zai-start-plan`, `GLM-5.3-Flash`) instead
of the standalone CLI, which cannot use Start Plan headlessly.

Machine-local pieces:

| Path | Purpose |
|---|---|
| `~/.config/opencode/zcode-remote/bridge.js` | In-page helper injected with `evaluate_script` |
| `~/.config/opencode/zcode-remote/install.sh` | Copies the helper to the OS temp dir |
| `~/.config/opencode/skills/zcode-remote/SKILL.md` | Agent workflow and safety rules |
| `~/.config/opencode/commands/zcode.md` | `/zcode <task>` command |
| `~/.cache/chrome-devtools-mcp/chrome-profile` | Shared Chrome profile with Z.ai, Teams, and WhatsApp sessions |

Requirements:

- `chrome_devtools` MCP server:
  `~/.local/bin/chrome-devtools-mcp --browserUrl http://127.0.0.1:9229 --no-usage-statistics --no-performance-crux`
  with 45 s startup, 30 s catalog, and 10 min execution timeouts. It attaches to
  the shared headless Chrome; see
  [Shared Chrome for browser automation](#shared-chrome-for-browser-automation).
- The ZCode remote tab open in the shared Chrome profile, signed in with the
  same Z.ai account as the desktop app, with a task/session view open. In headless
  mode there is no window to open it manually, so either navigate the MCP browser
  to a fresh remote link or keep a session restore path.
- ZCode workspace, provider **Start Plan**, model **GLM-5.3-Flash**, and Plan or
  Ask-before-changes mode selected in the remote UI.

Usage:

```text
/zcode inspect this repo and summarize AGENTS.md
```

Caveats:

- The remote-control URL is a bearer credential. Never log or commit it.
- The shared Chrome profile contains Z.ai, Teams, and WhatsApp cookies; treat it
  as secret. The MCP server can read every tab in the shared profile.
- One ZCode turn at a time. The helper reports `needsApproval` and `timedOut`.
- DOM automation can break when the ZCode web UI changes.
- Do not use Full access/yolo unless the user explicitly asks.

## Teams personal web client

Teams personal accounts have no Graph API: delegated personal Microsoft accounts
are explicitly unsupported for Teams chat and channel endpoints. A machine-local
`/teams` helper drives `https://teams.live.com/v2/` through the same Chrome
DevTools MCP instead.

| Path | Purpose |
|---|---|
| `~/.config/opencode/skills/teams-web/SKILL.md` | Selectors, recipes, and safety rules (verified 2026-11-06) |
| `~/.config/opencode/skills/teams-web/voice.md` | Learned voice profile; mandatory for all sends |
| `~/.config/opencode/commands/teams.md` | `/teams <task>` command |

Requirements:

- The shared Chrome profile signed into the personal Microsoft account. Sign-in is
  manual (password + MFA); one login covers all four harnesses. The profile keeps
  the session across headless restarts.
- A `teams.live.com/v2/` tab with the chat list rendered. The browser is headless,
  so the tab must be created with `new_page` or `navigate_page`; there is no visible
  window to click.
- Per-harness tab ownership. Teams strips `?agent=` and `#agent=` from its URL on
  load, so each harness tags its tab with `sessionStorage.shared_agent` (and
  `document.documentElement.dataset.sharedAgent`). The skill probes tabs for its
  own marker and never closes another agent's tab.

Usage:

```text
/teams summarize unread messages in PAI Research
```

Caveats:

- Read-only by default. Sends only when the task says to send.
- DOM automation, polling only. No webhook or event stream; not suitable for
  always-on monitoring.
- Selectors are undocumented and can change on any Teams deploy. Re-run a
  self-chat smoke test after a UI change.

ZCode parity and other harnesses:

| Path | Purpose |
|---|---|
| `~/.zcode/skills/teams-web` | Symlink to the OpenCode skill |
| `~/.zcode/commands/teams.md` | `/teams <task>` command in ZCode |
| `~/.agents/skills/teams-web` | Shared skill link for OpenClaw and Hermes |
| `~/.zcode/cli/config.json` → `mcp.servers.chrome_devtools` | Shared MCP against `http://127.0.0.1:9229` |

OpenClaw sees `teams-web` as `agents-skills-personal`; Hermes sees it as `external`
via `skills.external_dirs`. All four harnesses share one Teams login and use
per-harness tabs tagged in page state. Restart ZCode after changing its command or
MCP config.

## WhatsApp personal web client

WhatsApp has no API for personal accounts, and unofficial protocol bridges
(Baileys, whatsapp-web.js) get accounts banned. A machine-local `/whatsapp`
helper drives `https://web.whatsapp.com/` through the same Chrome DevTools MCP
instead (verified 2026-11-07).

| Path | Purpose |
|---|---|
| `~/.config/opencode/skills/whatsapp-web/SKILL.md` | Selectors, recipes, login recipe, and safety rules (verified 2026-11-07) |
| `~/.config/opencode/skills/whatsapp-web/voice.md` | Learned voice profile (Cantonese-leaning); mandatory for all sends |
| `~/.config/opencode/commands/whatsapp.md` | `/whatsapp <task>` command |

Requirements:

- The shared Chrome profile linked as a WhatsApp device. Linking is manual and
  one-time: `chrome-shared-login` stops the headless Chrome, opens the same profile
  headed, and you scan the on-screen QR (WhatsApp → Settings → Linked Devices).
  The session then persists for the headless LaunchAgent and covers all four
  harnesses.
- A `web.whatsapp.com/` tab with the chat list rendered; headless means the tab
  is created with `new_page`. WhatsApp allows one active tab per profile, so all
  harnesses reuse the same tab instead of opening a second one.

Usage:

```text
/whatsapp list my 5 most recent chats
/whatsapp send "running 10 min late" to 老婆
```

Caveats:

- Read-only by default. Sends only when the task says to send, drafted in the
  learned voice, with recipient + text confirmation before anything goes out.
- WhatsApp is stricter than Teams about automation: no bulk sends, human-like
  pacing. The skill forbids private-protocol clients outright.
- WhatsApp's server sometimes rejects new device links with "Can't link new
  devices right now" — a temporary anti-abuse block; retry after 10–30 min.
- Search does not index the self-chat; the skill opens it through the New chat
  panel. Attachments are unverified.
- Selectors are undocumented and can change on any WhatsApp deploy. Re-run a
  self-chat smoke test after a UI change.

ZCode parity and other harnesses:

| Path | Purpose |
|---|---|
| `~/.zcode/skills/whatsapp-web` | Symlink to the OpenCode skill |
| `~/.zcode/commands/whatsapp.md` | `/whatsapp <task>` command in ZCode |
| `~/.agents/skills/whatsapp-web` | Shared skill link for OpenClaw and Hermes |

The ZCode profile no longer has its own WhatsApp link: ZCode attaches to the same
shared Chrome profile. OpenClaw sees `whatsapp-web` as `agents-skills-personal`;
Hermes sees it as `external` via `skills.external_dirs`. Restart ZCode after
changing its command or MCP config.

## Not included

| Item | Why |
|---|---|
| API keys and OAuth tokens | Secrets. Use `opencode auth login` and env vars. |
| Local plugins (`caveman`, `ponytail`, `shared-memory`, `rtk`) | Live on the mini's filesystem or a separate repo |
| `android_emulator` / `ios_simulator` MCP servers | Depend on vendored packages under `~/.config/opencode/vendor` |
| Sessions, database, logs, worktrees | Machine-local state under `~/.local/share/opencode` |

## Syncing skills and commands from the mini

When both machines are online on Tailscale:

```bash
rsync -a ~/.config/opencode/skills/   eddies-macbook-air:.config/opencode/skills/
rsync -a ~/.config/opencode/commands/ eddies-macbook-air:.config/opencode/commands/
```

Review before copying — some skills reference absolute paths or local MCP servers.

## Troubleshooting

| Symptom | Check |
|---|---|
| Config ignored | `opencode debug paths config`, then `/reload` in the TUI |
| Legacy config wins | Another `opencode.json` exists; this script moves it to `backups/` |
| Provider missing from `/models` | Env var not set, or run `opencode auth login` |
| MCP server not connected | `opencode mcp list`, then `/mcps` to authenticate |
| `chrome_devtools` `Request timed out` | Check DNS to `registry.npmjs.org`; OpenCode must use the pinned `~/.local/bin/chrome-devtools-mcp`, not `npx @latest` |
| Shared Chrome not reachable | `curl -s http://127.0.0.1:9229/json/version`; `launchctl print gui/$(id -u)/ai.chrome.shared`. If `--Browser`/`User-Agent` says `HeadlessChrome`, the UA override is missing |
| Dock Chrome icon opens no window | The automation browser is the real Chrome app. Check `launchctl print` program path; it must be Chrome for Testing |
| MCP still points at old profile | `ps aux \| grep chrome-devtools-mcp`; the args should include `--browserUrl http://127.0.0.1:9229` |
| Teams/WhatsApp login expired | `~/.local/bin/chrome-shared-login`, complete MFA/QR, quit Chrome |
| Plugin not loading | `opencode plugin list`, `opencode plugin check` |
