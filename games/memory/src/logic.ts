import type { Point } from '@walker/core'

export type Rng = () => number

export type Field = { width: number; height: number }

/** Bildseite einer Karte: ein Gesicht aus den geladenen Fotos oder eine Ersatzform. */
export type Picture = { readonly kind: 'face' | 'shape'; readonly index: number }

export type Card = {
  readonly picture: Picture
  readonly up: boolean
  /** Sekunden seit dem letzten Umdrehen. Treibt das Drehen. */
  readonly age: number
  /** Sekunden seit dem Finden des Paares, null solange nicht gefunden. */
  readonly found: number | null
}

export type Phase = 'playing' | 'celebrating'

export type MemoryState = {
  readonly round: number
  readonly phase: Phase
  readonly phaseTime: number
  readonly cards: readonly Card[]
  /** Aufgedeckte, noch nicht gefundene Karten, höchstens zwei. */
  readonly open: readonly number[]
  /** Restzeit, bis ein falsches Paar sich wieder umdreht. null ohne falsches Paar. */
  readonly hideIn: number | null
  /** Aufgedeckte Paare dieser Runde, gefundene und falsche. */
  readonly tries: number
}

export type StepInput = {
  dt: number
  taps: readonly Point[]
  field: Field
  faceCount: number
}

export type Rect = { x: number; y: number; width: number; height: number }

export type Layout = { cards: Rect[]; size: number }

/** Paare pro Runde. Ab der letzten Stufe bleibt es dabei. */
export const PAIRS_BY_ROUND: readonly number[] = [3, 4, 6, 8, 10]
/** So viele Ersatzformen kennt draw.ts. Reicht für die größte Runde ohne ein einziges Gesicht. */
export const SHAPE_COUNT = 10
/** Dauer einer halben Drehung ist die Hälfte davon. */
export const FLIP_SECONDS = 0.3
export const MISMATCH_SECONDS = 1.1
export const CELEBRATION_LOCK = 1.2

export const HUD_HEIGHT = 56
const MARGIN = 12
const GAP = 0.12

export function pairsFor(round: number): number {
  const index = Math.min(Math.max(round, 1), PAIRS_BY_ROUND.length) - 1
  return PAIRS_BY_ROUND[index] ?? 3
}

export function samePicture(a: Picture, b: Picture): boolean {
  return a.kind === b.kind && a.index === b.index
}

/** Fisher-Yates, ohne das Original zu verändern. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    const a = result[i] as T
    result[i] = result[j] as T
    result[j] = a
  }
  return result
}

/**
 * Gesichter zuerst, zufällig ausgewählt. Reichen sie nicht, füllen Formen auf.
 * Ohne Fotos besteht das Spiel nur aus Formen.
 */
export function pickPictures(pairs: number, faceCount: number, rng: Rng): Picture[] {
  const faceIndices = Array.from({ length: Math.max(0, faceCount) }, (_, index) => index)
  const shapeIndices = Array.from({ length: SHAPE_COUNT }, (_, index) => index)
  const faces = shuffle(faceIndices, rng)
    .slice(0, pairs)
    .map((index): Picture => ({ kind: 'face', index }))
  const shapes = shuffle(shapeIndices, rng)
    .slice(0, pairs - faces.length)
    .map((index): Picture => ({ kind: 'shape', index }))
  return [...faces, ...shapes]
}

export function deal(pairs: number, faceCount: number, rng: Rng): Card[] {
  const pictures = pickPictures(pairs, faceCount, rng)
  const cards = pictures.flatMap((picture) => [picture, picture])
  return shuffle(cards, rng).map((picture) => ({
    picture,
    up: false,
    // Ausgeteilt wird ohne Drehung: Sonst blitzt jedes Bild beim Rundenstart kurz auf.
    age: FLIP_SECONDS,
    found: null,
  }))
}

/**
 * Quadratische Karten im Raster. Geprüft werden nur Spaltenzahlen ohne Lücke in der letzten
 * Zeile; gewählt wird die mit den größten Karten.
 */
