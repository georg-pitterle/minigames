import { describe, expect, it } from 'vitest'
import { layout } from './layout'
import {
  createGame,
  currentSave,
  type GameState,
  goBack,
  HINT_AFTER,
  PARTY_TIME,
  showsHint,
  tap,
  tick,
  UNLOCK_TIME,
} from './logic'
import { emptySave, type PlayerSave, type StationId } from './save'

const L = layout({ width: 390, height: 844 })
const half = () => 0.5
const POINT = { x: 300, y: 600 }

const saves = (first: Partial<PlayerSave['catches']> = {}): PlayerSave[] => [
  { catches: { steg: 0, bach: 0, ...first }, last: 'steg' },
  emptySave(),
  emptySave(),
  emptySave(),
]
const at = <T>(list: readonly T[], i: number): T => {
  const value = list[i]
  if (value === undefined) throw new Error(`fehlt: ${i}`)
  return value
}
function choose(state: GameState, player = 0): GameState {
  const card = at(L.cards, player)
  return tap(state, { x: card.x + 5, y: card.y + 5 }, L)
}
function run(state: GameState, done: (s: GameState) => boolean, tapping = false): GameState {
  let s = state
  for (let i = 0; i < 20000 && !done(s); i++) {
    if (tapping) s = tap(s, POINT, L)
    s = tick(s, 1 / 60, half)
  }
  expect(done(s)).toBe(true)
  return s
}
function visit(state: GameState, stop: number): GameState {
  return run(tap(state, at(L.stops, stop), L), (s) => s.mode === 'station')
}
const onMap = (first?: Partial<Record<StationId, number>>) => choose(createGame(saves(first)))

describe('Wahl und Karte', () => {
  it('geht mit einem Tipp auf eine Figur zur Karte', () => {
    expect(choose(createGame(saves()), 2)).toMatchObject({ mode: 'karte', player: 2 })
    expect(tap(createGame(saves()), { x: 1, y: 1 }, L).mode).toBe('wahl')
  })

  it('wackelt an Stationen im Nebel und öffnet sie nicht', () => {
    for (const stop of [1, 2, 3, 4]) {
      const s = tap(onMap(), at(L.stops, stop), L)
      expect(s.wiggle?.stop).toBe(stop)
      expect(tick(s, 5, half).mode).toBe('karte')
    }
  })

  it('hält spätere Stationen auch nach dem Bach im Nebel', () => {
    expect(tap(onMap({ steg: 5, bach: 5 }), at(L.stops, 2), L).walk).toBeNull()
  })

  it('merkt sich die betretene Station', () => {
    const s = visit(onMap({ steg: 5 }), 1)
    expect(s.station?.id).toBe('bach')
    expect(currentSave(s).last).toBe('bach')
  })
})

describe('Fortschritt', () => {
  it('feiert nach genau fünf Fängen und öffnet dann den Bach', () => {
    let s = visit(onMap(), 0)
    s = run(s, (x) => x.mode === 'feier', true)
    expect(s.box).toHaveLength(5)
    expect(currentSave(s).catches.steg).toBe(5)
    expect(tap(s, POINT, L)).toBe(s)

    s = tick(s, PARTY_TIME, half)
    expect(s).toMatchObject({ mode: 'karte', unlocking: 'bach' })
    expect(tick(s, UNLOCK_TIME, half).unlocking).toBeNull()
    expect(visit(s, 1).station?.id).toBe('bach')
  })

  it('setzt eine halb volle Kiste fort', () => {
    const s = visit(onMap({ steg: 3 }), 0)
    expect(s.box).toHaveLength(3)
    expect(s.revisit).toBe(false)
  })

  it('beginnt beim Wiederbesuch leer, leert die volle Kiste und feiert nicht', () => {
    let s = visit(onMap({ steg: 5 }), 0)
    expect(s.box).toHaveLength(0)
    s = run(s, (x) => x.sparkle > 0, true)
    expect(s.box).toHaveLength(5)
    s = run(s, (x) => x.sparkle === 0)
    expect(s).toMatchObject({ mode: 'station', box: [] })
    expect(currentSave(s).catches.steg).toBe(5)
  })

  it('lässt die Stände der anderen Spieler in Ruhe', () => {
    const s = run(
      visit(choose(createGame(saves()), 1), 0),
      (x) => currentSave(x).catches.steg === 2,
      true,
    )
    expect(s.saves.map((x) => x.catches.steg)).toEqual([0, 2, 0, 0])
  })
})

describe('goBack', () => {
  it('führt von der Station über Karte und Wahl hinaus', () => {
    const map = goBack(visit(onMap(), 0))
    expect(map).toMatchObject({ mode: 'karte', station: null, unlocking: null })
    const choice = map && goBack(map)
    expect(choice?.mode).toBe('wahl')
    expect(choice && goBack(choice)).toBeNull()
  })

  it('zeigt den abziehenden Nebel auch, wenn man die Feier verlässt', () => {
    const party = run(visit(onMap({ steg: 4 }), 0), (x) => x.mode === 'feier', true)
    expect(goBack(party)?.unlocking).toBe('bach')
  })
})

describe('showsHint', () => {
  it('zeigt den Wurf bis zum ersten Fang vor', () => {
    expect(showsHint(visit(onMap(), 0))).toBe(true)
  })

  it('meldet sich danach erst nach acht ruhigen Sekunden', () => {
    const s = visit(onMap({ steg: 1 }), 0)
    expect(showsHint(s)).toBe(false)
    const idle = tick(s, HINT_AFTER, half)
    expect(showsHint(idle)).toBe(true)
    expect(showsHint(tap(idle, POINT, L))).toBe(false)
  })
})

it('ignoriert Tipps bei Feldgröße 0', () => {
  const s = createGame(saves())
  expect(tap(s, { x: 0, y: 0 }, layout({ width: 0, height: 0 }))).toBe(s)
})
