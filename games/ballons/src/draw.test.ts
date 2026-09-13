import { describe, expect, it } from 'vitest'
import { PALETTE, progressLayout, swayOffset } from './draw'
import { COLOR_COUNT } from './logic'

describe('PALETTE', () => {
  it('hat eine Farbe für jeden Farbindex der Logik', () => {
    expect(PALETTE).toHaveLength(COLOR_COUNT)
  })
})

describe('progressLayout', () => {
  it('nimmt die volle Symbolgröße, wenn Platz ist', () => {
    expect(progressLayout(5, 400)).toEqual({ size: 32, perRow: 5, rows: 1 })
  })

  it('verkleinert die Symbole, solange sie mindestens 14 px groß bleiben', () => {
    const layout = progressLayout(23, 400)
    expect(layout.size).toBeCloseTo(400 / 23)
    expect(layout.perRow).toBe(23)
    expect(layout.rows).toBe(1)
  })

  it('bricht bei 14 px in eine zweite Zeile um', () => {
    expect(progressLayout(41, 400)).toEqual({ size: 14, perRow: 28, rows: 2 })
  })
})

describe('swayOffset', () => {
  it('pendelt höchstens 6 px zur Seite', () => {
    for (let clock = 0; clock < 10; clock += 0.37) {
      expect(Math.abs(swayOffset(clock, 1.3))).toBeLessThanOrEqual(6)
    }
  })
})
