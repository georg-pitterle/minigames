import { describe, expect, it } from 'vitest'
import {
  createRun,
  type Field,
  INVULN_TIME,
  MAX_LIVES,
  MAX_SPEED,
  metrics,
  type Obstacle,
  OVER_LOCK,
  PICKUP_MIN,
  type Pickup,
  type RunState,
  SPAWN_MIN,
  STAR_POINTS,
  START_SPEED,
  type StepInput,
  score,
  speedAt,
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

/** rng, das eine feste Folge abspielt und danach von vorn beginnt. */
function cycle(values: number[]): () => number {
  let i = 0
  return () => {
    const value = values[i % values.length] ?? 0
    i += 1
    return value
  }
}

function obstacle(overrides: Partial<Obstacle> = {}): Obstacle {
  return { id: 1, x: 300, width: 60, height: 100, kind: 'stein', ...overrides }
}

describe('Hindernisse', () => {
  it('setzt nach Ablauf der Wartezeit eines rechts außerhalb des Feldes', () => {
    const after = step(running({ spawnIn: 0 }), input(), cycle([0]))

    expect(after.obstacles).toHaveLength(1)
    expect(after.obstacles[0]?.x).toBeGreaterThanOrEqual(FIELD.width)
    expect(after.spawnIn).toBeCloseTo(SPAWN_MIN)
  })

  it('wählt Art und Größe aus dem rng', () => {
    const after = step(running({ spawnIn: 0 }), input(), cycle([0.9, 0, 0, 0]))

    expect(after.obstacles[0]?.kind).toBe('strunk')
    expect(after.obstacles[0]?.height).toBeCloseTo(FIELD.height * 0.1)
  })

  it('schiebt Hindernisse mit dem Tempo nach links', () => {
    const state = running({ obstacles: [obstacle({ x: 300 })] })

    const after = step(state, input({ dt: 1 }), fixed(0.5))

    expect(after.obstacles[0]?.x).toBeCloseTo(300 - START_SPEED * FIELD.width)
  })

  it('wirft Hindernisse weg, die links aus dem Bild sind', () => {
    const state = running({ obstacles: [obstacle({ x: -61, width: 60 })] })

    const after = step(state, input(), fixed(0.5))

    expect(after.obstacles).toEqual([])
  })
})

/** Ein Hindernis genau auf der Lauflinie, hoch genug für einen Treffer am Boden. */
function inTheWay(): Obstacle {
  const m = metrics(FIELD)
  return obstacle({ x: m.runnerX, width: m.runnerWidth, height: m.runnerHeight })
}

describe('Treffer', () => {
  it('kostet genau ein Herz und macht kurz unverwundbar', () => {
    const after = step(running({ obstacles: [inTheWay()] }), input(), fixed(0.5))

    expect(after.lives).toBe(MAX_LIVES - 1)
    expect(after.invuln).toBeCloseTo(INVULN_TIME)
    expect(after.phase).toBe('running')
  })

  it('zählt dasselbe Hindernis während der Unverwundbarkeit nicht erneut', () => {
    const state = running({ obstacles: [inTheWay()], lives: 2, invuln: INVULN_TIME })

    const after = step(state, input(), fixed(0.5))

    expect(after.lives).toBe(2)
    expect(after.invuln).toBeLessThan(INVULN_TIME)
  })

  it('trifft nicht, wenn die Figur hoch genug springt', () => {
    const m = metrics(FIELD)
    const state = running({
      obstacles: [inTheWay()],
      runner: { y: m.runnerHeight + 20, vy: 0, grounded: false },
    })

    const after = step(state, input(), fixed(0.5))

    expect(after.lives).toBe(MAX_LIVES)
  })

  it('beendet die Runde beim letzten Herz', () => {
    const after = step(running({ obstacles: [inTheWay()], lives: 1 }), input(), fixed(0.5))

    expect(after.lives).toBe(0)
    expect(after.phase).toBe('over')
    expect(after.phaseTime).toBe(0)
  })

  it('lässt die Welt auf der Tafel stehen', () => {
    const over = running({ phase: 'over', obstacles: [obstacle({ x: 300 })], progress: 4 })

    const after = step(over, input({ dt: 1 }), fixed(0.5))

    expect(after.obstacles[0]?.x).toBe(300)
    expect(after.progress).toBe(4)
    expect(after.phaseTime).toBeCloseTo(1)
  })
})

function pickup(overrides: Partial<Pickup> = {}): Pickup {
  const m = metrics(FIELD)
  return {
    id: 1,
    x: m.runnerX,
    y: m.runnerHeight / 2,
    radius: FIELD.height * 0.045,
    kind: 'stern',
    ...overrides,
  }
}

describe('Sammeln', () => {
  it('setzt Sterne in Sprunghöhe', () => {
    const after = step(running({ pickupIn: 0 }), input(), cycle([0, 0]))

    expect(after.pickups).toHaveLength(1)
    expect(after.pickups[0]?.kind).toBe('stern')
    expect(after.pickups[0]?.y).toBeCloseTo(FIELD.height * 0.12)
    expect(after.pickupIn).toBeCloseTo(PICKUP_MIN)
  })

  it('nimmt den Stern weg und zählt ihn', () => {
    const after = step(running({ pickups: [pickup()] }), input(), fixed(0.5))

    expect(after.pickups).toEqual([])
    expect(after.stars).toBe(1)
    expect(score(after)).toBeGreaterThanOrEqual(STAR_POINTS)
  })

  it('gibt ein Herz zurück, aber nie mehr als drei', () => {
    const hurt = running({ lives: 1, pickups: [pickup({ kind: 'herz' })] })
    const whole = running({ lives: MAX_LIVES, pickups: [pickup({ kind: 'herz' })] })

    expect(step(hurt, input(), fixed(0.5)).lives).toBe(2)
    expect(step(whole, input(), fixed(0.5)).lives).toBe(MAX_LIVES)
  })

  it('setzt ein Herz nur, wenn Herzen fehlen', () => {
    const hurt = step(running({ lives: 1, pickupIn: 0 }), input(), cycle([0, 0]))
    const whole = step(running({ lives: MAX_LIVES, pickupIn: 0 }), input(), cycle([0, 0]))

    expect(hurt.pickups[0]?.kind).toBe('herz')
    expect(whole.pickups[0]?.kind).toBe('stern')
  })
})

describe('Neustart', () => {
  it('nimmt in der Sperrzeit keinen Sprung an', () => {
    const over = running({ phase: 'over', lives: 0, progress: 9 })

    const after = step(over, input({ jump: true }), fixed(0.5))

    expect(after.phase).toBe('over')
    expect(after.progress).toBe(9)
  })

  it('startet nach der Sperrzeit eine frische Runde', () => {
    const over = running({ phase: 'over', lives: 0, progress: 9, phaseTime: OVER_LOCK })

    const after = step(over, input({ jump: true }), fixed(0.5))

    expect(after.phase).toBe('running')
    expect(after.lives).toBe(MAX_LIVES)
    expect(after.progress).toBe(0)
    expect(after.obstacles).toEqual([])
  })

  it('nimmt für die neue Runde ein anderes Gesicht', () => {
    const over = running({ phase: 'over', lives: 0, phaseTime: OVER_LOCK, face: 0 })

    const after = step(over, input({ jump: true, faceCount: 3 }), fixed(0.5))

    expect(after.face).not.toBe(0)
    expect(after.face).not.toBeNull()
  })

  it('holt ein Gesicht nach, sobald die Fotos geladen sind', () => {
    const after = step(running(), input({ faceCount: 2 }), fixed(0.5))

    expect(after.face).not.toBeNull()
  })
})

describe('Form der Hindernisse', () => {
  it('macht Steine breit und flach, Strünke schmal und hoch', () => {
    const stein = step(running({ spawnIn: 0 }), input(), cycle([0, 0.5])).obstacles[0]
    const strunk = step(running({ spawnIn: 0 }), input(), cycle([0.9, 0.5])).obstacles[0]

    expect(stein?.kind).toBe('stein')
    expect(stein?.width).toBeGreaterThan(stein?.height ?? 0)

    expect(strunk?.kind).toBe('strunk')
    expect(strunk?.height).toBeGreaterThan(strunk?.width ?? 0)
  })
})
