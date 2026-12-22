import { describe, expect, it } from 'vitest'
import { type BootState, bootWaits, HAUL_TIME, startBoot, tapBoot, tickBoot } from './boot'
import { layout } from './layout'
import { inPool } from './swimmers'

const L = layout({ width: 390, height: 844 })
const half = () => 0.5

function run(state: BootState, seconds: number): BootState {
  let s = state
  for (let t = 0; t < seconds && s.phase === 'rudern'; t += 1 / 60) {
    s = tickBoot(s, 1 / 60, half, false, L)
  }
  return s
}
const pointOf = (s: BootState, i: number) => inPool(L.lake, s.fish[i] ?? { x: 0, y: 0 })

describe('Ruderboot', () => {
  it('fängt ohne Tipp nie etwas, auch wenn ein Fisch am Haken vorbeischwimmt', () => {
    expect(run(startBoot(), 120).catches).toBe(0)
  })

  it.each([0, 1, 2])('fängt Fisch %i mit einem einzigen Tipp auf ihn', (i) => {
    const s = startBoot()
    const caught = run(tapBoot(s, pointOf(s, i), L), 3)
    expect(caught).toMatchObject({ phase: 'fang', catches: 1, kind: s.fish[i]?.kind })
  })

  it('führt den Haken zur getippten Stelle', () => {
    const s = { ...startBoot(), fish: [] }
    const moved = run(tapBoot(s, inPool(L.lake, { x: 0.9, y: 0.7 }), L), 2)
    expect(moved.hook.x).toBeCloseTo(0.9)
    expect(moved.hook.y).toBeCloseTo(0.7)
  })

  it('ersetzt den gefangenen Fisch und holt den Haken nach oben', () => {
    const s = startBoot()
    const caught = run(tapBoot(s, pointOf(s, 1), L), 3)
    const after = tickBoot(caught, HAUL_TIME, half, false, L)
    expect(after).toMatchObject({ phase: 'rudern', catches: 1 })
    expect(after.hook.y).toBe(0)
    expect(after.fish).toHaveLength(3)
    expect(bootWaits(after)).toBe(true)
  })

  it('bleibt bei Feldgröße 0 stehen', () => {
    const s = startBoot()
    const none = layout({ width: 0, height: 0 })
    expect(tapBoot(s, { x: 1, y: 1 }, none)).toBe(s)
    expect(tickBoot(s, 1, half, false, none)).toBe(s)
  })
})
