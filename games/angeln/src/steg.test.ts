import { describe, expect, it } from 'vitest'
import { layout } from './layout'
import {
  CAST_TIME,
  CATCH_TIME,
  nibbleCount,
  RESIST_TIME,
  type StegPhase,
  type StegState,
  startSteg,
  stegWaits,
  tapSteg,
  tickSteg,
} from './steg'

const L = layout({ width: 390, height: 844 })
const POINT = { x: 300, y: 600 }
const half = () => 0.5

function until(state: StegState, phase: StegPhase): StegState {
  let s = state
  for (let i = 0; i < 2000 && s.phase !== phase; i++) s = tickSteg(s, 1 / 60, half, false)
  expect(s.phase).toBe(phase)
  return s
}
const bite = () => until(tapSteg(startSteg(), POINT, L), 'biss')

describe('Steg', () => {
  it('wirft beim ersten Tipp zur getippten Stelle aus', () => {
    const near = tapSteg(startSteg(), { x: 0, y: 0 }, L)
    const far = tapSteg(startSteg(), { x: 390, y: 0 }, L)
    expect(near).toMatchObject({ phase: 'wurf', cast: 0 })
    expect(far).toMatchObject({ phase: 'wurf', cast: 1 })
  })

  it('wartet ohne Tipp beliebig lange auf den Wurf', () => {
    expect(tickSteg(startSteg(), 1000, half, false).phase).toBe('bereit')
  })

  it('verzögert den Biss durch Tipps beim Warten nicht', () => {
    const waiting = tickSteg(tapSteg(startSteg(), POINT, L), CAST_TIME, half, false)
    expect(waiting.phase).toBe('warten')
    const tapped = tapSteg(waiting, { x: 10, y: 10 }, L)
    expect(tapped).toMatchObject({
      phase: 'warten',
      time: waiting.time,
      duration: waiting.duration,
      cast: waiting.cast,
      catches: 0,
    })
    expect(tapped.wobble).toBeGreaterThan(0)
  })

  it('zuckt zweimal, bevor der Fisch beißt', () => {
    const waiting = tickSteg(tapSteg(startSteg(), POINT, L), CAST_TIME, half, false)
    expect(nibbleCount(waiting)).toBe(0)
    expect(nibbleCount({ ...waiting, time: waiting.duration * 0.99 })).toBe(2)
  })

  it('fängt beim Biss mit einem Tipp irgendwo, aber nur einmal', () => {
    const once = tapSteg(bite(), { x: 1, y: 1 }, L)
    expect(once).toMatchObject({ phase: 'fang', catches: 1 })
    expect(tapSteg(once, POINT, L).catches).toBe(1)
    expect(tickSteg(once, CATCH_TIME, half, false).phase).toBe('bereit')
  })

  it('lässt nach jedem verpassten Biss mehr Zeit, höchstens 5 s, und beginnt nach dem Fang neu', () => {
    const times: number[] = []
    let s = bite()
    for (let i = 0; i < 5; i++) {
      times.push(s.duration)
      s = until(tickSteg(s, s.duration, half, false), 'biss')
    }
    expect(times).toEqual([2.5, 3.5, 4.5, 5, 5])
    s = tapSteg(s, POINT, L)
    s = until(tapSteg(until(s, 'bereit'), POINT, L), 'biss')
    expect(s.duration).toBe(2.5)
  })

  it('wechselt nach einem langen Aussetzer höchstens eine Phase', () => {
    expect(tickSteg(tapSteg(startSteg(), POINT, L), 1000, half, false).phase).toBe('warten')
  })

  it('bringt am Anfang nur Fische, später auch Überraschungen', () => {
    const cast = tapSteg(startSteg(), POINT, L)
    const zero = () => 0
    expect(tickSteg(cast, CAST_TIME, zero, true).kind).toBe('gelb')
    expect(tickSteg(cast, CAST_TIME, zero, false).kind).toBe('stiefel')
  })

  it('ignoriert Tipps bei Feldgröße 0', () => {
    const s = startSteg()
    expect(tapSteg(s, POINT, layout({ width: 0, height: 0 }))).toBe(s)
  })
})

describe('große Angel', () => {
  const hooked = () => tapSteg(until(tapSteg(startSteg(2), POINT, L), 'biss'), POINT, L)
  const rested = (s: StegState) => tickSteg(s, RESIST_TIME, half, false)

  it('braucht nach dem Biss noch zwei Züge', () => {
    let s = hooked()
    expect(s).toMatchObject({ phase: 'drill', tugs: 0, catches: 0 })
    s = tapSteg(rested(s), POINT, L)
    expect(s).toMatchObject({ phase: 'drill', tugs: 1, catches: 0 })
    s = tapSteg(rested(s), POINT, L)
    expect(s).toMatchObject({ phase: 'fang', catches: 1 })
  })

  it('lässt Tipps verpuffen, solange der Fisch sich wehrt', () => {
    const s = hooked()
    expect(stegWaits(s)).toBe(false)
    expect(tapSteg(s, POINT, L)).toMatchObject({ phase: 'drill', tugs: 0 })
    expect(stegWaits(rested(s))).toBe(true)
  })

  it('verliert den Fisch nie, er zieht nur wieder hinab', () => {
    const once = tapSteg(rested(hooked()), POINT, L)
    const slipped = tickSteg(once, once.duration, half, false)
    expect(slipped).toMatchObject({ phase: 'drill', tugs: 0 })
    expect(tickSteg(slipped, slipped.duration, half, false)).toMatchObject({
      phase: 'drill',
      tugs: 0,
    })
  })
})
