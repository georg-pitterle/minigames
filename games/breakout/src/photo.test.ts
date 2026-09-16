import type { Face } from '@walker/core'
import { describe, expect, it } from 'vitest'
import { averageColors, coverCrop, faceFocus, type SourceCrop } from './photo'

function face(file: string, x: number, y: number): Face {
  return { file, x, y, size: 0.3 }
}

function expectCrop(actual: SourceCrop, expected: SourceCrop): void {
  expect(actual.sx).toBeCloseTo(expected.sx)
  expect(actual.sy).toBeCloseTo(expected.sy)
  expect(actual.sw).toBeCloseTo(expected.sw)
  expect(actual.sh).toBeCloseTo(expected.sh)
}

type Rgb = readonly [number, number, number]

function pixels(width: number, height: number, color: (x: number, y: number) => Rgb) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = color(x, y)
      const i = (y * width + x) * 4
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
      data[i + 3] = 255
    }
  }
  return data
}

describe('faceFocus', () => {
  it('mittelt die Gesichter des Fotos und ignoriert fremde', () => {
    const faces = [face('a.jpg', 0.2, 0.4), face('a.jpg', 0.6, 0.6), face('b.jpg', 0.9, 0.9)]
    const focus = faceFocus(faces, 'a.jpg')
    expect(focus.x).toBeCloseTo(0.4)
    expect(focus.y).toBeCloseTo(0.5)
  })

  it('nimmt die Bildmitte, wenn kein Gesicht zum Foto gehört', () => {
    expect(faceFocus([face('b.jpg', 0.9, 0.9)], 'a.jpg')).toEqual({ x: 0.5, y: 0.5 })
  })
})

describe('coverCrop', () => {
  it('schneidet ein Hochformat für ein quadratisches Feld um den Fokus', () => {
    const crop = coverCrop(
      { width: 1000, height: 2000 },
      { width: 400, height: 400 },
      { x: 0.5, y: 0.5 },
    )
    expectCrop(crop, { sx: 0, sy: 500, sw: 1000, sh: 1000 })
  })

  it('klemmt den Ausschnitt am unteren und oberen Bildrand', () => {
    const image = { width: 1000, height: 2000 }
    const area = { width: 400, height: 400 }
    expectCrop(coverCrop(image, area, { x: 0.5, y: 0.9 }), { sx: 0, sy: 1000, sw: 1000, sh: 1000 })
    expectCrop(coverCrop(image, area, { x: 0.5, y: 0.1 }), { sx: 0, sy: 0, sw: 1000, sh: 1000 })
  })

  it('behält das Seitenverhältnis des Feldes und bleibt im Querformat-Bild', () => {
    const image = { width: 3000, height: 2000 }
    const crop = coverCrop(image, { width: 400, height: 300 }, { x: 0.95, y: 0.5 })
    expect(crop.sw / crop.sh).toBeCloseTo(400 / 300)
    expectCrop(crop, { sx: 3000 - 8000 / 3, sy: 0, sw: 8000 / 3, sh: 2000 })
  })

  it('nimmt das ganze Bild, wenn das Feld keine Fläche hat', () => {
    const crop = coverCrop(
      { width: 800, height: 600 },
      { width: 0, height: 300 },
      { x: 0.5, y: 0.5 },
    )
    expectCrop(crop, { sx: 0, sy: 0, sw: 800, sh: 600 })
  })
})

describe('averageColors', () => {
  const redBlue = pixels(2, 1, (x) => (x === 0 ? [255, 0, 0] : [0, 0, 255]))

  it('gibt jedem Block seine Farbe', () => {
    expect(averageColors(redBlue, 2, 1, 2, 1)).toEqual(['#ff0000', '#0000ff'])
  })

  it('mittelt verschiedene Farben in einem Block', () => {
    expect(averageColors(redBlue, 2, 1, 1, 1)).toEqual(['#800080'])
  })

  it('liefert die Blöcke Reihe für Reihe', () => {
    const quadrants = pixels(4, 4, (x, y): Rgb => {
      if (y < 2) return x < 2 ? [255, 0, 0] : [0, 255, 0]
      return x < 2 ? [0, 0, 255] : [255, 255, 255]
    })
    expect(averageColors(quadrants, 4, 4, 2, 2)).toEqual([
      '#ff0000',
      '#00ff00',
      '#0000ff',
      '#ffffff',
    ])
  })
})
