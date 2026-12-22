import { describe, expect, it } from 'vitest'
import { type AbendState, abendWaits, lightRadius, startAbend, tapAbend, tickAbend } from './abend'
import { layout } from './layout'
import { inPool } from './swimmers'

const L = layout({ width: 390, height: 844 })
const half = () => 0.5
const DARK = inPool(L.bay, { x: 0.5, y: 0.5 })

function run(state: AbendState, seconds: number): AbendState {
  let s = state
  for (let t = 0; t < seconds; t += 1 / 60) s = tickAbend(s, 1 / 60, half, false, L)
  return s
}
const pointOf = (s: AbendState, i: number) => inPool(L.bay, s.fish[i] ?? { x: 0, y: 0 })

describe('Abend', () => {
  it('fängt im Dunkeln nichts, sondern bringt die Laterne', () => {
    const s = startAbend()
    const tapped = tapAbend(s, pointOf(s, 0), L)
    expect(tapped.catches).toBe(0)
    expect(tapped.lamp).not.toBeNull()
  })

  it('lockt nach und nach alle Fische ins Licht', () => {
    const s = run(tapAbend(startAbend(), DARK, L), 5)
    expect(s.lit).not.toBeNull()
    for (const i of [0, 1, 2]) {
      const fish = pointOf(s, i)
      expect(Math.hypot(fish.x - DARK.x, fish.y - DARK.y)).toBeLessThanOrEqual(lightRadius(L))
    }
  })

  it('fängt einen Fisch im Licht mit einem Tipp, aber nur einmal', () => {
    const s = run(tapAbend(startAbend(), DARK, L), 5)
    const caught = tapAbend(s, pointOf(s, 1), L)
    expect(caught).toMatchObject({ phase: 'fang', catches: 1, caught: 1, kind: 'glueh' })
    expect(tapAbend(caught, pointOf(s, 1), L).catches).toBe(1)
    expect(run(caught, 1.2)).toMatchObject({ phase: 'locken', catches: 1 })
  })

  it('lässt die Laterne stehen, wenn ein Tipp in den Lichtkreis fällt', () => {
    const s = { ...run(tapAbend(startAbend(), DARK, L), 2), fish: [], lit: 0 }
    expect(tapAbend(s, { x: DARK.x + 20, y: DARK.y }, L).target).toEqual(s.target)
    expect(tapAbend(s, { x: DARK.x, y: DARK.y + 150 }, L).target.y).toBeGreaterThan(s.target.y)
  })

  it('bewegt die Laterne nicht, bevor ein Fisch im Licht ist', () => {
    const s = tapAbend(startAbend(), DARK, L)
    expect(tapAbend(s, { x: DARK.x, y: DARK.y + 150 }, L).target).toEqual(s.target)
  })

  it('wartet nur auf Tipps, die etwas bewirken', () => {
    const start = startAbend()
    expect(abendWaits(start)).toBe(true)
    expect(abendWaits(tapAbend(start, DARK, L))).toBe(false)
    expect(abendWaits(run(tapAbend(start, DARK, L), 5))).toBe(true)
  })

  it('bleibt bei Feldgröße 0 stehen', () => {
    const s = startAbend()
    const none = layout({ width: 0, height: 0 })
    expect(tapAbend(s, DARK, none)).toBe(s)
    expect(tickAbend(s, 1, half, false, none)).toBe(s)
  })
})
