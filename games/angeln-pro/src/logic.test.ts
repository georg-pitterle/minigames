import { describe, expect, it } from 'vitest'
import { createBite, floatDepth, strike } from './bite'
import { skilled } from './bots'
import { GOALS, type LevelState, type Phase, startLevel, WATERS, type WaterId } from './level'
import { LEVELS } from './levels'
import { CARD_LOCK, createGame, type GameState, goBack, PAGES, press, tick } from './logic'
import { cook } from './round-bots'
import { emptySave, isOpen, missingFor, readSave, SAVE_KEY, type Save, writeSave } from './save'
import { lengthOf } from './species'
import { seeded } from './testing'

const DT = 1 / 60
const button = (id: string) => ({ button: id, at: null })

function run(state: GameState, seconds: number, rng = seeded(5)): GameState {
  let s = state
  for (let t = 0; t < seconds; t += DT) s = tick(s, DT, rng)
  return s
}
const withStars = (stars: Partial<Save['stars']>): Save => ({
  ...emptySave(),
  stars: { ...emptySave().stars, ...stars },
})
function inLevel(id: WaterId, phase?: Phase, change?: Partial<LevelState>): GameState {
  const level = { ...startLevel(id, seeded(1)), ...change }
  return {
    ...createGame(withStars({ bergsee: 1, wildbach: 1, schilfsee: 1, hafen: 1 })),
    mode: 'level',
    selected: id,
    level: phase ? { ...level, phase } : level,
  }
}
const phaseOf = ({ level }: GameState) => (level?.kind === 'wasser' ? level.phase : undefined)
const caught = (weight: number): Phase => ({
  name: 'kescher',
  time: 0,
  seconds: 20,
  hooked: {
    fish: { species: 'forelle', weight },
    at: { x: 0, y: 0.3 },
    bite: createBite(seeded(1), 0, 1),
    drill: null,
  },
})

describe('Anhieb', () => {
  const bite = { time: 0, dips: [1], at: 2, window: 0.7 }
  it('zählt erst, wenn der Schwimmer untergeht', () => {
    expect(strike({ ...bite, time: 0.5 })).toBe('nichts')
    expect(strike({ ...bite, time: 1.2 })).toBe('zu frueh')
    expect(strike({ ...bite, time: 2.1 })).toBe('treffer')
  })
  it('zuckt beim Probezupfer sichtbar schwächer als beim Biss', () => {
    expect(floatDepth({ ...bite, time: 1.14 })).toBeLessThan(0.5)
    expect(floatDepth({ ...bite, time: 2.3 })).toBe(1)
  })
})

describe('Levelwahl', () => {
  it('hält immer zwei Level offen, damit man eines auslassen kann', () => {
    const open = (save: Save) => LEVELS.filter((id) => isOpen(save, id))
    expect(open(emptySave())).toEqual(['bergsee', 'wildbach'])
    expect(open(withStars({ wildbach: 1 }))).toEqual(['bergsee', 'wildbach', 'schilfsee'])
    expect(missingFor(emptySave(), 'hafen')).toBe(2)
    // Wer nach der alten Regel fünf Level geschafft hat, verliert nichts.
    const old = withStars({ bergsee: 1, wildbach: 1, schilfsee: 1, hafen: 1, sturm: 1 })
    expect(open(old)).toEqual(LEVELS.slice(0, 7))
  })
  it('lässt gesperrte Level nicht starten', () => {
    let locked = createGame(emptySave())
    for (let i = 0; i < 2; i += 1) locked = press(locked, button('vor'), seeded(1))
    expect(locked.selected).toBe('schilfsee')
    expect(press(locked, button('los'), seeded(1))).toBe(locked)
    expect(createGame(withStars({ bergsee: 2 })).selected).toBe('wildbach')
  })
  it('führt über die Einweisung ins Level und mit Zurück zur Wahl, dann hinaus', () => {
    const intro = press(createGame(emptySave()), button('los'), seeded(1))
    expect(intro.mode).toBe('einweisung')
    const level = press(intro, button('los'), seeded(1))
    expect(level.mode).toBe('level')
    const back = goBack(level)
    expect(back).toMatchObject({ mode: 'wahl', level: null })
    expect(back && goBack(back)).toBeNull()
  })
})

describe('Fang', () => {
  it('schließt das Level mit einem Fisch über dem Zielgewicht ab', () => {
    const s = run(inLevel('bergsee', caught(1.8), { used: 1, casts: 5 }), 1.2)
    expect(s).toMatchObject({ mode: 'karte', caught: { record: true, stars: 3 } })
    expect(s.save.stars.bergsee).toBe(3)
    expect(s.save.records.forelle).toEqual({ weight: 1.8, count: 1 })
    expect(press(s, button('weiter'), seeded(1))).toBe(s)
    expect(press(run(s, CARD_LOCK), button('weiter'), seeded(1))).toMatchObject({
      mode: 'wahl',
      selected: 'wildbach',
    })
  })
  it('zählt einen zu kleinen fürs Fangbuch, aber nicht fürs Ziel', () => {
    const s = run(inLevel('bergsee', caught(0.5), { used: 1, casts: 5 }), 2)
    expect(s.caught?.stars).toBeNull()
    expect(press(s, button('weiter'), seeded(1))).toMatchObject({
      mode: 'level',
      level: { casts: 5, scored: 0, phase: { name: 'zielen' } },
    })
    const last = run(inLevel('bergsee', caught(0.5), { used: 6, casts: 0 }), 2)
    expect(press(last, button('weiter'), seeded(1)).mode).toBe('aus')
  })
  it('behält das bessere Ergebnis', () => {
    const start = inLevel('bergsee', caught(1.3), { used: 6, casts: 0 })
    const s = run({ ...start, save: { ...start.save, ...withStars({ bergsee: 3 }) } }, 1.2)
    expect(s.caught?.stars).toBe(1)
    expect(s.save.stars.bergsee).toBe(3)
  })
})

