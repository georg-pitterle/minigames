import type { Point } from '@walker/core'
import { describe, expect, test } from 'vitest'
import { cellRect, type Layout, layout } from './layout'
import type { Cell } from './levels'
import {
  applySnapshot,
  CELEBRATION_LOCK,
  createGame,
  type MurmelState,
  nextLevelId,
  pieceAt,
  press,
  tap,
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

/** Startet ein Level über einen Tipp auf seine Kachel. Level 1..6 → Kachel 0..5. */
function build(levelIndex: number, done: readonly number[] = []): MurmelState {
  return tap(createGame(done), tileCenter(levelIndex), L)
}

const snapshot = (over: Partial<Snapshot> = {}): Snapshot => ({
  marble: { x: 4.5, y: 1, angle: 0 },
  hits: [],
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
    const state = build(3) // Level 4 hat rampe und brett im Vorrat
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
    let state = tap(build(3), buttonCenter(0), L) // Level 4, rampe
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

  test('leerer Vorrat: Werkzeug fällt auf Papierkorb, kein weiteres Teil gesetzt', () => {
    // Level 1 hat rampe: 2. Zwei setzen, dann ist der Vorrat leer.
    let state = tap(build(0), buttonCenter(0), L)
    state = tap(state, cellCenter({ col: 1, row: 1 }), L)
    state = tap(state, cellCenter({ col: 2, row: 2 }), L)
    expect(state.stock.rampe).toBe(0)
    expect(state.tool).toBe('muell')
    const blocked = tap(state, cellCenter({ col: 3, row: 3 }), L)
    expect(pieceAt(blocked.pieces, { col: 3, row: 3 })).toBeNull()
  })

  test('Freispiel: Infinity im Vorrat bleibt Infinity nach dem Setzen', () => {
    let state = build(6) // Kachel 6 = Freispiel
    expect(state.levelId).toBe(0)
    state = tap(state, buttonCenter(0), L)
    state = tap(state, cellCenter({ col: 2, row: 2 }), L)
    expect(state.stock.rampe).toBe(Number.POSITIVE_INFINITY)
    expect(pieceAt(state.pieces, { col: 2, row: 2 })?.kind).toBe('rampe')
  })
})

describe('lauf und ende', () => {
  test('▶ geht nach laeuft, auch ohne gesetztes Teil; ⏹ geht zurück nach bauen', () => {
    const running = press(build(0), 'fire')
    expect(running.mode).toBe('laeuft')
    const back = press(running, 'fire')
    expect(back.mode).toBe('bauen')
  })

  test('applySnapshot: alle Ziele getroffen → geschafft, levelId landet in done', () => {
    const running = press(build(0), 'fire')
    const won = applySnapshot(running, snapshot({ hits: [0] }), 1 / 120)
    expect(won.mode).toBe('geschafft')
    expect(won.done).toContain(1)
  })

  test('applySnapshot: escaped, restingFor>=1 und elapsed>=20 führen je zurück nach bauen', () => {
    const running = press(build(0), 'fire')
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
    const won = applySnapshot(press(build(0), 'fire'), snapshot({ hits: [0] }), 0.1)
    expect(won.phaseTime).toBeLessThan(CELEBRATION_LOCK)
    const early = press(won, 'fire')
    expect(early.mode).toBe('geschafft')

    let late = won
    while (late.phaseTime < CELEBRATION_LOCK) late = applySnapshot(late, snapshot(), 0.1)
    const next = press(late, 'fire')
    expect(next.mode).toBe('bauen')
    expect(next.levelId).toBe(2)
  })

  test('nach dem letzten Level führt ▶ ins Startbild', () => {
    let won = applySnapshot(press(build(5), 'fire'), snapshot({ hits: [0, 1, 2] }), 0.1)
    while (won.phaseTime < CELEBRATION_LOCK) won = applySnapshot(won, snapshot(), 0.1)
    expect(nextLevelId(won)).toBeNull()
    expect(press(won, 'fire').mode).toBe('menue')
  })

  test('Feldgröße 0: der Zustand bleibt bis auf Zeiten gleich', () => {
    const zero = layout({ width: 0, height: 0 })
    const state = build(0)
    expect(tap(state, { x: 0, y: 0 }, zero)).toBe(state)
  })
})
