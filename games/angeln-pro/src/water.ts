import type { Bite } from './bite'
import type { DrillTuning } from './drill'
import type { Rng } from './random'
import type { Fish } from './species'

/**
 * Stelle auf dem Wasser, unabhängig vom Gerät: `x` von -1 (links) bis 1 (rechts), `y` von 0
 * (Horizont) bis 1 (vor den Füßen). Umrechnung in Pixel in `layout.ts`.
 */
export type Spot = { x: number; y: number }

/** Ein Tipp: auf einen Knopf, aufs Wasser oder per Taste ohne Ort. */
export type Press = { button: string | null; at: Spot | null }

/** Warum ein Wurf nichts gebracht hat. */
export type Miss =
  | 'niemand'
  | 'stein'
  | 'unnatuerlich'
  | 'vorbei'
  | 'schilfwurf'
  | 'zu tief'
  | 'zu flach'
  | 'koeder'
  | 'alles falsch'

export type Hooked = {
  fish: Fish
  at: Spot
  bite: Bite /** `null`: ohne Drill in den Kescher. */
  drill: DrillTuning | null
}

export type WaterEvent = { type: 'biss'; hooked: Hooked } | { type: 'leer'; reason: Miss }

/** Was jedes Gewässer kann. `S` ist sein eigener Zustand. */
export interface Water<S> {
  start(rng: Rng): S
  /** Tipp vor dem Wurf. Mit `cast` fliegt der Köder dorthin. */
  aim(state: S, press: Press): { state: S; cast?: Spot }
  /** Der Köder ist im Wasser gelandet. */
  land(state: S, at: Spot): S
  /** Tipp, während der Köder im Wasser liegt. */
  steer(state: S, press: Press): S
  tick(state: S, dt: number, rng: Rng): { state: S; event?: WaterEvent }
  /** Nach jedem Wurf, egal wie er ausging. */
  reset(state: S, caught: boolean, rng: Rng): S
}

export function gap(a: Spot, b: Spot): number {
  // Flach betrachtet: Eine Strecke in die Tiefe ist länger, als sie im Bild aussieht.
  return Math.hypot(a.x - b.x, (a.y - b.y) * 1.5)
}