describe('Verlieren', () => {
  const pech: Phase = { name: 'pech', time: 0, reason: 'riss' }
  it('kostet einen Wurf und beendet das Level ohne Reserve', () => {
    expect(phaseOf(run(inLevel('hafen', pech, { casts: 3 }), 3))?.name).toBe('zielen')
    // Zwei Zander gesucht, ein Wurf übrig: nicht mehr zu schaffen.
    const over = run(inLevel('hafen', pech, { casts: 1 }), 4)
    expect(over.mode).toBe('aus')
    expect(press(over, button('nochmal'), seeded(1))).toMatchObject({
      mode: 'level',
      level: { casts: GOALS.hafen.casts },
    })
  })
  it('lässt den Marlin nach verpasstem Biss wiederkommen', () => {
    let s = press(inLevel('sturm'), { button: null, at: null }, seeded(1))
    s = run(s, 20)
    expect(s.mode).toBe('level')
    expect(['wasser', 'biss']).toContain(phaseOf(s)?.name)
  })
})

describe('Ganzer Durchlauf', () => {
  it('bringt den Marlin mit gutem Drill an Bord', () => {
    const rng = seeded(2)
    let s = press(inLevel('sturm'), { button: null, at: null }, rng)
    let since = 0
    for (let i = 0; i < 60 * 200 && s.mode === 'level'; i += 1) {
      since += DT
      const phase = phaseOf(s)
      const act =
        phase?.name === 'biss'
          ? phase.bite.time >= phase.bite.at
          : phase?.name === 'drill' && skilled(phase.drill, since)
      if (act) {
        s = press(s, { button: null, at: null }, rng)
        since = 0
      }
      s = tick(s, DT, rng)
    }
    expect(s).toMatchObject({ mode: 'karte', caught: { fish: { species: 'marlin' } } })
  })

  it('ist mit wahllosem Tippen selten zu gewinnen', () => {
    let won = 0
    for (let seed = 1; seed <= 20; seed += 1) {
      for (const id of WATERS) {
        const rng = seeded(seed)
        let s = inLevel(id)
        for (let i = 0; i < 60 * 90 && s.mode === 'level'; i += 1) {
          if (i % 20 === 0) s = press(s, { button: null, at: { x: rng() * 2 - 1, y: rng() } }, rng)
          s = tick(s, DT, rng)
          if (s.mode === 'karte' && s.caught?.stars === null) {
            s = press({ ...s, time: 1 }, button('weiter'), rng)
          }
        }
        if (s.caught?.stars) won += 1
      }
    }
    expect(won).toBeLessThanOrEqual(5)
  })
})

describe('Runde im Spielablauf', () => {
  it('bringt vom Start bis zur Karte Sterne, Rekord und Kennzahl', () => {
    const rng = seeded(3)
    const player = cook()
    const save = withStars({
      bergsee: 1,
      wildbach: 1,
      schilfsee: 1,
      hafen: 1,
      sturm: 1,
      eisloch: 1,
      kanal: 1,
      kirtag: 1,
      baer: 1,
    })
    let s = press(press(createGame(save), button('los'), rng), button('los'), rng)
    expect(s).toMatchObject({ mode: 'level', selected: 'geysir' })
    for (let i = 0; i < 60 * 200 && s.mode === 'level'; i += 1) {
      const level = s.level
      if (level?.kind !== 'runde' || level.round.id !== 'geysir') break
      const act = player(level.round.state, DT)
      if (act) s = press(s, act, rng)
      s = tick(s, DT, rng)
    }
    expect(s).toMatchObject({ mode: 'karte', caught: { stars: 3, record: true } })
    expect(s.save.stars.geysir).toBe(3)
    expect(s.save.records.cutthroat?.count).toBe(1)
  })
  it('blättert im Fangbuch durch alle Arten, aber nicht darüber hinaus', () => {
    let s = press(createGame(emptySave()), button('fangbuch'), seeded(1))
    expect(s).toMatchObject({ mode: 'fangbuch', page: 0 })
    for (let i = 0; i < 5; i += 1) s = press(s, button('vor'), seeded(1))
    expect(s.page).toBe(PAGES - 1)
  })
})

describe('Spielstand', () => {
  const store = (text: string | null) => {
    const data = new Map(text === null ? [] : [[SAVE_KEY, text]])
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    } as unknown as Storage
  }
  it('übersteht Schreiben und Lesen', () => {
    const storage = store(null)
    const save = { ...withStars({ bergsee: 2 }), records: { forelle: { weight: 1.84, count: 3 } } }
    writeSave(() => storage, save)
    expect(readSave(() => storage)).toEqual(save)
  })
  it('verwirft nur kaputte Einträge', () => {
    const text = JSON.stringify({
      stars: { bergsee: 9, wildbach: 2 },
      records: { hecht: { weight: -1, count: 1 }, zander: { weight: 3, count: 1 } },
    })
    expect(readSave(() => store(text))).toEqual({
      ...withStars({ wildbach: 2 }),
      records: { zander: { weight: 3, count: 1 } },
    })
    expect(readSave(() => store('{kaputt'))).toEqual(emptySave())
    const blocked = () => {
      throw new Error('gesperrt')
    }
    expect(readSave(blocked)).toEqual(emptySave())
    expect(() => writeSave(blocked, emptySave())).not.toThrow()
  })
})

it('gibt glaubhafte Längen an', () => {
  expect(lengthOf({ species: 'forelle', weight: 1.84 })).toBe(54)
  expect(lengthOf({ species: 'marlin', weight: 300 })).toBeGreaterThan(290)
})
