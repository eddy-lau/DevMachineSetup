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

const BOARD_URL = "http://127.0.0.1:8765"
const WEB_URL = "http://127.0.0.1:8765/"
const REFRESH_MS = 30_000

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
    setDialogOpen(true)
    try {
      await context.ui.dialog.alert({ title: card.id, message })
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

export default Plugin.define({
  id: "agent-tasks-kanban",
  setup(context) {
    const unregister = context.ui.router.register({
      name: "kanban",
      render: () => <Board />,
    })
    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "agent-tasks-kanban.open",
          title: "Kanban: open board",
          group: "Agent tasks",
          palette: true,
          slash: { name: "kanban" },
          run: () => context.ui.router.navigate({ type: "plugin", name: "kanban" }),
        },
      ],
    }))
    return unregister
  },
})
