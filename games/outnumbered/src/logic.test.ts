import { describe, expect, it } from 'vitest'
import { type CardId, drawCards, emptyDeck } from './cards'
import { LEFT_X, MIDDLE_X, RIGHT_X, SQUAD_Z } from './field'
import { chooseCard, createGame, type Enemy, type GameState, LOCK, proceed, step } from './logic'
import { seeded } from './random'
import { barrelValue, LAST_WAVE } from './waves'

const DT = 1 / 60
const half = () => 0.5

const enemy = (patch: Partial<Enemy> = {}): Enemy => ({
  id: 5,
  kind: 'soldat',
  x: MIDDLE_X,
  z: 19,
  hp: 1,
  maxHp: 1,
  bite: 1,
  windup: 0,
  ...patch,
})

/** Laufende Schlacht mit einem einzigen, weit entfernten Gegner und leeren Seitenspuren. */
function battle(patch: Partial<GameState> = {}): GameState {
  const game = proceed(createGame(half), half)
  return { ...game, enemies: [enemy()], plates: [], ...patch }
}

const at = (x: number, count = 10) => ({ x, target: x, count })

function run(state: GameState, seconds: number, target: number | null = null): GameState {
  let next = state
  for (let t = 0; t < seconds; t += DT) next = step(next, { dt: DT, steer: 0, target }, half)
  return next
}

describe('Trupp', () => {
  it('läuft zum angetippten Punkt und bleibt im Feld', () => {
    expect(run(battle(), 2, 1).squad.x).toBeCloseTo(1)
    expect(run(battle(), 3, 99).squad.x).toBeLessThan(9)
  })

  it('läuft nach einem Tipp weiter, auch ohne neuen', () => {
    const tapped = step(battle(), { dt: DT, steer: 0, target: RIGHT_X }, half)
    expect(run(tapped, 2).squad.x).toBeCloseTo(RIGHT_X)
  })

  it('verändert den übergebenen Zustand nicht', () => {
    const state = battle({ bullets: [{ x: MIDDLE_X, z: 18.9, damage: 3 }] })
    const copy = structuredClone(state)
    step(state, { dt: DT, steer: 1, target: null }, half)
    expect(state).toEqual(copy)
  })
})

describe('Beschuss', () => {
  it('reicht überschüssigen Schaden an den Nächsten weiter', () => {
    const state = battle({
      squad: at(LEFT_X, 1),
      enemies: [enemy({ z: 12 }), enemy({ z: 12.2 }), enemy({ z: 12.3, hp: 5 })],
      bullets: [{ x: MIDDLE_X, z: 11.9, damage: 3 }],
    })
    const next = step(state, { dt: DT, steer: 0, target: null }, half)
    expect(next.kills).toBe(2)
    expect(next.enemies.map((e) => e.hp)).toEqual([4])
  })

  it('zerlegt das Tor nur von der rechten Spur aus', () => {
    expect(run(battle({ squad: at(MIDDLE_X) }), 1).gate.hp).toBe(999)
    expect(run(battle({ squad: at(RIGHT_X) }), 1).gate.hp).toBeLessThan(999)
  })

  it('dreht eine rote Tafel ins Plus, aber nie über ihre Grenze', () => {
    const plates = [{ z: 8, value: -8, cap: 8 }]
    const next = run(battle({ squad: at(LEFT_X, 20), plates }), 1.2)
    expect(next.plates[0]?.value).toBe(8)
  })
})

describe('Einsammeln', () => {
  const plates = [{ z: SQUAD_Z + 0.01, value: 3, cap: 3 }]

  it('zählt Tafeln nur, wenn der Trupp links steht', () => {
    expect(run(battle({ squad: at(LEFT_X), plates }), DT).squad.count).toBe(13)
    expect(run(battle({ squad: at(MIDDLE_X), plates }), DT).squad.count).toBe(10)
  })

  it('hält Fässer hinter dem Tor zurück, bis es fällt', () => {
    const closed = battle({ squad: at(RIGHT_X, 1) })
    expect(run(closed, 1).barrels).toEqual(closed.barrels)
    const open = battle({ squad: at(RIGHT_X, 1), gate: { ...closed.gate, hp: 0 } })
    expect(run(open, 4).squad.count).toBe(1 + 3 * 33)
  })

  it('stellt danach ein stärkeres Tor auf', () => {
    const state = battle({ wave: 3, squad: at(LEFT_X), barrels: [] })
    const next = run({ ...state, gate: { ...state.gate, hp: 0 } }, 3.1)
    expect(next.gate.hp).toBeGreaterThan(999)
    expect(next.barrels[0]?.value).toBeGreaterThan(33)
  })
})

