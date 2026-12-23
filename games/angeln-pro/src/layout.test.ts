import { describe, expect, it } from 'vitest'
import {
  actionButton,
  type Button,
  cardButtons,
  frameOf,
  hafenButtons,
  menuButtons,
  pageButtons,
  pressAt,
  toScene,
  toSpot,
} from './layout'
import { createGame } from './logic'
import { emptySave } from './save'

const SIZES = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
  { width: 568, height: 320 },
  { width: 820, height: 1180 },
  { width: 1600, height: 900 },
]

const overlaps = (a: Button, b: Button) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

describe.each(SIZES)('Bild $width × $height', (size) => {
  it('hält Knöpfe im Bild, tippbar groß und getrennt', () => {
    for (const set of [
      menuButtons(size),
      hafenButtons(size),
      cardButtons(size, ['a', 'b']),
      [actionButton(size, 'heben')],
      pageButtons(size),
    ]) {
      for (const [i, b] of set.entries()) {
        expect(b.x).toBeGreaterThanOrEqual(0)
        expect(b.y).toBeGreaterThanOrEqual(0)
        expect(b.x + b.width).toBeLessThanOrEqual(size.width)
        expect(b.y + b.height).toBeLessThanOrEqual(size.height)
        expect(b.width).toBeGreaterThanOrEqual(44)
        expect(b.height).toBeGreaterThanOrEqual(38)
        for (const other of set.slice(i + 1)) expect(overlaps(b, other)).toBe(false)
      }
    }
  })

  it('rechnet Tipps und Wasserstellen verlustfrei um', () => {
    const f = frameOf(size)
    const p = toScene(f, { x: 0.3, y: 0.4 })
    const back = toSpot(f, { x: p.x * f.scale, y: p.y * f.scale })
    expect(back.x).toBeCloseTo(0.3)
    expect(back.y).toBeCloseTo(0.4)
  })
})

it('macht aus Tipps in den Himmel keinen Wurf und aus Feldgröße 0 gar nichts', () => {
  const state = { ...createGame(emptySave()), mode: 'level' as const }
  const size = { width: 390, height: 844 }
  expect(pressAt(state, { x: 200, y: 100 }, size)).toEqual({ button: null, at: null })
  expect(pressAt(state, { x: 200, y: 600 }, size)?.at).not.toBeNull()
  expect(pressAt(state, { x: 0, y: 0 }, { width: 0, height: 0 })).toBeNull()
})
