import { describe, expect, test } from 'vitest'
import { buttonAt, cellAt, cellRect, layout, menuTiles, tileAt } from './layout'
import { COLS, ROWS } from './levels'

const portrait = { width: 400, height: 800 }
const landscape = { width: 800, height: 400 }

function at<T>(arr: readonly T[], i: number): T {
  const value = arr[i]
  if (value === undefined) throw new Error(`kein Element ${i}`)
  return value
}

describe('layout', () => {
  test('Raster liegt vollständig über der Leiste und im Rand — Hochformat', () => {
    const l = layout(portrait)
    expect(l.grid.x).toBeGreaterThanOrEqual(l.margin - 1e-6)
    expect(l.grid.y).toBeGreaterThanOrEqual(l.margin - 1e-6)
    expect(l.grid.x + l.grid.width).toBeLessThanOrEqual(portrait.width - l.margin + 1e-6)
    expect(l.grid.y + l.grid.height).toBeLessThanOrEqual(l.bar.y + 1e-6)
  })

  test('Raster liegt vollständig über der Leiste und im Rand — Querformat', () => {
    const l = layout(landscape)
    expect(l.grid.x).toBeGreaterThanOrEqual(l.margin - 1e-6)
    expect(l.grid.y).toBeGreaterThanOrEqual(l.margin - 1e-6)
    expect(l.grid.x + l.grid.width).toBeLessThanOrEqual(landscape.width - l.margin + 1e-6)
    expect(l.grid.y + l.grid.height).toBeLessThanOrEqual(l.bar.y + 1e-6)
  })

  test('Raster ist 8 mal 10 Zellen', () => {
    const l = layout(portrait)
    expect(l.grid.width).toBeCloseTo(l.cell * COLS)
    expect(l.grid.height).toBeCloseTo(l.cell * ROWS)
  })

  test('Zellgröße fällt nicht unter 18 px', () => {
    const tiny = layout({ width: 80, height: 120 })
    expect(tiny.cell).toBeGreaterThanOrEqual(18)
  })

  test('cellAt trifft die richtige Zelle an den Zellgrenzen', () => {
    const l = layout(portrait)
    const inside = { x: l.grid.x + 2.5 * l.cell, y: l.grid.y + 4.5 * l.cell }
    expect(cellAt(l, inside)).toEqual({ col: 2, row: 4 })
    // Die linke obere Ecke gehört zur Zelle 0,0.
    expect(cellAt(l, { x: l.grid.x, y: l.grid.y })).toEqual({ col: 0, row: 0 })
    // Die Grenze zwischen Zelle 0 und 1 gehört zur höheren Zelle.
    expect(cellAt(l, { x: l.grid.x + l.cell, y: l.grid.y })).toEqual({ col: 1, row: 0 })
  })

  test('cellAt außerhalb des Rasters ergibt null', () => {
    const l = layout(portrait)
    expect(cellAt(l, { x: l.grid.x - 1, y: l.grid.y })).toBeNull()
    expect(cellAt(l, { x: l.grid.x, y: l.grid.y - 1 })).toBeNull()
    expect(cellAt(l, { x: l.grid.x + COLS * l.cell, y: l.grid.y })).toBeNull()
    expect(cellAt(l, { x: l.grid.x, y: l.grid.y + ROWS * l.cell })).toBeNull()
  })

  test('cellRect ist die Umkehrung von cellAt', () => {
    const l = layout(portrait)
    const rect = cellRect(l, { col: 3, row: 7 })
    expect(cellAt(l, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })).toEqual({
      col: 3,
      row: 7,
    })
  })

  test('die sieben Knopfflächen decken die Leiste lückenlos und überschneidungsfrei ab', () => {
    const l = layout(portrait)
    expect(l.buttons).toHaveLength(7)
    expect(at(l.buttons, 0).x).toBeCloseTo(0)
    const last = at(l.buttons, 6)
    expect(last.x + last.width).toBeCloseTo(portrait.width)
    for (let i = 1; i < 7; i += 1) {
      const cur = at(l.buttons, i)
      const prev = at(l.buttons, i - 1)
      expect(cur.x).toBeCloseTo(prev.x + prev.width)
      expect(cur.y).toBe(l.bar.y)
      expect(cur.height).toBe(l.bar.height)
    }
  })

  test('buttonAt trifft den Knopf unter dem Tipp, sonst null', () => {
    const l = layout(portrait)
    const b3 = at(l.buttons, 3)
    expect(buttonAt(l, { x: b3.x + b3.width / 2, y: b3.y + 2 })).toBe(3)
    expect(buttonAt(l, { x: 5, y: l.bar.y - 1 })).toBeNull()
  })

  test('menuTiles: zwei Spalten, quadratisch, innerhalb des Feldes', () => {
    const tiles = menuTiles(portrait, 7)
    expect(tiles).toHaveLength(7)
    for (const t of tiles) {
      expect(t.width).toBeCloseTo(t.height)
      expect(t.x).toBeGreaterThanOrEqual(0)
      expect(t.y).toBeGreaterThanOrEqual(0)
      expect(t.x + t.width).toBeLessThanOrEqual(portrait.width + 1e-6)
      expect(t.y + t.height).toBeLessThanOrEqual(portrait.height + 1e-6)
    }
    // Zwei Spalten: die ersten beiden Kacheln teilen sich eine Zeile.
    expect(at(tiles, 0).y).toBeCloseTo(at(tiles, 1).y)
    expect(at(tiles, 0).x).toBeLessThan(at(tiles, 1).x)
    expect(at(tiles, 2).y).toBeGreaterThan(at(tiles, 0).y)
  })

  test('menuTiles: bei vielen Kacheln mehr Spalten, wenn die Kacheln dadurch größer werden', () => {
    const tiles = menuTiles(portrait, 17)
    // Drei Spalten im Hochformat: Kachel 0..2 in einer Zeile.
    expect(at(tiles, 2).y).toBeCloseTo(at(tiles, 0).y)
    expect(at(tiles, 3).y).toBeGreaterThan(at(tiles, 0).y)
    for (const t of tiles) expect(t.y + t.height).toBeLessThanOrEqual(portrait.height + 1e-6)
    expect(at(tiles, 0).width).toBeGreaterThan(100)
    // Der Haus-Knopf oben links (bis 76 px) verdeckt keine Kachel.
    for (const t of tiles) expect(t.y).toBeGreaterThanOrEqual(76)
  })

  test('Weiter-Knopf liegt über der Leiste und im Feld', () => {
    for (const field of [portrait, landscape]) {
      const l = layout(field)
      expect(l.next.x).toBeGreaterThanOrEqual(0)
      expect(l.next.x + l.next.width).toBeLessThanOrEqual(field.width + 1e-6)
      expect(l.next.y + l.next.height).toBeLessThanOrEqual(l.bar.y + 1e-6)
    }
  })

  test('Layout enthält die Kacheln, tileAt trifft sie', () => {
    const l = layout(portrait)
    expect(l.tiles.length).toBeGreaterThan(0)
    const t2 = at(l.tiles, 2)
    expect(tileAt(l, { x: t2.x + t2.width / 2, y: t2.y + t2.height / 2 })).toBe(2)
    expect(tileAt(l, { x: -5, y: -5 })).toBeNull()
  })
})
