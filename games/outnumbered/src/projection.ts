import type { Point } from '@walker/core'
import { clamp, FAR, GATE_Z, LEFT_WALL, MIDDLE_X, WIDTH } from './field'

export type Size = { width: number; height: number }

/** Ein Punkt des Feldes auf dem Bildschirm, `unit` ist dort die Länge einer Feldeinheit. */
export type Spot = { x: number; y: number; unit: number }

const MIDDLE_HALF = MIDDLE_X - LEFT_WALL
/** So viel breiter ist die mittlere Spur am oberen Rand: Die Flut quillt aus einem Trichter. */
const FUNNEL = 2.1

function funnel(z: number): number {
  return 1 + FUNNEL * clamp((z - GATE_Z) / (FAR - GATE_Z), 0, 1.4) ** 1.3
}

/** Weitet die mittlere Spur auf und schiebt die äußeren nach außen. Nur fürs Bild. */
export function warp(x: number, z: number): number {
  const d = x - MIDDLE_X
  const f = funnel(z)
  if (Math.abs(d) <= MIDDLE_HALF) return MIDDLE_X + d * f
  return x + Math.sign(d) * MIDDLE_HALF * (f - 1)
}

export function unwarp(x: number, z: number): number {
  const d = x - MIDDLE_X
  const f = funnel(z)
  if (Math.abs(d) <= MIDDLE_HALF * f) return MIDDLE_X + d / f
  return x - Math.sign(d) * MIDDLE_HALF * (f - 1)
}

/** Breite einer Feldeinheit am unteren Rand. Im Querformat bleibt das Feld hochkant. */
export function unitOf(size: Size): number {
  return (Math.min(size.width, size.height * 0.72) * 1.08) / WIDTH
}

/** Kamera schräg von oben: Der Horizont liegt eine Bildhöhe über dem oberen Rand. */
export function project(x: number, z: number, size: Size): Spot {
  const s = 1 / (1 + z / FAR)
  const unit = unitOf(size) * s
  return {
    x: size.width / 2 + (warp(x, z) - MIDDLE_X) * unit,
    y: size.height * (2 * s - 1),
    unit,
  }
}

export function unproject(point: Point, size: Size): { x: number; z: number } {
  // Ein Zug darf das Bild verlassen, die Tiefe bleibt trotzdem im Feld.
  const s = (clamp(point.y, 0, size.height) / size.height + 1) / 2
  const z = (1 / s - 1) * FAR
  return { x: unwarp(MIDDLE_X + (point.x - size.width / 2) / (unitOf(size) * s), z), z }
}
