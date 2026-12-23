import { createBite } from './bite'
import type { DrillTuning } from './drill'
import { fishOf } from './species'
import type { Spot, Water } from './water'

/** Ein Köder, ein Marlin. Verpasst man den Biss, greift er wieder an; der Drill verzeiht nichts. */
export type Sturm = { time: number; lure: Spot | null; waited: number }

export const DRILL: DrillTuning = {
  start: 150,
  max: 320,
  strength: 0.8,
  speed: 17,
  reel: 2.9,
  tire: 0.024,
  rest: [2.4, 3.6],
  run: [1.8, 3],
  reeds: false,
  waves: true,
}

export const sturm: Water<Sturm> = {
  start: () => ({ time: 0, lure: null, waited: 0 }),
  aim: (state, { at }) => ({ state, cast: at ? { x: at.x, y: 0.3 } : { x: 0.4, y: 0.3 } }),
  land: (state, at) => ({ ...state, lure: at, waited: 0 }),
  steer: (state) => state,
  tick(state, dt, rng) {
    const next = { ...state, time: state.time + dt, waited: state.lure ? state.waited + dt : 0 }
    if (!state.lure || next.waited < 1.5) return { state: next }
    const hooked = {
      fish: fishOf('marlin', rng, 180, 420),
      at: state.lure,
      bite: createBite(rng, 2, 1),
      drill: DRILL,
    }
    return { state: next, event: { type: 'biss', hooked } }
  },
  reset: (state) => ({ ...state, lure: null, waited: 0 }),
}
