import type { Point } from '@walker/core'
import { type CatchKind, pickCatch, randomBetween } from './catches'
import { castTo, isEmpty, type Layout } from './layout'

export type StegPhase = 'bereit' | 'wurf' | 'warten' | 'biss' | 'fang'

export type StegState = {
  phase: StegPhase
  time: number
  duration: number
  /** Wurfstelle, 0 (am Steg) bis 1 (rechter Rand). */
  cast: number
  kind: CatchKind
  /** Verpasste Bisse in Folge. */
  misses: number
  catches: number
  /** Restzeit, in der der Schwimmer nach einem Tipp wippt. */
  wobble: number
  /** Sekunden ohne Tipp, obwohl einer etwas bewirkt hätte. */
  idle: number
}

export const CAST_TIME = 0.6
export const CATCH_TIME = 1.2
export const WOBBLE_TIME = 0.5
const WAIT = { min: 1.5, max: 3.5 }
const BITE = { base: 2.5, perMiss: 1, max: 5 }
/** Anteile der Wartezeit, bei denen der Schwimmer zuckt. */
const NIBBLES = [0.65, 0.85]

export function startSteg(): StegState {
  return {
    phase: 'bereit',
    time: 0,
    duration: Number.POSITIVE_INFINITY,
    cast: 0.5,
    kind: 'gelb',
    misses: 0,
    catches: 0,
    wobble: 0,
    idle: 0,
  }
}

const enter = (state: StegState, phase: StegPhase, duration: number): StegState => ({
  ...state,
  phase,
  duration,
  time: 0,
})

export function tapSteg(state: StegState, point: Point, l: Layout): StegState {
  if (isEmpty(l.field)) return state
  const touched = { ...state, idle: 0 }
  switch (state.phase) {
    case 'bereit':
      return enter({ ...touched, cast: castTo(l, point.x) }, 'wurf', CAST_TIME)
    case 'biss':
      return enter({ ...touched, misses: 0, catches: state.catches + 1 }, 'fang', CATCH_TIME)
    case 'warten':
      // Bewusst kein neuer Wurf: Sonst käme ein ungeduldig tippendes Kind nie zu einem Fisch.
      return { ...touched, wobble: WOBBLE_TIME }
    default:
      return touched
  }
}

/** Ein Schritt wechselt höchstens eine Phase, auch nach einem langen Aussetzer. */
export function tickSteg(
  state: StegState,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
): StegState {
  const waitsForTap = state.phase === 'bereit' || state.phase === 'biss'
  const next: StegState = {
    ...state,
    time: state.time + dt,
    wobble: Math.max(0, state.wobble - dt),
    idle: waitsForTap ? state.idle + dt : state.idle,
  }
  if (next.time < next.duration) return next

  switch (next.phase) {
    case 'wurf':
      return wait(next, rng, fishOnly)
    case 'warten':
      return enter(next, 'biss', Math.min(BITE.max, BITE.base + BITE.perMiss * next.misses))
    case 'biss':
      return wait({ ...next, misses: next.misses + 1 }, rng, fishOnly)
    case 'fang':
      return enter(next, 'bereit', Number.POSITIVE_INFINITY)
    default:
      return next
  }
}

function wait(state: StegState, rng: () => number, fishOnly: boolean): StegState {
  const kind = pickCatch(rng, fishOnly)
  return enter({ ...state, kind }, 'warten', randomBetween(WAIT.min, WAIT.max, rng))
}

/** Wie oft es in dieser Wartezeit schon gezuckt hat. */
export function nibbleCount(state: StegState): number {
  if (state.phase !== 'warten') return 0
  return NIBBLES.filter((at) => state.time >= at * state.duration).length
}

/** Ausschlag des Schwimmers durch Zucken, 0 bis 1. */
export function nibbleStrength(state: StegState): number {
  if (state.phase !== 'warten') return 0
  return NIBBLES.reduce((strength, at) => {
    const since = state.time - at * state.duration
    return since >= 0 && since < 0.25 ? Math.sin((since / 0.25) * Math.PI) : strength
  }, 0)
}
