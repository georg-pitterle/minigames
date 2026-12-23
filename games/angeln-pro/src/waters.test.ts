import { describe, expect, it } from 'vitest'
import { bergsee, drift, powerOf, yOfPower } from './bergsee'
import { strike } from './bite'
import { DEPTHS, HAFEN_BAITS, hafen, rightBait, rightDepth } from './hafen'
import { bubbling, reedEdge, schilfsee } from './schilfsee'
import { seeded } from './testing'
import type { Press, Spot, Water, WaterEvent } from './water'
import { CAST_LINE, MAX_MENDS, place, type Wildbach, wildbach } from './wildbach'

const DT = 1 / 60
const at = (x: number, y: number): Press => ({ button: null, at: { x, y } })
const button = (id: string): Press => ({ button: id, at: null })

function wait<S>(water: Water<S>, state: S, seconds = 20): { state: S; event?: WaterEvent } {
  const rng = seeded(3)
  let s = state
  for (let t = 0; t < seconds; t += DT) {
    const step = water.tick(s, DT, rng)
    if (step.event) return step
    s = step.state
  }
  return { state: s }
}

describe('Bergsee', () => {
  it('nimmt erst die Richtung, dann die Kraft', () => {
    const start = bergsee.start(seeded(1))
    const aimed = bergsee.aim(start, at(0.2, 0.5))
    expect(aimed.cast).toBeUndefined()
    const later = wait(bergsee, aimed.state, 1).state
    const { cast } = bergsee.aim(later, button('irgendwas'))
    const power = powerOf(later)
    expect(cast?.y).toBeCloseTo(yOfPower(power))
    expect(cast?.x).toBeCloseTo(0.2 + drift(start.wind, power))
  })

  it('bringt den großen Fisch, wenn der Wurf bei ihm landet, sonst nichts', () => {
    const start = bergsee.start(seeded(2))
    const big = start.risers[2]
    if (!big) throw new Error('kein großer Fisch')
    expect(big.fish.weight).toBeGreaterThan(1.2)
    const { event } = wait(bergsee, bergsee.land(start, { x: big.at.x + 0.05, y: big.at.y }))
    expect(event).toMatchObject({ type: 'biss', hooked: { fish: big.fish } })
    expect(wait(bergsee, bergsee.land(start, { x: -1.1, y: 0.8 })).event).toEqual({
      type: 'leer',
      reason: 'niemand',
    })
  })
})

type Plan = { x: number; mends: readonly { y: number; left: boolean }[] }

function floatDown(start: Wildbach, plan: Plan): { state: Wildbach; event?: WaterEvent } {
  const rng = seeded(1)
  let state = wildbach.land(start, { x: plan.x, y: CAST_LINE })
  let next = 0
  for (let i = 0; i < 2000; i += 1) {
    const mend = plan.mends[next]
    if (mend && state.float && state.float.y > mend.y) {
      state = wildbach.steer(state, at(mend.left ? -9 : 9, 0))
      next += 1
    }
    const step = wildbach.tick(state, DT, rng)
    if (step.event) return step
    state = step.state
  }
  throw new Error('treibt ewig')
}

describe('Wildbach', () => {
  it('kündigt den Biss an und lässt danach genug Zeit für den Anhieb', () => {
    const start = wildbach.start(seeded(1))
    const fish = start.fish[0]
    if (!fish) throw new Error('kein Fisch')
    const over = { ...start, float: { q: fish.q, y: fish.y, push: 0 } }
    const { event } = wildbach.tick(over, DT, seeded(1))
    if (event?.type !== 'biss') throw new Error('kein Biss')
    const { bite } = event.hooked
    expect(bite.at).toBeGreaterThanOrEqual(0.8)
    expect(bite.window).toBeGreaterThanOrEqual(1.2)
    // Wer beim Heranschwimmen schon tippt, verscheucht sie nicht.
    expect(strike({ ...bite, time: bite.at / 2 })).toBe('nichts')
    expect(strike({ ...bite, time: bite.at + 1 })).toBe('treffer')
  })
  it('lässt nur oberhalb der Linie werfen', () => {
    const start = wildbach.start(seeded(1))
    expect(wildbach.aim(start, at(0, 0.5))).toMatchObject({ state: { tooLow: 1 } })
    expect(wildbach.aim(start, at(0, 0.5)).cast).toBeUndefined()
    expect(wildbach.aim(start, at(0, 0.1)).cast).toEqual({ x: 0, y: 0.1 })
  })

  it('ist bei jeder Strömung mit höchstens drei Würfen für drei Äschen zu schaffen', () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const rng = seeded(seed + 100)
      let state = wildbach.start(seeded(seed))
      for (let fish = 0; fish < 3; fish += 1) {
        let hit: Wildbach | null = null
        for (let i = 0; i < 400 && !hit; i += 1) {
          const mends = Array.from({ length: Math.floor(rng() * (MAX_MENDS + 1)) }, () => ({
            y: 0.15 + rng() * 0.6,
            left: rng() < 0.5,
          })).sort((a, b) => a.y - b.y)
          const run = floatDown(state, { x: (rng() - 0.5) * 0.85, mends })
          if (run.event?.type === 'biss') hit = run.state
        }
        if (!hit) throw new Error(`Bach ${seed}: Äsche ${fish + 1} unerreichbar`)
        state = wildbach.reset(hit, true, rng)
        expect(state.fish.length).toBeLessThanOrEqual(3 - fish)
      }
    }
  })

  it('verscheucht die Äsche, wenn man zu oft nachhilft', () => {
    const start = wildbach.start(seeded(1))
    const fish = start.fish[0]
    if (!fish) throw new Error('keine Äsche')
    const float = { q: fish.q, y: fish.y - 0.01, push: 0 }
    const over = { ...start, float, mends: MAX_MENDS + 1, trail: [place(float)] }
    expect(wait(wildbach, over).event).toEqual({ type: 'leer', reason: 'unnatuerlich' })
    expect(wait(wildbach, { ...over, mends: MAX_MENDS }).event?.type).toBe('biss')
  })
})

