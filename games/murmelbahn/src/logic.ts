import type { Point } from '@walker/core'
import { buttonAt, cellAt, inRect, type Layout, tileAt } from './layout'
import {
  type Cell,
  freePlay,
  isSolved,
  type Level,
  levelById,
  levelIdForTile,
  PIECE_KINDS,
  type Piece,
  type PieceKind,
  sequence,
  type Turn,
} from './levels'
import type { Snapshot } from './world'

export type Mode = 'menue' | 'bauen' | 'laeuft' | 'geschafft'
export type Tool = PieceKind | 'muell'

export type MurmelState = {
  readonly mode: Mode
  readonly levelId: number
  readonly pieces: readonly Piece[]
  readonly stock: Readonly<Record<PieceKind, number>>
  readonly tool: Tool
  readonly hits: readonly number[]
  /** Zellschlüssel der Teile, die die Murmel in diesem Lauf berührt hat. */
  readonly touched: readonly string[]
  readonly marble: { readonly x: number; readonly y: number; readonly angle: number } | null
  readonly elapsed: number
  readonly phaseTime: number
  readonly done: readonly number[]
}

/** Bis dahin werden im Geschafft-Bild alle Tipps ignoriert. */
export const CELEBRATION_LOCK = 1.5
/** Der Lauf endet spätestens nach so vielen Sekunden. */
export const RUN_LIMIT = 20
/** Ruht die Murmel so lange, gilt der Lauf als verloren. */
export const REST_LIMIT = 1

export function createGame(done: readonly number[]): MurmelState {
  return {
    mode: 'menue',
    levelId: 0,
    pieces: [],
    stock: freePlay.stock,
    tool: 'rampe',
    hits: [],
    touched: [],
    marble: null,
    elapsed: 0,
    phaseTime: 0,
    done,
  }
}

export function pieceAt(pieces: readonly Piece[], cell: Cell): Piece | null {
  return pieces.find((p) => p.cell.col === cell.col && p.cell.row === cell.row) ?? null
}

function fixedAt(level: Level, cell: Cell): boolean {
  return level.fixed.some((p) => p.cell.col === cell.col && p.cell.row === cell.row)
}

/** Erstes Teil mit Vorrat, sonst der Papierkorb. */
function firstTool(stock: Readonly<Record<PieceKind, number>>): Tool {
  return PIECE_KINDS.find((kind) => stock[kind] > 0) ?? 'muell'
}

function enterLevel(state: MurmelState, id: number): MurmelState {
  const level = levelById(id) ?? freePlay
  return {
    ...state,
    mode: 'bauen',
    levelId: id,
    pieces: [],
    stock: { ...level.stock },
    tool: firstTool(level.stock),
    hits: [],
    touched: [],
    marble: null,
    elapsed: 0,
    phaseTime: 0,
  }
}

/** Das ▶ ist frei, sobald jedes Teil aus dem Vorrat liegt. Im Freispiel immer. */
export function canRun(state: MurmelState): boolean {
  if (state.levelId === freePlay.id) return true
  return PIECE_KINDS.every((kind) => state.stock[kind] === 0)
}

function startRun(state: MurmelState): MurmelState {
  if (!canRun(state)) return state
  return { ...state, mode: 'laeuft', marble: null, hits: [], touched: [], elapsed: 0, phaseTime: 0 }
}

function toBuild(state: MurmelState): MurmelState {
  return { ...state, mode: 'bauen', marble: null, hits: [], touched: [], elapsed: 0, phaseTime: 0 }
}

function toMenu(state: MurmelState): MurmelState {
  return { ...state, mode: 'menue' }
}

export function nextLevelId(state: MurmelState): number | null {
  const index = sequence.findIndex((level) => level.id === state.levelId)
  const next = index < 0 ? undefined : sequence[index + 1]
  return next ? next.id : null
}

function advance(state: MurmelState): MurmelState {
  const next = nextLevelId(state)
  return next === null ? toMenu(state) : enterLevel(state, next)
}

