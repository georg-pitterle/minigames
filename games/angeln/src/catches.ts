export const FISH = ['gelb', 'koralle', 'mint'] as const
export const SURPRISES = ['stiefel', 'ente', 'schatz'] as const

export type FishKind = (typeof FISH)[number]
export type CatchKind = FishKind | (typeof SURPRISES)[number]

/** Im Schnitt ist jeder sechste Fang eine Überraschung. */
const SURPRISE_CHANCE = 1 / 6

export function randomBetween(min: number, max: number, rng: () => number): number {
  return min + (max - min) * rng()
}

function pick<T>(list: readonly [T, ...T[]], rng: () => number): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))] ?? list[0]
}

export function pickCatch(rng: () => number, fishOnly: boolean): CatchKind {
  if (!fishOnly && rng() < SURPRISE_CHANCE) return pick(SURPRISES, rng)
  return pick(FISH, rng)
}

/** Gespeichert ist nur die Anzahl; eine wieder geöffnete Kiste zeigt der Reihe nach Fische. */
export function restoredBox(count: number): CatchKind[] {
  return Array.from({ length: count }, (_, i) => FISH[i % FISH.length] ?? FISH[0])
}
