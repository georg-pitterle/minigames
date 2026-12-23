import { describe, expect, it } from 'vitest'
import { type Cranker, masher, metronome, skilled, sleeper } from './bots'
import { crank, createDrill, type Drill, type DrillTuning, tickDrill } from './drill'
import { DRILL as SEE } from './schilfsee'
import { DRILL as STURM } from './sturm'
import { seeded } from './testing'

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1)

function play(tuning: DrillTuning, bot: Cranker, seed: number): Drill {
  const rng = seeded(seed)
  let drill = createDrill(tuning, rng)
  let since = 0
  for (let t = 0; t < 240 && !drill.end; t += 1 / 60) {
    since += 1 / 60
    if (bot(drill, since)) {
      drill = crank(drill)
      since = 0
    }
    drill = tickDrill(drill, 1 / 60, rng)
  }
  return drill
}

const wins = (tuning: DrillTuning, bot: Cranker): number =>
  SEEDS.filter((seed) => play(tuning, bot, seed).end === 'gelandet').length

describe('Drill', () => {
  it('belohnt, wer in Pausen kurbelt und in der Flucht nachgibt', () => {
    expect(wins(SEE, skilled)).toBeGreaterThanOrEqual(36)
    expect(wins(STURM, skilled)).toBeGreaterThanOrEqual(36)
  })

  it('lässt Hämmern und Nichtstun scheitern', () => {
    for (const tuning of [SEE, STURM]) {
      expect(play(tuning, masher, 1).end).toBe('riss')
      expect(wins(tuning, masher)).toBe(0)
      expect(wins(tuning, sleeper)).toBe(0)
    }
  })

  it('ist mit stumpfem Takt nicht zu lösen', () => {
    for (const rate of [2, 2.5, 3]) expect(wins(SEE, metronome(rate))).toBe(0)
    for (const rate of [1, 1.5, 2, 3]) expect(wins(STURM, metronome(rate))).toBe(0)
  })

  it('verliert den Hecht ans Schilf, wenn die Schnur schlaff bleibt', () => {
    let drill = { ...createDrill(SEE, seeded(1)), left: 99, tension: 0 }
    drill = { ...drill, tuning: { ...SEE, strength: 0.3 } }
    const rng = seeded(1)
    for (let i = 0; i < 600 && !drill.end; i += 1) drill = tickDrill(drill, 1 / 60, rng)
    expect(drill.end).toBe('schilf')
  })

  it('ändert nach dem Ende nichts mehr', () => {
    const drill: Drill = { ...createDrill(SEE, seeded(1)), end: 'riss' }
    expect(crank(drill)).toBe(drill)
    expect(tickDrill(drill, 1, seeded(1))).toBe(drill)
  })
})
