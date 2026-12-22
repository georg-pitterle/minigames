import type { Point } from '@walker/core'
import { type CatchKind, NIGHT_FISH, pickCatch } from './catches'
import { baitAt, catchRadius, isEmpty, type Layout } from './layout'
import {
  approach,
  cruise,
  distance,
  follow,
  inPool,
  newcomer,
  type Swimmer,
  span,
  toPool,
} from './swimmers'

/** Köder in der Reihenfolge ihrer Knöpfe. */
export const BAITS = ['donut', 'kaese', 'socke'] as const
export type Bait = (typeof BAITS)[number]

/** `wish` ist der einzige Köder, den dieser Fisch mag; `seen`, ob das Licht ihn schon verraten hat. */
export type NightFish = Swimmer & { wish: Bait; seen: boolean }

/**
 * Abend: Die Laterne zeigt, welchen Köder ein Fisch will. Mit dem richtigen kommt er und knabbert,
 * erst dann lässt er sich fangen. Jeder Fang braucht einen neuen Köder.
 */
export type AbendState = {
  phase: 'locken' | 'fang'
  time: number
  duration: number
  /** `null`, solange die Laterne noch nicht im Wasser war. */
  lamp: Point | null
  target: Point
  bait: Bait | null
  fish: readonly NightFish[]
  /** Fisch, der zum Köder schwimmt oder schon daran knabbert. */
  suitor: number | null
  /** Fisch, der knabbert und sich fangen lässt. */
  biter: number | null
  /** Sekunden, die schon geknabbert wird. */
  nibbled: number
  caught: number
  kind: CatchKind
  catches: number
  /** Restzeit, in der die Laterne nach einem Tipp schaukelt. */
  sway: number
  idle: number
}

export const SWAY_TIME = 0.5
/** So lange knabbert ein Fisch, dann ist der Köder weg. */
export const EAT_TIME = 6
const SCOOP_TIME = 1.1
/** Tempo in Beckenlängen pro Sekunde. */
const LAMP_SPEED = 1.1
const LURED_SPEED = 0.2
const CRUISE_SPEED = 0.05

export function startAbend(): AbendState {
  return {
    phase: 'locken',
    time: 0,
    duration: Number.POSITIVE_INFINITY,
    lamp: null,
    target: { x: 0.5, y: 0.4 },
    bait: null,
    fish: [
      { kind: 'glueh', x: 0.7, y: 0.14, dir: -1, wish: 'donut', seen: false },
      { kind: 'leucht', x: 0.3, y: 0.52, dir: 1, wish: 'socke', seen: false },
      { kind: 'leucht', x: 0.75, y: 0.92, dir: -1, wish: 'kaese', seen: false },
    ],
    suitor: null,
    biter: null,
    nibbled: 0,
    caught: 0,
    kind: 'leucht',
    catches: 0,
    sway: 0,
    idle: 0,
  }
}

export function lightRadius(l: Layout): number {
  return Math.max(66, 78 * l.scale)
}

export function isLit(l: Layout, lamp: Point | null, fish: Point): boolean {
  return lamp !== null && distance(l.bay, lamp, fish) <= lightRadius(l)
}

export function tapAbend(state: AbendState, point: Point, l: Layout): AbendState {
  if (isEmpty(l.field)) return state
  const touched = { ...state, idle: 0 }
  if (state.phase === 'fang') return touched

  const button = baitAt(l, point)
  const bait = button === null ? undefined : BAITS[button]
  if (bait) return bait === state.bait ? touched : { ...touched, bait, nibbled: 0 }

  const biter = state.biter === null ? undefined : state.fish[state.biter]
  if (biter && state.biter !== null) {
    const at = inPool(l.bay, biter)
    if (Math.hypot(at.x - point.x, at.y - point.y) <= catchRadius(l)) {
      return {
        ...touched,
        phase: 'fang',
        time: 0,
        duration: SCOOP_TIME,
        bait: null,
        suitor: null,
        biter: null,
        nibbled: 0,
        caught: state.biter,
        kind: biter.kind,
        catches: state.catches + 1,
      }
    }
  }

  // Kommt gerade ein Fisch, bleibt die Laterne stehen: Sonst flöhe der Köder vor ihm, wenn ein Kind
  // schnell oder knapp danebentippt.
  if (state.suitor !== null) return { ...touched, sway: SWAY_TIME }
  return { ...touched, target: toPool(l.bay, point), lamp: state.lamp ?? { x: 0.2, y: 0 } }
}

