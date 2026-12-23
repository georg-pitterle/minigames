import { createBite } from './bite'
import type { DrillTuning } from './drill'
import { approach, between, clamp, type Rng } from './random'
import { type Fish, fishOf } from './species'
import { gap, type Spot, type Water } from './water'

/** `clock` läuft im Kreis: In der ersten Hälfte zeigt der Fisch sich mit Ringen. */
export type Riser = { fish: Fish; at: Spot; home: number; clock: number }

/** Erst die Richtung antippen, dann die Kraft stoppen. Der Seitenwind versetzt den Wurf. */
export type Bergsee = {
  time: number
  risers: readonly Riser[]
  /** m/s, positiv nach rechts. */
  wind: number
  aim: number | null
  aimedAt: number
  lure: Spot | null
  waited: number
  taker: number | null
}

export const RISE_CYCLE = 5
export const RISE_SHOWN = 3.2
const POWER_SECONDS = 1.5
const REACH = 0.24
const DRILL: DrillTuning = {
  start: 22,
  max: 60,
  strength: 0.7,
  speed: 2.2,
  reel: 0.85,
  tire: 0.07,
  rest: [2.2, 3.4],
  run: [1.2, 2],
  reeds: false,
  waves: false,
}

const CLASSES = [
  { from: 0.4, to: 0.8, y: [0.52, 0.68] },
  { from: 0.7, to: 1.15, y: [0.36, 0.5] },
  { from: 1.35, to: 2.6, y: [0.13, 0.28] },
] as const

/** Kraft 0 bis 1 pendelt gleichmäßig auf und ab. */
export function powerOf(state: Bergsee): number {
  const t = ((state.time - state.aimedAt) / POWER_SECONDS) % 2
  return t <= 1 ? t : 2 - t
}

export function yOfPower(power: number): number {
  return 0.78 - 0.72 * power
}

export function drift(wind: number, power: number): number {
  return wind * 0.05 * (0.4 + 0.6 * power)
}

export function metersOf(power: number): number {
  return Math.round(8 + 32 * power)
}

const riser = (index: number, rng: Rng): Riser => {
  const kind = CLASSES[index] ?? CLASSES[0]
  const home = between(rng, -0.6, 0.75)
  return {
    fish: fishOf('forelle', rng, kind.from, kind.to),
    at: { x: home, y: between(rng, kind.y[0], kind.y[1]) },
    home,
    clock: rng() * RISE_CYCLE,
  }
}

function windOf(rng: Rng): number {
  const strength = 1 + Math.floor(rng() * 4)
  return rng() < 0.5 ? -strength : strength
}

export const bergsee: Water<Bergsee> = {
  start: (rng) => ({
    time: 0,
    risers: CLASSES.map((_, i) => riser(i, rng)),
    wind: windOf(rng),
    aim: null,
    aimedAt: 0,
    lure: null,
    waited: 0,
    taker: null,
  }),

  aim(state, press) {
    if (state.aim === null) {
      if (!press.at) return { state }
      return { state: { ...state, aim: clamp(press.at.x, -1, 1), aimedAt: state.time } }
    }
    const power = powerOf(state)
    return {
      state,
      cast: { x: clamp(state.aim + drift(state.wind, power), -1.15, 1.15), y: yOfPower(power) },
    }
  },

  land(state, at) {
    // Die Großen sind misstrauisch: Für sie muss der Wurf genauer sitzen.
    const reach = (r: Riser) => REACH - Math.min(0.09, r.fish.weight * 0.05)
    const near = state.risers
      .map((r, index) => ({ index, distance: gap(r.at, at), reach: reach(r) }))
      .filter((r) => r.distance <= r.reach)
      .sort((a, b) => a.distance - b.distance)[0]
    return { ...state, lure: at, waited: 0, taker: near?.index ?? null }
  },

  steer: (state) => state,

  tick(state, dt, rng) {
    const time = state.time + dt
    const { lure, taker } = state
    const risers = state.risers.map((r, i) => {
      const clock = (r.clock + dt) % RISE_CYCLE
      if (lure && i === taker) {
        const at = {
          x: approach(r.at.x, lure.x, dt * 0.13),
          y: approach(r.at.y, lure.y, dt * 0.1),
        }
        return { ...r, at, clock }
      }
      // Zwischen den Ringen zieht er unsichtbar ein Stück weiter.
      const x = clamp(r.home + Math.sin(time * 0.22 + i * 2) * 0.16, -0.85, 0.9)
      return { ...r, at: { x: approach(r.at.x, x, dt * 0.04), y: r.at.y }, clock }
    })
    const next = { ...state, time, risers, waited: lure ? state.waited + dt : 0 }
    if (!lure) return { state: next }

    const hunter = taker === null ? undefined : risers[taker]
    if (!hunter) {
      return next.waited < 2.2
        ? { state: next }
        : { state: next, event: { type: 'leer', reason: 'niemand' } }
    }
    if (gap(hunter.at, lure) > 0.02) return { state: next }
    const bite = createBite(rng, 2, 0.75)
    return {
      state: next,
      event: { type: 'biss', hooked: { fish: hunter.fish, at: lure, bite, drill: DRILL } },
    }
  },

  reset(state, _caught, rng) {
    const risers = state.risers.map((r, i) => (i === state.taker ? riser(i, rng) : r))
    return { ...state, risers, wind: windOf(rng), aim: null, lure: null, waited: 0, taker: null }
  },
}
