import { Box, Circle, Edge, World as PlanckWorld, Vec2 } from 'planck'
import { COLS, cellKey, isSolved, type Level, type Piece, ROWS } from './levels'

export type Snapshot = {
  readonly marble: { readonly x: number; readonly y: number; readonly angle: number } | null
  /** Indizes in `level.targets`, die in dieser Welt bereits getroffen wurden. */
  readonly hits: readonly number[]
  /** Zellschlüssel (`cellKey`) aller Teile, fest oder gelegt, die die Murmel berührt hat. */
  readonly touched: readonly string[]
  /** Aufprallgeschwindigkeiten der Murmel in diesem Schritt. */
  readonly impacts: readonly number[]
  /** Sekunden unter 0,05 m/s. */
  readonly restingFor: number
  /** unten aus dem Raster gefallen. */
  readonly escaped: boolean
  /** Winkel der Drehteller in Baureihenfolge — für die Zeichnung. */
  readonly spinners: readonly number[]
}

// Undurchsichtig nach außen: kein planck-Typ verlässt dieses Modul.
export type World = { readonly brand: unique symbol }

/** Radius der Murmel in Zelleinheiten. */
export const MARBLE_RADIUS = 0.18
/** Drehgeschwindigkeit des Drehtellers. */
export const SPIN_RATE = 1.2
const GRAVITY = 12
const REST_SPEED = 0.05
const TARGET_RADIUS = 0.35

/**
 * Winkel eines Drehtellers, rein aus Lage und verstrichener Zeit — dieselbe Formel, die die
 * kinematische Welt fährt. Lage 0 und 2 drehen im Uhrzeigersinn, Lage 1 und 3 dagegen.
 */
export function spinnerAngle(turn: number, elapsed: number): number {
  const start = (turn * Math.PI) / 4
  const direction = turn % 2 === 0 ? 1 : -1
  return start + direction * SPIN_RATE * elapsed
}

type Body = ReturnType<PlanckWorld['createBody']>

type Impl = {
  readonly world: PlanckWorld
  marble: Body | null
  readonly hits: number[]
  readonly hitSet: Set<number>
  readonly touched: Set<string>
  impacts: number[]
  restingFor: number
  escaped: boolean
  readonly spinners: Body[]
  marbleMass: number
}

const center = (cell: { col: number; row: number }) => Vec2(cell.col + 0.5, cell.row + 0.5)

const impls = new WeakMap<World, Impl>()

export function buildWorld(level: Level, pieces: readonly Piece[]): World {
  const world = new PlanckWorld(Vec2(0, GRAVITY))

  // Feste Reihenfolge: erst Wände, dann level.fixed, dann pieces nach Zeile und Spalte, zuletzt
  // die Murmel. Gleicher Bauplan ergibt damit denselben Lauf.
  const walls = world.createBody()
  walls.createFixture(new Edge(Vec2(0, 0), Vec2(0, ROWS)), { friction: 0.3 })
  walls.createFixture(new Edge(Vec2(COLS, 0), Vec2(COLS, ROWS)), { friction: 0.3 })
  walls.createFixture(new Edge(Vec2(0, 0), Vec2(COLS, 0)), { friction: 0.3 })

  const spinners: Body[] = []
  const ordered = [
    ...level.fixed,
    ...[...pieces].sort((a, b) => a.cell.row - b.cell.row || a.cell.col - b.cell.col),
  ]
  for (const piece of ordered) addPiece(world, piece, spinners)

  level.targets.forEach((cell, index) => {
    const sensor = world.createBody({ position: center(cell) })
    sensor.createFixture(new Circle(TARGET_RADIUS), { isSensor: true, userData: index })
  })

  const marble = world.createDynamicBody({ position: center(level.start), bullet: true })
  marble.createFixture(new Circle(MARBLE_RADIUS), {
    density: 1,
    friction: 0.2,
    restitution: 0.2,
    userData: 'marble',
  })

  const impl: Impl = {
    world,
    marble,
    hits: [],
    hitSet: new Set(),
    touched: new Set(),
    impacts: [],
    restingFor: 0,
    escaped: false,
    spinners,
    marbleMass: marble.getMass(),
  }

  world.on('begin-contact', (contact) => {
    const a = contact.getFixtureA()
    const b = contact.getFixtureB()
    const marbleFixture = a.getUserData() === 'marble' ? a : b.getUserData() === 'marble' ? b : null
    if (!marbleFixture) return
    const other = marbleFixture === a ? b : a
    // Teile tragen ihren Zellschlüssel als userData, Ziel-Sensoren ihren Index.
    const data = other.getUserData()
    if (!other.isSensor()) {
      if (typeof data === 'string') impl.touched.add(data)
      return
    }
    if (typeof data === 'number' && !impl.hitSet.has(data)) {
      impl.hitSet.add(data)
      impl.hits.push(data)
    }
  })

  world.on('post-solve', (contact, impulse) => {
    if (!impl.marble) return
    const a = contact.getFixtureA().getBody()
    const b = contact.getFixtureB().getBody()
    if (a !== impl.marble && b !== impl.marble) return
    const peak = Math.max(0, ...impulse.normalImpulses)
    if (peak > 0) impl.impacts.push(peak / impl.marbleMass)
  })

  const brand = {} as World
  impls.set(brand, impl)
  return brand
}

