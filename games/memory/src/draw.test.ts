import { describe, expect, it } from 'vitest'
import { FOUND_SECONDS, flipView, foundBounce, SHAPE_COLORS, SHAPE_DRAWERS } from './draw'
import { FLIP_SECONDS, SHAPE_COUNT } from './logic'

describe('Ersatzformen', () => {
  it('haben je Formindex der Logik eine Zeichnung und eine eigene Farbe', () => {
    expect(SHAPE_DRAWERS).toHaveLength(SHAPE_COUNT)
    expect(SHAPE_COLORS).toHaveLength(SHAPE_COUNT)
    expect(new Set(SHAPE_COLORS).size).toBe(SHAPE_COUNT)
  })
})

describe('flipView', () => {
  it('zeigt beim Aufdecken erst den Rücken, ab der halben Drehung das Bild', () => {
    expect(flipView({ up: true, age: 0 })).toEqual({ scale: 1, front: false })
    expect(flipView({ up: true, age: FLIP_SECONDS * 0.4 }).front).toBe(false)
    expect(flipView({ up: true, age: FLIP_SECONDS * 0.6 }).front).toBe(true)
    expect(flipView({ up: true, age: FLIP_SECONDS }).scale).toBeCloseTo(1)
  })

  it('ist in der Mitte der Drehung schmal', () => {
    expect(flipView({ up: false, age: FLIP_SECONDS / 2 }).scale).toBeCloseTo(0)
  })

  it('zeigt eine frisch ausgeteilte Karte ohne Drehung von hinten', () => {
    expect(flipView({ up: false, age: FLIP_SECONDS })).toEqual({ scale: 1, front: false })
  })
})

describe('foundBounce', () => {
  it('bleibt ohne Fund und nach dem Hüpfen bei 1', () => {
    expect(foundBounce(null)).toBe(1)
    expect(foundBounce(FOUND_SECONDS)).toBeCloseTo(1)
  })

  it('wächst beim Hüpfen höchstens um 12 Prozent', () => {
    for (let t = 0; t < FOUND_SECONDS; t += 0.05) {
      expect(foundBounce(t)).toBeGreaterThanOrEqual(1)
      expect(foundBounce(t)).toBeLessThanOrEqual(1.12)
    }
  })
})
