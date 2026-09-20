import { describe, expect, it } from 'vitest'
import {
  createRun,
  type Field,
  MAX_LIVES,
  MAX_SPEED,
  metrics,
  type RunState,
  score,
  speedAt,
  START_SPEED,
  STAR_POINTS,
  type StepInput,
  step,
} from './logic'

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

const FRAME = 1 / 60

function input(overrides: Partial<StepInput> = {}): StepInput {
  return { dt: FRAME, jump: false, field: FIELD, faceCount: 0, ...overrides }
}

/** rng mit festem Wert — hält Spawns aus den Sprung-Tests heraus. */
function fixed(value: number): () => number {
  return () => value
}

function running(overrides: Partial<RunState> = {}): RunState {
  return { ...createRun(), spawnIn: 99, pickupIn: 99, ...overrides }
}

describe('Springen', () => {
  it('hebt die Figur vom Boden ab', () => {
    const after = step(running(), input({ jump: true }), fixed(0.5))

    expect(after.runner.grounded).toBe(false)
    expect(after.runner.y).toBeGreaterThan(0)
  })

  it('springt nicht ein zweites Mal in der Luft', () => {
    const inAir = running({ runner: { y: 50, vy: 0, grounded: false } })

    const after = step(inAir, input({ jump: true }), fixed(0.5))

    expect(after.runner.vy).toBeLessThan(0)
  })

  it('fällt zurück auf den Boden und steht dort still', () => {
    let state = step(running(), input({ jump: true }), fixed(0.5))
    for (let i = 0; i < 120; i += 1) state = step(state, input(), fixed(0.5))

    expect(state.runner.y).toBe(0)
    expect(state.runner.vy).toBe(0)
    expect(state.runner.grounded).toBe(true)
  })

  it('erreicht ungefähr ein Viertel der Feldhöhe', () => {
    let state = step(running(), input({ jump: true }), fixed(0.5))
    let peak = 0
    for (let i = 0; i < 60; i += 1) {
      state = step(state, input(), fixed(0.5))
      peak = Math.max(peak, state.runner.y)
    }

    expect(peak / FIELD.height).toBeGreaterThan(0.22)
    expect(peak / FIELD.height).toBeLessThan(0.28)
  })
})

describe('Tempo und Punkte', () => {
  it('startet mit dem Anfangstempo und wächst gleichmäßig', () => {
    expect(speedAt(0)).toBeCloseTo(START_SPEED)
    expect(speedAt(10)).toBeCloseTo(0.7)
  })

  it('bleibt unter dem Deckel', () => {
    expect(speedAt(60)).toBe(MAX_SPEED)
    expect(speedAt(6000)).toBe(MAX_SPEED)
  })

  it('zählt die Strecke in Feldbreiten', () => {
    const after = step(running(), input({ dt: 1 }), fixed(0.5))

    expect(after.progress).toBeCloseTo(START_SPEED)
  })

  it('macht aus Strecke und Sternen Punkte', () => {
    expect(score(running({ progress: 3.14, stars: 2 }))).toBe(31 + 2 * STAR_POINTS)
  })
})
