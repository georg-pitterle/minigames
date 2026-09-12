import { describe, expect, it } from 'vitest'
import { bodyWidth, headAngle, tongueOut } from './draw'

describe('headAngle', () => {
  it('dreht den Kopf in Laufrichtung', () => {
    expect(headAngle('right')).toBe(0)
    expect(headAngle('down')).toBe(Math.PI / 2)
    expect(headAngle('left')).toBe(Math.PI)
    expect(headAngle('up')).toBe(-Math.PI / 2)
  })
})

describe('bodyWidth', () => {
  it('ist hinter dem Kopf breit und am Schwanz schmal', () => {
    expect(bodyWidth(0, 10)).toBeCloseTo(0.8)
    expect(bodyWidth(9, 10)).toBeCloseTo(0.45)
  })

  it('verjüngt sich gleichmäßig', () => {
    expect(bodyWidth(2, 5)).toBeCloseTo(0.625)
  })

  it('bleibt bei einem einzelnen Segment breit und außerhalb des Bereichs geklemmt', () => {
    expect(bodyWidth(0, 1)).toBeCloseTo(0.8)
    expect(bodyWidth(20, 10)).toBeCloseTo(0.45)
  })
})

describe('tongueOut', () => {
  it('zeigt die Zunge in den ersten 0,25 s jeder Periode', () => {
    expect(tongueOut(0)).toBe(true)
    expect(tongueOut(0.24)).toBe(true)
    expect(tongueOut(0.25)).toBe(false)
    expect(tongueOut(1.49)).toBe(false)
  })

  it('wiederholt sich alle 1,5 s, auch für negative Uhrzeiten', () => {
    expect(tongueOut(1.5)).toBe(true)
    expect(tongueOut(1.6)).toBe(true)
    expect(tongueOut(-0.1)).toBe(false)
    expect(tongueOut(-1.4)).toBe(true)
  })
})