export function cardLayout(count: number, field: Field): Layout {
  const width = Math.max(0, field.width - 2 * MARGIN)
  const height = Math.max(0, field.height - HUD_HEIGHT - MARGIN)
  if (count <= 0 || width <= 0 || height <= 0) return { cards: [], size: 0 }

  let best = { cols: count, rows: 1, cell: 0 }
  for (let cols = 1; cols <= count; cols += 1) {
    if (count % cols !== 0) continue
    const rows = count / cols
    const cell = Math.min(width / cols, height / rows)
    if (cell > best.cell) best = { cols, rows, cell }
  }

  const { cols, rows, cell } = best
  const size = cell * (1 - GAP)
  const left = MARGIN + (width - cols * cell) / 2
  const top = HUD_HEIGHT + (height - rows * cell) / 2
  const cards = Array.from({ length: count }, (_, index) => ({
    x: left + (index % cols) * cell + (cell - size) / 2,
    y: top + Math.floor(index / cols) * cell + (cell - size) / 2,
    width: size,
    height: size,
  }))
  return { cards, size }
}

export function cardAt(layout: Layout, tap: Point): number | null {
  const index = layout.cards.findIndex(
    (rect) =>
      tap.x >= rect.x &&
      tap.x <= rect.x + rect.width &&
      tap.y >= rect.y &&
      tap.y <= rect.y + rect.height,
  )
  return index === -1 ? null : index
}

export function createGame(faceCount: number, rng: Rng): MemoryState {
  return startRound(1, faceCount, rng)
}

export function step(state: MemoryState, input: StepInput, rng: Rng): MemoryState {
  const { dt, taps, field, faceCount } = input

  if (state.phase === 'celebrating') {
    if (taps.length > 0 && state.phaseTime >= CELEBRATION_LOCK) {
      return startRound(state.round + 1, faceCount, rng)
    }
    return { ...state, phaseTime: state.phaseTime + dt, cards: ageCards(state.cards, dt) }
  }

  let next: MemoryState = { ...state, cards: ageCards(state.cards, dt) }

  if (next.hideIn !== null) {
    const hideIn = next.hideIn - dt
    next = hideIn <= 0 ? coverOpen(next) : { ...next, hideIn }
  }

  const layout = cardLayout(next.cards.length, field)
  for (const tap of taps) {
    const index = cardAt(layout, tap)
    if (index !== null) next = turn(next, index)
  }

  if (next.cards.every((card) => card.found !== null)) {
    return { ...next, phase: 'celebrating', phaseTime: 0 }
  }
  return next
}

/** Ein Tipp auf eine Karte. Ein falsches Paar muss nicht abgewartet werden: Weitertippen deckt es zu. */
function turn(state: MemoryState, index: number): MemoryState {
  const card = state.cards[index]
  if (!card || card.found !== null) return state

  if (state.hideIn !== null) {
    const covered = coverOpen(state)
    return state.open.includes(index) ? covered : turn(covered, index)
  }
  if (card.up) return state

  const cards = replace(state.cards, index, { ...card, up: true, age: 0 })
  const open = [...state.open, index]
  if (open.length < 2) return { ...state, cards, open }

  const [first, second] = open as [number, number]
  const a = cards[first] as Card
  const b = cards[second] as Card
  const tries = state.tries + 1

  if (!samePicture(a.picture, b.picture)) {
    return { ...state, cards, open, hideIn: MISMATCH_SECONDS, tries }
  }

  const found = replace(replace(cards, first, { ...a, found: 0 }), second, { ...b, found: 0 })
  return { ...state, cards: found, open: [], tries }
}

function coverOpen(state: MemoryState): MemoryState {
  let cards = state.cards
  for (const index of state.open) {
    const card = cards[index]
    if (card) cards = replace(cards, index, { ...card, up: false, age: 0 })
  }
  return { ...state, cards, open: [], hideIn: null }
}

function startRound(round: number, faceCount: number, rng: Rng): MemoryState {
  return {
    round,
    phase: 'playing',
    phaseTime: 0,
    cards: deal(pairsFor(round), faceCount, rng),
    open: [],
    hideIn: null,
    tries: 0,
  }
}

function ageCards(cards: readonly Card[], dt: number): Card[] {
  return cards.map((card) => ({
    ...card,
    age: card.age + dt,
    found: card.found === null ? null : card.found + dt,
  }))
}

function replace(cards: readonly Card[], index: number, card: Card): Card[] {
  return cards.map((existing, i) => (i === index ? card : existing))
}
