import type { Point } from '@walker/core'
import { describe, expect, it } from 'vitest'
import {
  type Balloon,
  type BalloonsState,
  balloonRadius,
  CELEBRATION_LOCK,
  createGame,
  type Field,
  goalFor,
  maxAlive,
  speedFactor,
  step,
} from './logic'

const FIELD: Field = { width: 400, height: 800 }

function balloon(overrides: Partial<Balloon> = {}): Balloon {
  return {
    id: 1,
    x: 200,
    y: 400,
    vy: -100,
    radius: 40,
    color: 0,
    face: null,
    swayPhase: 0,
    ...overrides,
  }
}

function playing(overrides: Partial<BalloonsState> = {}): BalloonsState {
  return { ...createGame(), spawnIn: 99, ...overrides }
}

function input(overrides: { dt?: number; taps?: Point[]; field?: Field; faceCount?: number } = {}) {
  return { dt: 0, taps: [], field: FIELD, faceCount: 0, ...overrides }
}

function cycle(values: number[]): () => number {
  let index = 0
  return () => {
    const value = values[index % values.length] ?? 0
    index += 1
    return value
  }
}

describe('Rundenwerte', () => {
  it('lässt das Ziel um zwei pro Runde wachsen', () => {
    expect([1, 2, 3, 10].map(goalFor)).toEqual([5, 7, 9, 23])
  })

  it('deckelt die sichtbaren Ballone bei sechs', () => {
    expect([1, 2, 4, 5, 9].map(maxAlive)).toEqual([3, 4, 6, 6, 6])
  })

  it('steigert das Tempo um 10 % pro Runde bis Runde 6', () => {
    expect(speedFactor(1)).toBeCloseTo(1)
    expect(speedFactor(3)).toBeCloseTo(1.2)
    expect(speedFactor(6)).toBeCloseTo(1.5)
    expect(speedFactor(10)).toBeCloseTo(1.5)
  })

  it('nimmt 11 % der kürzeren Seite als Radius, mindestens 36 px', () => {
    expect(balloonRadius({ width: 400, height: 800 })).toBeCloseTo(44)
    expect(balloonRadius({ width: 200, height: 300 })).toBe(36)
  })

  it('beginnt in Runde 1 mit Ziel 5 und dem ersten Ballon nach 0,5 s', () => {
    const state = createGame()
    expect(state.round).toBe(1)
    expect(state.goal).toBe(5)
    expect(state.popped).toBe(0)
    expect(state.phase).toBe('playing')
    expect(state.spawnIn).toBe(0.5)
    expect(state.balloons).toEqual([])
  })
})

