/**
 * agent-tasks-kanban — read-only kanban board inside the OpenCode TUI.
 *
 * `/kanban` (or the palette entry) opens a full-screen route that mirrors the
 * web board: status columns, cards with flags, task detail, refresh and a jump
 * to the browser view. Data comes from the local kanban server
 * (http://127.0.0.1:8765/api/data), which the LaunchAgent
 * `ai.agenttasks.kanban` keeps running.
 */

import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { For, Show, createEffect, createSignal, onCleanup, onMount } from "solid-js"
import { spawn } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs"

const BOARD_URL = "http://127.0.0.1:8765"
const WEB_URL = "http://127.0.0.1:8765/"
const REFRESH_MS = 30_000

// Status requested via "/kanban <status>"; consumed by the first view that opens.
let requestedStatus: string | null = null

const LAST_VIEW_FILE = `${process.env.HOME || ""}/.config/opencode/.kanban-last-view.json`

function readLastView(): string {
  try {
    if (!existsSync(LAST_VIEW_FILE)) return ""
    const parsed = JSON.parse(readFileSync(LAST_VIEW_FILE, "utf-8")) as { status?: string }
    return String(parsed.status ?? "")
  } catch {
    return ""
  }
}

function writeLastView(status: string): void {
  try {
    const dir = LAST_VIEW_FILE.slice(0, LAST_VIEW_FILE.lastIndexOf("/"))
    mkdirSync(dir, { recursive: true })
    writeFileSync(LAST_VIEW_FILE, JSON.stringify({ status }), "utf-8")
  } catch {
    /* best-effort */
  }
}

function matchStatus(list: string[], input: string): number {
  const query = input.trim().toLowerCase()
  if (!query) return -1
  const exact = list.findIndex((status) => status.toLowerCase() === query)
  if (exact >= 0) return exact
  return list.findIndex((status) => status.toLowerCase().startsWith(query))
}

const COLORS = {
  text: "#d7dde6",
  dim: "#8b94a3",
  accent: "#6ea8fe",
  edge: "#262c36",
  panel: "#171b22",
  selected: "#1b222c",
  low: "#3fb96f",
  medium: "#d9a53f",
  high: "#e5604c",
}

type Card = {
  id: string
  queue: string
  status: string
  title: string
  workspace: string
  task_type: string
  risk: string
  age: string
  approval: string
  attempts: number
  blocked_reason: string
  possible_close: boolean
  close_verdict: string
  prompt_pending: boolean
  parse_error: string
  workspace_ok: boolean
  session?: string
  pr?: string
  model?: string
}

type BoardData = {
  generated: string
  columns: string[]
  live_columns: string[]
  cards: Card[]
}

async function fetchBoard(): Promise<BoardData> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)
  try {
    const response = await fetch(`${BOARD_URL}/api/data`, {
      signal: controller.signal,
      cache: "no-store",
    } as RequestInit)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return (await response.json()) as BoardData
  } finally {
    clearTimeout(timer)
  }
}

function riskColor(risk: string): string {
  if (risk === "high") return COLORS.high
  if (risk === "medium") return COLORS.medium
  return COLORS.low
}

function cardFlags(card: Card): string {
  const flags: string[] = []
  if (card.parse_error) flags.push("bad frontmatter")
  if (card.status === "ready" && !card.workspace_ok) flags.push("no workspace")
  if (card.blocked_reason) flags.push(card.blocked_reason)
  if (card.possible_close) flags.push("looks handled")
  if (card.prompt_pending) flags.push("prompt queued")
  if (card.approval === "human") flags.push("approval: human")
  if (Number(card.attempts) > 0) flags.push(`attempt ${card.attempts}`)
  if (card.session) flags.push(`ses ${String(card.session).slice(0, 10)}`)
  if (card.pr) flags.push(`PR ${card.pr}`)
  return flags.join(" · ")
}

