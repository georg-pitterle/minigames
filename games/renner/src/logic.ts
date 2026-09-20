import { nextFaceIndex } from '@walker/core'

export type Rng = () => number
export type Field = { width: number; height: number }
export type Phase = 'running' | 'over'
export type ObstacleKind = 'stein' | 'strunk'
export type PickupKind = 'stern' | 'herz'

/** Herzen zu Beginn und Obergrenze beim Auffüllen. */
export const MAX_LIVES = 3
/** Feldbreiten pro Sekunde zu Beginn der Runde. */
export const START_SPEED = 0.5
/** Zuwachs in Feldbreiten pro Sekunde, je Sekunde. */
export const SPEED_GAIN = 0.02
export const MAX_SPEED = 1.1
/** Absprung in Feldhöhen pro Sekunde. */
export const JUMP_SPEED = 1.45
/** Feldhöhen pro Sekunde zum Quadrat. */
export const GRAVITY = 4.2
/** Sekunden ohne weiteren Treffer nach einem Treffer. */
export const INVULN_TIME = 1.2
/** Sekunden, in denen die Game-over-Tafel keinen Neustart annimmt. */
export const OVER_LOCK = 0.8
/** Anteil der Läuferbreite, der als Trefferfläche zählt. */
export const HITBOX = 0.7
export const STAR_POINTS = 5

/** Kürzeste Wartezeit bis zum nächsten Hindernis, in Sekunden. */
export const SPAWN_MIN = 0.85
export const SPAWN_SPREAD = 0.75

/** Kürzeste Wartezeit bis zum nächsten Sammelstück, in Sekunden. */
export const PICKUP_MIN = 1.6
export const PICKUP_SPREAD = 2.2
/** Anteil Herzen unter den Sammelstücken — gezogen wird nur, solange Herzen fehlen. */
export const HEART_CHANCE = 1 / 6

export type Obstacle = {
  readonly id: number
  readonly x: number
  readonly width: number
  readonly height: number
  readonly kind: ObstacleKind
}

export type Pickup = {
  readonly id: number
  readonly x: number
  /** Mittelpunkt über dem Boden. */
  readonly y: number
  readonly radius: number
  readonly kind: PickupKind
}

export type Runner = {
  /** Höhe über dem Boden, nie negativ. */
  readonly y: number
  /** Pixel pro Sekunde, positiv heißt nach oben. */
  readonly vy: number
  readonly grounded: boolean
}

export type RunState = {
  readonly phase: Phase
  /** Sekunden seit Beginn der Phase. Treibt Tempo und Laufbewegung. */
  readonly phaseTime: number
  /** Zurückgelegte Strecke in Feldbreiten. */
  readonly progress: number
  readonly stars: number
  readonly lives: number
  /** Restliche Sekunden Unverwundbarkeit. */
  readonly invuln: number
  readonly spawnIn: number
  readonly pickupIn: number
  readonly face: number | null
  readonly runner: Runner
  readonly obstacles: readonly Obstacle[]
  readonly pickups: readonly Pickup[]
  readonly nextId: number
}

export type StepInput = {
  readonly dt: number
  readonly jump: boolean
  readonly field: Field
  readonly faceCount: number
}

export type Metrics = {
  /** Abstand der Bodenlinie vom oberen Rand, in Pixeln. */
  readonly groundY: number
  readonly runnerX: number
  readonly runnerWidth: number
  readonly runnerHeight: number
}

/**
 * Alle Maße aus dem Feld. Größen hängen an der Höhe, Lauflinie und Tempo an der Breite —
 * so bleibt die Figur auf jedem Seitenverhältnis gleich proportioniert.
 */
export function metrics(field: Field): Metrics {
  return {
    groundY: field.height * 0.82,
    runnerX: field.width * 0.18,
    runnerWidth: field.height * 0.11,
    runnerHeight: field.height * 0.16,
  }
}

export function createRun(face: number | null = null): RunState {
  return {
    phase: 'running',
    phaseTime: 0,
    progress: 0,
    stars: 0,
    lives: MAX_LIVES,
    invuln: 0,
    spawnIn: 1.2,
    pickupIn: 2,
    face,
    runner: { y: 0, vy: 0, grounded: true },
    obstacles: [],
    pickups: [],
    nextId: 1,
  }
}

/** Tempo in Feldbreiten pro Sekunde. Steigt linear bis zum Deckel. */
export function speedAt(seconds: number): number {
  return Math.min(MAX_SPEED, START_SPEED + SPEED_GAIN * seconds)
}

/** Ein Punkt je Zehntel Feldbreite, dazu die Sterne — hängt damit nicht an der Fenstergröße. */
export function score(state: RunState): number {
  return Math.floor(state.progress * 10) + state.stars * STAR_POINTS
}

export type Box = { x: number; y: number; width: number; height: number }

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

