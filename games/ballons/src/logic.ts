import { nextFaceIndex, type Point } from '@walker/core'

export type Rng = () => number

export type Field = { width: number; height: number }

export type Balloon = {
  readonly id: number
  readonly x: number
  readonly y: number
  /** Pixel pro Sekunde, negativ heißt nach oben. */
  readonly vy: number
  readonly radius: number
  /** Index in die Farbpalette. */
  readonly color: number
  /** Index in die geladenen Gesichter, null ohne Gesicht. */
  readonly face: number | null
  readonly swayPhase: number
}

export type Pop = {
  readonly x: number
  readonly y: number
  readonly radius: number
  readonly color: number
  readonly age: number
}

export type Confetti = {
  readonly x: number
  readonly y: number
  readonly vx: number
  readonly vy: number
  readonly color: number
  readonly spin: number
}

export type Phase = 'playing' | 'celebrating'

export type BalloonsState = {
  readonly round: number
  readonly goal: number
  readonly popped: number
  readonly balloons: readonly Balloon[]
  readonly pops: readonly Pop[]
  readonly confetti: readonly Confetti[]
  readonly phase: Phase
  /** Sekunden seit Beginn der aktuellen Phase. */
  readonly phaseTime: number
  readonly spawnIn: number
  readonly lastFace: number | null
  readonly nextId: number
}

export type StepInput = {
  dt: number
  taps: readonly Point[]
  field: Field
  faceCount: number
}

export const COLOR_COUNT = 5
export const HIT_FACTOR = 1.2
export const POP_SECONDS = 0.3
export const CELEBRATION_LOCK = 1.5

const FIRST_GOAL = 5
const GOAL_STEP = 2
const FIRST_SPAWN_DELAY = 0.5
const SPAWN_GAP_MIN = 0.6
const SPAWN_GAP_MAX = 1.4
const ALIVE_BASE = 2
const ALIVE_CAP = 6
const CROSS_SECONDS_MIN = 6
const CROSS_SECONDS_MAX = 12
const SPEED_STEP = 0.1
const SPEED_CAP_ROUND = 6
const RADIUS_SHARE = 0.11
const RADIUS_MIN = 36
const CONFETTI_COUNT = 80

export function goalFor(round: number): number {
  return FIRST_GOAL + GOAL_STEP * (round - 1)
}

export function maxAlive(round: number): number {
  return Math.min(ALIVE_BASE + round, ALIVE_CAP)
}

export function speedFactor(round: number): number {
  return 1 + SPEED_STEP * (Math.min(round, SPEED_CAP_ROUND) - 1)
}

export function balloonRadius(field: Field): number {
  return Math.max(RADIUS_MIN, RADIUS_SHARE * Math.min(field.width, field.height))
}

/** Großzügige Trefferfläche: Kreis mit dem 1,2-fachen Radius, für kleine, ungenaue Finger. */
export function isHit(balloon: Balloon, tap: Point): boolean {
  const reach = balloon.radius * HIT_FACTOR
  return (tap.x - balloon.x) ** 2 + (tap.y - balloon.y) ** 2 <= reach ** 2
}

export function createGame(): BalloonsState {
  return startRound(1, [], null, 1)
}

