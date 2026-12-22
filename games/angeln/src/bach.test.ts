import { describe, expect, it } from 'vitest'
import { type BachState, jumpPoint, startBach, tapBach, tickBach } from './bach'
import { catchRadius, layout } from './layout'

const L = layout({ width: 390, height: 844 })
const half = () => 0.5

function jumping(progress = 0.5, misses = 0): BachState {
  const s = tickBach({ ...startBach(), misses }, 10, half, true)
  expect(s.phase).toBe('sprung')
  return { ...s, time: s.duration * progress }
}
const fishAt = (s: BachState) => jumpPoint(L, s.jump, s.time / s.duration)

describe('Bach', () => {
  it('springt aus dem Wasser und taucht wieder ein', () => {
    const { jump } = jumping()
    expect(jumpPoint(L, jump, 0).y).toBeGreaterThan(L.streamY)
    expect(jumpPoint(L, jump, 1).y).toBeGreaterThan(L.streamY)
    expect(jumpPoint(L, jump, 0.5).y).toBeLessThan(L.streamY - 200)
  })

  it('fängt mit einem Tipp in der Nähe des Fischs, aber nur einmal', () => {
    const s = jumping()
    const p = fishAt(s)
    const caught = tapBach(s, { x: p.x + catchRadius(L) * 0.95, y: p.y }, L)
    expect(caught).toMatchObject({ phase: 'fang', catches: 1, caughtAt: 0.5 })
    expect(tapBach(caught, p, L).catches).toBe(1)
  })

  it('schwenkt daneben nur den Kescher', () => {
    const s = jumping()
    const p = fishAt(s)
    const missed = tapBach(s, { x: p.x + catchRadius(L) * 1.1, y: p.y }, L)
    expect(missed).toMatchObject({ phase: 'sprung', catches: 0 })
    expect(missed.swing).not.toBeNull()
    expect(tickBach(missed, 0.6, half, true).swing).toBeNull()
  })

  it('hat in der Pause nichts zu fangen', () => {
    const s = startBach()
    expect(tapBach(s, jumpPoint(L, s.jump, 0), L).catches).toBe(0)
  })

  it('springt nach zwei verpassten Fischen langsamer, bis wieder einer gefangen ist', () => {
    expect(jumping(0.5, 1).duration).toBe(1.8)
    const slow = jumping(0.5, 2)
    expect(slow.duration).toBe(2.6)
    expect(tapBach(slow, fishAt(slow), L).misses).toBe(0)
  })

  it('zählt nur verpasste Fische als verpasst', () => {
    const s = jumping()
    expect(tickBach(s, 10, half, true)).toMatchObject({ phase: 'pause', misses: 1 })
    const caught = tapBach(s, fishAt(s), L)
    expect(tickBach(caught, 10, half, true)).toMatchObject({ phase: 'pause', misses: 0 })
  })

  it('ignoriert Tipps bei Feldgröße 0', () => {
    const s = jumping()
    expect(tapBach(s, { x: 0, y: 0 }, layout({ width: 0, height: 0 }))).toBe(s)
  })
})