export function tap(state: MurmelState, point: Point, layout: Layout): MurmelState {
  switch (state.mode) {
    case 'menue': {
      const tile = tileAt(layout, point)
      if (tile === null) return state
      const id = levelIdForTile(tile)
      return id === null ? state : enterLevel(state, id)
    }
    case 'bauen':
      return tapBuild(state, point, layout)
    case 'laeuft':
      // Alles ignorieren außer dem ⏹ an der Stelle des ▶: es bricht den Lauf ab.
      return buttonAt(layout, point) === 6 ? toBuild(state) : state
    case 'geschafft':
      if (state.phaseTime < CELEBRATION_LOCK) return state
      return inRect(layout.next, point) ? advance(state) : state
  }
}

function tapBuild(state: MurmelState, point: Point, layout: Layout): MurmelState {
  const button = buttonAt(layout, point)
  if (button !== null) return tapBar(state, button)

  const cell = cellAt(layout, point)
  if (cell === null) return state

  const level = levelById(state.levelId) ?? freePlay
  const existing = pieceAt(state.pieces, cell)

  if (state.tool === 'muell') {
    if (existing === null) return state
    return {
      ...state,
      pieces: state.pieces.filter((p) => p !== existing),
      stock: { ...state.stock, [existing.kind]: state.stock[existing.kind] + 1 },
    }
  }

  const tool = state.tool
  if (fixedAt(level, cell)) return state
  if (existing !== null) {
    if (existing.kind !== tool) return state
    // Dieselbe Art: um 90° weiterdrehen, der Vorrat bleibt unberührt.
    const turn = ((existing.turn + 1) % 4) as Turn
    return {
      ...state,
      pieces: state.pieces.map((p) => (p === existing ? { ...p, turn } : p)),
    }
  }

  if (state.stock[tool] <= 0) return state
  // Das Werkzeug bleibt auch nach dem letzten Teil gewählt, damit ein weiterer Tipp es dreht.
  return {
    ...state,
    pieces: [...state.pieces, { kind: tool, cell, turn: 0 }],
    stock: { ...state.stock, [tool]: state.stock[tool] - 1 },
  }
}

function tapBar(state: MurmelState, button: number): MurmelState {
  if (button === 6) return startRun(state)
  if (button === 5) return { ...state, tool: 'muell' }
  const kind = PIECE_KINDS[button]
  if (kind === undefined) return state
  // Ein leerer Vorrat ist nur wählbar, solange ein Teil dieser Art liegt — zum Drehen.
  const selectable = state.stock[kind] > 0 || state.pieces.some((p) => p.kind === kind)
  return selectable ? { ...state, tool: kind } : state
}

export function press(state: MurmelState, action: 'fire' | 'pause'): MurmelState {
  if (action === 'pause') {
    if (state.mode === 'bauen' || state.mode === 'geschafft') return toMenu(state)
    if (state.mode === 'laeuft') return toBuild(state)
    return state
  }
  // fire
  switch (state.mode) {
    case 'bauen':
      return startRun(state)
    case 'laeuft':
      return toBuild(state)
    case 'geschafft':
      return state.phaseTime >= CELEBRATION_LOCK ? advance(state) : state
    default:
      return state
  }
}

/** Lässt die Zeit außerhalb des Laufs weiterlaufen: im Geschafft-Bild endet so die Sperre. */
export function tick(state: MurmelState, dt: number): MurmelState {
  if (state.mode !== 'geschafft') return state
  return { ...state, phaseTime: state.phaseTime + dt }
}

export function applySnapshot(state: MurmelState, snap: Snapshot, dt: number): MurmelState {
  const phaseTime = state.phaseTime + dt
  if (state.mode === 'geschafft') return { ...state, phaseTime }
  if (state.mode !== 'laeuft') return state

  const elapsed = state.elapsed + dt
  const level = levelById(state.levelId) ?? freePlay

  const { hits, touched, marble } = snap
  if (isSolved(level, state.pieces, hits, touched)) {
    const done = state.done.includes(state.levelId) ? state.done : [...state.done, state.levelId]
    return { ...state, mode: 'geschafft', hits, touched, marble, phaseTime: 0, done }
  }

  if (snap.escaped || snap.restingFor >= REST_LIMIT || elapsed >= RUN_LIMIT) {
    return toBuild(state)
  }

  return { ...state, hits, touched, marble, elapsed, phaseTime }
}