describe('Nahkampf', () => {
  it('kostet Soldaten, in der Flanke doppelt', () => {
    const enemies = [enemy({ z: SQUAD_Z + 0.4, bite: 2 }), enemy()]
    expect(run(battle({ squad: at(MIDDLE_X), enemies }), DT).squad.count).toBe(8)
    expect(run(battle({ squad: at(RIGHT_X), enemies }), DT).squad.count).toBe(6)
  })

  it('lässt den Riesen stehen und immer wieder zuschlagen', () => {
    const giant = enemy({ kind: 'riese', z: SQUAD_Z + 0.9, hp: 1e6, maxHp: 1e6, bite: 2 })
    const next = run(battle({ enemies: [giant] }), 2)
    expect(next.enemies).toHaveLength(1)
    expect(next.squad.count).toBeLessThanOrEqual(6)
  })

  it('beendet den Lauf, wenn niemand mehr steht', () => {
    const enemies = [enemy({ z: SQUAD_Z + 0.4, bite: 50 })]
    const next = run(battle({ enemies }), DT)
    expect(next.phase).toBe('aus')
    expect(next.squad.count).toBe(0)
  })
})

describe('Karten', () => {
  const pick = (card: CardId, patch: Partial<GameState> = {}) =>
    chooseCard({ ...battle(patch), phase: 'karten', phaseTime: 1, hand: [card] }, 0, half)

  it('wirken in später Welle so stark wie in früher', () => {
    const gain = (wave: number) =>
      (pick('verstaerkung', { wave }).squad.count - 1) / barrelValue(wave + 1)
    expect(gain(2)).toBeCloseTo(0.3, 1)
    expect(gain(40)).toBeCloseTo(0.3)
  })

  it('liefern Verstärkung vor jeder weiteren Welle nach', () => {
    const deck = { ...emptyDeck(), verstaerkung: 10 }
    expect(pick('rammbock', { deck }).squad.count).toBe(1 + 3 * barrelValue(2))
  })

  it('werfen Granaten auf die vorderste Reihe, egal wo der Trupp steht', () => {
    const state = battle({
      squad: at(RIGHT_X, 1000),
      deck: { ...emptyDeck(), granaten: 1 },
      grenadeWait: 0,
      enemies: [enemy({ z: 12 }), enemy({ z: 12.5 }), enemy({ z: 19 })],
    })
    const next = step(state, { dt: DT, steer: 0, target: null }, half)
    expect(next.enemies.map((e) => Math.round(e.z))).toEqual([19])
    expect(next.grenadeWait).toBeGreaterThan(3)
  })

  it('kommen ausgereizt nicht mehr in die Auswahl', () => {
    const deck = { ...emptyDeck(), stacheldraht: 3, sanitaeter: 4, fassbinder: 4 }
    const rng = seeded(3)
    for (let i = 0; i < 50; i++) {
      const hand = drawCards(rng, deck)
      expect(new Set(hand).size).toBe(3)
      expect(hand).not.toContain('stacheldraht')
    }
  })
})

describe('Ablauf', () => {
  const cleared = (patch: Partial<GameState> = {}) => run(battle({ enemies: [], ...patch }), DT)

  it('bietet nach jeder Welle drei verschiedene Karten an', () => {
    const next = cleared()
    expect(next.phase).toBe('karten')
    expect(new Set(next.hand).size).toBe(3)
  })

  it('sperrt Karten kurz gegen Fehltipps und startet dann die nächste Welle', () => {
    const cards = cleared()
    expect(chooseCard(cards, 0, half)).toBe(cards)
    const next = chooseCard(run(cards, LOCK + 0.1), 0, half)
    expect(next.phase).toBe('schlacht')
    expect(next.wave).toBe(2)
    expect(next.enemies.length).toBeGreaterThan(0)
    expect(next.deck).not.toEqual(emptyDeck())
  })

  it('endet nach der letzten Welle mit einem Sieg und geht endlos weiter', () => {
    const won = cleared({ wave: LAST_WAVE })
    expect(won.phase).toBe('sieg')
    const next = proceed(run(won, LOCK + 0.1), half)
    expect(next.phase).toBe('karten')
    expect(next.hand).toHaveLength(3)
  })

  it('beginnt nach der Niederlage von vorn', () => {
    const over = run(battle({ enemies: [enemy({ z: 4, bite: 50 })] }), LOCK + 0.1)
    expect(proceed(over, half)).toMatchObject({ phase: 'schlacht', wave: 1, kills: 0 })
  })
})
