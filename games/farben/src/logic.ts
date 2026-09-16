import type { Point } from '@walker/core'

export type Rng = () => number

export type Field = { width: number; height: number }

/** Ein Glas von unten nach oben, jede Zahl eine Farbe. */
export type Tube = readonly number[]

export type Phase = 'playing' | 'celebrating'

export type Pour = {
  readonly from: number
  readonly to: number
  readonly color: number
  readonly amount: number
  readonly age: number
}

export type Shake = { readonly tube: number; readonly age: number }

export type FarbenState = {
  readonly round: number
  readonly phase: Phase
  readonly phaseTime: number
  readonly tubes: readonly Tube[]
  /** Verteilung beim Rundenstart, für den Neustart-Knopf. */
  readonly start: readonly Tube[]
  /** Frühere Verteilungen dieser Runde, die jüngste zuletzt. */
  readonly history: readonly (readonly Tube[])[]
  readonly selected: number | null
  /** Letztes Umfüllen, solange es noch fließt. */
  readonly pour: Pour | null
  /** Glas, das zu einem ungültigen Umfüllen den Kopf schüttelt. */
  readonly shake: Shake | null
}

export type StepInput = {
  dt: number
  taps: readonly Point[]
  field: Field
}

export type Rect = { x: number; y: number; width: number; height: number }

export type Layout = {
  tubes: Rect[]
  /** Trefferflächen, großzügiger als die Gläser selbst. */
  hits: Rect[]
}

export type Button = { x: number; y: number; radius: number }

export const CAPACITY = 4
export const EMPTY_TUBES = 2
export const COLOR_COUNT = 7
/** Farben pro Runde. Ab der letzten Stufe bleibt es dabei. */
export const COLORS_BY_ROUND: readonly number[] = [3, 4, 5, 6, 7]

export const POUR_SECONDS = 0.35
export const SHAKE_SECONDS = 0.35
export const CELEBRATION_LOCK = 1.2
export const HUD_HEIGHT = 64
/** Wie hoch ein ausgewähltes Glas angehoben wird, relativ zur Glasbreite. */
export const LIFT = 0.45

const BUTTON_RADIUS = 22
const BUTTON_HIT = 1.3
const MARGIN = 12
const DEAL_ATTEMPTS = 50
const SOLVER_BUDGET = 50_000

export function colorsFor(round: number): number {
  const index = Math.min(Math.max(round, 1), COLORS_BY_ROUND.length) - 1
  return COLORS_BY_ROUND[index] ?? 3
}

export function topColor(tube: Tube): number | null {
  return tube.length === 0 ? null : (tube[tube.length - 1] ?? null)
}

/** Wie viele gleichfarbige Einheiten oben liegen. */
export function topRun(tube: Tube): number {
  const top = topColor(tube)
  let run = 0
  for (let i = tube.length - 1; i >= 0 && tube[i] === top; i -= 1) run += 1
  return run
}

export function isComplete(tube: Tube): boolean {
  return tube.length === CAPACITY && topRun(tube) === CAPACITY
}

export function isSolved(tubes: readonly Tube[]): boolean {
  return tubes.every((tube) => tube.length === 0 || isComplete(tube))
}

/** Wie viel von `from` nach `to` fließen darf: gleiche oder keine Farbe oben, soweit Platz ist. */
export function pourAmount(tubes: readonly Tube[], from: number, to: number): number {
  const source = tubes[from]
  const target = tubes[to]
  if (!source || !target || from === to || source.length === 0) return 0
  const targetTop = topColor(target)
  if (targetTop !== null && targetTop !== topColor(source)) return 0
  return Math.min(topRun(source), CAPACITY - target.length)
}

export function pour(tubes: readonly Tube[], from: number, to: number): Tube[] {
  const amount = pourAmount(tubes, from, to)
  const source = tubes[from] ?? []
  const color = topColor(source)
  return tubes.map((tube, index) => {
    if (amount === 0 || color === null) return tube
    if (index === from) return tube.slice(0, tube.length - amount)
    if (index === to) return [...tube, ...Array.from({ length: amount }, () => color)]
    return tube
  })
}

