import type { Point } from '@walker/core'
import { describe, expect, it } from 'vitest'
import type { Ball } from './ball'
import type { Field } from './layout'
import {
  type BreakoutState,
  ballSpeed,
  brokenShare,
  CELEBRATION_LOCK,
  createGame,
  gridSize,
  LOST_SECONDS,
  pickPhoto,
  type StepInput,
  step,
  toneForRow,
} from './logic'

const FIELD: Field = { width: 400, height: 800 }
const zero = () => 0

function input(overrides: Partial<StepInput> = {}): StepInput {
  return {
    dt: 0,
    taps: [],
    left: false,
    right: false,
    launch: false,
    field: FIELD,
    photos: [],
    ...overrides,
  }
}

/** Nach dem ersten Schritt mit gültigem Feld: Paddle mittig, Ball ruht darauf. */
function resting(overrides: Partial<BreakoutState> = {}): BreakoutState {
  return { ...step(createGame(), input(), zero), ...overrides }
}

function flying(ball: Ball, overrides: Partial<BreakoutState> = {}): BreakoutState {
  return resting({ ballMode: 'flying', ball, ...overrides })
}

function celebrating(phaseTime: number, overrides: Partial<BreakoutState> = {}): BreakoutState {
  return resting({ phase: 'celebrating', phaseTime, bricks: onlyBrick(-1), ...overrides })
}

function onlyBrick(index: number, size = 4): boolean[] {
  return Array.from({ length: size * size }, (_, i) => i === index)
}

const tap = (x: number, y: number): Point => ({ x, y })

describe('Rundenwerte', () => {
  it('wächst das Raster um zwei pro Runde bis 8', () => {
    expect([1, 2, 3, 4, 9].map(gridSize)).toEqual([4, 6, 8, 8, 8])
  })

  it('steigert das Tempo bis Runde 3', () => {
    const diagonal = Math.hypot(400, 800)
    expect(ballSpeed(FIELD, 1)).toBeCloseTo(diagonal * 0.33)
    expect(ballSpeed(FIELD, 2)).toBeCloseTo(diagonal * 0.4)
    expect(ballSpeed(FIELD, 3)).toBeCloseTo(diagonal * 0.47)
    expect(ballSpeed(FIELD, 7)).toBeCloseTo(diagonal * 0.47)
  })

  it('gibt oberen Reihen höhere Töne', () => {
    expect(toneForRow(0, 8)).toBe(1319)
    expect(toneForRow(7, 8)).toBe(523)
    expect(toneForRow(0, 4)).toBe(784)
  })

  it('misst den Anteil zerbrochener Steine', () => {
    expect(brokenShare([true, false, false, true])).toBe(0.5)
    expect(brokenShare([])).toBe(0)
  })
})

describe('pickPhoto', () => {
  it('wählt ein Foto mit passender Ausrichtung', () => {
    expect(pickPhoto(['landscape', 'portrait', 'portrait'], 'portrait', null, zero)).toBe(1)
  })

  it('wiederholt das letzte Foto nicht', () => {
    expect(pickPhoto(['landscape', 'portrait', 'portrait'], 'portrait', 1, zero)).toBe(2)
  })

  it('nimmt alle Fotos, wenn keines passt', () => {
    expect(pickPhoto(['landscape', 'landscape'], 'portrait', 0, zero)).toBe(1)
  })

  it('wiederholt nur, wenn es nur ein Foto gibt', () => {
    expect(pickPhoto(['portrait'], 'portrait', 0, zero)).toBe(0)
  })

  it('gibt ohne Fotos null', () => {
    expect(pickPhoto([], 'portrait', null, zero)).toBeNull()
  })
})

describe('Paddle', () => {
  it('startet mittig mit ruhendem Ball darauf', () => {
    const state = resting()
    expect(state.paddleX).toBe(200)
    expect(state.ballMode).toBe('resting')
    expect(state.ball.x).toBeCloseTo(200)
    expect(state.ball.y).toBeCloseTo(702)
  })

  it('gleitet zum Ziel und nimmt den ruhenden Ball mit', () => {
    const state = step(resting({ paddleTarget: 300 }), input({ dt: 0.05 }), zero)
    expect(state.paddleX).toBeCloseTo(232)
    expect(state.ball.x).toBeCloseTo(232)
  })

  it('hält am Ziel an, ohne zu überschießen', () => {
    const state = step(resting({ paddleTarget: 300 }), input({ dt: 1 }), zero)
    expect(state.paddleX).toBe(300)
    expect(state.paddleTarget).toBeNull()
  })

  it('bleibt ganz im Feld', () => {
    const state = step(resting(), input({ dt: 1, taps: [tap(0, 700)] }), zero)
    expect(state.paddleX).toBeCloseTo(50)
  })

  it('folgt den Pfeiltasten und vergisst das Tipp-Ziel', () => {
    const state = step(resting({ paddleTarget: 100 }), input({ dt: 0.1, right: true }), zero)
    expect(state.paddleX).toBeCloseTo(264)
    expect(state.paddleTarget).toBeNull()
  })
})

describe('Ball starten', () => {
  it('startet per Tipp schräg nach oben und setzt das Paddle-Ziel', () => {
    const state = step(resting(), input({ taps: [tap(300, 500)] }), zero)
    expect(state.ballMode).toBe('flying')
    expect(state.paddleTarget).toBe(300)
    expect(state.ball.vy).toBeLessThan(0)
    const degreesFromVertical =
      (Math.atan2(Math.abs(state.ball.vx), -state.ball.vy) * 180) / Math.PI
    expect(degreesFromVertical).toBeCloseTo(15)
    expect(Math.hypot(state.ball.vx, state.ball.vy)).toBeCloseTo(ballSpeed(FIELD, 1))
  })

  it('startet per Leertaste', () => {
    expect(step(resting(), input({ launch: true }), zero).ballMode).toBe('flying')
  })
})

