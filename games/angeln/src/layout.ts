import type { Point } from '@walker/core'

export type Field = { width: number; height: number }
export type Rect = { x: number; y: number; width: number; height: number }

export type Layout = {
  field: Field
  landscape: boolean
  /** Maßstab der Zeichnungen; 1 entspricht einem Handy mit 390 px Breite. */
  scale: number
  /** Steg: Wasserlinie, Grund, rechte Stegkante und der Bereich, in dem der Haken hängen kann. */
  waterY: number
  groundY: number
  deck: { right: number; y: number }
  hook: { left: number; right: number; y: number }
  /** Bach: Wasserlinie und der Bereich, in dem die Sprünge ihren höchsten Punkt haben. */
  streamY: number
  peak: { top: number; bottom: number }
  /** Schwimmbereich der Fische unter dem Ruderboot und neben dem Abend-Steg. */
  lake: Rect
  bay: Rect
  /** Köder-Knöpfe am unteren Rand des Abend-Stegs. */
  baits: Point[]
  baitRadius: number
  slots: Point[]
  slotGap: number
  stops: Point[]
  stopRadius: number
  cards: Rect[]
}

export const BOX_SIZE = 5
export const PLAYER_COUNT = 4
export const BAIT_COUNT = 3

/** Kleinste Trefferfläche für Kinderfinger, als Radius. */
const MIN_TOUCH = 34
/** So weit reicht der Haus-Knopf samt Rand in die Ecke hinein. */
const HOME_AREA = 92

const STOPS_PORTRAIT: readonly Point[] = [
  { x: 0.3, y: 0.83 },
  { x: 0.7, y: 0.69 },
  { x: 0.32, y: 0.54 },
  { x: 0.69, y: 0.39 },
  { x: 0.38, y: 0.24 },
]
const STOPS_LANDSCAPE: readonly Point[] = [
  { x: 0.15, y: 0.68 },
  { x: 0.33, y: 0.44 },
  { x: 0.52, y: 0.7 },
  { x: 0.7, y: 0.44 },
  { x: 0.88, y: 0.66 },
]

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

export function layout(field: Field): Layout {
  const { width, height } = field
  const landscape = width > height
  const scale = clamp(Math.min(width / 390, height / 620), 0.45, 1.9)

  const waterY = height * (landscape ? 0.48 : 0.42)
  const groundY = height * 0.92
  const deckRight = 154 * scale

  const slotArea = Math.max(0, width - HOME_AREA - 12)
  const slotGap = Math.min(58 * scale, slotArea / BOX_SIZE)
  const slotStart = HOME_AREA + (slotArea - slotGap * BOX_SIZE) / 2 + slotGap / 2

  const baitRadius = Math.max(32, 36 * scale)
  const baitY = height - baitRadius - 8

  const peakTop = Math.max(116, height * 0.24)

  return {
    field,
    landscape,
    scale,
    waterY,
    groundY,
    deck: { right: deckRight, y: waterY - 12 * scale },
    hook: {
      left: deckRight + 40 * scale,
      right: Math.max(deckRight + 40 * scale, width - 36 * scale),
      y: waterY + (groundY - waterY) * 0.34,
    },
    streamY: height * 0.68,
    peak: { top: peakTop, bottom: peakTop + height * 0.12 },
    lake: pool(120 * scale, waterY + 64 * scale, width - 32 * scale, groundY - 26 * scale),
    bay: pool(
      deckRight + 26 * scale,
      waterY + 44 * scale,
      width - 28 * scale,
      Math.min(groundY - 26 * scale, baitY - baitRadius - 8),
    ),
    baits: Array.from({ length: BAIT_COUNT }, (_, i) => ({
      x: width / 2 + (i - (BAIT_COUNT - 1) / 2) * (baitRadius * 2 + 16),
      y: baitY,
    })),
    baitRadius,
    slots: Array.from({ length: BOX_SIZE }, (_, i) => ({ x: slotStart + i * slotGap, y: 48 })),
    slotGap,
    stops: (landscape ? STOPS_LANDSCAPE : STOPS_PORTRAIT).map((p) => ({
      x: p.x * width,
      y: p.y * height,
    })),
    stopRadius: Math.max(MIN_TOUCH, 44 * scale),
    cards: cards(field, landscape),
  }
}