/**
 * Tiefensuche über alle sinnvollen Züge. Gleiche Verteilungen in anderer Glasreihenfolge
 * zählen als besucht. Über dem Budget gilt die Verteilung als unlösbar.
 */
export function isSolvable(tubes: readonly Tube[], budget = SOLVER_BUDGET): boolean {
  const seen = new Set<string>()
  const stack: (readonly Tube[])[] = [tubes]

  while (stack.length > 0) {
    const current = stack.pop()
    if (!current) break
    if (isSolved(current)) return true

    const key = current
      .map((tube) => tube.join(','))
      .sort()
      .join('|')
    if (seen.has(key)) continue
    seen.add(key)
    if (seen.size > budget) return false

    current.forEach((source, from) => {
      if (source.length === 0 || isComplete(source)) return
      const onlyOneColor = topRun(source) === source.length
      current.forEach((target, to) => {
        // Ein einfarbiges Glas in ein leeres zu gießen ändert nichts Wesentliches.
        if (onlyOneColor && target.length === 0) return
        if (pourAmount(current, from, to) > 0) stack.push(pour(current, from, to))
      })
    })
  }
  return false
}

/** Mischt die Farben zufällig auf volle Gläser, dazu die leeren. */
export function randomTubes(colors: number, rng: Rng): Tube[] {
  const units = Array.from({ length: colors * CAPACITY }, (_, i) => Math.floor(i / CAPACITY))
  for (let i = units.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    const a = units[i] as number
    units[i] = units[j] as number
    units[j] = a
  }
  const full = Array.from({ length: colors }, (_, t) =>
    units.slice(t * CAPACITY, (t + 1) * CAPACITY),
  )
  return [...full, ...Array.from({ length: EMPTY_TUBES }, () => [])]
}

/** Würfelt, bis eine lösbare Verteilung ohne fertiges Glas kommt. */
export function deal(colors: number, rng: Rng): Tube[] {
  let tubes = randomTubes(colors, rng)
  for (let attempt = 0; attempt < DEAL_ATTEMPTS; attempt += 1) {
    if (!tubes.some(isComplete) && isSolvable(tubes)) return tubes
    tubes = randomTubes(colors, rng)
  }
  return tubes
}

/**
 * Gläser in einer Reihe, hochkant ab sechs Gläsern in zwei. Kürzere letzte Reihe mittig.
 * Über jedem Glas bleibt Platz zum Anheben.
 */
export function tubeLayout(count: number, field: Field): Layout {
  const width = Math.max(0, field.width - 2 * MARGIN)
  const height = Math.max(0, field.height - HUD_HEIGHT - MARGIN)
  if (count <= 0 || width <= 0 || height <= 0) return { tubes: [], hits: [] }

  const maxPerRow = field.width > field.height ? 9 : 5
  const rows = Math.ceil(count / maxPerRow)
  const perRow = Math.ceil(count / rows)
  const cellWidth = width / perRow
  const cellHeight = height / rows
  // Glashöhe = Breite × (Kapazität + Rand oben); darüber noch das Anheben.
  const heightFactor = CAPACITY + 0.5
  const tubeWidth = Math.min(cellWidth * 0.7, (cellHeight * 0.85) / (heightFactor + LIFT), 72)
  const tubeHeight = tubeWidth * heightFactor

  const tubes: Rect[] = []
  const hits: Rect[] = []
  for (let index = 0; index < count; index += 1) {
    const row = Math.floor(index / perRow)
    const inRow = Math.min(perRow, count - row * perRow)
    const left = MARGIN + (width - inRow * cellWidth) / 2
    const cellX = left + (index - row * perRow) * cellWidth
    const cellY = HUD_HEIGHT + row * cellHeight
    const y = cellY + (cellHeight - tubeHeight) / 2 + (tubeWidth * LIFT) / 2
    tubes.push({ x: cellX + (cellWidth - tubeWidth) / 2, y, width: tubeWidth, height: tubeHeight })
    hits.push({ x: cellX, y: cellY, width: cellWidth, height: cellHeight })
  }
  return { tubes, hits }
}

