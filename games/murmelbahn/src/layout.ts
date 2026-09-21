import type { Point } from '@walker/core'
import { type Cell, COLS, MENU_TILE_COUNT, ROWS } from './levels'

export type Field = { readonly width: number; readonly height: number }

export type Rect = {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export type Circle = { readonly x: number; readonly y: number; readonly radius: number }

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
  /** Das große ▶ auf dem Geschafft-Bild. */
  readonly play: Circle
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

  const play: Circle = {
    x: width / 2,
    y: (height - barHeight) / 2,
    radius: Math.max(40, 0.12 * short),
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
    play,
  }
}

const usable = (l: Layout) => l.width > 0 && l.height > 0

/** Ob ein Tipp im ▶-Kreis liegt. */
export function inCircle(c: Circle, point: Point): boolean {
  return Math.hypot(point.x - c.x, point.y - c.y) <= c.radius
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
    if (!r) continue
    if (point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height) {
      return i
    }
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

/**
 * Kachelflächen des Startbilds: zwei Spalten, quadratisch, Abstand gleich dem Rand, mittig.
 */
export function menuTiles(field: Field, count: number): Rect[] {
  const { width, height } = field
  const short = Math.min(width, height)
  const gap = Math.max(MARGIN_MIN, MARGIN_SHARE * short)
  const columns = 2
  const rows = Math.ceil(count / columns)

  const byWidth = (width - 2 * gap - (columns - 1) * gap) / columns
  const byHeight = (height - 2 * gap - (rows - 1) * gap) / rows
  const side = Math.max(0, Math.min(byWidth, byHeight))

  const blockWidth = columns * side + (columns - 1) * gap
  const blockHeight = rows * side + (rows - 1) * gap
  const originX = (width - blockWidth) / 2
  const originY = (height - blockHeight) / 2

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