describe('Ball verlieren', () => {
  it('meldet den Ball unten als verloren und lässt die Steine stehen', () => {
    const before = flying({ x: 200, y: 810, vx: 0, vy: 300 })
    const state = step(before, input({ dt: 0.01 }), zero)
    expect(state.ballMode).toBe('lost')
    expect(state.lostTime).toBe(0)
    expect(state.bricks).toEqual(before.bricks)
  })

  it('legt den Ball nach 3 s wieder aufs Paddle', () => {
    let state = step(flying({ x: 200, y: 810, vx: 0, vy: 300 }), input({ dt: 0.01 }), zero)
    state = step(state, input({ dt: LOST_SECONDS - 0.1 }), zero)
    expect(state.ballMode).toBe('lost')
    state = step(state, input({ dt: 0.2 }), zero)
    expect(state.ballMode).toBe('resting')
    expect(state.ball.x).toBeCloseTo(state.paddleX ?? Number.NaN)
    expect(state.ball.y).toBeCloseTo(702)
  })

  it('startet während der 3 s keinen Ball, bewegt aber das Paddle', () => {
    const state = step(
      resting({ ballMode: 'lost', lostTime: 0 }),
      input({ dt: 0.1, taps: [tap(300, 500)] }),
      zero,
    )
    expect(state.ballMode).toBe('lost')
    expect(state.lostTime).toBeCloseTo(0.1)
    expect(state.paddleTarget).toBe(300)
    expect(state.paddleX).toBeCloseTo(264)
  })
})

describe('Steine', () => {
  it('bricht einen Stein, merkt ihn fürs Zerbrechen und dreht den Ball', () => {
    const state = step(flying({ x: 59, y: 452, vx: 0, vy: -300 }), input({ dt: 0.05 }), zero)
    expect(state.bricks[12]).toBe(false)
    expect(state.breaking).toEqual([{ index: 12, age: 0 }])
    expect(state.ball.vy).toBeGreaterThan(0)
  })

  it('entfernt zerbrechende Steine nach 0,3 s', () => {
    const before = flying(
      { x: 200, y: 600, vx: 0, vy: -10 },
      { breaking: [{ index: 3, age: 0.25 }] },
    )
    expect(step(before, input({ dt: 0.1 }), zero).breaking).toEqual([])
  })

  it('zählt Paddle-Treffer', () => {
    const state = step(flying({ x: 200, y: 700, vx: 0, vy: 300 }), input({ dt: 0.01 }), zero)
    expect(state.paddleHits).toBe(1)
  })

  it('feiert mit dem letzten Stein und bewegt den Ball nicht mehr', () => {
    const before = flying({ x: 59, y: 452, vx: 0, vy: -300 }, { bricks: onlyBrick(12) })
    const state = step(before, input({ dt: 0.05 }), zero)
    expect(state.phase).toBe('celebrating')
    expect(state.phaseTime).toBe(0)
    expect(step(state, input({ dt: 0.1 }), zero).ball).toEqual(state.ball)
  })
})

describe('Zwischenbildschirm', () => {
  const play = tap(200, 576)

  it('ignoriert ▶ in den ersten 1,5 s', () => {
    const state = step(celebrating(1.4), input({ taps: [play] }), zero)
    expect(state.round).toBe(1)
    expect(state.phase).toBe('celebrating')
  })

  it('startet mit ▶ die nächste Runde mit größerem Raster', () => {
    const state = step(celebrating(CELEBRATION_LOCK), input({ taps: [play] }), zero)
    expect(state.round).toBe(2)
    expect(state.size).toBe(6)
    expect(state.bricks).toHaveLength(36)
    expect(state.bricks.every(Boolean)).toBe(true)
    expect(state.phase).toBe('playing')
    expect(state.ballMode).toBe('resting')
  })

  it('reagiert nicht auf Tipps neben ▶', () => {
    const state = step(celebrating(CELEBRATION_LOCK), input({ taps: [tap(20, 20)] }), zero)
    expect(state.round).toBe(1)
    expect(state.phase).toBe('celebrating')
  })

  it('startet mit Leertaste oder Enter wie mit ▶', () => {
    expect(step(celebrating(CELEBRATION_LOCK), input({ launch: true }), zero).round).toBe(2)
  })

  it('wählt für die nächste Runde ein anderes Foto', () => {
    const state = step(
      celebrating(CELEBRATION_LOCK, { photo: 0 }),
      input({ taps: [play], photos: ['portrait', 'portrait'] }),
      zero,
    )
    expect(state.photo).toBe(1)
  })
})

describe('Sonderfälle', () => {
  it('bewegt bei Feldgröße 0 nichts, nur die Zeit läuft', () => {
    const before = flying({ x: 200, y: 600, vx: 0, vy: -100 })
    const state = step(before, input({ dt: 0.1, field: { width: 0, height: 0 } }), zero)
    expect(state).toEqual({ ...before, phaseTime: before.phaseTime + 0.1 })
  })

  it('wählt ein Foto nach, sobald Fotos geladen sind', () => {
    const state = step(createGame(), input({ photos: ['landscape', 'portrait'] }), zero)
    expect(state.photo).toBe(1)
  })

  it('behält das Foto der laufenden Runde', () => {
    const state = step(resting({ photo: 0 }), input({ photos: ['landscape', 'portrait'] }), zero)
    expect(state.photo).toBe(0)
  })
})
