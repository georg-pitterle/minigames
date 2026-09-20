import { describe, expect, it } from 'vitest'
import { createRun, type Field, MAX_LIVES, metrics } from './logic'

const FIELD: Field = { width: 400, height: 800 }

describe('metrics', () => {
  it('leitet Boden und Läufer aus dem Feld ab', () => {
    const m = metrics(FIELD)

    expect(m.groundY).toBeCloseTo(656)
    expect(m.runnerX).toBeCloseTo(72)
    expect(m.runnerWidth).toBeCloseTo(88)
    expect(m.runnerHeight).toBeCloseTo(128)
  })

  it('nimmt die Läufergröße aus der Höhe, die Lauflinie aus der Breite', () => {
    const wide = metrics({ width: 1600, height: 800 })

    expect(wide.runnerWidth).toBeCloseTo(metrics(FIELD).runnerWidth)
    expect(wide.runnerX).toBeCloseTo(288)
  })
})

describe('createRun', () => {
  it('startet am Boden mit vollen Herzen und leerer Welt', () => {
    const state = createRun()

    expect(state.phase).toBe('running')
    expect(state.lives).toBe(MAX_LIVES)
    expect(state.runner).toEqual({ y: 0, vy: 0, grounded: true })
    expect(state.obstacles).toEqual([])
    expect(state.pickups).toEqual([])
    expect(state.progress).toBe(0)
    expect(state.stars).toBe(0)
    expect(state.invuln).toBe(0)
    expect(state.phaseTime).toBe(0)
    expect(state.face).toBeNull()
  })

  it('übernimmt ein Gesicht, wenn eines übergeben wird', () => {
    expect(createRun(2).face).toBe(2)
  })
})
