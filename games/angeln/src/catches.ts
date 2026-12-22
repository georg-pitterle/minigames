export const FISH = ['gelb', 'koralle', 'mint'] as const
/** Leuchtfische am Abend. */
export const NIGHT_FISH = ['leucht', 'glueh'] as const
/** Die Riesen aus dem Meer. */
export const SEA_FISH = ['thun', 'lachs'] as const
export const SURPRISES = ['stiefel', 'ente', 'schatz'] as const

export type FishKind =
  | (typeof FISH)[number]
  | (typeof NIGHT_FISH)[number]
  | (typeof SEA_FISH)[number]
export type FishPool = readonly [FishKind, ...FishKind[]]
export type CatchKind = FishKind | (typeof SURPRISES)[number]

/** Im Schnitt ist jeder sechste Fang eine Überraschung. */
const SURPRISE_CHANCE = 1 / 6

export function randomBetween(min: number, max: number, rng: () => number): number {
  return min + (max - min) * rng()
}

function pick<T>(list: readonly [T, ...T[]], rng: () => number): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))] ?? list[0]
}

export function pickCatch(rng: () => number, fishOnly: boolean, pool: FishPool = FISH): CatchKind {
  if (!fishOnly && rng() < SURPRISE_CHANCE) return pick(SURPRISES, rng)
  return pick(pool, rng)
}

/** Gespeichert ist nur die Anzahl; eine wieder geöffnete Kiste zeigt der Reihe nach Fische. */
export function restoredBox(count: number, pool: FishPool = FISH): CatchKind[] {
  return Array.from({ length: count }, (_, i) => pool[i % pool.length] ?? pool[0])
}
