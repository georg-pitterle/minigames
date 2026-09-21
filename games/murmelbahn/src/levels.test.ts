import { describe, expect, test } from 'vitest'
import {
  COLS,
  freePlay,
  isSolved,
  type Level,
  PIECE_KINDS,
  type Piece,
  type PieceKind,
  ROWS,
  sequence,
} from './levels'
import { buildWorld, disposeWorld, stepWorld } from './world'

const STEP = 1 / 120
const inGrid = (cell: { col: number; row: number }) =>
  cell.col >= 0 && cell.col < COLS && cell.row >= 0 && cell.row < ROWS

/** Läuft einen Bauplan wie im Spiel bis 20 s und meldet, ob das Level dabei gelöst wurde. */
function solves(level: Level, pieces: readonly Piece[]): boolean {
  const world = buildWorld(level, pieces)
  let solved = false
  for (let i = 0; i < 20 * 120 && !solved; i += 1) {
    const snap = stepWorld(world, STEP)
    solved = isSolved(level, pieces, snap.hits, snap.touched)
    if (snap.escaped || snap.restingFor >= 1) break
  }
  disposeWorld(world)
  return solved
}

describe('levels', () => {
  test('sechzehn Level, ids fortlaufend ab 1', () => {
    expect(sequence).toHaveLength(16)
    expect(sequence.map((l) => l.id)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1))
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

  test('der Vorrat ist genau die solution', () => {
    const used: Record<PieceKind, number> = {
      rampe: 0,
      brett: 0,
      trampolin: 0,
      umlenker: 0,
      drehteller: 0,
    }
    for (const piece of level.solution) used[piece.kind] += 1
    for (const kind of PIECE_KINDS) expect(level.stock[kind]).toBe(used[kind])
  })

  test('ist mit der solution lösbar: alle Ziele fallen, jedes Teil wird berührt', () => {
    expect(solves(level, level.solution)).toBe(true)
  })

  test('ohne gelegte Teile nicht lösbar', () => {
    expect(solves(level, [])).toBe(false)
  })

  test('kein Ziel und kein Teil der solution liegt auf einem festen Teil oder dem Start', () => {
    const taken = new Set(level.fixed.map((p) => `${p.cell.col},${p.cell.row}`))
    taken.add(`${level.start.col},${level.start.row}`)
    for (const c of [...level.targets, ...level.solution.map((p) => p.cell)]) {
      expect(taken.has(`${c.col},${c.row}`)).toBe(false)
    }
  })
})

function sequenceCases(): { level: Level }[] {
  return sequence.map((level) => ({ level }))
}
