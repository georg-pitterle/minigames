import { nextFaceIndex, type Point } from '@walker/core'

export type Rng = () => number

export type Field = { width: number; height: number }

export type PeekPhase = 'rising' | 'showing' | 'hiding' | 'found'

export type Peek = {
  /** Index des Verstecks, in dem das Gesicht hervorschaut. */
  readonly spot: number
  /** Index in die geladenen Gesichter, null ohne Gesicht. */
  readonly face: number | null
  readonly phase: PeekPhase
  /** Sekunden seit Beginn der aktuellen Phase. */
  readonly time: number
  /** Wie lange das Gesicht ganz oben bleibt. */
  readonly hold: number
}

export type Wiggle = { readonly spot: number; readonly age: number }

export type GuckState = {
  readonly found: number
  readonly peek: Peek | null
  readonly waitIn: number
  readonly lastSpot: number | null
  readonly lastFace: number | null
  readonly wiggles: readonly Wiggle[]
}

export type StepInput = {
  dt: number
  taps: readonly Point[]
  field: Field
  faceCount: number
}

export type Layout = { centers: Point[]; size: number }

export const SPOT_COUNT = 6
export const RISE_SECONDS = 0.35
export const HIDE_SECONDS = 0.35
export const FOUND_SECONDS = 0.9
export const WIGGLE_SECONDS = 0.4

// Maße relativ zur Buschgröße. Ganz oben sitzt das Gesicht 1,25 Größen über dem Busch-Mittelpunkt:
// Nur das Kinn bleibt hinter dem Busch, das Gesicht ist gut zu erkennen.
export const PEEK_RISE = 1.25
export const FACE_RADIUS = 0.55
const HIT_OFFSET = 0.6
const HIT_REACH = 1.3

const HUD_HEIGHT = 60
const FIRST_WAIT = 0.8
const AFTER_FOUND_WAIT = 0.5
const WAIT_MIN = 0.6
const WAIT_MAX = 1.2
const HOLD_MIN = 1.6
const HOLD_MAX = 2.4

/**
 * Sechs Verstecke im Raster: hochkant zwei Spalten, quer drei. Jedes sitzt im unteren Teil
 * seiner Zelle, damit über dem Busch Platz für das hervorschauende Gesicht bleibt.
 */
export function spotLayout(field: Field): Layout {
  const cols = field.width > field.height ? 3 : 2
  const rows = SPOT_COUNT / cols
  const cellWidth = field.width / cols
  const cellHeight = Math.max(0, field.height - HUD_HEIGHT) / rows
  const size = Math.max(0, Math.min(cellWidth, cellHeight) * 0.38)
  const centers = Array.from({ length: SPOT_COUNT }, (_, index) => ({
    x: ((index % cols) + 0.5) * cellWidth,
    y: HUD_HEIGHT + (Math.floor(index / cols) + 0.74) * cellHeight,
  }))
  return { centers, size }
}

/** Trefferfläche: ein Kreis, der Busch und hervorschauendes Gesicht zusammen abdeckt. */
export function spotAt(layout: Layout, tap: Point): number | null {
  if (layout.size <= 0) return null
  const reach = layout.size * HIT_REACH
  let best: number | null = null
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < layout.centers.length; index += 1) {
    const center = layout.centers[index]
    if (!center) continue
    const distance = Math.hypot(tap.x - center.x, tap.y - (center.y - layout.size * HIT_OFFSET))
    if (distance <= reach && distance < bestDistance) {
      best = index
      bestDistance = distance
    }
  }
  return best
}

/** Wie weit das Gesicht hervorschaut: 0 ganz versteckt, 1 ganz oben. */
export function peekHeight(peek: Peek | null): number {
  if (!peek) return 0
  switch (peek.phase) {
    case 'rising':
      return Math.min(peek.time / RISE_SECONDS, 1)
    case 'hiding':
      return Math.max(1 - peek.time / HIDE_SECONDS, 0)
    default:
      return 1
  }
}

export function createGame(): GuckState {
  return {
    found: 0,
    peek: null,
    waitIn: FIRST_WAIT,
    lastSpot: null,
    lastFace: null,
    wiggles: [],
  }
}

export function step(state: GuckState, input: StepInput, rng: Rng): GuckState {
  const { dt, taps, field, faceCount } = input
  const layout = spotLayout(field)

  let found = state.found
  let peek = state.peek
  let wiggles: Wiggle[] = state.wiggles
    .map((wiggle) => ({ ...wiggle, age: wiggle.age + dt }))
    .filter((wiggle) => wiggle.age < WIGGLE_SECONDS)

  // Tipp aufs Gesicht findet es, auch beim Aufsteigen und Abtauchen. Tipp auf ein leeres
  // Versteck lässt den Busch wackeln — kein Fehler, nur eine Antwort.
  for (const tap of taps) {
    const spot = spotAt(layout, tap)
    if (spot === null) continue
    if (peek && peek.spot === spot) {
      if (peek.phase !== 'found') {
        peek = { ...peek, phase: 'found', time: 0 }
        found += 1
      }
      continue
    }
    wiggles = [...wiggles.filter((wiggle) => wiggle.spot !== spot), { spot, age: 0 }]
  }

  if (peek) {
    const next = advance(peek, dt)
    if (next) return { ...state, found, peek: next, wiggles }
    const waitIn =
      peek.phase === 'found' ? AFTER_FOUND_WAIT : WAIT_MIN + rng() * (WAIT_MAX - WAIT_MIN)
    return { ...state, found, peek: null, waitIn, wiggles }
  }

  const waitIn = state.waitIn - dt
  if (waitIn > 0 || layout.size <= 0) return { ...state, found, waitIn, wiggles }

  // Dieselbe Regel wie bei den Gesichtern: nie zweimal hintereinander dasselbe Versteck.
  const spot = nextFaceIndex(state.lastSpot, SPOT_COUNT, rng) ?? 0
  const face = nextFaceIndex(state.lastFace, faceCount, rng)
  return {
    found,
    peek: { spot, face, phase: 'rising', time: 0, hold: HOLD_MIN + rng() * (HOLD_MAX - HOLD_MIN) },
    waitIn: 0,
    lastSpot: spot,
    lastFace: face ?? state.lastFace,
    wiggles,
  }
}

function advance(peek: Peek, dt: number): Peek | null {
  const time = peek.time + dt
  switch (peek.phase) {
    case 'rising':
      return time >= RISE_SECONDS ? { ...peek, phase: 'showing', time: 0 } : { ...peek, time }
    case 'showing':
      return time >= peek.hold ? { ...peek, phase: 'hiding', time: 0 } : { ...peek, time }
    case 'hiding':
      return time >= HIDE_SECONDS ? null : { ...peek, time }
    case 'found':
      return time >= FOUND_SECONDS ? null : { ...peek, time }
  }
}