/** Trefferfläche der Figur, schmaler als die Zeichnung — bewusst zugunsten des Kindes. */
export function runnerBox(runner: Runner, field: Field): Box {
  const m = metrics(field)
  const width = m.runnerWidth * HITBOX
  return { x: m.runnerX - width / 2, y: runner.y, width, height: m.runnerHeight }
}

function obstacleBox(item: Obstacle): Box {
  return { x: item.x, y: 0, width: item.width, height: item.height }
}

/**
 * Steine liegen breit und flach, Strünke stehen schmal und hoch. Beide bleiben unter der
 * Sprunghöhe; die Form ist das, was die beiden Arten auf den ersten Blick unterscheidet.
 */
function spawnObstacle(id: number, field: Field, rng: Rng): Obstacle {
  const kind: ObstacleKind = rng() < 0.5 ? 'stein' : 'strunk'
  const spread = rng()
  const height = field.height * (kind === 'stein' ? 0.06 + spread * 0.03 : 0.1 + spread * 0.06)
  const width = field.height * (kind === 'stein' ? 0.11 + spread * 0.05 : 0.06 + spread * 0.03)
  return { id, x: field.width + width, width, height, kind }
}

function spawnPickup(id: number, lives: number, field: Field, rng: Rng): Pickup {
  const kind: PickupKind = lives < MAX_LIVES && rng() < HEART_CHANCE ? 'herz' : 'stern'
  const y = field.height * (0.12 + rng() * 0.14)
  return { id, x: field.width, y, radius: field.height * 0.045, kind }
}

function pickupBox(item: Pickup): Box {
  return {
    x: item.x - item.radius,
    y: item.y - item.radius,
    width: item.radius * 2,
    height: item.radius * 2,
  }
}

function moveRunner(runner: Runner, jump: boolean, dt: number, field: Field): Runner {
  const lift = jump && runner.grounded ? JUMP_SPEED * field.height : 0
  const vy = (lift !== 0 ? lift : runner.vy) - GRAVITY * field.height * dt
  const y = runner.y + vy * dt

  if (y <= 0) return { y: 0, vy: 0, grounded: true }
  return { y, vy, grounded: false }
}

export function step(state: RunState, input: StepInput, rng: Rng): RunState {
  const { dt, jump, field } = input

  // Auf der Tafel steht alles still; nur die Zeit für die Sperre läuft.
  if (state.phase === 'over') {
    if (jump && state.phaseTime >= OVER_LOCK) {
      return createRun(nextFaceIndex(state.face, input.faceCount, rng))
    }
    return { ...state, phaseTime: state.phaseTime + dt }
  }

  const speed = speedAt(state.phaseTime)
  const shift = speed * field.width * dt

  const obstacles = state.obstacles
    .map((item) => ({ ...item, x: item.x - shift }))
    .filter((item) => item.x + item.width >= 0)

  let nextId = state.nextId
  let spawnIn = state.spawnIn - dt
  if (spawnIn <= 0) {
    obstacles.push(spawnObstacle(nextId, field, rng))
    nextId += 1
    spawnIn = SPAWN_MIN + rng() * SPAWN_SPREAD
  }

  const runner = moveRunner(state.runner, jump, dt, field)
  const invuln = Math.max(0, state.invuln - dt)
  const box = runnerBox(runner, field)
  const hit = invuln === 0 && obstacles.some((item) => overlaps(box, obstacleBox(item)))

  const movedPickups = state.pickups
    .map((item) => ({ ...item, x: item.x - shift }))
    .filter((item) => item.x + item.radius >= 0)

  let pickupIn = state.pickupIn - dt
  if (pickupIn <= 0) {
    movedPickups.push(spawnPickup(nextId, state.lives, field, rng))
    nextId += 1
    pickupIn = PICKUP_MIN + rng() * PICKUP_SPREAD
  }

  const taken = movedPickups.filter((item) => overlaps(box, pickupBox(item)))
  const pickups = movedPickups.filter((item) => !taken.includes(item))
  const stars = state.stars + taken.filter((item) => item.kind === 'stern').length
  const hearts = taken.filter((item) => item.kind === 'herz').length
  const lives = Math.min(MAX_LIVES, (hit ? state.lives - 1 : state.lives) + hearts)
  // Die Fotos laden asynchron; eine Runde beginnt oft noch ohne Gesicht.
  const face = state.face ?? nextFaceIndex(null, input.faceCount, rng)

  return {
    ...state,
    phase: lives === 0 ? 'over' : 'running',
    phaseTime: lives === 0 ? 0 : state.phaseTime + dt,
    progress: state.progress + speed * dt,
    stars,
    lives,
    invuln: hit ? INVULN_TIME : invuln,
    face,
    runner,
    obstacles,
    pickups,
    spawnIn,
    pickupIn,
    nextId,
  }
}
