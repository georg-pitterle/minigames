import { describe, expect, it } from 'vitest'
import { type Baer, BEAR, baer, HUNGER_WARNING, leapAt, RAID_LOSS } from './baer'
import { eisloch, metersBetween, REVEAL_SECONDS, SPACING_METERS } from './eisloch'
import { type Geysir, geysir, heat, orderOf, REST_SECONDS } from './geysir'
import { kanal, SAFE_LOAD, SNAP_SECONDS, weightOf } from './kanal'
import { duckAt, kirtag } from './kirtag'
import type { Result, Round, RoundBase } from './round'
import {
  cook,
  driller,
  hauler,
  lazyHauler,
  masher,
  netter,
  type Player,
  watcher,
} from './round-bots'
import { seeded } from './testing'
import { gap, type Press } from './water'

const DT = 1 / 60
const RUNS = 40
const tap = (x: number, y: number): Press => ({ button: null, at: { x, y } })

function play<S extends RoundBase>(rules: Round<S>, player: Player<S>, seed: number) {
  const rng = seeded(seed)
  let state = rules.start(rng)
  let end: Result | 'verloren' | null = null
  for (let i = 0; i < 60 * 300 && !end; i += 1) {
    const press = player(state, DT)
    if (press) state = rules.press(state, press, rng)
    state = rules.tick(state, DT, rng)
    end = rules.outcome(state)
  }
  return end
}

/** Anteil gewonnener Runden. */
function wins<S extends RoundBase>(rules: Round<S>, make: (seed: number) => Player<S>): number {
  let won = 0
  for (let seed = 1; seed <= RUNS; seed += 1) {
    const end = play(rules, make(seed), seed)
    expect(end).not.toBeNull()
    if (end !== 'verloren') won += 1
  }
  return won / RUNS
}

function run<S extends RoundBase>(rules: Round<S>, state: S, seconds: number, rng = seeded(4)): S {
  let s = state
  for (let t = 0; t < seconds; t += DT) s = rules.tick(s, DT, rng)
  return s
}

const own = (seed: number) => seeded(seed + 500)

describe('Schwierigkeit', () => {
  it('belohnt Können', () => {
    expect(wins(eisloch, (s) => driller(own(s)))).toBeGreaterThan(0.8)
    expect(wins(kanal, () => hauler)).toBeGreaterThan(0.85)
    expect(wins(kirtag, (s) => watcher(own(s), 0))).toBe(1)
    expect(wins(baer, (s) => netter(own(s)))).toBeGreaterThan(0.9)
    expect(wins(geysir, () => cook())).toBeGreaterThan(0.9)
  }, 30_000)
  it('lässt wahlloses Tippen fast immer scheitern', () => {
    expect(wins(eisloch, (s) => masher(own(s)))).toBeLessThan(0.1)
    expect(wins(kanal, (s) => masher(own(s), ['heben']))).toBeLessThan(0.1)
    expect(wins(kirtag, (s) => masher(own(s)))).toBeLessThan(0.15)
    expect(wins(baer, (s) => masher(own(s), ['fuettern']))).toBeLessThan(0.1)
    expect(wins(geysir, (s) => masher(own(s)))).toBeLessThan(0.1)
  }, 30_000)
  it('macht Planlosigkeit spürbar schwerer', () => {
    expect(wins(kanal, () => lazyHauler)).toBeLessThan(0.75)
    expect(wins(geysir, () => cook(0.4, () => 0, true))).toBeLessThan(0.7)
  }, 30_000)
})

describe('Eisloch', () => {
  it('misst nach dem Bohren die Entfernung und bricht bei zu engen Löchern ein', () => {
    let s = eisloch.start(seeded(2))
    const first = [tap(-0.5, 0.1), tap(0.6, 0.6)].find(
      ({ at }) => at && metersBetween(at, s.target.at) > SPACING_METERS,
    )
    if (!first?.at) throw new Error('kein freies Loch')
    s = run(eisloch, eisloch.press(s, first, seeded(1)), 1.2)
    expect(s.holes).toHaveLength(1)
    expect(s.holes[0]?.meters).toBe(Math.round(metersBetween(first.at, s.target.at)))
    const left = s.left
    s = eisloch.press(s, tap(first.at.x + 0.05, first.at.y), seeded(1))
    expect(s.step.name).toBe('bruch')
    expect(s.left).toBeLessThan(left)
  })
})

