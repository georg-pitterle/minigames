import type { Point } from '@walker/core'
import { DEPTHS, HAFEN_BAITS } from './hafen'
import { type GameState, PAGES } from './logic'
import type { RoundPlay } from './rounds'
import type { Press, Spot } from './water'

export type Size = { width: number; height: number }

/**
 * Szenen rechnen in eigenen Einheiten: Ein Handy im Hochformat ist rund 390 × 844 groß, im
 * Querformat ist das Bild 620 hoch. `scale` macht daraus CSS-Pixel.
 */
export type Frame = {
  scale: number
  W: number
  H: number
  /** Horizont. */
  hz: number
  cx: number
  /** Halbe Breite des bespielten Wassers. */
  half: number
}

export type Rect = { x: number; y: number; width: number; height: number }
export type Button = Rect & { id: string }

/** Platz für den Haus-Knopf samt Rand, siehe style.css. */
export const HOME_SPACE = 88

export function frameOf({ width, height }: Size): Frame {
  const scale = Math.max(0.01, Math.min(height / (width > height ? 620 : 844), width / 375))
  const W = width / scale
  const H = height / scale
  return { scale, W, H, hz: H * 0.5, cx: W / 2, half: Math.min(W / 2 - 8, 290) }
}

const TOP = 10
const BOTTOM = 0.9

export function toScene(f: Frame, { x, y }: Spot): Point {
  const from = f.hz + TOP
  return { x: f.cx + x * f.half, y: from + y * (f.H * BOTTOM - from) }
}

export function toSpot(f: Frame, point: Point): Spot {
  const from = f.hz + TOP
  const x = (point.x / f.scale - f.cx) / f.half
  return { x, y: (point.y / f.scale - from) / (f.H * BOTTOM - from) }
}

/** Quer liegende kleine Schirme bekommen Karten mit zwei Spalten. */
export function isWide({ width, height }: Size): boolean {
  return width > height * 1.15
}

/** Karte in der Bildmitte, passt immer ins Bild. */
export function cardOf(size: Size): Rect {
  const width = Math.min(size.width - 32, isWide(size) ? 720 : 440)
  const height = Math.min(size.height - 24, isWide(size) ? 366 : 700)
  return {
    x: (size.width - width) / 2,
    y: (size.height - height) / 2,
    width,
    height,
  }
}

const BUTTON_HEIGHT = 54

/** Knöpfe am unteren Rand der Karte, im Querformat unter der rechten Spalte. */
export function cardButtons(size: Size, ids: readonly string[]): Button[] {
  const card = cardOf(size)
  const wide = isWide(size)
  const left = wide ? card.x + card.width * 0.52 : card.x
  const room = wide ? card.width * 0.48 : card.width
  const width = (room - 10 * (ids.length - 1)) / ids.length
  return ids.map((id, i) => ({
    id,
    x: left + i * (width + 10),
    y: card.y + card.height - BUTTON_HEIGHT,
    width,
    height: BUTTON_HEIGHT,
  }))
}

export function menuButtons({ width, height }: Size): Button[] {
  const main = Math.min(300, width - 176)
  const y = height - 24 - BUTTON_HEIGHT
  return [
    { id: 'los', x: (width - main) / 2, y, width: main, height: BUTTON_HEIGHT },
    { id: 'zurueck', x: (width - main) / 2 - 68, y, width: 56, height: BUTTON_HEIGHT },
    { id: 'vor', x: (width + main) / 2 + 12, y, width: 56, height: BUTTON_HEIGHT },
    { id: 'fangbuch', x: width - 16 - 124, y: 20, width: 124, height: 48 },
  ]
}

/** Köder unten, Tiefe als senkrechte Skala rechts. */
export function hafenButtons(size: Size): Button[] {
  const { width, height } = size
  const wide = isWide(size)
  const room = Math.min(width - (wide ? 190 : 24), 420)
  const each = (room - 16) / HAFEN_BAITS.length
  const baits = HAFEN_BAITS.map((bait, i) => ({
    id: `koeder-${bait}`,
    x: (width - room) / 2 + i * (each + 8),
    y: height - 78,
    width: each,
    height: 66,
  }))
  // Quer liegen die Köder in der Mitte, die Skala darf dann bis ganz nach unten.
  const bottom = height - (wide ? 12 : 134)
  const step = Math.min(46, (bottom - 100) / DEPTHS.length)
  const top = bottom - step * DEPTHS.length
  const depths = DEPTHS.map((_, i) => ({
    id: `tiefe-${i}`,
    x: width - 12 - 72,
    y: top + i * step,
    width: 72,
    height: step - 2,
  }))
  return [...baits, ...depths]
}

/** Der eine Knopf mancher Runden, unten in der Mitte. */
export function actionButton({ width, height }: Size, id: string): Button {
  const wide = Math.min(240, width - 40)
  return { id, x: (width - wide) / 2, y: height - 16 - 50, width: wide, height: 50 }
}

function roundButtons(round: RoundPlay, size: Size): Button[] {
  if (round.id === 'kanal' && round.state.step.name === 'ziehen')
    return [actionButton(size, 'heben')]
  if (round.id === 'baer') return [actionButton(size, 'fuettern')]
  return []
}

/** Blättern im Fangbuch, rechts oben neben der Überschrift. */
export function pageButtons({ width }: Size): Button[] {
  return [
    { id: 'zurueck', x: width - 16 - 104, y: 20, width: 48, height: 48 },
    { id: 'vor', x: width - 16 - 48, y: 20, width: 48, height: 48 },
  ]
}

export function buttonsOf(state: GameState, size: Size): Button[] {
  switch (state.mode) {
    case 'wahl':
      return menuButtons(size)
    case 'einweisung':
      return cardButtons(size, ['los'])
    case 'karte':
      return cardButtons(size, ['weiter'])
    case 'aus':
      return cardButtons(size, ['wahl', 'nochmal'])
    case 'level':
      if (!state.level) return []
      if (state.level.kind === 'runde') return roundButtons(state.level.round, size)
      return state.level.water.id === 'hafen' && state.level.phase.name === 'zielen'
        ? hafenButtons(size)
        : []
    case 'fangbuch':
      return PAGES > 1 ? pageButtons(size) : []
  }
}

export function pressAt(state: GameState, point: Point, size: Size): Press | null {
  if (size.width <= 0 || size.height <= 0) return null
  const hit = buttonsOf(state, size).find(
    (b) =>
      point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + b.height,
  )
  if (hit) return { button: hit.id, at: null }
  const at = toSpot(frameOf(size), point)
  // In einer Runde kann das Ziel auch über dem Horizont liegen, etwa ein springender Lachs.
  if (state.level?.kind === 'runde') return { button: null, at }
  // Tipps in den Himmel kurbeln und schlagen an, werfen aber nicht.
  return { button: null, at: at.y < -0.04 ? null : { x: at.x, y: Math.max(0, at.y) } }
}

/** Leertaste oder Enter: der Hauptknopf, sonst ein Tipp ohne Ort. */
export function pressByKey(state: GameState, size: Size): Press {
  const main = buttonsOf(state, size).find((b) =>
    ['los', 'weiter', 'nochmal', 'heben', 'fuettern'].includes(b.id),
  )
  return { button: main?.id ?? null, at: null }
}