const pool = (left: number, top: number, right: number, bottom: number): Rect => ({
  x: left,
  y: top,
  width: Math.max(0, right - left),
  height: Math.max(0, bottom - top),
})

/** Hochkant 2×2, quer vier nebeneinander. Der Haus-Knopf oben links bleibt frei. */
function cards({ width, height }: Field, landscape: boolean): Rect[] {
  const columns = landscape ? PLAYER_COUNT : 2
  const rows = PLAYER_COUNT / columns
  const gap = 16
  const top = HOME_AREA
  const w = Math.max(0, Math.min(260, (width - gap * (columns + 1)) / columns))
  const h = Math.max(0, Math.min(w * 1.45, (height - top - gap * rows) / rows))
  const left = (width - columns * w - (columns - 1) * gap) / 2
  const offset = top + Math.max(0, height - top - gap - rows * h - (rows - 1) * gap) / 2

  return Array.from({ length: PLAYER_COUNT }, (_, i) => ({
    x: left + (i % columns) * (w + gap),
    y: offset + Math.floor(i / columns) * (h + gap),
    width: w,
    height: h,
  }))
}

export function isEmpty({ width, height }: Field): boolean {
  return !(width > 0 && height > 0)
}

export function cardAt(l: Layout, point: Point): number | null {
  const index = l.cards.findIndex(
    (c) =>
      point.x >= c.x && point.x <= c.x + c.width && point.y >= c.y && point.y <= c.y + c.height,
  )
  return index < 0 ? null : index
}

export function stopAt(l: Layout, point: Point): number | null {
  const index = l.stops.findIndex(
    (s) => Math.hypot(point.x - s.x, point.y - s.y) <= l.stopRadius * 1.15,
  )
  return index < 0 ? null : index
}

export function baitAt(l: Layout, point: Point): number | null {
  const index = l.baits.findIndex(
    (b) => Math.hypot(point.x - b.x, point.y - b.y) <= l.baitRadius * 1.15,
  )
  return index < 0 ? null : index
}

/** Trefferradius um einen Fisch, großzügig für kleine Finger. */
export function catchRadius(l: Layout): number {
  return Math.max(48, Math.min(l.field.width, l.field.height) * 0.14)
}

/** Relative Wurfstelle (0 bis 1) zum Tipp. Tipps neben das Wasser treffen dessen nächsten Rand. */
export function castTo(l: Layout, x: number): number {
  const span = l.hook.right - l.hook.left
  return span <= 0 ? 0 : clamp((x - l.hook.left) / span, 0, 1)
}

export function hookX(l: Layout, cast: number): number {
  return l.hook.left + (l.hook.right - l.hook.left) * cast
}

/** Stützpunkte des Wegs zwischen zwei benachbarten Stationen: Anfang, zwei Kontrollpunkte, Ende. */
export function roadCurve(l: Layout, index: number): [Point, Point, Point, Point] | null {
  const a = l.stops[index]
  const b = l.stops[index + 1]
  if (!a || !b) return null
  if (l.landscape) {
    const x = (a.x + b.x) / 2
    return [a, { x, y: a.y }, { x, y: b.y }, b]
  }
  const y = (a.y + b.y) / 2
  return [a, { x: a.x, y }, { x: b.x, y }, b]
}

/** Punkt auf dem Weg. `position` zählt in Stationen: 0 ist die erste, 0.5 auf halbem Weg zur zweiten. */
export function roadPoint(l: Layout, position: number): Point {
  const index = clamp(Math.floor(position), 0, l.stops.length - 2)
  const curve = roadCurve(l, index)
  if (!curve) return { x: 0, y: 0 }
  const t = clamp(position - index, 0, 1)
  const u = 1 - t
  const at = (key: 'x' | 'y') =>
    u * u * u * curve[0][key] +
    3 * u * u * t * curve[1][key] +
    3 * u * t * t * curve[2][key] +
    t * t * t * curve[3][key]
  return { x: at('x'), y: at('y') }
}
