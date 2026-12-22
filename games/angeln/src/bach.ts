import type { Point } from '@walker/core'
import { type CatchKind, pickCatch, randomBetween } from './catches'
import { isEmpty, type Layout } from './layout'

export type BachPhase = 'pause' | 'sprung' | 'fang'

/** Sprungbogen. `from` und `to` sind Anteile der Feldbreite, `peak` liegt zwischen 0 (hoch) und 1. */
export type Jump = { from: number; to: number; peak: number; kind: CatchKind }

export type BachState = {
  phase: BachPhase
  time: number
  duration: number
  jump: Jump
  /** Wo im Bogen (0 bis 1) der Fisch gefangen wurde. */
  caughtAt: number
  misses: number
  catches: number
  /** Letzter Schwenk ins Leere, Ziel als Anteil des Felds. */
  swing: { x: number; y: number; time: number } | null
  idle: number
}

export const NET_TIME = 1.1
export const SWING_TIME = 0.5
const PAUSE = { min: 1, max: 2 }
const JUMP_TIME = 1.8
const SLOW_JUMP_TIME = 2.6
const SLOW_AFTER = 2

export function startBach(): BachState {
  return {
    phase: 'pause',
    time: 0,
    duration: PAUSE.min,
    jump: { from: 0.4, to: 0.8, peak: 0.5, kind: 'koralle' },
    caughtAt: 0,
    misses: 0,
    catches: 0,
    swing: null,
    idle: 0,
  }
}

/** Trefferradius um den Fisch, großzügig für kleine Finger. */
export function catchRadius(l: Layout): number {
  return Math.max(48, Math.min(l.field.width, l.field.height) * 0.14)
}

/** Ort des Fischs, `t` von 0 (Absprung) bis 1 (Eintauchen). Beide Enden liegen unter Wasser. */
export function jumpPoint(l: Layout, jump: Jump, t: number): Point {
  const start = l.streamY + 34 * l.scale
  const top = l.peak.top + (l.peak.bottom - l.peak.top) * jump.peak
  return {
    x: l.field.width * (jump.from + (jump.to - jump.from) * t),
    y: start - (start - top) * 4 * t * (1 - t),
  }
}

export function tapBach(state: BachState, point: Point, l: Layout): BachState {
  if (isEmpty(l.field)) return state
  const touched = { ...state, idle: 0 }
  if (state.phase === 'fang') return touched

  if (state.phase === 'sprung') {
    const t = state.time / state.duration
    const fish = jumpPoint(l, state.jump, t)
    if (Math.hypot(point.x - fish.x, point.y - fish.y) <= catchRadius(l)) {
      return {
        ...touched,
        phase: 'fang',
        time: 0,
        duration: NET_TIME,
        caughtAt: t,
        misses: 0,
        catches: state.catches + 1,
        swing: null,
      }
    }
  }
  const { width, height } = l.field
  return { ...touched, swing: { x: point.x / width, y: point.y / height, time: 0 } }
}

/** Ein Schritt wechselt höchstens eine Phase, auch nach einem langen Aussetzer. */
export function tickBach(
  state: BachState,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
): BachState {
  const swing = state.swing && { ...state.swing, time: state.swing.time + dt }
  const next: BachState = {
    ...state,
    time: state.time + dt,
    swing: swing && swing.time < SWING_TIME ? swing : null,
    idle: state.phase === 'sprung' ? state.idle + dt : state.idle,
  }
  if (next.time < next.duration) return next

  if (next.phase === 'pause') {
    return {
      ...next,
      phase: 'sprung',
      time: 0,
      duration: next.misses >= SLOW_AFTER ? SLOW_JUMP_TIME : JUMP_TIME,
      jump: randomJump(rng, fishOnly),
    }
  }
  return {
    ...next,
    phase: 'pause',
    time: 0,
    duration: randomBetween(PAUSE.min, PAUSE.max, rng),
    misses: next.phase === 'sprung' ? next.misses + 1 : next.misses,
  }
}

function randomJump(rng: () => number, fishOnly: boolean): Jump {
  const kind = pickCatch(rng, fishOnly)
  const near = randomBetween(0.34, 0.48, rng)
  const far = randomBetween(0.72, 0.88, rng)
  const peak = rng()
  return rng() < 0.5 ? { from: near, to: far, peak, kind } : { from: far, to: near, peak, kind }
}
