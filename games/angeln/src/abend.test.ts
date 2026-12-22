import { describe, expect, it } from 'vitest'
import {
  type AbendState,
  abendHint,
  abendWaits,
  BAITS,
  type Bait,
  EAT_TIME,
  startAbend,
  tapAbend,
  tickAbend,
} from './abend'
import { layout } from './layout'
import { inPool } from './swimmers'

const L = layout({ width: 390, height: 844 })
const half = () => 0.5

function run(state: AbendState, seconds: number): AbendState {
  let s = state
  for (let t = 0; t < seconds; t += 1 / 60) s = tickAbend(s, 1 / 60, half, false, L)
  return s
}
const pointOf = (s: AbendState, i: number) => inPool(L.bay, s.fish[i] ?? { x: 0, y: 0 })
const choose = (s: AbendState, bait: Bait) =>
  tapAbend(s, L.baits[BAITS.indexOf(bait)] ?? { x: 0, y: 0 }, L)
/** Laterne bei Fisch 1, der die Stinkesocke will. */
const shine = () => run(tapAbend(startAbend(), pointOf(startAbend(), 1), L), 1)
const nibbling = () => run(choose(shine(), 'socke'), 2)

describe('Abend', () => {
  it('fängt mit der Laterne allein nichts, egal wie lange sie hängt', () => {
    const s = run(shine(), 20)
    expect(s.biter).toBeNull()
    expect(tapAbend(s, pointOf(s, 1), L).catches).toBe(0)
  })

  it('verrät im Licht, was ein Fisch will, und hält ihn dort', () => {
    const s = shine()
    expect(s.fish.map((f) => f.seen)).toEqual([false, true, false])
    expect(run(s, 10).fish[1]).toEqual(s.fish[1])
  })

  it('lockt nur mit dem richtigen Köder', () => {
    expect(run(choose(shine(), 'donut'), 2).suitor).toBeNull()
    expect(nibbling().biter).toBe(1)
  })

  it('fängt den knabbernden Fisch mit einem Tipp und verbraucht den Köder', () => {
    const s = nibbling()
    const caught = tapAbend(s, pointOf(s, 1), L)
    expect(caught).toMatchObject({ phase: 'fang', catches: 1, caught: 1, bait: null })
    expect(tapAbend(caught, pointOf(s, 1), L).catches).toBe(1)
    const after = run(caught, 1.2)
    expect(after).toMatchObject({ phase: 'locken', catches: 1, bait: null })
    expect(after.fish[1]?.seen).toBe(false)
  })

  it('lässt den Köder wegfuttern, wenn niemand zugreift; der Fisch bleibt', () => {
    const s = run(nibbling(), EAT_TIME)
    expect(s).toMatchObject({ bait: null, biter: null, catches: 0 })
    expect(run(choose(s, 'socke'), 2).biter).toBe(1)
  })

  it('hält die Laterne still, solange ein Fisch kommt', () => {
    const s = nibbling()
    const far = { x: L.bay.x, y: L.bay.y }
    expect(tapAbend(s, far, L).target).toEqual(s.target)
    expect(tapAbend(shine(), far, L).target).toEqual({ x: 0, y: 0 })
  })

  it('zeigt der Reihe nach Fisch, Köder und Fang vor', () => {
    expect(abendHint(startAbend(), L)).toEqual({ at: 'fisch', index: 0 })
    expect(abendHint(shine(), L)).toEqual({ at: 'koeder', index: BAITS.indexOf('socke') })
    expect(abendHint(nibbling(), L)).toEqual({ at: 'fisch', index: 1 })
  })

  it('wartet nicht auf Tipps, solange der Fisch erst unterwegs ist', () => {
    expect(abendWaits(startAbend())).toBe(true)
    expect(abendWaits(run(choose(shine(), 'socke'), 0.05))).toBe(false)
    expect(abendWaits(nibbling())).toBe(true)
  })

  it('bleibt bei Feldgröße 0 stehen', () => {
    const s = startAbend()
    const none = layout({ width: 0, height: 0 })
    expect(tapAbend(s, { x: 1, y: 1 }, none)).toBe(s)
    expect(tickAbend(s, 1, half, false, none)).toBe(s)
  })
})
