import type { Point } from '@walker/core'
import { type Ball, moveBall } from './ball'
import {
  clamp,
  type Field,
  type Layout,
  layout,
  type Orientation,
  orientationOf,
  playButton,
} from './layout'

export type Rng = () => number

export type BallMode = 'resting' | 'flying' | 'lost'

export type Phase = 'playing' | 'celebrating'

export type Breaking = { readonly index: number; readonly age: number }

export type BreakoutState = {
  readonly round: number
  /** Steine pro Reihe und pro Spalte. */
  readonly size: number
  /** Reihe für Reihe, true = steht. */
  readonly bricks: readonly boolean[]
  readonly breaking: readonly Breaking[]
  /** Mittelpunkt des Paddles, null bis zum ersten Schritt mit gültigem Feld. */
  readonly paddleX: number | null
  readonly paddleTarget: number | null
  readonly ball: Ball
  readonly ballMode: BallMode
  readonly lostTime: number
  readonly phase: Phase
  /** Sekunden seit Beginn der aktuellen Phase. */
  readonly phaseTime: number
  /** Index in die geladenen Fotos. */
  readonly photo: number | null
  readonly paddleHits: number
}

export type StepInput = {
  readonly dt: number
  readonly taps: readonly Point[]
  readonly left: boolean
  readonly right: boolean
  readonly launch: boolean
  readonly field: Field
  /** Ausrichtung jedes geladenen Fotos; leer, bis Fotos da sind. */
  readonly photos: readonly Orientation[]
}

export const LOST_SECONDS = 3
export const BREAK_SECONDS = 0.3
export const CELEBRATION_LOCK = 1.5

const GRID_START = 4
const GRID_STEP = 2
const GRID_MAX = 8
const SPEED_SHARES: readonly number[] = [0.33, 0.4, 0.47]
const PADDLE_SPEED_SHARE = 1.6
const LAUNCH_MIN_DEGREES = 15
const LAUNCH_MAX_DEGREES = 35
const PLAY_HIT_FACTOR = 1.2
/** C-Dur-Pentatonik von C5 bis E6, tiefster Ton zuerst. */
const PENTATONIC: readonly number[] = [523, 587, 659, 784, 880, 1047, 1175, 1319]

export function gridSize(round: number): number {
  return Math.min(GRID_START + GRID_STEP * (round - 1), GRID_MAX)
}

/** Tempo relativ zur Diagonale, damit Handy und Tablet sich gleich anfühlen. */
export function ballSpeed(field: Field, round: number): number {
  const share = SPEED_SHARES[clamp(round, 1, SPEED_SHARES.length) - 1] ?? 0
  return Math.hypot(field.width, field.height) * share
}

/** Obere Reihen klingen höher. */
export function toneForRow(row: number, rows: number): number {
  return PENTATONIC[clamp(rows - 1 - row, 0, PENTATONIC.length - 1)] ?? 523
}

export function brokenShare(bricks: readonly boolean[]): number {
  if (bricks.length === 0) return 0
  return bricks.filter((standing) => !standing).length / bricks.length
}

/** Passende Ausrichtung bevorzugt, nie zweimal hintereinander dasselbe, solange es Auswahl gibt. */
export function pickPhoto(
  photos: readonly Orientation[],
  want: Orientation,
  last: number | null,
  rng: Rng,
): number | null {
  if (photos.length === 0) return null
  const all = photos.map((_, index) => index)
  const matching = all.filter((index) => photos[index] === want)
  const pool = matching.length > 0 ? matching : all
  const fresh = pool.length > 1 ? pool.filter((index) => index !== last) : pool
  return fresh[Math.min(fresh.length - 1, Math.floor(rng() * fresh.length))] ?? null
}

export function createGame(): BreakoutState {
  return startRound(1, null, null, 0)
}