async function showTaskDetail(context: any, card: Card) {
  let message = `${card.title}\n\n${card.status} · ${card.workspace} · ${card.task_type} · ${card.risk} risk`
  const flags = cardFlags(card)
  if (flags) message += `\n${flags}`
  try {
    const response = await fetch(`${BOARD_URL}/api/task?id=${encodeURIComponent(card.id)}`, { cache: "no-store" })
    const detail = (await response.json()) as { ok: boolean; body?: string; error?: string; detail?: string }
    if (detail.ok) message += `\n\n${String(detail.body ?? "").slice(0, 3000)}`
    else message += `\n\n${detail.error}: ${detail.detail ?? ""}`
  } catch (err) {
    message += `\n\n(could not load detail: ${err instanceof Error ? err.message : String(err)})`
  }
  await context.ui.dialog.alert({ title: card.id, message })
}

function Board() {
  const context = usePlugin()
  const [data, setData] = createSignal<BoardData | null>(null)
  const [error, setError] = createSignal("")
  const [selCol, setSelCol] = createSignal(0)
  const [selRow, setSelRow] = createSignal(0)
  const [showArchived, setShowArchived] = createSignal(false)
  const [bump, setBump] = createSignal(0)
  const [dialogOpen, setDialogOpen] = createSignal(false)

  const columns = () => {
    const board = data()
    if (!board) return [] as string[]
    return showArchived() ? board.columns : board.columns.filter((col) => board.live_columns.includes(col))
  }

  const cardsFor = (status: string) => {
    const board = data()
    if (!board) return [] as Card[]
    return board.cards.filter((card) => card.status === status)
  }

  const displayColumns = () => columns().filter((status) => cardsFor(status).length > 0)
  createEffect(() => {
    if (selCol() >= displayColumns().length) setSelCol(Math.max(0, displayColumns().length - 1))
  })
  const selectedCards = () => cardsFor(displayColumns()[selCol()] ?? "")
  const selectedCard = (): Card | undefined => selectedCards()[Math.min(selRow(), Math.max(0, selectedCards().length - 1))]

  const load = async () => {
    try {
      const next = await fetchBoard()
      setData(next)
      setError("")
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const openWeb = () => {
    try {
      const child = spawn("open", [WEB_URL], { detached: true, stdio: "ignore" })
      child.unref()
      context.ui.toast.show({ message: "Opened the web board", variant: "success" })
    } catch {
      context.ui.toast.show({ message: `Open ${WEB_URL} in a browser`, variant: "info" })
    }
  }

  const showDetail = async () => {
    const card = selectedCard()
    if (!card) return
    setDialogOpen(true)
    try {
      await showTaskDetail(context, card)
    } finally {
      setDialogOpen(false)
    }
  }

  onMount(() => {
    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    const onResize = () => setBump((value) => value + 1)
    process.stdout.on("resize", onResize)
    onCleanup(() => {
      clearInterval(timer)
      process.stdout.off("resize", onResize)
    })
  })

  createEffect(() => {
    const list = displayColumns()
    const wanted = requestedStatus ?? ""
    if (!list.length || !wanted) return
    const index = matchStatus(list, wanted)
    requestedStatus = null
    if (index >= 0) { setSelCol(index); setSelRow(0) }
  })

  context.keymap.layer(() => ({
    mode: "global",
    commands: [
      { id: "kanban.left", bind: "left", enabled: () => !dialogOpen(), run: () => { setSelCol((col) => Math.max(0, col - 1)); setSelRow(0) } },
      { id: "kanban.right", bind: "right", enabled: () => !dialogOpen(), run: () => { setSelCol((col) => Math.min(displayColumns().length - 1, col + 1)); setSelRow(0) } },
      { id: "kanban.up", bind: "up", enabled: () => !dialogOpen(), run: () => setSelRow((row) => Math.max(0, row - 1)) },
      { id: "kanban.down", bind: "down", enabled: () => !dialogOpen(), run: () => setSelRow((row) => Math.min(Math.max(0, selectedCards().length - 1), row + 1)) },
      { id: "kanban.refresh", bind: "r", enabled: () => !dialogOpen(), run: () => void load() },
      { id: "kanban.archive", bind: "a", enabled: () => !dialogOpen(), run: () => { setShowArchived((value) => !value); setSelCol(0); setSelRow(0) } },
      { id: "kanban.web", bind: "o", enabled: () => !dialogOpen(), run: openWeb },
      { id: "kanban.detail", bind: "enter", enabled: () => !dialogOpen(), run: () => void showDetail() },
      { id: "kanban.detail-return", bind: "return", enabled: () => !dialogOpen(), run: () => void showDetail() },
      { id: "kanban.back-q", bind: "q", enabled: () => !dialogOpen(), run: () => context.ui.router.navigate({ type: "home" }) },
    ],
  }))

  const width = () => {
    void bump()
    return process.stdout.columns || 120
  }
  const height = () => {
    void bump()
    return process.stdout.rows || 40
  }
  const compact = () => width() < 100
  const cardLines = () => Math.max(1, Math.floor((height() - 6) / 2))

  const visibleWindow = (status: string) => {
    const cards = cardsFor(status)
    const limit = cardLines()
    let start = 0
    if (displayColumns()[selCol()] === status) start = Math.max(0, Math.min(selRow() - limit + 1, Math.max(0, cards.length - limit)))
    return { cards: cards.slice(start, start + limit), start, total: cards.length }
  }

  const cardText = (card: Card) => {
    const prefix = "▸ "
    const meta = [`${card.workspace}`, card.task_type, `${card.risk}`, card.age].filter(Boolean).join(" · ")
    const flags = cardFlags(card)
    return `${prefix}${card.id}\n  ${String(card.title).slice(0, Math.max(10, width() - 8))}${flags ? `\n  ${flags}` : ""}`
  }

  const Header = () => (
    <box flexDirection="column" width="100%">
      <text fg={COLORS.accent}>agent-tasks kanban</text>
      <text fg={COLORS.dim}>
        {data()?.generated ? `generated ${data()!.generated} · ${data()!.cards.length} cards` : "loading…"}
        {showArchived() ? " · archive shown" : ""}
      </text>
      <Show when={error()}>
        <text fg={COLORS.high}>{`server: ${error()} — start ai.agenttasks.kanban`}</text>
      </Show>
    </box>
  )

  const Footer = () => (
    <box flexDirection="column" width="100%">
      <text fg={COLORS.dim}>{"←→ column · ↑↓ card · enter detail · r refresh · a archive · o web · q back"}</text>
      <text fg={COLORS.dim}>
        {columns()
          .map((col) => `${col} ${cardsFor(col).length}`)
          .join("  ")}
      </text>
    </box>
  )

  return (
    <box flexDirection="column" width="100%" height="100%" paddingLeft={1} paddingRight={1}>
      <Header />
      <Show when={!compact()} fallback={<Compact columns={displayColumns} cardsFor={cardsFor} cardText={cardText} selCol={selCol} selRow={selRow} height={height} />}>
        <box flexDirection="row" width="100%" gap={1}>
          <For each={displayColumns()}>
            {(status, index) => {
              const window = () => visibleWindow(status)
              const active = () => index() === selCol()
              return (
                <box
                  flexDirection="column"
                  width={Math.max(18, Math.floor((width() - 2) / Math.max(1, displayColumns().length)))}
                  border
                  borderColor={active() ? COLORS.accent : COLORS.edge}
                  paddingLeft={1}
                  paddingRight={1}
                >
                  <text fg={active() ? COLORS.accent : COLORS.dim}>
                    {`${status.toUpperCase()} ${cardsFor(status).length}`}
                  </text>
                  <For each={window().cards}>
                    {(card, row) => (
                      <text
                        fg={active() && row() === selRow() - window().start ? COLORS.text : COLORS.dim}
                        bg={active() && row() === selRow() - window().start ? COLORS.selected : undefined}
                      >
                        {cardText(card)}
                      </text>
                    )}
                  </For>
                  <Show when={window().total > window().cards.length}>
                    <text fg={COLORS.dim}>{`… ${window().total - window().cards.length} more`}</text>
                  </Show>
                </box>
              )
            }}
          </For>
        </box>
      </Show>
      <Footer />
    </box>
  )
}

function Compact(props: {
  columns: () => string[]
  cardsFor: (status: string) => Card[]
  cardText: (card: Card) => string
  selCol: () => number
  selRow: () => number
  height: () => number
}) {
  const status = () => props.columns()[props.selCol()] ?? ""
  const cards = () => props.cardsFor(status())
  const limit = () => Math.max(1, Math.floor((props.height() - 6) / 2))
  const start = () => Math.max(0, Math.min(props.selRow() - limit() + 1, Math.max(0, cards().length - limit())))
  return (
    <box flexDirection="column" width="100%">
      <text fg={COLORS.accent}>{`${status().toUpperCase()} ${cards().length}  (${props.selCol() + 1}/${props.columns().length})`}</text>
      <For each={cards().slice(start(), start() + limit())}>
        {(card, index) => (
          <text
            fg={index() === props.selRow() - start() ? COLORS.text : COLORS.dim}
            bg={index() === props.selRow() - start() ? COLORS.selected : undefined}
          >
            {props.cardText(card)}
          </text>
        )}
      </For>
    </box>
  )
}

function BoardPanel(props: { panel: any }) {
  const context = usePlugin()
  const [data, setData] = createSignal<BoardData | null>(null)
  const [error, setError] = createSignal("")
  const [selStatus, rawSetSelStatus] = createSignal(0)
  const setSelStatus = (value: number) => {
    if (selStatus() !== 0 && value === 0) {
      try {
        throw new Error("who-reset-to-0")
      } catch (trace) {
        keyLog(`reset trace: ${(trace as Error).stack?.split("\n").slice(1, 4).join(" | ")}`)
      }
    }
    rawSetSelStatus(value)
  }
  const [selRow, setSelRow] = createSignal(0)
  const [showArchived, setShowArchived] = createSignal(false)
  const [dialogOpen, setDialogOpen] = createSignal(false)
  const [bump, setBump] = createSignal(0)

  const statuses = () => {
    const board = data()
    if (!board) return [] as string[]
    const list = showArchived() ? board.columns : board.columns.filter((col) => board.live_columns.includes(col))
    return list.filter((status) => board.cards.some((card) => card.status === status))
  }
  const status = () => statuses()[selStatus()] ?? ""
  const cards = () => {
    const board = data()
    if (!board) return [] as Card[]
    return board.cards.filter((card) => card.status === status())
  }
  createEffect(() => {
    if (selStatus() >= statuses().length) setSelStatus(Math.max(0, statuses().length - 1))
  })
  createEffect(() => {
    const list = statuses()
    if (!list.length) return
    const wanted = requestedStatus ?? ""
    requestedStatus = null
    if (!wanted) return
    const index = matchStatus(list, wanted)
    if (index >= 0) { setSelStatus(index); setSelRow(0) }
  })
  const selected = (): Card | undefined => cards()[Math.min(selRow(), Math.max(0, cards().length - 1))]

  const load = async () => {
    try {
      const next = await fetchBoard()
      setData(next)
      setError("")
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const openWeb = () => {
    try {
      const child = spawn("open", [WEB_URL], { detached: true, stdio: "ignore" })
      child.unref()
      context.ui.toast.show({ message: "Opened the web board", variant: "success" })
    } catch {
      context.ui.toast.show({ message: `Open ${WEB_URL} in a browser`, variant: "info" })
    }
  }

  const detail = async () => {
    const card = selected()
    if (!card) return
    setDialogOpen(true)
    try {
      await showTaskDetail(context, card)
    } finally {
      setDialogOpen(false)
    }
  }

  const close = () => {
    if (typeof props.panel?.close === "function") props.panel.close()
    else context.ui.panel.close()
  }

  const instanceId = Math.random().toString(36).slice(2, 7)
  const keyLog = (message: string) => {
    try {
      appendFileSync("/tmp/kanban-keys.log", `${new Date().toISOString()} [${instanceId}] ${message}\n`)
    } catch {}
  }

  // Key events arrive duplicated (~450 ms apart = key-repeat timing), and empty
  // statuses make jumps look random. Debounce, then jump to the next status
  // that actually has cards.
  let lastSwitch = { dir: 0, at: 0 }
  const switchStatus = (delta: number) => {
    keyLog(`switchStatus ${delta} from ${selStatus()}`)
    setTimeout(() => keyLog(`post-set selStatus=${selStatus()} selRow=${selRow()}`), 80)
    const now = Date.now()
    if (lastSwitch.dir === delta && now - lastSwitch.at < 600) {
      keyLog("debounced duplicate")
      return
    }
    lastSwitch = { dir: delta, at: now }
    const list = statuses()
    let next = selStatus()
    while (true) {
      next = Math.max(0, Math.min(list.length - 1, next + delta))
      if (next === selStatus() || cardsFor(list[next]).length > 0) break
    }
    setSelStatus(next)
    setSelRow(0)
    writeLastView(list[next] ?? "")
  }

  onMount(() => {
    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    const onResize = () => setBump((value) => value + 1)
    process.stdout.on("resize", onResize)
    onCleanup(() => {
      clearInterval(timer)
      process.stdout.off("resize", onResize)
      keyLog("unmount: popping mode")
      pushModeRef?.()
      pushModeRef = undefined
    })
  })

  let pushModeRef: (() => void) | undefined
  onMount(() => {
    // Claim panel input: switch the keymap into our own input mode so the very
    // first keypress lands on this layer instead of the host composer.
    keyLog(`panel mount: width=${String(props.panel?.width)} presentation=${String(props.panel?.presentation)} focused=${String(props.panel?.focused)}`)
    props.panel?.focus?.()
    pushModeRef = context.keymap.mode.push("agent-tasks-kanban")
    keyLog("mode pushed: agent-tasks-kanban")
  })

  context.keymap.layer(() => ({
    mode: "agent-tasks-kanban",
    priority: 100,
    commands: [
      { id: "kanban-panel.prev", bind: "h", enabled: () => !dialogOpen(), run: () => switchStatus(-1) },
      { id: "kanban-panel.next", bind: "l", enabled: () => !dialogOpen(), run: () => switchStatus(1) },
      { id: "kanban-panel.arrow-left", bind: "left", enabled: () => !dialogOpen(), run: () => switchStatus(-1) },
      { id: "kanban-panel.arrow-right", bind: "right", enabled: () => !dialogOpen(), run: () => switchStatus(1) },
      { id: "kanban-panel.up", bind: "up", enabled: () => !dialogOpen(), run: () => setSelRow((row) => Math.max(0, row - 1)) },
      { id: "kanban-panel.down", bind: "down", enabled: () => !dialogOpen(), run: () => setSelRow((row) => Math.min(Math.max(0, cards().length - 1), row + 1)) },
      { id: "kanban-panel.k-up", bind: "k", enabled: () => !dialogOpen(), run: () => setSelRow((row) => Math.max(0, row - 1)) },
      { id: "kanban-panel.k-down", bind: "j", enabled: () => !dialogOpen(), run: () => setSelRow((row) => Math.min(Math.max(0, cards().length - 1), row + 1)) },
      { id: "kanban-panel.refresh", bind: "r", enabled: () => !dialogOpen(), run: () => void load() },
      { id: "kanban-panel.archive", bind: "a", enabled: () => !dialogOpen(), run: () => { setShowArchived((value) => !value); setSelStatus(0); setSelRow(0) } },
      { id: "kanban-panel.web", bind: "o", enabled: () => !dialogOpen(), run: openWeb },
      { id: "kanban-panel.detail", bind: "enter", enabled: () => !dialogOpen(), run: () => void detail() },
      { id: "kanban-panel.detail-return", bind: "return", enabled: () => !dialogOpen(), run: () => void detail() },
      { id: "kanban-panel.fullscreen", bind: "f", enabled: () => !dialogOpen(), run: () => props.panel?.toggleFullscreen?.() },
      { id: "kanban-panel.close-q", bind: "q", enabled: () => !dialogOpen(), run: close },
      { id: "kanban-panel.close-esc", bind: "escape", enabled: () => !dialogOpen(), run: close },
    ],
  }))

  const width = () => {
    void bump()
    const panelWidth = Number(props.panel?.width)
    return Number.isFinite(panelWidth) && panelWidth > 0 ? Math.floor(panelWidth) : (process.stdout.columns || 80)
  }
  const rows = () => {
    void bump()
    return Math.max(4, (process.stdout.rows || 40) - 8)
  }
  const limit = () => Math.max(1, Math.floor(rows() / 2))
  const start = () => Math.max(0, Math.min(selRow() - limit() + 1, Math.max(0, cards().length - limit())))
  const text = (card: Card) => {
    const flags = cardFlags(card)
    return `${card.id}\n  ${String(card.title).slice(0, Math.max(10, width() - 6))}${flags ? `\n  ${flags}` : ""}`
  }

  return (
    <box flexDirection="column" width="100%" height="100%" paddingLeft={1} paddingRight={1}>
      <text fg={COLORS.accent}>
        {`KANBAN${data()?.generated ? ` · ${data()!.generated.slice(11, 16)}` : ""}${data() ? ` · ${data()!.cards.length} cards` : " · loading…"}`}
      </text>
      <Show when={error()}>
        <text fg={COLORS.high}>{`server: ${error()}`}</text>
      </Show>
      <text fg={COLORS.dim}>
        {statuses()
          .map((item, index) => (index === selStatus() ? `[${item} ${cards().length}]` : `${item} ${data()!.cards.filter((card) => card.status === item).length}`))
          .join(" ")}
      </text>
      <text fg={COLORS.accent}>{`${status().toUpperCase()} ${cards().length}  (${selStatus() + 1}/${statuses().length})`}</text>
      <For each={cards().slice(start(), start() + limit())}>
        {(card, index) => (
          <text
            fg={index() === selRow() - start() ? COLORS.text : COLORS.dim}
            bg={index() === selRow() - start() ? COLORS.selected : undefined}
          >
            {text(card)}
          </text>
        )}
      </For>
      <text fg={COLORS.dim}>{"←→/h/l status · ↑↓/j/k card · enter detail · r refresh · a archive · f full · o web · q close"}</text>
    </box>
  )
}

export default Plugin.define({
  id: "agent-tasks-kanban",
  setup(context) {
    const unregister = context.ui.router.register({
      name: "kanban",
      render: () => <Board />,
    })
    context.ui.slot({
      append: "session.panel",
      render: (panel: any) => (
        <Show when={panel.name === "agent-tasks.kanban"}>
          <BoardPanel panel={panel} />
        </Show>
      ),
    })
    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "agent-tasks-kanban.open",
          title: "Kanban: open side panel",
          group: "Agent tasks",
          palette: true,
          slash: { name: "kanban", arguments: true },
          run: (input?: string) => {
            const status = (input ?? "").trim()
            if (status) requestedStatus = status
            const opened = context.ui.panel.open("agent-tasks.kanban")
            if (opened === false) {
              context.ui.toast.show({ message: "No session open — showing the full board", variant: "info" })
              context.ui.router.navigate({ type: "plugin", name: "kanban" })
            }
          },
        },
        {
          id: "agent-tasks-kanban.open-full",
          title: "Kanban: open full board",
          group: "Agent tasks",
          palette: true,
          run: () => context.ui.router.navigate({ type: "plugin", name: "kanban" }),
        },
      ],
    }))
    return unregister
  },
})
