import { describe, expect, it } from 'vitest'
import { PALETTE, shakeOffset, tubeOrigin, visibleUnits } from './draw'
import { COLOR_COUNT, COLORS_BY_ROUND, LIFT, POUR_SECONDS, SHAKE_SECONDS } from './logic'

describe('PALETTE', () => {
  it('hat eine eigene Farbe für jeden Farbindex, auch in der größten Runde', () => {
    expect(PALETTE).toHaveLength(COLOR_COUNT)
    expect(new Set(PALETTE).size).toBe(COLOR_COUNT)
    expect(Math.max(...COLORS_BY_ROUND)).toBeLessThanOrEqual(COLOR_COUNT)
  })
})

describe('shakeOffset', () => {
  it('bewegt nur das geschüttelte Glas, höchstens 12 % seiner Breite', () => {
    const shake = { tube: 1, age: 0 }
    expect(shakeOffset(shake, 0, 50)).toBe(0)
    for (let age = 0; age < SHAKE_SECONDS; age += 0.02) {
      expect(Math.abs(shakeOffset({ tube: 1, age }, 1, 50))).toBeLessThanOrEqual(6)
    }
    expect(shakeOffset({ tube: 1, age: SHAKE_SECONDS }, 1, 50)).toBeCloseTo(0)
  })
})

describe('visibleUnits', () => {
  const pour = { from: 0, to: 1, color: 2, amount: 2, age: 0 }

  it('füllt das Ziel über die Gießdauer auf', () => {
    expect(visibleUnits([0, 2, 2], 1, pour)).toBe(1)
    expect(visibleUnits([0, 2, 2], 1, { ...pour, age: POUR_SECONDS / 2 })).toBe(2)
    expect(visibleUnits([0, 2, 2], 1, { ...pour, age: POUR_SECONDS })).toBe(3)
  })

  it('zeigt jedes andere Glas vollständig', () => {
    expect(visibleUnits([1], 0, pour)).toBe(1)
    expect(visibleUnits([1, 1], 1, null)).toBe(2)
  })
})

describe('tubeOrigin', () => {
  it('hebt ein ausgewähltes Glas um LIFT Glasbreiten an', () => {
    const rect = { x: 10, y: 100, width: 40, height: 180 }
    expect(tubeOrigin({ rect, index: 0, selected: false, shake: null })).toEqual({ x: 10, y: 100 })
    expect(tubeOrigin({ rect, index: 0, selected: true, shake: null }).y).toBe(100 - 40 * LIFT)
  })
})
