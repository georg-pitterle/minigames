import { between, type Rng } from './random'

export const SPECIES = [
  'forelle',
  'aesche',
  'hecht',
  'zander',
  'marlin',
  'stiefel',
  'saibling',
  'schrott',
  'ente',
  'lachs',
  'cutthroat',
] as const
export type Species = (typeof SPECIES)[number]

export type Fish = { species: Species /** Kilogramm */; weight: number }

/** Längen-Gewichts-Beziehung: Gewicht wächst etwa mit der dritten Potenz der Länge. */
const LENGTH_FACTOR: Record<Species, number> = {
  forelle: 44,
  aesche: 47,
  hecht: 52,
  zander: 48,
  marlin: 47,
  stiefel: 31,
  saibling: 45,
  // Drei Dinge ohne Schuppen; ihre Länge zeigt keine Karte.
  schrott: 30,
  ente: 20,
  lachs: 46,
  cutthroat: 45,
}

export function lengthOf({ species, weight }: Fish): number {
  return Math.round(LENGTH_FACTOR[species] * Math.cbrt(weight))
}

export function fishOf(species: Species, rng: Rng, from: number, to: number): Fish {
  return { species, weight: Math.round(between(rng, from, to) * 100) / 100 }
}
