import { between, type Rng } from './random'

/** Der Schwimmer zuckt erst zur Probe (`dips`), dann geht er unter. Nur dann zählt der Anhieb. */
export type Bite = {
  time: number
  dips: readonly number[]
  at: number
  window: number
}

const DIP_TIME = 0.28

export function createBite(rng: Rng, maxDips: number, window: number): Bite {
  const count = Math.min(maxDips, Math.floor(rng() * (maxDips + 1)))
  let at = between(rng, 0.7, 1.6)
  const dips: number[] = []
  for (let i = 0; i < count; i += 1) {
    dips.push(at)
    at += between(rng, 0.65, 1.2)
  }
  return { time: 0, dips, at, window }
}

export function tickBite(bite: Bite, dt: number): Bite {
  return { ...bite, time: bite.time + dt }
}

export function isMissed({ time, at, window }: Bite): boolean {
  return time > at + window
}

/** Ein Tipp vor dem ersten Zucken gilt noch dem Wurf und bleibt ohne Folgen. */
export function strike(bite: Bite): 'nichts' | 'zu frueh' | 'treffer' {
  if (bite.time >= bite.at) return 'treffer'
  return bite.time < (bite.dips[0] ?? bite.at) ? 'nichts' : 'zu frueh'
}

/** Eintauchtiefe des Schwimmers, 0 bis 1. */
export function floatDepth({ time, dips, at }: Bite): number {
  if (time >= at) return Math.min(1, (time - at) / 0.12)
  const dip = dips.find((d) => time >= d && time < d + DIP_TIME)
  return dip === undefined ? 0 : 0.4 * Math.sin(((time - dip) / DIP_TIME) * Math.PI)
}

/** Zahl der Probezupfer bisher, für den Ton. */
export function dipCount({ time, dips }: Bite): number {
  return dips.filter((d) => time >= d).length
}