export function step(state: BreakoutState, input: StepInput, rng: Rng): BreakoutState {
  const { dt, field } = input
  const breaking = ageBreaking(state.breaking, dt)

  if (field.width <= 0 || field.height <= 0) {
    return {
      ...state,
      breaking,
      phaseTime: state.phaseTime + dt,
      lostTime: state.ballMode === 'lost' ? state.lostTime + dt : state.lostTime,
    }
  }

  // 1. Foto nachwählen, falls die Fotos erst während der Runde geladen wurden.
  const photo =
    state.photo === null && input.photos.length > 0
      ? pickPhoto(input.photos, orientationOf(field), null, rng)
      : state.photo

  if (state.phase === 'celebrating') {
    return celebrate({ ...state, photo, breaking }, input, rng)
  }

  // 2. Tipps und Tasten, 3. Paddle bewegen.
  const l = layout(field, state.size)
  const target = nextTarget(state.paddleTarget, input, l, field)
  const paddleX = movePaddle(state.paddleX ?? field.width / 2, target, input, l)
  const base: BreakoutState = {
    ...state,
    photo,
    breaking,
    paddleX,
    paddleTarget: target === paddleX ? null : target,
    phaseTime: state.phaseTime + dt,
  }

  // 4. Ball.
  if (state.ballMode === 'resting') {
    if (input.launch || input.taps.length > 0) {
      return { ...base, ball: launch(paddleX, l, field, state.round, rng), ballMode: 'flying' }
    }
    return { ...base, ball: restOnPaddle(paddleX, l) }
  }

  if (state.ballMode === 'lost') {
    const lostTime = state.lostTime + dt
    if (lostTime < LOST_SECONDS) return { ...base, lostTime }
    return { ...base, ball: restOnPaddle(paddleX, l), ballMode: 'resting', lostTime: 0 }
  }

  const moved = moveBall(state.ball, state.bricks, state.size, l, field, paddleX, dt)
  const after: BreakoutState = {
    ...base,
    ball: moved.ball,
    bricks: moved.bricks,
    breaking: [...breaking, ...moved.broken.map((index) => ({ index, age: 0 }))],
    paddleHits: state.paddleHits + moved.paddleHits,
  }

  // 5. Phase fortschreiben.
  if (!moved.bricks.includes(true)) return { ...after, phase: 'celebrating', phaseTime: 0 }
  if (moved.lost) return { ...after, ballMode: 'lost', lostTime: 0 }
  return after
}

function startRound(
  round: number,
  paddleX: number | null,
  photo: number | null,
  paddleHits: number,
): BreakoutState {
  const size = gridSize(round)
  return {
    round,
    size,
    bricks: Array.from({ length: size * size }, () => true),
    breaking: [],
    paddleX,
    paddleTarget: null,
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    ballMode: 'resting',
    lostTime: 0,
    phase: 'playing',
    phaseTime: 0,
    photo,
    paddleHits,
  }
}

/** Zwischenbildschirm: Nach der Sperrzeit wirken nur ▶ und die Start-Taste. */
function celebrate(state: BreakoutState, input: StepInput, rng: Rng): BreakoutState {
  if (state.phaseTime >= CELEBRATION_LOCK && pressesPlay(input)) {
    const photo = pickPhoto(input.photos, orientationOf(input.field), state.photo, rng)
    return startRound(state.round + 1, state.paddleX, photo, state.paddleHits)
  }
  return { ...state, phaseTime: state.phaseTime + input.dt }
}

function pressesPlay(input: StepInput): boolean {
  if (input.launch) return true
  const button = playButton(input.field)
  const reach = button.radius * PLAY_HIT_FACTOR
  return input.taps.some((tap) => (tap.x - button.x) ** 2 + (tap.y - button.y) ** 2 <= reach ** 2)
}

function ageBreaking(breaking: readonly Breaking[], dt: number): readonly Breaking[] {
  return breaking
    .map((piece) => ({ ...piece, age: piece.age + dt }))
    .filter((piece) => piece.age < BREAK_SECONDS)
}

function clampPaddle(x: number, l: Layout, field: Field): number {
  const half = l.paddleWidth / 2
  return clamp(x, half, Math.max(half, field.width - half))
}

/** Tasten löschen das Tipp-Ziel; sonst setzt der letzte Tipp des Schritts ein neues. */
function nextTarget(
  current: number | null,
  input: StepInput,
  l: Layout,
  field: Field,
): number | null {
  if (input.left !== input.right) return null
  const tap = input.taps.at(-1)
  return tap === undefined ? current : clampPaddle(tap.x, l, field)
}

function movePaddle(from: number, target: number | null, input: StepInput, l: Layout): number {
  const { field, dt } = input
  const start = clampPaddle(from, l, field)
  const reach = PADDLE_SPEED_SHARE * field.width * dt
  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0)
  if (direction !== 0) return clampPaddle(start + direction * reach, l, field)
  if (target === null) return start
  if (Math.abs(target - start) <= reach) return target
  return start + Math.sign(target - start) * reach
}

function restOnPaddle(paddleX: number, l: Layout): Ball {
  return { x: paddleX, y: l.paddleY - l.paddleHeight / 2 - l.ballRadius, vx: 0, vy: 0 }
}

function launch(paddleX: number, l: Layout, field: Field, round: number, rng: Rng): Ball {
  const degrees = LAUNCH_MIN_DEGREES + rng() * (LAUNCH_MAX_DEGREES - LAUNCH_MIN_DEGREES)
  const angle = ((rng() < 0.5 ? -1 : 1) * degrees * Math.PI) / 180
  const speed = ballSpeed(field, round)
  return {
    ...restOnPaddle(paddleX, l),
    vx: speed * Math.sin(angle),
    vy: -speed * Math.cos(angle),
  }
}
