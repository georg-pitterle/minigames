import type { Rng } from './random'

/** Wiederholbarer Zufall für Tests. */
export function seeded(seed: number): Rng {
  let s = (seed * 7919) % 2147483647
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}
