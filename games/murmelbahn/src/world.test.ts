import { describe, expect, test } from 'vitest'
import type { Cell, Level, Piece, PieceKind } from './levels'
import { buildWorld, disposeWorld, type Snapshot, stepWorld, tracePath } from './world'

const STEP = 1 / 120

function bareLevel(over: Partial<Level> = {}): Level {
  return {
    id: 0,
    start: { col: 4, row: 0 },
    targets: [],
    fixed: [],
    stock: { rampe: 0, brett: 0, trampolin: 0, umlenker: 0, drehteller: 0 },
    solution: [],
    ...over,
  }
}

function piece(kind: PieceKind, cell: Cell, turn: 0 | 1 | 2 | 3 = 0): Piece {
  return { kind, cell, turn }
}

/** Läuft die Welt einen festen Schritt viele Male und gibt den letzten Snapshot zurück. */
function run(level: Level, pieces: readonly Piece[], steps: number): Snapshot {
  const world = buildWorld(level, pieces)
  let snap = stepWorld(world, STEP)
  for (let i = 1; i < steps; i += 1) snap = stepWorld(world, STEP)
  disposeWorld(world)
  return snap
}

describe('world', () => {
  test('Determinismus: gleicher Bauplan, gleiche Schrittfolge, identische Snapshots', () => {
    const level = bareLevel()
    const pieces = [piece('rampe', { col: 4, row: 4 })]
    const a = buildWorld(level, pieces)
    const b = buildWorld(level, pieces)
    for (let i = 0; i < 200; i += 1) {
      const sa = stepWorld(a, STEP)
      const sb = stepWorld(b, STEP)
      expect(sb.marble).toEqual(sa.marble)
    }
    disposeWorld(a)
    disposeWorld(b)
  })

  test('Murmel über leerem Raster fällt senkrecht und meldet escaped', () => {
    const world = buildWorld(bareLevel({ start: { col: 4, row: 0 } }), [])
    let snap = stepWorld(world, STEP)
    const startX = snap.marble?.x
    for (let i = 0; i < 600 && !snap.escaped; i += 1) {
      snap = stepWorld(world, STEP)
      if (snap.marble) expect(snap.marble.x).toBeCloseTo(startX as number, 3)
    }
    expect(snap.escaped).toBe(true)
    expect(snap.marble).toBeNull()
    disposeWorld(world)
  })

  test('Murmel auf einem brett kommt zur Ruhe: restingFor wächst', () => {
    const snap = run(bareLevel(), [piece('brett', { col: 4, row: 4 })], 600)
    expect(snap.restingFor).toBeGreaterThan(0.5)
  })

  test('eine rampe lenkt die Murmel zur Seite ab', () => {
    const world = buildWorld(bareLevel(), [piece('rampe', { col: 4, row: 4 })])
    let maxDeviation = 0
    for (let i = 0; i < 240; i += 1) {
      const snap = stepWorld(world, STEP)
      if (snap.marble) maxDeviation = Math.max(maxDeviation, Math.abs(snap.marble.x - 4.5))
    }
    disposeWorld(world)
    // Ohne Rampe bliebe x bei 4,5; die Schräge schiebt sie deutlich zur Seite.
    expect(maxDeviation).toBeGreaterThan(0.3)
  })

  test('ein trampolin wirft die Murmel höher zurück als ein brett', () => {
    // Rückprallhöhe: erst den tiefsten Punkt (Aufprall) suchen, dann die kleinste y danach.
    const rebound = (kind: PieceKind): number => {
      const world = buildWorld(bareLevel(), [piece(kind, { col: 4, row: 5 })])
      const ys: number[] = []
      for (let i = 0; i < 360; i += 1) {
        const snap = stepWorld(world, STEP)
        if (snap.marble) ys.push(snap.marble.y)
      }
      disposeWorld(world)
      const bottomAt = ys.indexOf(Math.max(...ys))
      return Math.min(...ys.slice(bottomAt))
    }
    // Höher zurück = kleinere y (y zeigt nach unten).
    expect(rebound('trampolin')).toBeLessThan(rebound('brett') - 0.1)
  })

  test('ein Ziel-Sensor meldet seinen Index genau einmal', () => {
    const level = bareLevel({ targets: [{ col: 4, row: 4 }] })
    const world = buildWorld(level, [])
    let hits: readonly number[] = []
    for (let i = 0; i < 300; i += 1) {
      const snap = stepWorld(world, STEP)
      hits = snap.hits
    }
    expect(hits).toContain(0)
    expect(hits.filter((h) => h === 0)).toHaveLength(1)
    disposeWorld(world)
  })

  test('der drehteller dreht sich in Lage 0 anders herum als in Lage 1', () => {
    const spin = (turn: 0 | 1): number => {
      const world = buildWorld(bareLevel(), [piece('drehteller', { col: 4, row: 5 }, turn)])
      let snap = stepWorld(world, STEP)
      for (let i = 0; i < 30; i += 1) snap = stepWorld(world, STEP)
      disposeWorld(world)
      return snap.spinners[0] ?? Number.NaN
    }
    // Lage 0: Start 0°, im Uhrzeigersinn → Winkel wächst. Lage 1: Start 45°, dagegen → fällt.
    expect(spin(0)).toBeGreaterThan(0)
    expect(spin(1)).toBeLessThan(Math.PI / 4)
  })

  test('tracePath folgt genau dem Lauf und endet unten aus dem Raster', () => {
    const level = bareLevel()
    const pieces = [piece('rampe', { col: 4, row: 4 })]
    const path = tracePath(level, pieces, STEP, { seconds: 20, rest: 1 }, 1)
    const world = buildWorld(level, pieces)
    for (let i = 0; i < 100; i += 1) {
      const snap = stepWorld(world, STEP)
      expect(path[i]?.x).toBeCloseTo(snap.marble?.x as number, 9)
      expect(path[i]?.y).toBeCloseTo(snap.marble?.y as number, 9)
    }
    disposeWorld(world)
    expect((path.at(-1)?.y ?? 0) > 9).toBe(true)
  })

  test('touched meldet nur Teile, die die Murmel berührt hat', () => {
    const pieces = [piece('rampe', { col: 4, row: 4 }), piece('brett', { col: 0, row: 2 })]
    const snap = run(bareLevel(), pieces, 240)
    expect(snap.touched).toEqual(['4,4'])
  })

  test('tracePath endet am letzten Ziel', () => {
    const level = bareLevel({ targets: [{ col: 4, row: 3 }] })
    const path = tracePath(level, [], STEP, { seconds: 20, rest: 1 })
    const last = path.at(-1)
    expect(last?.y).toBeGreaterThan(2.5)
    expect(last?.y).toBeLessThan(4)
  })
})
