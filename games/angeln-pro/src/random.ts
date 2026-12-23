export type Rng = () => number

export function between(rng: Rng, from: number, to: number): number {
  return from + (to - from) * rng()
}

export function pick<T>(rng: Rng, list: readonly [T, ...T[]]): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))] ?? list[0]
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function approach(value: number, target: number, step: number): number {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step)
}