describe('step: Spawnen', () => {
  it('lässt einen Ballon nach oben knapp unterhalb des Feldes starten', () => {
    const next = step(playing({ spawnIn: 0 }), input(), () => 0.2)
    const [spawned] = next.balloons
    expect(next.balloons).toHaveLength(1)
    expect(spawned?.vy).toBeLessThan(0)
    expect(spawned?.radius).toBeCloseTo(44)
    expect(spawned?.y).toBeCloseTo(FIELD.height + 44)
    expect(spawned?.x).toBeCloseTo(44 + 0.2 * (FIELD.width - 88))
    expect(next.nextId).toBe(2)
  })

  it('lässt einen Ballon nach unten knapp oberhalb des Feldes starten', () => {
    const next = step(playing({ spawnIn: 0 }), input(), () => 0.7)
    expect(next.balloons[0]?.vy).toBeGreaterThan(0)
    expect(next.balloons[0]?.y).toBeCloseTo(-44)
  })

  it('spawnt nicht, bevor spawnIn abgelaufen ist', () => {
    const next = step(createGame(), input({ dt: 0.1 }), () => 0.5)
    expect(next.balloons).toEqual([])
    expect(next.spawnIn).toBeCloseTo(0.4)
  })

  it('spawnt nicht bei Feldgröße 0', () => {
    const next = step(playing({ spawnIn: 0 }), input({ field: { width: 0, height: 0 } }), () => 0.5)
    expect(next.balloons).toEqual([])
  })

  it('hält Obergrenze und Ziel über eine ganze Runde ein', () => {
    const rng = cycle([0.1, 0.6, 0.35, 0.8, 0.5])
    let state = createGame()
    let mostVisible = 0

    for (let i = 0; i < 400 && state.phase === 'playing'; i += 1) {
      // Die ersten 4 s nicht tippen, damit die Obergrenze greift; danach alle 0,7 s alles treffen.
      const taps = i >= 40 && i % 7 === 0 ? state.balloons.map((b) => ({ x: b.x, y: b.y })) : []
      state = step(state, input({ dt: 0.1, taps }), rng)
      mostVisible = Math.max(mostVisible, state.balloons.length)
      expect(state.balloons.length).toBeLessThanOrEqual(maxAlive(state.round))
      expect(state.popped + state.balloons.length).toBeLessThanOrEqual(state.goal)
    }

    expect(mostVisible).toBe(3)
    expect(state.phase).toBe('celebrating')
  })

  it('setzt das Tempo ab Runde 6 nicht weiter hoch', () => {
    const at = (round: number) =>
      step(playing({ round, goal: goalFor(round), spawnIn: 0 }), input(), () => 0).balloons[0]?.vy
    // rng 0: nach oben, kürzeste Überquerung 6 s, geteilt durch den Tempo-Faktor.
    expect(at(1)).toBeCloseTo(-FIELD.height / 6)
    expect(at(6)).toBeCloseTo(-FIELD.height / 4)
    expect(at(10)).toBeCloseTo(-FIELD.height / 4)
  })

  it('gibt zwei nacheinander gespawnten Ballonen nie dasselbe Gesicht', () => {
    for (const r of [0, 0.5, 0.99]) {
      const first = step(playing({ spawnIn: 0 }), input({ faceCount: 6 }), () => r)
      const second = step({ ...first, spawnIn: 0 }, input({ faceCount: 6 }), () => r)
      const [a, b] = second.balloons
      expect(a?.face).not.toBeNull()
      expect(b?.face).not.toBeNull()
      expect(b?.face).not.toBe(a?.face)
    }
  })

  it('lässt Ballone ohne geladene Gesichter ohne Gesicht', () => {
    const next = step(playing({ spawnIn: 0 }), input({ faceCount: 0 }), () => 0.5)
    expect(next.balloons[0]?.face).toBeNull()
  })
})

describe('step: Bewegung', () => {
  it('bewegt Ballone und entfernt, was zwei Radien jenseits des Randes ist', () => {
    const inside = balloon({ id: 1, y: 400, vy: -100 })
    const leavingTop = balloon({ id: 2, y: -75, vy: -100 })
    const leavingBottom = balloon({ id: 3, y: FIELD.height + 75, vy: 100 })

    const next = step(
      playing({ balloons: [inside, leavingTop, leavingBottom] }),
      input({ dt: 0.1 }),
      () => 0,
    )

    expect(next.balloons).toHaveLength(1)
    expect(next.balloons[0]?.id).toBe(1)
    expect(next.balloons[0]?.y).toBeCloseTo(390)
  })
})

