import { describe, expect, it } from 'vitest'
import { baitAt, cardAt, castTo, type Field, hookX, layout, roadPoint, stopAt } from './layout'

const FIELDS: Record<string, Field> = {
  hoch: { width: 390, height: 844 },
  klein: { width: 320, height: 568 },
  quer: { width: 844, height: 390 },
  kleinQuer: { width: 568, height: 320 },
  tablet: { width: 820, height: 1180 },
  desktop: { width: 1600, height: 900 },
}

describe.each(Object.entries(FIELDS))('layout %s', (_, field) => {
  const l = layout(field)

  it('hält Karten groß genug, im Feld und überlappungsfrei', () => {
    for (const [i, a] of l.cards.entries()) {
      expect(a.width).toBeGreaterThanOrEqual(64)
      expect(a.height).toBeGreaterThanOrEqual(64)
      expect(a.x).toBeGreaterThanOrEqual(0)
      expect(a.x + a.width).toBeLessThanOrEqual(field.width)
      expect(a.y).toBeGreaterThanOrEqual(80)
      expect(a.y + a.height).toBeLessThanOrEqual(field.height)
      for (const b of l.cards.slice(i + 1)) {
        expect(a.x + a.width <= b.x || a.y + a.height <= b.y).toBe(true)
      }
      expect(cardAt(l, { x: a.x + a.width / 2, y: a.y + a.height / 2 })).toBe(i)
    }
  })

  it('hält Stationen groß genug, im Feld und überlappungsfrei', () => {
    expect(l.stopRadius * 2).toBeGreaterThanOrEqual(64)
    for (const [i, a] of l.stops.entries()) {
      expect(a.x - l.stopRadius).toBeGreaterThanOrEqual(0)
      expect(a.x + l.stopRadius).toBeLessThanOrEqual(field.width)
      expect(a.y + l.stopRadius).toBeLessThanOrEqual(field.height)
      for (const b of l.stops.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(l.stopRadius * 2.3)
      }
      expect(stopAt(l, a)).toBe(i)
    }
  })

  it('hält Köder-Knöpfe groß genug, im Feld und unter dem Schwimmbereich', () => {
    expect(l.baitRadius * 2).toBeGreaterThanOrEqual(64)
    for (const [i, b] of l.baits.entries()) {
      expect(b.x - l.baitRadius).toBeGreaterThanOrEqual(0)
      expect(b.x + l.baitRadius).toBeLessThanOrEqual(field.width)
      expect(b.y + l.baitRadius).toBeLessThanOrEqual(field.height)
      expect(b.y - l.baitRadius).toBeGreaterThanOrEqual(l.bay.y + l.bay.height)
      expect(baitAt(l, b)).toBe(i)
    }
  })

  it('legt die Fischkiste neben den Haus-Knopf', () => {
    expect((l.slots[0]?.x ?? 0) - l.slotGap / 2).toBeGreaterThanOrEqual(80)
    expect((l.slots[4]?.x ?? 0) + l.slotGap / 2).toBeLessThanOrEqual(field.width)
  })

  it('lässt über und unter der Wasserlinie Platz', () => {
    expect(l.hook.right).toBeGreaterThan(l.hook.left)
    expect(l.hook.y).toBeGreaterThan(l.waterY)
    for (const pool of [l.lake, l.bay]) {
      expect(pool.width).toBeGreaterThan(100)
      expect(pool.height).toBeGreaterThan(60)
      expect(pool.x + pool.width).toBeLessThan(field.width)
    }
    expect(l.peak.bottom).toBeLessThan(l.streamY)
  })
})

describe('castTo', () => {
  const l = layout({ width: 390, height: 844 })

  it('ist die Umkehrung von hookX', () => {
    expect(castTo(l, hookX(l, 0.3))).toBeCloseTo(0.3)
  })

  it('klemmt Tipps neben das Wasser an dessen Rand', () => {
    expect(castTo(l, 0)).toBe(0)
    expect(castTo(l, 9999)).toBe(1)
  })
})

describe('roadPoint', () => {
  it('beginnt und endet genau an den Stationen', () => {
    const l = layout({ width: 390, height: 844 })
    expect(roadPoint(l, 0)).toEqual(l.stops[0])
    expect(roadPoint(l, 1).x).toBeCloseTo(l.stops[1]?.x ?? 0)
    expect(roadPoint(l, 4).y).toBeCloseTo(l.stops[4]?.y ?? 0)
  })
})

it('liefert bei Feldgröße 0 nur endliche Zahlen', () => {
  const l = layout({ width: 0, height: 0 })
  expect(Number.isFinite(castTo(l, 10))).toBe(true)
  const numbers = JSON.stringify(l)
  expect(numbers).not.toContain('null')
})
