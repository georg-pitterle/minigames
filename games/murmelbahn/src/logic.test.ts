import type { Point } from '@walker/core'
import { describe, expect, test } from 'vitest'
import { cellRect, type Layout, layout } from './layout'
import { type Cell, cellKey, PIECE_KINDS, sequence } from './levels'
import {
  applySnapshot,
  CELEBRATION_LOCK,
  canRun,
  createGame,
  type MurmelState,
  nextLevelId,
  pieceAt,
  press,
  tap,
  tick,
} from './logic'
import type { Snapshot } from './world'

const L: Layout = layout({ width: 400, height: 800 })

function at<T>(arr: readonly T[], i: number): T {
  const value = arr[i]
  if (value === undefined) throw new Error(`kein Element ${i}`)
  return value
}

const buttonCenter = (i: number): Point => {
  const b = at(L.buttons, i)
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
const cellCenter = (cell: Cell): Point => {
  const r = cellRect(L, cell)
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}
const tileCenter = (i: number): Point => {
  const t = at(L.tiles, i)
  return { x: t.x + t.width / 2, y: t.y + t.height / 2 }
}

/** Startet ein Level über einen Tipp auf seine Kachel. Level n → Kachel n - 1. */
function build(levelIndex: number, done: readonly number[] = []): MurmelState {
  return tap(createGame(done), tileCenter(levelIndex), L)
}

/** Baut ein Level und legt seine `solution` per Tipps: Werkzeug wählen, setzen, drehen. */
function ready(levelIndex: number): MurmelState {
  const level = at(sequence, levelIndex)
  let state = build(levelIndex)
  for (const piece of level.solution) {
    state = tap(state, buttonCenter(PIECE_KINDS.indexOf(piece.kind)), L)
    for (let i = 0; i <= piece.turn; i += 1) state = tap(state, cellCenter(piece.cell), L)
  }
  return state
}

/** Das Geschafft-Bild eines Levels: gelegt, gestartet, alle Ziele und Teile getroffen. */
function win(levelIndex: number, dt = 0.1): MurmelState {
  const level = at(sequence, levelIndex)
  const hits = level.targets.map((_, i) => i)
  const touched = level.solution.map((p) => cellKey(p.cell))
  return applySnapshot(press(ready(levelIndex), 'fire'), snapshot({ hits, touched }), dt)
}

const snapshot = (over: Partial<Snapshot> = {}): Snapshot => ({
  marble: { x: 4.5, y: 1, angle: 0 },
  hits: [],
  touched: [],
  impacts: [],
  restingFor: 0,
  escaped: false,
  spinners: [],
  ...over,
})

describe('menü', () => {
  test('Tipp auf eine Kachel geht ins Bauen des Levels', () => {
    const state = build(0)
    expect(state.mode).toBe('bauen')
    expect(state.levelId).toBe(1)
  })
})

describe('bauen: Werkzeuge und Teile', () => {
  test('Tipp auf einen Leisten-Knopf wählt das Werkzeug; Tipp daneben ändert nichts', () => {
    const state = build(6) // Level 7 hat rampe und brett im Vorrat
    const withBrett = tap(state, buttonCenter(1), L)
    expect(withBrett.tool).toBe('brett')
    const beside = tap(withBrett, { x: -10, y: -10 }, L)
    expect(beside).toBe(withBrett)
  })

  test('Tipp auf eine leere Zelle setzt das Teil in Lage 0 und zieht den Vorrat ab', () => {
    const state = tap(build(0), buttonCenter(0), L) // rampe
    const placed = tap(state, cellCenter({ col: 2, row: 2 }), L)
    const piece = pieceAt(placed.pieces, { col: 2, row: 2 })
    expect(piece).toEqual({ kind: 'rampe', cell: { col: 2, row: 2 }, turn: 0 })
    expect(placed.stock.rampe).toBe(state.stock.rampe - 1)
  })

  test('Tipp auf dasselbe Teil dreht es 0→1→2→3→0 ohne den Vorrat anzurühren', () => {
    let state = tap(build(0), buttonCenter(0), L)
    state = tap(state, cellCenter({ col: 2, row: 2 }), L)
    const afterPlace = state.stock.rampe
    for (const expected of [1, 2, 3, 0]) {
      state = tap(state, cellCenter({ col: 2, row: 2 }), L)
      expect(pieceAt(state.pieces, { col: 2, row: 2 })?.turn).toBe(expected)
      expect(state.stock.rampe).toBe(afterPlace)
    }
  })

  test('Tipp auf ein Teil anderer Art lässt Bauplan und Vorrat unverändert', () => {
    let state = tap(build(6), buttonCenter(0), L) // Level 7, rampe
    state = tap(state, cellCenter({ col: 2, row: 2 }), L) // rampe gesetzt
    const before = state
    const other = tap(state, buttonCenter(1), L) // brett gewählt
    const after = tap(other, cellCenter({ col: 2, row: 2 }), L) // auf die rampe getippt
    expect(after.pieces).toEqual(before.pieces)
    expect(after.stock).toEqual(other.stock)
  })

  test('Papierkorb entfernt ein Teil und gibt es dem Vorrat zurück', () => {
    let state = tap(build(0), buttonCenter(0), L)
    state = tap(state, cellCenter({ col: 2, row: 2 }), L)
    const withPiece = state.stock.rampe
    const trash = tap(state, buttonCenter(5), L) // muell
    expect(trash.tool).toBe('muell')
    const removed = tap(trash, cellCenter({ col: 2, row: 2 }), L)
    expect(pieceAt(removed.pieces, { col: 2, row: 2 })).toBeNull()
    expect(removed.stock.rampe).toBe(withPiece + 1)
  })

  test('Papierkorb entfernt kein festes Hindernis', () => {
    // Level 6 hat feste Bretter bei (7,3) und (0,6).
    const state = tap(build(5), buttonCenter(5), L) // muell
    const after = tap(state, cellCenter({ col: 7, row: 3 }), L)
    expect(after).toBe(state)
  })

  test('leerer Vorrat: Werkzeug bleibt zum Drehen, kein weiteres Teil gesetzt', () => {
    // Level 1 hat genau eine rampe.
    let state = tap(build(0), buttonCenter(0), L)
    state = tap(state, cellCenter({ col: 2, row: 2 }), L)
    expect(state.stock.rampe).toBe(0)
    expect(state.tool).toBe('rampe')
    const blocked = tap(state, cellCenter({ col: 3, row: 3 }), L)
    expect(pieceAt(blocked.pieces, { col: 3, row: 3 })).toBeNull()
    const turned = tap(state, cellCenter({ col: 2, row: 2 }), L)
    expect(pieceAt(turned.pieces, { col: 2, row: 2 })?.turn).toBe(1)
  })

  test('eine leere Art ist wählbar, solange ein Teil davon liegt', () => {
    let state = tap(build(0), buttonCenter(0), L) // Level 1: genau eine rampe
    state = tap(state, cellCenter({ col: 2, row: 2 }), L)
    state = tap(state, buttonCenter(5), L) // muell
    expect(tap(state, buttonCenter(0), L).tool).toBe('rampe')
    // brett: Vorrat 0 und keins liegt → nicht wählbar.
    expect(tap(state, buttonCenter(1), L).tool).toBe('muell')
  })

  test('Freispiel: Infinity im Vorrat bleibt Infinity nach dem Setzen', () => {
    let state = build(sequence.length) // letzte Kachel = Freispiel
    expect(state.levelId).toBe(0)
    state = tap(state, buttonCenter(0), L)
    state = tap(state, cellCenter({ col: 2, row: 2 }), L)
    expect(state.stock.rampe).toBe(Number.POSITIVE_INFINITY)
    expect(pieceAt(state.pieces, { col: 2, row: 2 })?.kind).toBe('rampe')
  })
})

describe('lauf und ende', () => {
  test('▶ ist gesperrt, bis jedes Teil liegt; dann geht es nach laeuft, ⏹ zurück', () => {
    const empty = build(6)
    expect(canRun(empty)).toBe(false)
    expect(press(empty, 'fire')).toBe(empty)
    expect(tap(empty, buttonCenter(6), L)).toBe(empty)
    const half = tap(tap(empty, buttonCenter(0), L), cellCenter({ col: 4, row: 1 }), L)
    expect(canRun(half)).toBe(false)

    const running = press(ready(6), 'fire')
    expect(running.mode).toBe('laeuft')
    expect(press(running, 'fire').mode).toBe('bauen')
  })

  test('im Freispiel ist ▶ immer frei', () => {
    const free = build(sequence.length)
    expect(canRun(free)).toBe(true)
    expect(press(free, 'fire').mode).toBe('laeuft')
  })

  test('applySnapshot: alle Ziele und alle Teile getroffen → geschafft, levelId landet in done', () => {
    const won = win(0, 1 / 120)
    expect(won.mode).toBe('geschafft')
    expect(won.done).toContain(1)
    expect(won.touched).toEqual(['4,4'])
  })

  test('applySnapshot: alle Ziele, aber ein Teil unberührt → der Lauf geht weiter', () => {
    const running = press(ready(6), 'fire') // Level 7: rampe (4,1), brett (2,6)
    const partial = snapshot({ hits: [0, 1], touched: ['4,1'] })
    const still = applySnapshot(running, partial, 1 / 120)
    expect(still.mode).toBe('laeuft')
    expect(still.touched).toEqual(['4,1'])
    const all = snapshot({ hits: [0, 1], touched: ['4,1', '2,6'] })
    expect(applySnapshot(still, all, 1 / 120).mode).toBe('geschafft')
  })

  test('applySnapshot: escaped, restingFor>=1 und elapsed>=20 führen je zurück nach bauen', () => {
    const running = press(ready(0), 'fire')
    for (const snap of [snapshot({ escaped: true, marble: null }), snapshot({ restingFor: 1 })]) {
      const lost = applySnapshot(running, snap, 1 / 120)
      expect(lost.mode).toBe('bauen')
      expect(lost.pieces).toEqual(running.pieces)
    }
    // elapsed erreicht 20 über viele Schritte
    let acc = running
    for (let i = 0; i < 20 * 120 + 2 && acc.mode === 'laeuft'; i += 1) {
      acc = applySnapshot(acc, snapshot(), 1 / 120)
    }
    expect(acc.mode).toBe('bauen')
  })

  test('Tipp in den ersten 1,5 s von geschafft wird ignoriert; danach startet ▶ das nächste Level', () => {
    const won = win(0)
    expect(won.phaseTime).toBeLessThan(CELEBRATION_LOCK)
    const early = press(won, 'fire')
    expect(early.mode).toBe('geschafft')

    const late = applySnapshot(won, snapshot(), CELEBRATION_LOCK)
    const next = press(late, 'fire')
    expect(next.mode).toBe('bauen')
    expect(next.levelId).toBe(2)
  })

  test('nach dem letzten Level führt ▶ ins Startbild', () => {
    const won = tick(win(sequence.length - 1), CELEBRATION_LOCK)
    expect(nextLevelId(won)).toBeNull()
    expect(press(won, 'fire').mode).toBe('menue')
  })

  test('Tipp auf den Weiter-Knopf startet das nächste Level, daneben nichts', () => {
    const locked = win(0)
    const center = { x: L.next.x + L.next.width / 2, y: L.next.y + L.next.height / 2 }
    expect(tap(locked, center, L).mode).toBe('geschafft')
    const won = tick(locked, CELEBRATION_LOCK)
    expect(tap(won, { x: L.next.x - 5, y: L.next.y - 5 }, L)).toBe(won)
    const next = tap(won, center, L)
    expect(next.mode).toBe('bauen')
    expect(next.levelId).toBe(2)
  })

  test('tick lässt die Sperre im Geschafft-Bild ablaufen, sonst ändert er nichts', () => {
    const later = tick(win(0), CELEBRATION_LOCK)
    expect(later.phaseTime).toBeGreaterThanOrEqual(CELEBRATION_LOCK)
    expect(press(later, 'fire').levelId).toBe(2)
    const building = build(0)
    expect(tick(building, 1)).toBe(building)
  })

  test('Feldgröße 0: der Zustand bleibt bis auf Zeiten gleich', () => {
    const zero = layout({ width: 0, height: 0 })
    const state = build(0)
    expect(tap(state, { x: 0, y: 0 }, zero)).toBe(state)
  })
})