/** Ein Tipp hilft immer, außer die Laterne sinkt noch oder der Fisch ist erst unterwegs. */
export function abendWaits({ phase, lamp, target, suitor, biter }: AbendState): boolean {
  if (phase !== 'locken') return false
  if (lamp === null || biter !== null) return true
  return suitor === null && lamp.x === target.x && lamp.y === target.y
}

export type AbendHint = { at: 'fisch'; index: number } | { at: 'koeder'; index: number }

/** Der nächste sinnvolle Tipp: Fisch suchen, Wunschköder wählen oder zugreifen. */
export function abendHint(state: AbendState, l: Layout): AbendHint {
  if (state.biter !== null) return { at: 'fisch', index: state.biter }
  const lit = state.fish.find((f) => isLit(l, state.lamp, f))
  if (lit) return { at: 'koeder', index: BAITS.indexOf(lit.wish) }
  // Mit Köder am Haken zählt nur ein Fisch, der ihn auch mag.
  const wanted = state.fish.findIndex((f) => f.seen && f.wish === state.bait)
  return { at: 'fisch', index: Math.max(0, wanted) }
}

export function tickAbend(
  state: AbendState,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
  l: Layout,
): AbendState {
  if (isEmpty(l.field)) return state
  const next = {
    ...state,
    time: state.time + dt,
    sway: Math.max(0, state.sway - dt),
    idle: abendWaits(state) ? state.idle + dt : state.idle,
  }
  return state.phase === 'fang' ? scoop(next, dt, rng, fishOnly, l) : lure(next, dt, l)
}

function scoop(
  state: AbendState,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
  l: Layout,
): AbendState {
  const reach = span(l.bay) * dt * CRUISE_SPEED
  const over = state.time >= state.duration
  const fish = state.fish.map((f, i) => {
    if (i !== state.caught) return cruise(l.bay, f, reach)
    return over ? hungry(newcomer(pickCatch(rng, fishOnly, NIGHT_FISH), rng), rng) : f
  })
  if (!over) return { ...state, fish }
  return { ...state, fish, phase: 'locken', time: 0, duration: Number.POSITIVE_INFINITY }
}

function hungry(fish: Swimmer, rng: () => number): NightFish {
  const index = Math.min(BAITS.length - 1, Math.floor(rng() * BAITS.length))
  return { ...fish, wish: BAITS[index] ?? 'donut', seen: false }
}

function lure(state: AbendState, dt: number, l: Layout): AbendState {
  const pool = l.bay
  const reach = span(pool) * dt
  const lamp = state.lamp && approach(pool, state.lamp, state.target, reach * LAMP_SPEED)

  const likes = (f: NightFish | undefined) => f?.wish === state.bait && isLit(l, lamp, f)
  // Wer schon kommt, bleibt dran, auch wenn ein zweiter denselben Köder mag.
  const keeps = state.suitor !== null && likes(state.fish[state.suitor])
  const first = keeps ? (state.suitor ?? -1) : state.fish.findIndex(likes)
  const suitor = first < 0 ? null : first

  let arrived = false
  const fish = state.fish.map((f, i) => {
    const lit = isLit(l, lamp, f)
    const known = { ...f, seen: f.seen || lit }
    if (lamp && i === suitor) {
      const side = f.x < lamp.x ? -1 : 1
      const goal = nibblePlace(l, lamp, side)
      const moved = follow(pool, known, goal, reach * LURED_SPEED)
      arrived = distance(pool, moved, goal) < 1
      return arrived ? { ...moved, dir: side < 0 ? (1 as const) : (-1 as const) } : moved
    }
    // Ohne Köder verweilt ein Fisch neugierig im Licht; so bleibt Zeit, den richtigen zu wählen.
    if (lit && state.bait === null) return known
    return cruise(pool, known, reach * CRUISE_SPEED)
  })

  const nibbled = arrived ? state.nibbled + dt : 0
  const eaten = nibbled >= EAT_TIME
  return {
    ...state,
    lamp,
    fish,
    bait: eaten ? null : state.bait,
    suitor: eaten ? null : suitor,
    biter: arrived && !eaten ? suitor : null,
    nibbled: eaten ? 0 : nibbled,
  }
}

/** Neben dem Köder, der unter der Laterne hängt: Das Maul berührt ihn gerade. */
function nibblePlace(l: Layout, lamp: Point, side: number): Point {
  return {
    x: lamp.x + (side * 42 * l.scale) / Math.max(1, l.bay.width),
    y: lamp.y + (38 * l.scale) / Math.max(1, l.bay.height),
  }
}
