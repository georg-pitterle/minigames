import { describe, expect, test } from 'vitest'
import { COLS, freePlay, type Level, PIECE_KINDS, type PieceKind, ROWS, sequence } from './levels'
import { buildWorld, disposeWorld, stepWorld } from './world'

const STEP = 1 / 120
const inGrid = (cell: { col: number; row: number }) =>
  cell.col >= 0 && cell.col < COLS && cell.row >= 0 && cell.row < ROWS

/** Läuft einen Bauplan 20 s und gibt zurück, welche Ziele fielen. */
function collectedTargets(level: Level): number {
  const world = buildWorld(level, level.solution)
  let hits: readonly number[] = []
  for (let i = 0; i < 20 * 120; i += 1) {
    const snap = stepWorld(world, STEP)
    hits = snap.hits
    if (hits.length === level.targets.length) break
  }
  disposeWorld(world)
  return hits.length
}

describe('levels', () => {
  test('sechs Level, ids eindeutig und ab 1', () => {
    expect(sequence).toHaveLength(6)
    const ids = sequence.map((l) => l.id)
    expect(new Set(ids).size).toBe(6)
    expect([...ids].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6])
  })

  test('das Freispiel hat id 0, keine Ziele und unbegrenzten Vorrat', () => {
    expect(freePlay.id).toBe(0)
    expect(freePlay.targets).toHaveLength(0)
    for (const kind of PIECE_KINDS) expect(freePlay.stock[kind]).toBe(Number.POSITIVE_INFINITY)
  })
})

describe.each(sequenceCases())('Level $level.id', ({ level }: { level: Level }) => {
  test('start und alle Ziele liegen im Raster', () => {
    expect(inGrid(level.start)).toBe(true)
    for (const target of level.targets) expect(inGrid(target)).toBe(true)
  })

  test('keine zwei festen Teile in derselben Zelle', () => {
    const seen = new Set<string>()
    for (const piece of level.fixed) {
      const key = `${piece.cell.col},${piece.cell.row}`
      expect(seen.has(key)).toBe(false)
      seen.add(key)
    }
  })

  test('die solution verbraucht nicht mehr als der Vorrat', () => {
    const used: Record<PieceKind, number> = {
      rampe: 0,
      brett: 0,
      trampolin: 0,
      umlenker: 0,
      drehteller: 0,
    }
    for (const piece of level.solution) used[piece.kind] += 1
    for (const kind of PIECE_KINDS) expect(used[kind]).toBeLessThanOrEqual(level.stock[kind])
  })

  test('ist mit der solution lösbar: alle Ziele fallen binnen 20 s', () => {
    expect(collectedTargets(level)).toBe(level.targets.length)
  })
})

function sequenceCases(): { level: Level }[] {
  return sequence.map((level) => ({ level }))
}
