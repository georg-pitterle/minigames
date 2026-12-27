/**
 * Das Schlachtfeld in eigenen Einheiten, unabhängig vom Gerät. `x` läuft quer von 0 bis `WIDTH`,
 * `z` in die Tiefe: 0 ist der untere Bildrand, `FAR` der obere.
 */
export const WIDTH = 9
export const FAR = 24
/** Hier steht der Trupp, hier wird eingesammelt und gekämpft. */
export const SQUAD_Z = 4
/** Hier enden die Trennwände der drei Spuren, und hier steht das Tor. */
export const GATE_Z = 9
/** Weiter schießt niemand. */
export const RANGE_Z = 20

/** Grenzen der mittleren Spur. Links davon die Werbetafeln, rechts die Fässer. */
export const LEFT_WALL = 2.6
export const RIGHT_WALL = 6.4
export const LEFT_X = LEFT_WALL / 2
export const MIDDLE_X = WIDTH / 2
export const RIGHT_X = (RIGHT_WALL + WIDTH) / 2
/** So weit darf die Mitte des Trupps von der Spurmitte weg sein, um noch einzusammeln. */
export const REACH = 1.25

export type Rng = () => number

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function approach(value: number, target: number, step: number): number {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step)
}