describe('step: Tippen', () => {
  it('lässt einen getroffenen Ballon platzen und zählt ihn', () => {
    const next = step(
      playing({ balloons: [balloon({ color: 2 })] }),
      input({ taps: [{ x: 247, y: 400 }] }),
      () => 0,
    )
    expect(next.popped).toBe(1)
    expect(next.balloons).toEqual([])
    expect(next.pops).toEqual([{ x: 200, y: 400, radius: 40, color: 2, age: 0 }])
  })

  it('ignoriert einen Tipp neben dem Ballon', () => {
    const next = step(
      playing({ balloons: [balloon()] }),
      input({ taps: [{ x: 249, y: 400 }] }),
      () => 0,
    )
    expect(next.popped).toBe(0)
    expect(next.balloons).toHaveLength(1)
    expect(next.pops).toEqual([])
  })

  it('zählt überlappende Ballone unter einem Tipp beide', () => {
    const next = step(
      playing({ balloons: [balloon({ id: 1, x: 200 }), balloon({ id: 2, x: 230 })] }),
      input({ taps: [{ x: 215, y: 400 }] }),
      () => 0,
    )
    expect(next.popped).toBe(2)
    expect(next.pops).toHaveLength(2)
  })

  it('zählt einen Ballon unter zwei Fingern nur einmal', () => {
    const next = step(
      playing({ balloons: [balloon()] }),
      input({
        taps: [
          { x: 195, y: 400 },
          { x: 205, y: 400 },
        ],
      }),
      () => 0,
    )
    expect(next.popped).toBe(1)
  })

  it('lässt Platz-Effekte nach 0,3 s verschwinden', () => {
    const pop = { x: 1, y: 1, radius: 40, color: 0, age: 0.25 }
    expect(step(playing({ pops: [pop] }), input({ dt: 0.01 }), () => 0).pops[0]?.age).toBeCloseTo(
      0.26,
    )
    expect(step(playing({ pops: [pop] }), input({ dt: 0.1 }), () => 0).pops).toEqual([])
  })
})

describe('step: Feier', () => {
  const reachGoal = () =>
    step(
      playing({ popped: 4, spawnIn: 0, balloons: [balloon()] }),
      input({ taps: [{ x: 200, y: 400 }] }),
      () => 0.5,
    )

  it('wechselt beim Ziel in die Feier mit 80 Konfetti', () => {
    const next = reachGoal()
    expect(next.popped).toBe(5)
    expect(next.phase).toBe('celebrating')
    expect(next.phaseTime).toBe(0)
    expect(next.balloons).toEqual([])
    expect(next.confetti).toHaveLength(80)
  })

  it('spawnt in der Feier keine Ballone', () => {
    let state = reachGoal()
    for (let i = 0; i < 30; i += 1) state = step(state, input({ dt: 0.1 }), () => 0.5)
    expect(state.phase).toBe('celebrating')
    expect(state.balloons).toEqual([])
    expect(state.phaseTime).toBeCloseTo(3)
  })

  it('ignoriert Tipps in den ersten 1,5 s der Feier', () => {
    const state = { ...reachGoal(), phaseTime: CELEBRATION_LOCK - 0.1 }
    const next = step(state, input({ dt: 0.05, taps: [{ x: 1, y: 1 }] }), () => 0.5)
    expect(next.phase).toBe('celebrating')
    expect(next.round).toBe(1)
  })

  it('startet danach per Tipp die nächste Runde mit Ziel + 2', () => {
    const state = { ...reachGoal(), phaseTime: CELEBRATION_LOCK }
    const next = step(state, input({ dt: 0.05, taps: [{ x: 1, y: 1 }] }), () => 0.5)
    expect(next.round).toBe(2)
    expect(next.goal).toBe(7)
    expect(next.popped).toBe(0)
    expect(next.phase).toBe('playing')
    expect(next.phaseTime).toBe(0)
    expect(next.confetti).toEqual([])
    expect(next.balloons).toEqual([])
    expect(next.spawnIn).toBe(0.5)
  })

  it('lässt Konfetti fallen und entfernt es unter dem Rand', () => {
    const state: BalloonsState = {
      ...reachGoal(),
      confetti: [
        { x: 10, y: FIELD.height + 10, vx: 0, vy: 100, color: 0, spin: 0 },
        { x: 10, y: 100, vx: 0, vy: 100, color: 0, spin: 0 },
      ],
    }
    const next = step(state, input({ dt: 0.2 }), () => 0.5)
    expect(next.confetti).toHaveLength(1)
    expect(next.confetti[0]?.y).toBeCloseTo(120)
  })
})
