import type { Point } from '@walker/core'
import { type CatchKind, FISH, pickCatch, randomBetween, SEA_FISH } from './catches'
import { castTo, isEmpty, type Layout } from './layout'

export type StegPhase = 'bereit' | 'wurf' | 'warten' | 'biss' | 'drill' | 'fang'

export type StegState = {
  phase: StegPhase
  time: number
  duration: number
  /** Wurfstelle, 0 (am Steg) bis 1 (rechter Rand). */
  cast: number
  kind: CatchKind
  /** Züge, die ein Fang nach dem Biss noch braucht: 0 am Steg, mehr mit der großen Angel. */
  tugsNeeded: number
  /** Davon schon geschafft. */
  tugs: number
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
/** So lange wehrt sich der Riesenfisch nach jedem Zug; Tipps bewirken dann nichts. */
export const RESIST_TIME = 0.8
/** Ohne Tipp zieht er danach wieder ein Stück hinab. Verloren geht er nie. */
const DRILL_TIME = 5
const WAIT = { min: 1.5, max: 3.5 }
const BITE = { base: 2.5, perMiss: 1, max: 5 }
/** Anteile der Wartezeit, bei denen der Schwimmer zuckt. */
const NIBBLES = [0.65, 0.85]

export function startSteg(tugsNeeded = 0): StegState {
  return {
    phase: 'bereit',
    time: 0,
    duration: Number.POSITIVE_INFINITY,
    cast: 0.5,
    kind: 'gelb',
    tugsNeeded,
    tugs: 0,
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
      return state.tugsNeeded > 0
        ? enter({ ...touched, tugs: 0 }, 'drill', DRILL_TIME)
        : land(touched)
    case 'drill': {
      if (state.time < RESIST_TIME) return touched
      const tugs = state.tugs + 1
      const pulled = { ...touched, tugs }
      return tugs >= state.tugsNeeded ? land(pulled) : enter(pulled, 'drill', DRILL_TIME)
    }
    case 'warten':
      // Bewusst kein neuer Wurf: Sonst käme ein ungeduldig tippendes Kind nie zu einem Fisch.
      return { ...touched, wobble: WOBBLE_TIME }
    default:
      return touched
  }
}

function land(state: StegState): StegState {
  return enter({ ...state, misses: 0, catches: state.catches + 1 }, 'fang', CATCH_TIME)
}

/** Bewirkt ein Tipp gerade etwas? */
export function stegWaits({ phase, time }: StegState): boolean {
  return phase === 'bereit' || phase === 'biss' || (phase === 'drill' && time >= RESIST_TIME)
}

/** Ein Schritt wechselt höchstens eine Phase, auch nach einem langen Aussetzer. */
export function tickSteg(
  state: StegState,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
): StegState {
  const next: StegState = {
    ...state,
    time: state.time + dt,
    wobble: Math.max(0, state.wobble - dt),
    idle: stegWaits(state) ? state.idle + dt : state.idle,
  }
  if (next.time < next.duration) return next

  switch (next.phase) {
    case 'wurf':
      return wait(next, rng, fishOnly)
    case 'warten':
      return enter(next, 'biss', Math.min(BITE.max, BITE.base + BITE.perMiss * next.misses))
    case 'biss':
      return wait({ ...next, misses: next.misses + 1 }, rng, fishOnly)
    case 'drill':
      return enter({ ...next, tugs: Math.max(0, next.tugs - 1) }, 'drill', DRILL_TIME)
    case 'fang':
      return enter(next, 'bereit', Number.POSITIVE_INFINITY)
    default:
      return next
  }
}

function wait(state: StegState, rng: () => number, fishOnly: boolean): StegState {
  const kind = pickCatch(rng, fishOnly, state.tugsNeeded > 0 ? SEA_FISH : FISH)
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
