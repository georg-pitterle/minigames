import type { Point } from '@walker/core'
import type { CatchKind } from './catches'
import type { Rect } from './layout'

/** Frei schwimmender Fang. `x` und `y` sind Anteile des Beckens, 0 bis 1. */
export type Swimmer = { kind: CatchKind; x: number; y: number; dir: 1 | -1 }

export const inPool = (pool: Rect, p: Point): Point => ({
  x: pool.x + pool.width * p.x,
  y: pool.y + pool.height * p.y,
})

const share = (value: number, size: number): number =>
  size <= 0 ? 0 : Math.min(1, Math.max(0, value / size))

/** Nächste Stelle im Becken zu einem Punkt auf dem Bildschirm. */
export const toPool = (pool: Rect, point: Point): Point => ({
  x: share(point.x - pool.x, pool.width),
  y: share(point.y - pool.y, pool.height),
})

/** Abstand in Pixeln zwischen zwei Stellen im Becken. */
export const distance = (pool: Rect, a: Point, b: Point): number =>
  Math.hypot((a.x - b.x) * pool.width, (a.y - b.y) * pool.height)

/** Längere Beckenseite: Tempo daran gemessen dauert der Weg auf jedem Gerät etwa gleich lang. */
export const span = (pool: Rect): number => Math.max(pool.width, pool.height)

/** Schritt auf ein Ziel zu, höchstens `reach` Pixel und nie darüber hinaus. */
export function approach(pool: Rect, from: Point, to: Point, reach: number): Point {
  const gap = distance(pool, from, to)
  if (gap <= reach || gap === 0) return { x: to.x, y: to.y }
  const t = reach / gap
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

export function follow<T extends Swimmer>(pool: Rect, fish: T, to: Point, reach: number): T {
  const next = approach(pool, fish, to, reach)
  // Kleine Bewegungen drehen den Fisch nicht um, sonst zappelt er am Ziel hin und her.
  const turn = Math.abs(to.x - fish.x) * pool.width > 6
  const dir = turn ? (to.x > fish.x ? 1 : -1) : fish.dir
  return { ...fish, ...next, dir }
}

/** Zieht gemächlich seine Bahn und kehrt am Rand um. `reach` ist der Weg in Pixeln. */
export function cruise<T extends Swimmer>(pool: Rect, fish: T, reach: number): T {
  if (pool.width <= 0) return fish
  const x = Math.min(1.2, Math.max(-0.2, fish.x + (fish.dir * reach) / pool.width))
  const dir = x < 0 ? 1 : x > 1 ? -1 : fish.dir
  return { ...fish, x, dir }
}

/** Neuer Fisch, der von einer Seite hereinschwimmt. */
export function newcomer(kind: CatchKind, rng: () => number): Swimmer {
  const left = rng() < 0.5
  return { kind, x: left ? -0.2 : 1.2, y: 0.15 + rng() * 0.75, dir: left ? 1 : -1 }
}