function addPiece(world: PlanckWorld, piece: Piece, spinners: Body[]): void {
  const pos = center(piece.cell)
  const { kind, turn } = piece
  const userData = cellKey(piece.cell)

  if (kind === 'drehteller') {
    const start = (turn * Math.PI) / 4
    const direction = turn % 2 === 0 ? 1 : -1
    const body = world.createKinematicBody({ position: pos, angle: start })
    body.setAngularVelocity(direction * SPIN_RATE)
    body.createFixture(new Box(0.6, 0.06), { friction: 0.3, restitution: 0.1, userData })
    body.createFixture(new Box(0.6, 0.06, Vec2(0, 0), Math.PI / 2), {
      friction: 0.3,
      restitution: 0.1,
      userData,
    })
    spinners.push(body)
    return
  }

  const body = world.createBody({ position: pos })

  if (kind === 'rampe') {
    const angle = Math.PI / 4 + turn * (Math.PI / 2)
    // Zur Ecke versetzt, damit die vier Lagen vier verschiedene Schrägen sind und eine Murmel,
    // die mittig fällt, auf den Hang statt auf den Scheitel trifft und abgelenkt wird.
    const offsets = [Vec2(-0.22, -0.22), Vec2(0.22, -0.22), Vec2(0.22, 0.22), Vec2(-0.22, 0.22)]
    body.createFixture(new Box(0.65, 0.06, offsets[turn], angle), {
      friction: 0.3,
      restitution: 0.05,
      userData,
    })
    return
  }

  if (kind === 'brett' || kind === 'trampolin') {
    const angle = (turn % 2) * (Math.PI / 2)
    const restitution = kind === 'trampolin' ? 0.85 : 0.05
    const friction = kind === 'trampolin' ? 0.1 : 0.3
    body.createFixture(new Box(0.5, 0.06, Vec2(0, 0), angle), { friction, restitution, userData })
    return
  }

  // umlenker: V aus zwei Balken, Öffnung 0,5 breit. Lage dreht die ganze Form um 90°.
  const phi = turn * (Math.PI / 2)
  const rot = (x: number, y: number) => ({
    x: x * Math.cos(phi) - y * Math.sin(phi),
    y: x * Math.sin(phi) + y * Math.cos(phi),
  })
  const beams: readonly [{ x: number; y: number }, { x: number; y: number }][] = [
    [rot(-0.5, -0.45), rot(-0.25, 0.35)],
    [rot(0.5, -0.45), rot(0.25, 0.35)],
  ]
  for (const [p, q] of beams) {
    const dx = q.x - p.x
    const dy = q.y - p.y
    const half = Math.hypot(dx, dy) / 2
    const mid = Vec2((p.x + q.x) / 2, (p.y + q.y) / 2)
    body.createFixture(new Box(half, 0.05, mid, Math.atan2(dy, dx)), {
      friction: 0.3,
      restitution: 0.05,
      userData,
    })
  }
}

export function stepWorld(world: World, dt: number): Snapshot {
  const impl = impls.get(world)
  if (!impl) throw new Error('stepWorld: unbekannte Welt (schon disposeWorld?)')

  impl.impacts = []
  impl.world.step(dt, 8, 3)

  const marble = impl.marble
  if (marble) {
    const v = marble.getLinearVelocity()
    const speed = Math.hypot(v.x, v.y)
    impl.restingFor = speed < REST_SPEED ? impl.restingFor + dt : 0

    const p = marble.getPosition()
    if (p.y > ROWS + MARBLE_RADIUS) {
      impl.world.destroyBody(marble)
      impl.marble = null
      impl.escaped = true
    }
  }

  const now = impl.marble
  return {
    marble: now ? { x: now.getPosition().x, y: now.getPosition().y, angle: now.getAngle() } : null,
    hits: [...impl.hits],
    touched: [...impl.touched],
    impacts: [...impl.impacts],
    restingFor: impl.restingFor,
    escaped: impl.escaped,
    spinners: impl.spinners.map((body) => body.getAngle()),
  }
}

export function disposeWorld(world: World): void {
  impls.delete(world)
}

export type TraceLimits = {
  /** Längste Laufzeit in Sekunden. */
  readonly seconds: number
  /** Ruht die Murmel so lange, endet die Spur. */
  readonly rest: number
}

/**
 * Die Bahn, die die Murmel mit diesem Bauplan nehmen wird: ein Punkt je `every` Schritte in
 * Zelleinheiten. Endet wie ein echter Lauf — unten hinaus, in Ruhe, nach `limits.seconds` oder
 * sobald das Level gelöst ist (`isSolved`). Die Welt ist deterministisch, die Spur gleicht dem Lauf.
 */
export function tracePath(
  level: Level,
  pieces: readonly Piece[],
  step: number,
  limits: TraceLimits,
  every = 3,
): { x: number; y: number }[] {
  const world = buildWorld(level, pieces)
  const points: { x: number; y: number }[] = []
  const steps = Math.ceil(limits.seconds / step)
  for (let i = 0; i < steps; i += 1) {
    const snap = stepWorld(world, step)
    if (snap.marble && i % every === 0) points.push({ x: snap.marble.x, y: snap.marble.y })
    const solved = isSolved(level, pieces, snap.hits, snap.touched)
    if (snap.escaped || snap.restingFor >= limits.rest || solved) {
      if (snap.marble) points.push({ x: snap.marble.x, y: snap.marble.y })
      break
    }
  }
  disposeWorld(world)
  return points
}