export function tubeAt(layout: Layout, tap: Point): number | null {
  const index = layout.hits.findIndex(
    (rect) =>
      tap.x >= rect.x &&
      tap.x < rect.x + rect.width &&
      tap.y >= rect.y &&
      tap.y < rect.y + rect.height,
  )
  return index === -1 ? null : index
}

/** Rückgängig und Neustart oben rechts. Oben links steht die Runde. */
export function buttonLayout(field: Field): { undo: Button; restart: Button } {
  const y = HUD_HEIGHT / 2
  const restart = { x: field.width - MARGIN - BUTTON_RADIUS, y, radius: BUTTON_RADIUS }
  const undo = { x: restart.x - BUTTON_RADIUS * 2.6, y, radius: BUTTON_RADIUS }
  return { undo, restart }
}

function hitsButton(button: Button, tap: Point): boolean {
  return Math.hypot(tap.x - button.x, tap.y - button.y) <= button.radius * BUTTON_HIT
}

export function createGame(rng: Rng): FarbenState {
  return startRound(1, rng)
}

export function step(state: FarbenState, input: StepInput, rng: Rng): FarbenState {
  const { dt, taps, field } = input

  if (state.phase === 'celebrating') {
    if (taps.length > 0 && state.phaseTime >= CELEBRATION_LOCK)
      return startRound(state.round + 1, rng)
    return { ...state, phaseTime: state.phaseTime + dt, pour: agePour(state.pour, dt) }
  }

  let next: FarbenState = {
    ...state,
    pour: agePour(state.pour, dt),
    shake:
      state.shake && state.shake.age + dt < SHAKE_SECONDS
        ? { ...state.shake, age: state.shake.age + dt }
        : null,
  }

  const layout = tubeLayout(next.tubes.length, field)
  const buttons = buttonLayout(field)
  for (const tap of taps) {
    if (hitsButton(buttons.undo, tap)) next = undo(next)
    else if (hitsButton(buttons.restart, tap)) next = restart(next)
    else {
      const index = tubeAt(layout, tap)
      if (index !== null) next = select(next, index)
    }
  }

  if (isSolved(next.tubes)) return { ...next, selected: null, phase: 'celebrating', phaseTime: 0 }
  return next
}

/**
 * Erster Tipp hebt ein Glas an, zweiter gießt. Passt die Farbe nicht, schüttelt das Ziel den
 * Kopf; hat es selbst Farbe, wird es stattdessen angehoben — so wechselt man die Auswahl.
 */
function select(state: FarbenState, index: number): FarbenState {
  const tube = state.tubes[index]
  if (!tube) return state
  const selectable = tube.length > 0 && !isComplete(tube)
  const { selected } = state

  if (selected === null) {
    return selectable ? { ...state, selected: index } : { ...state, shake: { tube: index, age: 0 } }
  }
  if (selected === index) return { ...state, selected: null }

  const amount = pourAmount(state.tubes, selected, index)
  if (amount === 0) {
    return selectable
      ? { ...state, selected: index }
      : { ...state, selected: null, shake: { tube: index, age: 0 } }
  }

  const color = topColor(state.tubes[selected] ?? []) ?? 0
  return {
    ...state,
    tubes: pour(state.tubes, selected, index),
    history: [...state.history, state.tubes],
    selected: null,
    pour: { from: selected, to: index, color, amount, age: 0 },
  }
}

function undo(state: FarbenState): FarbenState {
  const previous = state.history[state.history.length - 1]
  if (!previous) return { ...state, selected: null }
  return {
    ...state,
    tubes: previous,
    history: state.history.slice(0, -1),
    selected: null,
    pour: null,
  }
}

function restart(state: FarbenState): FarbenState {
  if (state.history.length === 0) return { ...state, selected: null }
  return { ...state, tubes: state.start, history: [], selected: null, pour: null }
}

function startRound(round: number, rng: Rng): FarbenState {
  const tubes = deal(colorsFor(round), rng)
  return {
    round,
    phase: 'playing',
    phaseTime: 0,
    tubes,
    start: tubes,
    history: [],
    selected: null,
    pour: null,
    shake: null,
  }
}

function agePour(pour: Pour | null, dt: number): Pour | null {
  if (!pour) return null
  const age = pour.age + dt
  return age < POUR_SECONDS ? { ...pour, age } : null
}
