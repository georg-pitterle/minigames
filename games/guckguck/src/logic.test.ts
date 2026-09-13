import type { Point } from '@walker/core'
import { describe, expect, it } from 'vitest'
import {
  createGame,
  type Field,
  type GuckState,
  type Peek,
  peekHeight,
  spotAt,
  spotLayout,
  step,
} from './logic'

const FIELD: Field = { width: 390, height: 844 }
const LAYOUT = spotLayout(FIELD)

function tapOn(spot: number): Point {
  const center = LAYOUT.centers[spot]
  if (!center) throw new Error(`kein Versteck ${spot}`)
  return { x: center.x, y: center.y - LAYOUT.size * 0.35 }
}

function peek(overrides: Partial<Peek> = {}): Peek {
  return { spot: 2, face: null, phase: 'showing', time: 0, hold: 2, ...overrides }
}

function input(overrides: { dt?: number; taps?: Point[]; field?: Field; faceCount?: number } = {}) {
  return { dt: 0, taps: [], field: FIELD, faceCount: 0, ...overrides }
}

describe('spotLayout', () => {
  it('legt hochkant sechs Verstecke in zwei Spalten', () => {
    expect(LAYOUT.centers).toHaveLength(6)
    expect(LAYOUT.centers[0]?.x).toBeCloseTo(97.5)
    expect(LAYOUT.centers[1]?.x).toBeCloseTo(292.5)
    expect(LAYOUT.centers[2]?.y).toBeGreaterThan(LAYOUT.centers[0]?.y ?? Infinity)
  })

  it('nimmt quer drei Spalten', () => {
    const layout = spotLayout({ width: 844, height: 390 })
    expect(layout.centers[2]?.x).toBeCloseTo((844 / 3) * 2.5)
    expect(layout.centers[3]?.y).toBeGreaterThan(layout.centers[0]?.y ?? Infinity)
  })

  it('hat bei Feldgröße 0 keine Größe', () => {
    expect(spotLayout({ width: 0, height: 0 }).size).toBe(0)
  })
})

describe('spotAt', () => {
  it('findet das Versteck unter dem Finger', () => {
    expect(spotAt(LAYOUT, tapOn(3))).toBe(3)
  })

  it('liefert null neben allen Verstecken', () => {
    expect(spotAt(LAYOUT, { x: 195, y: 20 })).toBeNull()
    expect(spotAt(LAYOUT, { x: 389, y: 843 })).toBeNull()
  })
})

describe('peekHeight', () => {
  it('steigt, hält und sinkt', () => {
    expect(peekHeight(null)).toBe(0)
    expect(peekHeight(peek({ phase: 'rising', time: 0.175 }))).toBeCloseTo(0.5)
    expect(peekHeight(peek({ phase: 'showing' }))).toBe(1)
    expect(peekHeight(peek({ phase: 'hiding', time: 0.175 }))).toBeCloseTo(0.5)
    expect(peekHeight(peek({ phase: 'found' }))).toBe(1)
  })
})

describe('step: Hervorschauen', () => {
  it('lässt nach der ersten Wartezeit ein Gesicht hervorschauen', () => {
    const waiting = step(createGame(), input({ dt: 0.5, faceCount: 6 }), () => 0.5)
    expect(waiting.peek).toBeNull()
    expect(waiting.waitIn).toBeCloseTo(0.3)

    // 0,8 − 0,5 − 0,3 bleibt in Gleitkomma knapp über 0; etwas mehr Zeit macht den Test eindeutig.
    const next = step(waiting, input({ dt: 0.31, faceCount: 6 }), () => 0.5)
    expect(next.peek).toEqual({ spot: 3, face: 3, phase: 'rising', time: 0, hold: 2 })
    expect(next.lastSpot).toBe(3)
    expect(next.lastFace).toBe(3)
  })

  it('wählt nie zweimal hintereinander dasselbe Versteck', () => {
    for (let last = 0; last < 6; last += 1) {
      for (const r of [0, 0.5, 0.99]) {
        const next = step({ ...createGame(), waitIn: 0, lastSpot: last }, input(), () => r)
        expect(next.peek?.spot).not.toBe(last)
      }
    }
  })

  it('wartet bei Feldgröße 0', () => {
    const next = step(
      { ...createGame(), waitIn: 0 },
      input({ field: { width: 0, height: 0 } }),
      () => 0.5,
    )
    expect(next.peek).toBeNull()
  })

  it('zeigt ohne geladene Fotos kein Gesicht', () => {
    const next = step({ ...createGame(), waitIn: 0 }, input({ faceCount: 0 }), () => 0.5)
    expect(next.peek?.face).toBeNull()
  })

  it('steigt auf, zeigt sich und versteckt sich wieder', () => {
    let state: GuckState = { ...createGame(), peek: peek({ phase: 'rising' }) }
    state = step(state, input({ dt: 0.35 }), () => 0.5)
    expect(state.peek?.phase).toBe('showing')
    state = step(state, input({ dt: 2 }), () => 0.5)
    expect(state.peek?.phase).toBe('hiding')
    state = step(state, input({ dt: 0.35 }), () => 0.5)
    expect(state.peek).toBeNull()
    expect(state.waitIn).toBeCloseTo(0.9)
  })
})

describe('step: Tippen', () => {
  it('zählt ein gezeigtes Gesicht als gefunden', () => {
    const next = step({ ...createGame(), peek: peek() }, input({ taps: [tapOn(2)] }), () => 0)
    expect(next.found).toBe(1)
    expect(next.peek?.phase).toBe('found')
  })

  it('zählt auch ein gerade aufsteigendes Gesicht', () => {
    const state = { ...createGame(), peek: peek({ phase: 'rising', time: 0.05 }) }
    expect(step(state, input({ taps: [tapOn(2)] }), () => 0).found).toBe(1)
  })

  it('zählt ein gefundenes Gesicht nicht doppelt', () => {
    let state: GuckState = { ...createGame(), peek: peek() }
    state = step(state, input({ taps: [tapOn(2), tapOn(2)] }), () => 0)
    state = step(state, input({ dt: 0.1, taps: [tapOn(2)] }), () => 0)
    expect(state.found).toBe(1)
    expect(state.wiggles).toEqual([])
  })

  it('lässt ein leeres Versteck wackeln', () => {
    const next = step({ ...createGame(), peek: peek() }, input({ taps: [tapOn(4)] }), () => 0)
    expect(next.found).toBe(0)
    expect(next.wiggles).toEqual([{ spot: 4, age: 0 }])
  })

  it('ignoriert Tipps neben allen Verstecken', () => {
    const next = step(
      { ...createGame(), peek: peek() },
      input({ taps: [{ x: 195, y: 20 }] }),
      () => 0,
    )
    expect(next.found).toBe(0)
    expect(next.wiggles).toEqual([])
  })

  it('macht nach der Freude eine kurze Pause', () => {
    const state = { ...createGame(), found: 1, peek: peek({ phase: 'found', time: 0.85 }) }
    const next = step(state, input({ dt: 0.1 }), () => 0.5)
    expect(next.peek).toBeNull()
    expect(next.waitIn).toBe(0.5)
  })

  it('lässt das Wackeln nach 0,4 s enden', () => {
    const state = { ...createGame(), wiggles: [{ spot: 1, age: 0.35 }] }
    expect(step(state, input({ dt: 0.01 }), () => 0).wiggles[0]?.age).toBeCloseTo(0.36)
    expect(step(state, input({ dt: 0.1 }), () => 0).wiggles).toEqual([])
  })
})
