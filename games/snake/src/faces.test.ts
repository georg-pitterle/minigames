import { describe, expect, it } from 'vitest'
import faceList from '../../../assets/faces.json'
import { cropSquare, type Face, nextFaceIndex, parseFaces, urlsByFileName } from './faces'

function face(overrides: Partial<Face> = {}): Face {
  return { file: 'a.jpg', x: 0.5, y: 0.5, size: 0.5, ...overrides }
}

describe('parseFaces', () => {
  it('übernimmt gültige Einträge unverändert', () => {
    const result = parseFaces([face(), face({ file: 'b.jpg', size: 1 })])
    expect(result.problems).toEqual([])
    expect(result.faces).toEqual([face(), face({ file: 'b.jpg', size: 1 })])
  })

  it('meldet einen Wert, der keine Liste ist', () => {
    const result = parseFaces({ file: 'a.jpg' })
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual(['faces.json: erwartet eine Liste'])
  })

  it('verwirft Einträge, die keine Objekte sind', () => {
    const result = parseFaces(['a.jpg', null])
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual([
      'faces.json[0]: erwartet ein Objekt',
      'faces.json[1]: erwartet ein Objekt',
    ])
  })

  it('verwirft einen Eintrag ohne file und behält die übrigen', () => {
    const result = parseFaces([{ x: 0.5, y: 0.5, size: 0.5 }, face()])
    expect(result.faces).toEqual([face()])
    expect(result.problems).toEqual(['faces.json[0]: file fehlt oder ist kein nicht-leerer String'])
  })

  it('verwirft Koordinaten außerhalb von 0 bis 1', () => {
    const result = parseFaces([face({ x: 1.2 }), face({ y: -0.1 })])
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual([
      'faces.json[0]: x und y müssen Zahlen zwischen 0 und 1 sein',
      'faces.json[1]: x und y müssen Zahlen zwischen 0 und 1 sein',
    ])
  })

  it('verwirft size 0 und size über 1', () => {
    const result = parseFaces([face({ size: 0 }), face({ size: 1.01 })])
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual([
      'faces.json[0]: size muss größer 0 und höchstens 1 sein',
      'faces.json[1]: size muss größer 0 und höchstens 1 sein',
    ])
  })
})

describe('cropSquare', () => {
  it('schneidet ein Quadrat um den Mittelpunkt', () => {
    expect(cropSquare(face(), 1000, 800)).toEqual({ sx: 300, sy: 200, side: 400 })
  })

  it('bemisst size an der kürzeren Bildseite', () => {
    expect(cropSquare(face({ size: 1 }), 1000, 800)).toEqual({ sx: 100, sy: 0, side: 800 })
  })

  it('schiebt das Quadrat an der linken oberen Ecke ins Bild', () => {
    expect(cropSquare(face({ x: 0, y: 0 }), 1000, 800)).toEqual({ sx: 0, sy: 0, side: 400 })
  })

  it('schiebt das Quadrat an der rechten unteren Ecke ins Bild', () => {
    const crop = cropSquare(face({ x: 1, y: 1 }), 1000, 800)
    expect(crop).toEqual({ sx: 600, sy: 400, side: 400 })
    expect(crop.sx + crop.side).toBeLessThanOrEqual(1000)
    expect(crop.sy + crop.side).toBeLessThanOrEqual(800)
  })
})

describe('nextFaceIndex', () => {
  it('liefert null ohne Gesichter', () => {
    expect(nextFaceIndex(null, 0, () => 0.5)).toBeNull()
  })

  it('liefert 0 bei genau einem Gesicht, auch wenn es eben dran war', () => {
    expect(nextFaceIndex(0, 1, () => 0.5)).toBe(0)
  })

  it('wählt ohne Vorgänger aus allen Gesichtern', () => {
    expect(nextFaceIndex(null, 6, () => 0)).toBe(0)
    expect(nextFaceIndex(null, 6, () => 0.999)).toBe(5)
  })

  it('wiederholt nie das vorige Gesicht', () => {
    for (const r of [0, 0.2, 0.5, 0.8, 0.999999, 1]) {
      const next = nextFaceIndex(3, 6, () => r)
      expect(next).not.toBe(3)
      expect(next).toBeGreaterThanOrEqual(0)
      expect(next).toBeLessThan(6)
    }
  })

  it('erreicht jedes andere Gesicht', () => {
    const seen = new Set([0, 1, 2].map((i) => nextFaceIndex(1, 4, () => (i + 0.5) / 3)))
    expect(seen).toEqual(new Set([0, 2, 3]))
  })

  it('behandelt einen ungültigen Vorgänger wie keinen', () => {
    expect(nextFaceIndex(9, 3, () => 0)).toBe(0)
  })
})

describe('urlsByFileName', () => {
  it('schlüsselt Vite-Pfade nach dem Dateinamen', () => {
    expect(
      urlsByFileName({
        '/assets/personal_images/georg_portrait.jpg': '/assets/georg_portrait-abc123.jpg',
        '/assets/personal_images/katja_grinsen.jpg': '/assets/katja_grinsen-def456.jpg',
      }),
    ).toEqual({
      'georg_portrait.jpg': '/assets/georg_portrait-abc123.jpg',
      'katja_grinsen.jpg': '/assets/katja_grinsen-def456.jpg',
    })
  })
})

describe('assets/faces.json', () => {
  it('ist vollständig gültig', () => {
    const { faces, problems } = parseFaces(faceList)
    expect(problems).toEqual([])
    expect(faces).toHaveLength(faceList.length)
  })
})
