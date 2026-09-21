import type { Point } from '@walker/core'
import { type Cell, COLS, MENU_TILE_COUNT, ROWS } from './levels'

export type Field = { readonly width: number; readonly height: number }

export type Rect = {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export type Layout = {
  /** Feldgröße, aus der alles gerechnet wurde. */
  readonly width: number
  readonly height: number
  readonly margin: number
  /** Kantenlänge einer Zelle in Pixeln. */
  readonly cell: number
  /** Das ganze Raster, COLS × ROWS Zellen groß. */
  readonly grid: Rect
  /** Die Teile-Leiste am unteren Rand über die volle Breite. */
  readonly bar: Rect
  /** Trefferflächen der sieben Leisten-Knöpfe, lückenlos nebeneinander. */
  readonly buttons: readonly Rect[]
  /** Kachelflächen des Startbilds. */
  readonly tiles: readonly Rect[]
  /** Der Weiter-Knopf auf dem Geschafft-Bild. */
  readonly next: Rect
}

const MARGIN_MIN = 12
const MARGIN_SHARE = 0.03
const BAR_MIN = 72
const BAR_SHARE = 0.12
const CELL_MIN = 18
export const BAR_BUTTONS = 7

/**
 * Rechnet alle Pixelmaße aus der Feldgröße. Wird jeden Frame neu aufgerufen, damit Drehen und
 * Fenstergröße die Bahn mitwandern lassen; der Bauplan in Zellen bleibt unberührt.
 */
export function layout(field: Field): Layout {
  const { width, height } = field
  const short = Math.min(width, height)
  const margin = Math.max(MARGIN_MIN, MARGIN_SHARE * short)
  const barHeight = Math.max(BAR_MIN, BAR_SHARE * height)
  const bar: Rect = { x: 0, y: height - barHeight, width, height: barHeight }

  const availWidth = width - 2 * margin
  const availHeight = height - barHeight - 2 * margin
  // Unter CELL_MIN bleibt die Zelle stehen; das Raster wird dann abgeschnitten gezeichnet.
  const cell = Math.max(CELL_MIN, Math.min(availWidth / COLS, availHeight / ROWS))

  const gridWidth = cell * COLS
  const gridHeight = cell * ROWS
  const grid: Rect = {
    x: (width - gridWidth) / 2,
    y: (height - barHeight - gridHeight) / 2,
    width: gridWidth,
    height: gridHeight,
  }

  const buttons: Rect[] = []
  for (let i = 0; i < BAR_BUTTONS; i += 1) {
    const x0 = (i * width) / BAR_BUTTONS
    const x1 = ((i + 1) * width) / BAR_BUTTONS
    buttons.push({ x: x0, y: bar.y, width: x1 - x0, height: bar.height })
  }

  // Breit genug für ▶ und Beschriftung, mittig im unteren Drittel über der Leiste.
  const nextWidth = Math.min(width - 2 * margin, Math.max(220, 0.6 * short))
  const nextHeight = Math.max(64, 0.14 * short)
  const next: Rect = {
    x: (width - nextWidth) / 2,
    y: Math.max(margin, height - barHeight - nextHeight - 2 * margin),
    width: nextWidth,
    height: nextHeight,
  }

  return {
    width,
    height,
    margin,
    cell,
    grid,
    bar,
    buttons,
    tiles: menuTiles(field, MENU_TILE_COUNT),
    next,
  }
}

const usable = (l: Layout) => l.width > 0 && l.height > 0

/** Ob ein Tipp im Rechteck liegt. */
export function inRect(r: Rect, point: Point): boolean {
  return point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height
}

/** Deutet eine Pixelposition als Zelle, oder `null` außerhalb des Rasters. */
export function cellAt(l: Layout, point: Point): Cell | null {
  if (!usable(l)) return null
  const col = Math.floor((point.x - l.grid.x) / l.cell)
  const row = Math.floor((point.y - l.grid.y) / l.cell)
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null
  return { col, row }
}

/** Das Pixelrechteck einer Zelle. */
export function cellRect(l: Layout, cell: Cell): Rect {
  return {
    x: l.grid.x + cell.col * l.cell,
    y: l.grid.y + cell.row * l.cell,
    width: l.cell,
    height: l.cell,
  }
}

/** Der Index der Startbild-Kachel unter dem Tipp, oder `null` daneben. */
export function tileAt(l: Layout, point: Point): number | null {
  if (!usable(l)) return null
  for (let i = 0; i < l.tiles.length; i += 1) {
    const r = l.tiles[i]
    if (r && inRect(r, point)) return i
  }
  return null
}

/** Der Index des Leisten-Knopfs unter dem Tipp, oder `null` daneben. */
export function buttonAt(l: Layout, point: Point): number | null {
  if (!usable(l)) return null
  if (point.y < l.bar.y || point.y > l.bar.y + l.bar.height) return null
  const index = Math.floor((point.x / l.bar.width) * BAR_BUTTONS)
  if (index < 0 || index >= BAR_BUTTONS) return null
  return index
}

const COLUMNS_MIN = 2
const COLUMNS_MAX = 6
/** Oben frei für den Haus-Knopf: 12 px Abstand plus 64 px Trefferfläche, dazu etwas Luft. */
const HOME_CLEARANCE = 84

/**
 * Kachelflächen des Startbilds: quadratisch, Abstand gleich dem Rand, mittig. Die Spaltenzahl
 * (zwei bis sechs) ist die, bei der die Kacheln am größten werden; bei Gleichstand die kleinere.
 * Oben bleibt Platz für den Haus-Knopf, damit er keine Kachel verdeckt.
 */
export function menuTiles(field: Field, count: number): Rect[] {
  const { width, height } = field
  const short = Math.min(width, height)
  const gap = Math.max(MARGIN_MIN, MARGIN_SHARE * short)
  const top = Math.max(gap, HOME_CLEARANCE)

  const sideFor = (columns: number): number => {
    const rows = Math.ceil(count / columns)
    const byWidth = (width - 2 * gap - (columns - 1) * gap) / columns
    const byHeight = (height - top - gap - (rows - 1) * gap) / rows
    return Math.max(0, Math.min(byWidth, byHeight))
  }
  let columns = COLUMNS_MIN
  for (let c = COLUMNS_MIN + 1; c <= COLUMNS_MAX; c += 1) {
    if (sideFor(c) > sideFor(columns)) columns = c
  }
  const rows = Math.ceil(count / columns)
  const side = sideFor(columns)

  const blockWidth = columns * side + (columns - 1) * gap
  const blockHeight = rows * side + (rows - 1) * gap
  const originX = (width - blockWidth) / 2
  const originY = top + (height - top - gap - blockHeight) / 2

  const tiles: Rect[] = []
  for (let i = 0; i < count; i += 1) {
    const col = i % columns
    const row = Math.floor(i / columns)
    tiles.push({
      x: originX + col * (side + gap),
      y: originY + row * (side + gap),
      width: side,
      height: side,
    })
  }
  return tiles
}