describe('Eisloch, Auflösung', () => {
  const at = { x: 0.8, y: 0.7 }
  const last = () => {
    const start = eisloch.start(seeded(2))
    const lost = { ...start, left: 1, target: { ...start.target, at: { x: -0.8, y: 0.1 } } }
    return run(eisloch, eisloch.press(lost, tap(at.x, at.y), seeded(1)), 1.2)
  }
  it('zeigt den unentdeckten Fisch, bevor die Runde verloren ist', () => {
    const s = last()
    expect(s.step).toMatchObject({ name: 'ende', reveal: true })
    expect(eisloch.outcome(run(eisloch, s, 2))).toBeNull()
    expect(eisloch.outcome(run(eisloch, s, REVEAL_SECONDS))).toBe('verloren')
  })
  it('lässt sich wegtippen, aber nicht aus Versehen sofort', () => {
    const s = last()
    expect(eisloch.outcome(eisloch.press(s, tap(0, 0.3), seeded(1)))).toBeNull()
    const later = run(eisloch, s, 1)
    expect(eisloch.outcome(eisloch.press(later, tap(0, 0.3), seeded(1)))).toBe('verloren')
  })
})

describe('Stadtkanal', () => {
  it('reißt bei Überladung und versenkt den Fang', () => {
    const start = kanal.start(seeded(3))
    const [safe, ...rest] = [...start.junk].sort((a, b) => b.weight - a.weight)
    const heavy = rest[0]
    if (!safe || !heavy) throw new Error('kein Schrott')
    const loaded = { ...start, junk: [heavy], load: [safe], magnet: heavy.at }
    const s = run(kanal, { ...loaded, step: { name: 'ziehen', to: heavy.at } }, 0.2)
    expect(weightOf([safe, heavy])).toBeGreaterThan(SAFE_LOAD + 14)
    expect(s).toMatchObject({ step: { name: 'riss' }, snaps: 1 })
    expect(run(kanal, s, SNAP_SECONDS + 0.1)).toMatchObject({ scored: 0, load: [] })
  })
})

describe('Kirtag', () => {
  it('bewegt jede Ente ohne Sprung, sonst wäre Zuschauen sinnlos', () => {
    const rng = seeded(6)
    let s = kirtag.start(rng)
    while (s.step.name !== 'waehlen') {
      const before = [...s.slots.keys()].map((duck) => duckAt(s, duck))
      s = kirtag.tick(s, DT, rng)
      for (const [duck, at] of before.entries()) expect(gap(at, duckAt(s, duck))).toBeLessThan(0.12)
    }
  })
})

describe('Bärenfluss', () => {
  const quiet = (change: Partial<Baer>): Baer => ({
    ...baer.start(seeded(1)),
    next: 99,
    ...change,
  })
  it('fängt Silberne, bestraft Laicher', () => {
    const leap = {
      id: 0,
      fish: { species: 'lachs' as const, weight: 5 },
      red: false,
      from: 0,
      to: 0.1,
      time: 0.6,
      seconds: 1.3,
    }
    const at = { button: null, at: leapAt(leap) }
    expect(baer.press(quiet({ scored: 5, leaps: [leap] }), at, seeded(1)).scored).toBe(6)
    const red = { ...leap, red: true }
    expect(baer.press(quiet({ scored: 5, leaps: [red] }), at, seeded(1)).scored).toBe(3)
  })
  it('plündert ungefüttert und lässt sich per Knopf oder Tipp auf den Bären besänftigen', () => {
    const hungry = quiet({ scored: 9, hunger: 0.99 })
    expect(run(baer, hungry, 0.3)).toMatchObject({ scored: 9 - RAID_LOSS, hunger: 0 })
    for (const press of [{ button: 'fuettern', at: null }, tap(BEAR.x, BEAR.y)])
      expect(baer.press(hungry, press, seeded(1))).toMatchObject({ scored: 8, hunger: 0 })
  })
  it('warnt, bevor er zugreift', () => {
    const s = run(baer, quiet({ hunger: HUNGER_WARNING - 0.01 }), 0.3)
    expect(s.news?.key).toBe('baer hungrig')
  })
})

describe('Geysir', () => {
  const cooking = (dipped: boolean, change: Partial<Geysir> = {}): Geysir => ({
    ...geysir.start(seeded(1)),
    vent: { name: 'ruhig', left: 99, full: 99 },
    step: { name: 'garen', dipped, out: 0 },
    ...change,
  })
  it('gart draußen nach', () => {
    const hot = { skin: 90, core: 40 }
    expect(heat(hot, false, 1).core).toBeGreaterThan(40)
    expect(heat(hot, false, 1).skin).toBeLessThan(90)
  })
  it('serviert nach der Ruhezeit und prüft den Garwunsch', () => {
    const { degrees } = orderOf(cooking(false))
    const good = run(
      geysir,
      cooking(false, { skin: degrees + 20, core: degrees }),
      REST_SECONDS + 0.1,
    )
    expect(good.step).toMatchObject({ name: 'teller', good: true })
    const raw = run(geysir, cooking(false), REST_SECONDS + 0.1)
    expect(raw).toMatchObject({ step: { good: false }, news: { key: 'roh' } })
  })
  it('schießt nur eingetauchte Fische davon', () => {
    const vent = { name: 'warnung' as const, left: 0.01, full: 1 }
    expect(run(geysir, cooking(true, { vent }), 0.1).step.name).toBe('flug')
    expect(run(geysir, cooking(false, { vent }), 0.1).step.name).toBe('garen')
  })
})