describe('Schilfsee', () => {
  it('hat immer genau einen Hecht über 6 kg, vor der Schilfkante', () => {
    for (let seed = 1; seed < 30; seed += 1) {
      const { lurkers } = schilfsee.start(seeded(seed))
      expect(lurkers.filter((l) => l.fish.weight > 6)).toHaveLength(1)
      for (const l of lurkers) expect(l.at.x).toBeLessThan(reedEdge(l.at.y))
    }
  })

  it('lässt die Hechte der Reihe nach blubbern', () => {
    const start = schilfsee.start(seeded(1))
    expect([0, 1.8, 3.5, 5.2].map((time) => bubbling({ ...start, time }).index)).toEqual([
      0, 1, 2, 0,
    ])
  })

  it('beißt nur nah am Hecht und verhakt sich im Schilf', () => {
    const start = schilfsee.start(seeded(1))
    const land = (spot: Spot) => wait(schilfsee, schilfsee.land(start, spot)).event
    const target = start.lurkers[1]
    if (!target) throw new Error('kein Hecht')
    expect(land(target.at)).toMatchObject({ type: 'biss', hooked: { fish: target.fish } })
    expect(land({ x: -0.8, y: 0.5 })).toEqual({ type: 'leer', reason: 'niemand' })
    expect(land({ x: 0.98, y: 0.3 })).toEqual({ type: 'leer', reason: 'schilfwurf' })
  })
})

describe('Hafen', () => {
  const start = hafen.start(seeded(4))
  const cast = (bait: string, depth: number) => {
    const chosen = hafen.aim(
      hafen.aim(start, button(`koeder-${bait}`)).state,
      button(`tiefe-${depth}`),
    )
    expect(chosen.cast).toBeUndefined()
    return wait(hafen, hafen.land(chosen.state, { x: 0.4, y: 0.4 })).event
  }

  it('leitet Köder und Tiefe aus Mond, Wind und Wasser ab', () => {
    expect(rightBait({ moon: 'neu', breeze: 'still', water: 12 })).toBe('leberkaese')
    expect(rightDepth({ moon: 'neu', breeze: 'auflandig', water: 18 })).toBe(0)
    expect(rightDepth({ moon: 'neu', breeze: 'ablandig', water: 6 })).toBe(DEPTHS.length - 1)
  })

  it('beißt nur bei der richtigen Wahl und verrät sonst den Fehler', () => {
    const bait = rightBait(start.conditions)
    const depth = rightDepth(start.conditions)
    expect(cast(bait, depth)).toMatchObject({ hooked: { fish: { species: 'zander' } } })
    expect(cast(bait, depth + 1)).toEqual({ type: 'leer', reason: 'zu tief' })
    expect(cast(bait, depth - 1)).toEqual({ type: 'leer', reason: 'zu flach' })
    const wrong = HAFEN_BAITS.find((b) => b !== bait) ?? bait
    expect(cast(wrong, depth)).toEqual({ type: 'leer', reason: 'koeder' })
  })

  it('ändert die Bedingungen nach einem Fang, nicht nach einem Fehlwurf', () => {
    expect(hafen.reset(start, false, seeded(9)).conditions).toBe(start.conditions)
    expect(hafen.reset(start, true, seeded(9)).conditions.moon).not.toBe(start.conditions.moon)
  })
})
