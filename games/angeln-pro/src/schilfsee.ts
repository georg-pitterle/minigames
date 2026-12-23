import { createBite } from './bite'
import type { DrillTuning } from './drill'
import { between, type Rng } from './random'
import { type Fish, fishOf } from './species'
import { gap, type Spot, type Water } from './water'

export type Lurker = { fish: Fish; at: Spot }

/** Hechte stehen an der Schilfkante. Blasen verraten sie der Reihe nach, dicke Blasen dicke Hechte. */
export type Schilfsee = {
  time: number
  lurkers: readonly Lurker[]
  lure: Spot | null
  waited: number
  taker: number | null
}

export const BUBBLE_SECONDS = 1.7
const REACH = 0.15
export const DRILL: DrillTuning = {
  start: 26,
  max: 70,
  strength: 0.82,
  speed: 2.6,
  reel: 0.72,
  tire: 0.055,
  rest: [2, 3.2],
  run: [1.8, 2.8],
  reeds: true,
  waves: false,
}

/** Schilfkante auf Höhe `y`. */
export function reedEdge(y: number): number {
  return 0.56 + 0.16 * Math.sin(y * 7 + 0.6) + 0.12 * y
}

/** Welcher Hecht gerade blubbert. */
export function bubbling(state: Schilfsee): { index: number; progress: number } {
  const beat = state.time / BUBBLE_SECONDS
  return { index: Math.floor(beat) % Math.max(1, state.lurkers.length), progress: beat % 1 }
}

function lurkersOf(rng: Rng): Lurker[] {
  const weights = [
    [3.2, 4.6],
    [6.4, 11.5],
    [4.4, 5.8],
  ] as const
  // Die Reihenfolge der Plätze wechselt, sonst stünde der Große immer gleich weit weg.
  const shift = Math.floor(rng() * weights.length)
  return weights.map((_, i) => {
    const [from, to] = weights[(i + shift) % weights.length] ?? weights[0]
    const y = 0.16 + i * 0.2 + between(rng, -0.04, 0.04)
    return {
      fish: fishOf('hecht', rng, from, to),
      at: { x: reedEdge(y) - between(rng, 0.08, 0.16), y },
    }
  })
}

export const schilfsee: Water<Schilfsee> = {
  start: (rng) => ({ time: 0, lurkers: lurkersOf(rng), lure: null, waited: 0, taker: null }),

  aim: (state, { at }) => (at ? { state, cast: { x: at.x, y: Math.min(0.75, at.y) } } : { state }),

  land(state, at) {
    const near = state.lurkers
      .map((l, index) => ({ index, distance: gap(l.at, at) }))
      .filter((l) => l.distance < REACH)
      .sort((a, b) => a.distance - b.distance)[0]
    return { ...state, lure: at, waited: 0, taker: near?.index ?? null }
  },

  steer: (state) => state,

  tick(state, dt, rng) {
    const { lure, taker } = state
    const next = { ...state, time: state.time + dt, waited: lure ? state.waited + dt : 0 }
    if (!lure) return { state: next }
    if (lure.x > reedEdge(lure.y)) {
      return next.waited < 0.5
        ? { state: next }
        : { state: next, event: { type: 'leer', reason: 'schilfwurf' } }
    }
    const hunter = taker === null ? undefined : state.lurkers[taker]
    if (!hunter) {
      return next.waited < 2
        ? { state: next }
        : { state: next, event: { type: 'leer', reason: 'niemand' } }
    }
    const bite = createBite(rng, 1, 0.65)
    return {
      state: next,
      event: { type: 'biss', hooked: { fish: hunter.fish, at: lure, bite, drill: DRILL } },
    }
  },

  reset: (state, _caught, rng) => ({
    ...state,
    lurkers: lurkersOf(rng),
    lure: null,
    waited: 0,
    taker: null,
  }),
}