export function step(state: BalloonsState, input: StepInput, rng: Rng): BalloonsState {
  const { dt, taps, field, faceCount } = input

  if (state.phase === 'celebrating') {
    if (taps.length > 0 && state.phaseTime >= CELEBRATION_LOCK) {
      return startRound(state.round + 1, agePops(state.pops, dt), state.lastFace, state.nextId)
    }
    return {
      ...state,
      phaseTime: state.phaseTime + dt,
      pops: agePops(state.pops, dt),
      confetti: fallConfetti(state.confetti, dt, field),
    }
  }

  // 1. Tipps auswerten. Ein Ballon unter mehreren Fingern zählt einmal.
  const hit = state.balloons.filter((balloon) => taps.some((tap) => isHit(balloon, tap)))
  const survivors = state.balloons.filter((balloon) => !hit.includes(balloon))
  const popped = state.popped + hit.length
  const pops = [
    ...state.pops,
    ...hit.map((b) => ({ x: b.x, y: b.y, radius: b.radius, color: b.color, age: 0 })),
  ]

  if (popped >= state.goal) {
    // Spawnen hält geplatzt + sichtbar ≤ Ziel; beim Ziel ist also kein Ballon mehr übrig.
    return {
      ...state,
      popped,
      balloons: [],
      pops: agePops(pops, dt),
      confetti: makeConfetti(field, rng),
      phase: 'celebrating',
      phaseTime: 0,
    }
  }

  // 2. Bewegen und Ausgeflogene entfernen.
  const moved = survivors
    .map((balloon) => ({ ...balloon, y: balloon.y + balloon.vy * dt }))
    .filter((balloon) => !hasLeft(balloon, field))

  // 3. Spawnen.
  const spawnIn = state.spawnIn - dt
  const canSpawn =
    field.width > 0 &&
    field.height > 0 &&
    spawnIn <= 0 &&
    moved.length < maxAlive(state.round) &&
    popped + moved.length < state.goal

  // 4. Effekte altern lassen.
  const aged = agePops(pops, dt)

  if (!canSpawn) {
    return { ...state, popped, balloons: moved, pops: aged, spawnIn }
  }

  const spawned = spawnBalloon(state, field, faceCount, rng)
  return {
    ...state,
    popped,
    balloons: [...moved, spawned],
    pops: aged,
    spawnIn: SPAWN_GAP_MIN + rng() * (SPAWN_GAP_MAX - SPAWN_GAP_MIN),
    lastFace: spawned.face ?? state.lastFace,
    nextId: state.nextId + 1,
  }
}

function startRound(
  round: number,
  pops: readonly Pop[],
  lastFace: number | null,
  nextId: number,
): BalloonsState {
  return {
    round,
    goal: goalFor(round),
    popped: 0,
    balloons: [],
    pops,
    confetti: [],
    phase: 'playing',
    phaseTime: 0,
    spawnIn: FIRST_SPAWN_DELAY,
    lastFace,
    nextId,
  }
}

function pick(rng: Rng, count: number): number {
  return Math.min(count - 1, Math.floor(rng() * count))
}

/** Der Ballon ist samt Schnur weg, sobald sein Mittelpunkt zwei Radien jenseits des Randes liegt. */
function hasLeft(balloon: Balloon, field: Field): boolean {
  return balloon.vy < 0
    ? balloon.y < -2 * balloon.radius
    : balloon.y > field.height + 2 * balloon.radius
}

function spawnBalloon(state: BalloonsState, field: Field, faceCount: number, rng: Rng): Balloon {
  const radius = balloonRadius(field)
  const upward = rng() < 0.5
  const along = rng()
  const span = field.width - 2 * radius
  const seconds =
    (CROSS_SECONDS_MIN + rng() * (CROSS_SECONDS_MAX - CROSS_SECONDS_MIN)) / speedFactor(state.round)
  const speed = field.height / seconds

  return {
    id: state.nextId,
    x: span > 0 ? radius + along * span : field.width / 2,
    y: upward ? field.height + radius : -radius,
    vy: upward ? -speed : speed,
    radius,
    color: pick(rng, COLOR_COUNT),
    face: nextFaceIndex(state.lastFace, faceCount, rng),
    swayPhase: rng() * Math.PI * 2,
  }
}

function agePops(pops: readonly Pop[], dt: number): Pop[] {
  return pops.map((pop) => ({ ...pop, age: pop.age + dt })).filter((pop) => pop.age < POP_SECONDS)
}

function makeConfetti(field: Field, rng: Rng): Confetti[] {
  return Array.from({ length: CONFETTI_COUNT }, () => ({
    x: rng() * field.width,
    y: -10 - rng() * field.height * 0.5,
    vx: (rng() - 0.5) * 60,
    vy: 90 + rng() * 120,
    color: pick(rng, COLOR_COUNT),
    spin: (rng() - 0.5) * 10,
  }))
}

function fallConfetti(confetti: readonly Confetti[], dt: number, field: Field): Confetti[] {
  return confetti
    .map((piece) => ({ ...piece, x: piece.x + piece.vx * dt, y: piece.y + piece.vy * dt }))
    .filter((piece) => piece.y < field.height + 20)
}
