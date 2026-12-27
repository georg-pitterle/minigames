import { describe, expect, it } from 'vitest'
import { FAR, GATE_Z, SQUAD_Z, WIDTH } from './field'
import { cardRects, rectAt } from './layout'
import { project, unproject } from './projection'

const PHONE = { width: 390, height: 844 }
const SIZES = [PHONE, { width: 320, height: 568 }, { width: 1280, height: 720 }]

describe('project', () => {
  it('lässt sich umkehren, auch im Trichter und neben der Mitte', () => {
    for (const size of SIZES) {
      for (const x of [0.5, 2.5, 4.5, 6, 8.5]) {
        for (const z of [0, SQUAD_Z, GATE_Z, 16, FAR]) {
          const back = unproject(project(x, z, size), size)
          expect(back.x).toBeCloseTo(x)
          expect(back.z).toBeCloseTo(z)
        }
      }
    }
  })

  it('bleibt endlich, wenn der Finger das Bild verlässt', () => {
    for (const y of [-900, -PHONE.height, 2000]) {
      const { x, z } = unproject({ x: 195, y }, PHONE)
      expect(x).toBeCloseTo(WIDTH / 2)
      expect(z).toBeGreaterThanOrEqual(0)
      expect(z).toBeLessThanOrEqual(FAR)
    }
  })

  it('zeigt am Trupp die ganze Feldbreite', () => {
    for (const size of SIZES) {
      expect(project(0, SQUAD_Z, size).x).toBeGreaterThanOrEqual(0)
      expect(project(WIDTH, SQUAD_Z, size).x).toBeLessThanOrEqual(size.width)
    }
  })
})

describe('cardRects', () => {
  it('passt in jedes Fenster und trifft die angetippte Karte', () => {
    for (const size of [...SIZES, { width: 740, height: 340 }]) {
      const rects = cardRects(size, 3)
      rects.forEach((r, i) => {
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.x + r.width).toBeLessThanOrEqual(size.width)
        expect(r.y + r.height).toBeLessThanOrEqual(size.height)
        expect(rectAt(rects, { x: r.x + r.width / 2, y: r.y + r.height / 2 })).toBe(i)
      })
      expect(rectAt(rects, { x: 1, y: 1 })).toBe(-1)
    }
  })
})
