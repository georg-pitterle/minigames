import type { Point } from '@walker/core'
import { type CatchKind, pickCatch } from './catches'
import { isEmpty, type Layout } from './layout'
import {
  approach,
  cruise,
  distance,
  follow,
  newcomer,
  type Swimmer,
  span,
  toPool,
} from './swimmers'

/**
 * Ruderboot: Ein Tipp rudert das Boot und führt den Haken genau dorthin. Fische in der Nähe
 * werden neugierig und schwimmen ihm entgegen.
 */
export type BootState = {
  phase: 'rudern' | 'fang'
  time: number
  duration: number
  hook: Point
  target: Point
  /** Restzeit, in der der Haken nach einem Tipp Fische anlockt. Ohne Tipp beißt nichts. */
  lure: number
  fish: readonly Swimmer[]
  caught: number
  kind: CatchKind
  catches: number
  idle: number
}

export const HAUL_TIME = 1.2
const LURE_TIME = 3
/** Tempo in Beckenlängen pro Sekunde. */
const HOOK_SPEED = 0.8
const CURIOUS_SPEED = 0.22
const CRUISE_SPEED = 0.07

export function startBoot(): BootState {
  return {
    phase: 'rudern',
    time: 0,
    duration: Number.POSITIVE_INFINITY,
    hook: { x: 0.3, y: 0.1 },
    target: { x: 0.3, y: 0.1 },
    lure: 0,
    fish: [
      { kind: 'koralle', x: 0.8, y: 0.3, dir: -1 },
      { kind: 'gelb', x: 0.1, y: 0.58, dir: 1 },
      { kind: 'mint', x: 0.6, y: 0.88, dir: 1 },
    ],
    caught: 0,
    kind: 'gelb',
    catches: 0,
    idle: 0,
  }
}

/** So nah am Haken beißt ein Fisch. */
export const biteRadius = (l: Layout): number => 30 * l.scale

/** So weit sieht ein Fisch den Haken. */
const sightRadius = (l: Layout): number => 110 * l.scale

export function tapBoot(state: BootState, point: Point, l: Layout): BootState {
  if (isEmpty(l.field)) return state
  if (state.phase === 'fang') return { ...state, idle: 0 }
  return { ...state, idle: 0, lure: LURE_TIME, target: toPool(l.lake, point) }
}

export function bootWaits(state: BootState): boolean {
  return state.phase === 'rudern' && state.lure <= 0
}

export function tickBoot(
  state: BootState,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
  l: Layout,
): BootState {
  if (isEmpty(l.field)) return state
  const pool = l.lake
  const reach = span(pool) * dt
  const next: BootState = {
    ...state,
    time: state.time + dt,
    lure: Math.max(0, state.lure - dt),
    idle: bootWaits(state) ? state.idle + dt : state.idle,
  }

  if (next.phase === 'fang') {
    const fish = next.fish.map((f) => cruise(pool, f, reach * CRUISE_SPEED))
    if (next.time < next.duration) return { ...next, fish }
    const fresh = newcomer(pickCatch(rng, fishOnly), rng)
    const top = { x: next.hook.x, y: 0 }
    return {
      ...next,
      phase: 'rudern',
      time: 0,
      duration: Number.POSITIVE_INFINITY,
      hook: top,
      target: top,
      lure: 0,
      fish: fish.map((f, i) => (i === next.caught ? fresh : f)),
    }
  }

  const hook = approach(pool, state.hook, state.target, reach * HOOK_SPEED)
  const luring = state.lure > 0
  const fish = state.fish.map((f) =>
    luring && distance(pool, f, hook) <= sightRadius(l)
      ? follow(pool, f, hook, reach * CURIOUS_SPEED)
      : cruise(pool, f, reach * CRUISE_SPEED),
  )
  const caught = luring ? fish.findIndex((f) => distance(pool, f, hook) <= biteRadius(l)) : -1
  const bitten = fish[caught]
  if (!bitten) return { ...next, hook, fish }
  return {
    ...next,
    phase: 'fang',
    time: 0,
    duration: HAUL_TIME,
    hook,
    target: hook,
    fish,
    caught,
    kind: bitten.kind,
    catches: state.catches + 1,
  }
}
