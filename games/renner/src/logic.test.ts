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
  SPEED_GAIN,
  STAR_POINTS,
  START_SPEED,
  type StepInput,
  score,
  speedAt,
  step,
  unitOf,
} from './logic'

const FIELD: Field = { width: 400, height: 800 }
/** Ein hochkantes Handy — hier fiel vorher alles zu groß und zu langsam aus. */
const PHONE: Field = { width: 390, height: 844 }

describe('metrics', () => {
  it('leitet alle Maße aus einer Bezugsgröße ab', () => {
    const m = metrics(FIELD)

    expect(unitOf(FIELD)).toBe(500)
    expect(m.runnerWidth).toBeCloseTo(55)
    expect(m.runnerHeight).toBeCloseTo(80)
    expect(m.groundY).toBeCloseTo(690)
    expect(m.runnerX).toBeCloseTo(72)
  })

  it('deckelt die Bezugsgröße an der Breite, quer an der Höhe', () => {
    // Hochkant: die Breite deckelt, damit Hindernisse früh genug ins Bild kommen.
    expect(unitOf(PHONE)).toBeCloseTo(PHONE.width * 1.25)
    // Quer: die Höhe deckelt, sonst passt die Figur nicht mehr ins Bild.
    expect(unitOf({ width: 1600, height: 900 })).toBe(900)
  })

  it('hält die Figur am Handy klein statt bildschirmhoch', () => {
    const phone = metrics(PHONE)

    // Höchstens ein Sechstel der Feldhöhe, sonst füllt der Roboter das Bild.
    expect(phone.runnerHeight).toBeLessThan(PHONE.height / 6)
  })

  it('hält vor der Figur mindestens ein halbes Bild frei', () => {
    for (const field of [FIELD, PHONE, { width: 1600, height: 900 }]) {
      const m = metrics(field)
      expect(field.width - m.runnerX).toBeGreaterThan(field.width * 0.5)
    }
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
  })
})

const FRAME = 1 / 60

function input(overrides: Partial<StepInput> = {}): StepInput {
  return { dt: FRAME, jump: false, field: FIELD, ...overrides }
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

    expect(peak / unitOf(FIELD)).toBeGreaterThan(0.22)
    expect(peak / unitOf(FIELD)).toBeLessThan(0.28)
  })
})

describe('Tempo und Punkte', () => {
  it('startet mit dem Anfangstempo und wächst gleichmäßig', () => {
    expect(speedAt(0)).toBeCloseTo(START_SPEED)
    expect(speedAt(10)).toBeCloseTo(START_SPEED + SPEED_GAIN * 10)
  })

  it('bleibt unter dem Deckel', () => {
    expect(speedAt(60)).toBe(MAX_SPEED)
    expect(speedAt(6000)).toBe(MAX_SPEED)
  })

  it('zählt die Strecke in Einheiten der kurzen Feldseite', () => {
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
    expect(after.obstacles[0]?.height).toBeCloseTo(unitOf(FIELD) * 0.1)
  })

  it('schiebt Hindernisse mit dem Tempo nach links', () => {
    const state = running({ obstacles: [obstacle({ x: 300 })] })

    const after = step(state, input({ dt: 1 }), fixed(0.5))

    expect(after.obstacles[0]?.x).toBeCloseTo(300 - START_SPEED * unitOf(FIELD))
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
    radius: unitOf(FIELD) * 0.045,
    kind: 'stern',
    ...overrides,
  }
}

describe('Sammeln', () => {
  it('setzt Sterne in Sprunghöhe', () => {
    const after = step(running({ pickupIn: 0 }), input(), cycle([0, 0]))

    expect(after.pickups).toHaveLength(1)
    expect(after.pickups[0]?.kind).toBe('stern')
    expect(after.pickups[0]?.y).toBeCloseTo(unitOf(FIELD) * 0.12)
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

/**
 * Fährt eine Runde bei Höchsttempo gegen das höchste und breiteste Hindernis und probiert
 * jeden Absprungzeitpunkt durch. Mindestens einer muss darüber führen — sonst ist das Spiel
 * auf diesem Format unspielbar, genau der Fehler, den das Handy gezeigt hat.
 */
function clearableFrames(field: Field): number {
  const unit = unitOf(field)
  const tallest = obstacle({
    x: field.width,
    width: unit * 0.1,
    height: unit * 0.16,
    kind: 'strunk',
  })
  // phaseTime so hoch, dass speedAt am Deckel steht.
  const start = running({ phaseTime: 600, obstacles: [tallest] })
  let works = 0

  for (let delay = 0; delay < 240; delay += 1) {
    let state = start
    for (let frame = 0; frame < 240 && state.obstacles.length > 0; frame += 1) {
      state = step(state, input({ jump: frame === delay, field }), fixed(0.5))
    }
    if (state.lives === MAX_LIVES) works += 1
  }

  return works
}

describe('Spielbarkeit je Format', () => {
  it('lässt sich am hochkantigen Handy über das höchste Hindernis springen', () => {
    expect(clearableFrames(PHONE)).toBeGreaterThan(0)
  })

  it('lässt sich auch am breiten Monitor überspringen', () => {
    expect(clearableFrames({ width: 1600, height: 900 })).toBeGreaterThan(0)
  })

  it('verlangt dabei kein bildgenaues Timing', () => {
    // Mehr als ein paar Frames Spielraum, sonst ist es für ein Kind nicht zu treffen.
    expect(clearableFrames(PHONE)).toBeGreaterThan(8)
  })
})
