import type { Point } from '@walker/core'
import { type CatchKind, NIGHT_FISH, pickCatch } from './catches'
import { catchRadius, isEmpty, type Layout } from './layout'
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

/**
 * Abend: Ein Tipp ins Dunkle senkt die Laterne dorthin, Leuchtfische sammeln sich in ihrem Licht.
 * Nur dort lassen sie sich mit dem Kescher fangen.
 */
export type AbendState = {
  phase: 'locken' | 'fang'
  time: number
  duration: number
  /** `null`, solange die Laterne noch nicht im Wasser war. */
  lamp: Point | null
  target: Point
  fish: readonly Swimmer[]
  /** Fisch, der im Licht schwimmt und sich fangen lässt. */
  lit: number | null
  caught: number
  kind: CatchKind
  catches: number
  /** Restzeit, in der die Laterne nach einem Tipp schaukelt. */
  sway: number
  /** Läuft durch und lässt die Fische im Licht kreisen. */
  clock: number
  idle: number
}

export const SWAY_TIME = 0.5
const SCOOP_TIME = 1.1
/** Tempo in Beckenlängen pro Sekunde. */
const LAMP_SPEED = 1.1
const LURED_SPEED = 0.28
const CRUISE_SPEED = 0.05

export function startAbend(): AbendState {
  return {
    phase: 'locken',
    time: 0,
    duration: Number.POSITIVE_INFINITY,
    lamp: null,
    target: { x: 0.5, y: 0.4 },
    fish: [
      { kind: 'leucht', x: 0.15, y: 0.75, dir: 1 },
      { kind: 'glueh', x: 0.85, y: 0.2, dir: -1 },
      { kind: 'leucht', x: 0.7, y: 0.95, dir: -1 },
    ],
    lit: null,
    caught: 0,
    kind: 'leucht',
    catches: 0,
    sway: 0,
    clock: 0,
    idle: 0,
  }
}

export function lightRadius(l: Layout): number {
  return Math.max(70, 84 * l.scale)
}

export function isLit(l: Layout, lamp: Point | null, fish: Point): boolean {
  return lamp !== null && distance(l.bay, lamp, fish) <= lightRadius(l)
}

export function tapAbend(state: AbendState, point: Point, l: Layout): AbendState {
  if (isEmpty(l.field)) return state
  const touched = { ...state, idle: 0 }
  if (state.phase === 'fang') return touched

  const gaps = state.fish.map((f) => {
    const at = inPool(l.bay, f)
    return isLit(l, state.lamp, f)
      ? Math.hypot(at.x - point.x, at.y - point.y)
      : Number.POSITIVE_INFINITY
  })
  const gap = Math.min(...gaps)
  const caught = gaps.indexOf(gap)
  const fish = state.fish[caught]
  if (fish && gap <= catchRadius(l)) {
    return {
      ...touched,
      phase: 'fang',
      time: 0,
      duration: SCOOP_TIME,
      caught,
      kind: fish.kind,
      catches: state.catches + 1,
      lit: null,
    }
  }

  // Die Laterne bleibt stehen, bis ein Fisch im Licht ist, und bei Tipps in den Lichtkreis sowieso:
  // Sonst flöhe das Licht vor den Fischen, wenn ein Kind schnell oder knapp danebentippt.
  const lamp = state.lamp && inPool(l.bay, state.lamp)
  const inside = lamp && Math.hypot(lamp.x - point.x, lamp.y - point.y) <= lightRadius(l)
  if (lamp && (inside || state.lit === null)) return { ...touched, sway: SWAY_TIME }
  return { ...touched, target: toPool(l.bay, point), lamp: state.lamp ?? { x: 0.2, y: 0 } }
}

export function abendWaits(state: AbendState): boolean {
  return state.phase === 'locken' && (state.lamp === null || state.lit !== null)
}

export function tickAbend(
  state: AbendState,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
  l: Layout,
): AbendState {
  if (isEmpty(l.field)) return state
  const pool = l.bay
  const reach = span(pool) * dt
  const clock = state.clock + dt
  const lamp = state.lamp && approach(pool, state.lamp, state.target, reach * LAMP_SPEED)

  let fish = state.fish.map((f, i) => {
    if (state.phase === 'fang' && i === state.caught) return f
    if (!lamp) return cruise(pool, f, reach * CRUISE_SPEED)
    return follow(pool, f, orbit(l, lamp, i, clock), reach * LURED_SPEED)
  })

  const time = state.time + dt
  const over = time >= state.duration
  if (over) {
    const fresh = newcomer(pickCatch(rng, fishOnly, NIGHT_FISH), rng)
    fish = fish.map((f, i) => (i === state.caught ? fresh : f))
  }
  const phase = over ? 'locken' : state.phase
  const first = phase === 'locken' ? fish.findIndex((f) => isLit(l, lamp, f)) : -1
  return {
    ...state,
    phase,
    time: over ? 0 : time,
    duration: over ? Number.POSITIVE_INFINITY : state.duration,
    lamp,
    fish,
    lit: first < 0 ? null : first,
    sway: Math.max(0, state.sway - dt),
    clock,
    idle: abendWaits(state) ? state.idle + dt : state.idle,
  }
}

/** Platz im Lichtkreis: Jeder Fisch zieht dort langsam seine eigene Runde. */
function orbit(l: Layout, lamp: Point, index: number, clock: number): Point {
  const angle = index * 2.1 + clock * 0.5
  const radius = lightRadius(l) * 0.62
  return {
    x: lamp.x + (Math.cos(angle) * radius) / Math.max(1, l.bay.width),
    y: lamp.y + (Math.sin(angle) * radius) / Math.max(1, l.bay.height),
  }
}
