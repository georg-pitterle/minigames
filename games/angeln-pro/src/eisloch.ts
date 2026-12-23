import { type Bite, createBite, dipCount, isMissed, strike, tickBite } from './bite'
import { between, clamp, type Rng } from './random'
import { age, createBase, cue, type Round, type RoundBase, tell } from './round'
import { type Fish, fishOf } from './species'
import type { Spot } from './water'

/** Ein Loch verrät nur, wie weit der Saibling weg ist, nicht in welche Richtung. */
export type Hole = { at: Spot; meters: number }

type Step =
  | { name: 'suchen' }
  | { name: 'bohren'; at: Spot; time: number }
  | { name: 'biss'; at: Spot; bite: Bite }
  | { name: 'heben'; at: Spot; time: number }
  | { name: 'bruch'; at: Spot; time: number }
  /** `reveal`: Der Fisch blieb unentdeckt, also zeigt das Eis zum Schluss, wo er war. */
  | { name: 'ende'; time: number; reveal: boolean }

export type Eisloch = RoundBase & {
  step: Step
  holes: readonly Hole[]
  target: { fish: Fish; at: Spot }
  /** Sekunden seit der letzten Messung, für den Ring. */
  ping: number
  best: Fish | null
}

export const HOLES = 9
export const WANTED = 2
/** Bis zu diesem Abstand kommt der Fisch an den Köder. */
export const REACH_METERS = 1.6
/** Näher darf kein zweites Loch sein. Deutlich unter dem Doppelten von `REACH_METERS`, damit auch ein Fisch knapp neben einem Loch erreichbar bleibt. */
export const SPACING_METERS = 2.4
export const DRILL_SECONDS = 0.9
export const LIFT_SECONDS = 1.3
export const BREAK_SECONDS = 1.9
const END_SECONDS = 0.5
export const REVEAL_SECONDS = 4.5
/** Vorher überspringt kein Tipp die Auflösung, er galt noch dem Bohren. */
const REVEAL_LOCK = 0.8

/** Das Eis ist 20 Meter breit und 30 tief. */
export const METERS = { x: 10, y: 30 }

export function metersBetween(a: Spot, b: Spot): number {
  return Math.hypot((a.x - b.x) * METERS.x, (a.y - b.y) * METERS.y)
}

export function onIce(at: Spot): Spot {
  return { x: clamp(at.x, -0.97, 0.97), y: clamp(at.y, 0.02, 0.77) }
}

const hide = (rng: Rng) => ({
  fish: fishOf('saibling', rng, 0.7, 3.4),
  at: { x: between(rng, -0.86, 0.86), y: between(rng, 0.08, 0.7) },
})

/** Nach Fang oder Fehlbiss: anderer Fisch, frisches Eis, alle Messungen wertlos. */
function freshIce(state: Eisloch, rng: Rng): Eisloch {
  if (state.scored >= WANTED || state.left < WANTED - state.scored)
    return { ...state, step: { name: 'ende', time: 0, reveal: false } }
  return { ...state, step: { name: 'suchen' }, holes: [], target: hide(rng) }
}

const GIVE_UP: Step = { name: 'ende', time: 0, reveal: true }

function measure(state: Eisloch, at: Spot, rng: Rng): Eisloch {
  const meters = metersBetween(at, state.target.at)
  const holes = [...state.holes, { at, meters: Math.round(meters) }]
  const next = { ...state, holes, ping: 0 }
  if (meters <= REACH_METERS) {
    return cue(
      {
        ...next,
        holes: state.holes,
        step: { name: 'biss', at, bite: createBite(rng, 2, 0.85) },
      },
      'echo',
    )
  }
  return cue({ ...next, step: next.left > 0 ? { name: 'suchen' } : GIVE_UP }, 'echo')
}

export const eisloch: Round<Eisloch> = {
  start: (rng) => ({
    ...createBase(HOLES),
    step: { name: 'suchen' },
    holes: [],
    target: hide(rng),
    ping: 99,
    best: null,
  }),

  press(state, { at: spot }, rng) {
    const { step } = state
    if (step.name === 'biss') {
      const result = strike(step.bite)
      if (result === 'nichts') return state
      if (result === 'zu frueh') return cue(tell(freshIce(state, rng), 'zu frueh'), 'schlecht')
      return cue({ ...state, step: { name: 'heben', at: step.at, time: 0 } }, 'haken')
    }
    if (step.name === 'ende' && step.reveal && step.time > REVEAL_LOCK)
      return { ...state, step: { ...step, time: REVEAL_SECONDS } }
    if (step.name !== 'suchen' || !spot || spot.y < -0.02) return state
    const at = onIce(spot)
    if (state.holes.some((hole) => metersBetween(hole.at, at) < SPACING_METERS)) {
      const left = Math.max(0, state.left - 2)
      return cue(
        tell({ ...state, left, step: { name: 'bruch', at, time: 0 } }, 'eis bricht'),
        'bruch',
      )
    }
    return cue({ ...state, left: state.left - 1, step: { name: 'bohren', at, time: 0 } }, 'bohren')
  },

  tick(before, dt, rng) {
    const state = age({ ...before, ping: before.ping + dt }, dt)
    const { step } = state
    if (step.name === 'suchen') return state
    if (step.name === 'biss') {
      const bite = tickBite(step.bite, dt)
      if (isMissed(bite)) return cue(tell(freshIce(state, rng), 'verpasst'), 'schlecht')
      const next = { ...state, step: { ...step, bite } }
      if (step.bite.time < bite.at && bite.time >= bite.at) return cue(next, 'biss')
      return dipCount(bite) > dipCount(step.bite) ? cue(next, 'zupfen') : next
    }
    const time = step.time + dt
    const wait = { ...state, step: { ...step, time } }
    switch (step.name) {
      case 'bohren':
        return time < DRILL_SECONDS ? wait : measure(state, step.at, rng)
      case 'bruch':
        if (time < BREAK_SECONDS) return wait
        return { ...state, step: state.left > 0 ? { name: 'suchen' } : GIVE_UP }
      case 'heben': {
        if (time < LIFT_SECONDS) return wait
        const { fish } = state.target
        const best = state.best && state.best.weight > fish.weight ? state.best : fish
        const next = freshIce({ ...state, best, scored: state.scored + 1 }, rng)
        return next.step.name === 'suchen' ? tell(next, 'neues eis') : next
      }
      case 'ende':
        return wait
    }
  },

  outcome({ step, scored, best, left }) {
    if (step.name !== 'ende' || step.time < (step.reveal ? REVEAL_SECONDS : END_SECONDS))
      return null
    if (scored < WANTED || !best) return 'verloren'
    const used = HOLES - left
    return { fish: best, stars: used <= 6 ? 3 : used <= 7 ? 2 : 1, extra: used }
  },
}
