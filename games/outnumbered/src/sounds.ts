import type { Beep } from '@walker/core'
import type { GameEvent } from './logic'

export type Sound = Beep & {
  /** Mindestabstand in Sekunden, damit Hunderte Treffer kein Dauerton werden. */
  every: number
}

export const SOUNDS: Record<GameEvent['kind'], Sound> = {
  schuss: { freq: 210, durationMs: 40, type: 'square', gain: 0.012, every: 0.11 },
  gefallen: { freq: 130, durationMs: 60, type: 'triangle', gain: 0.05, every: 0.07 },
  plus: { freq: 880, durationMs: 80, type: 'triangle', gain: 0.05, every: 0.05 },
  minus: { freq: 160, durationMs: 220, type: 'sawtooth', gain: 0.05, every: 0.1 },
  fass: { freq: 587, durationMs: 220, type: 'triangle', gain: 0.09, every: 0.05 },
  schlag: { freq: 95, durationMs: 120, type: 'square', gain: 0.05, every: 0.12 },
  granate: { freq: 62, durationMs: 260, type: 'sawtooth', gain: 0.07, every: 0 },
  tor: { freq: 70, durationMs: 480, type: 'sawtooth', gain: 0.1, every: 0 },
  riese: { freq: 55, durationMs: 600, type: 'sawtooth', gain: 0.1, every: 0 },
  welle: { freq: 392, durationMs: 380, type: 'triangle', gain: 0.08, every: 0 },
  sieg: { freq: 784, durationMs: 900, type: 'triangle', gain: 0.1, every: 0 },
  ende: { freq: 82, durationMs: 900, type: 'sawtooth', gain: 0.09, every: 0 },
}
