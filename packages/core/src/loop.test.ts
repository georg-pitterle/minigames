import { describe, expect, it } from 'vitest'
import { advance, runLoop, type Scheduler } from './loop'

const STEP = 1000 / 60

describe('advance', () => {
  it('führt keinen Schritt aus, solange der Akkumulator unter der Schrittweite bleibt', () => {
    const result = advance(0, 10, STEP, 5)
    expect(result.steps).toBe(0)
    expect(result.remainder).toBeCloseTo(10)
  })

  it('führt genau einen Schritt bei einem 60-Hz-Frame aus', () => {
    const result = advance(0, STEP, STEP, 5)
    expect(result.steps).toBe(1)
    expect(result.remainder).toBeCloseTo(0)
  })

  it('führt zwei Schritte bei einem doppelt so langen Frame aus', () => {
    expect(advance(0, STEP * 2, STEP, 5).steps).toBe(2)
  })

  it('behält den Rest über Frames hinweg', () => {
    const first = advance(0, 10, STEP, 5)
    const second = advance(first.remainder, 10, STEP, 5)
    expect(second.steps).toBe(1)
    expect(second.remainder).toBeCloseTo(20 - STEP)
  })

  it('deckelt die Schritte und verwirft den Rückstand nach einem langen Aussetzer', () => {
    const result = advance(0, 5000, STEP, 5)
    expect(result.steps).toBe(5)
    expect(result.remainder).toBe(0)
  })

  it('behält die Zeit, wenn keine Schritte erlaubt sind', () => {
    const result = advance(0, STEP * 10, STEP, 0)
    expect(result.steps).toBe(0)
    expect(result.remainder).toBeCloseTo(STEP * 10)
  })
})

function createFakeScheduler() {
  let next: ((timeMs: number) => void) | null = null
  const scheduler: Scheduler = {
    requestFrame(cb) {
      next = cb
      return 1
    },
    cancelFrame() {
      next = null
    },
  }
  return {
    scheduler,
    frame(timeMs: number) {
      const cb = next
      next = null
      cb?.(timeMs)
    },
    get pending() {
      return next !== null
    },
  }
}

describe('runLoop', () => {
  it('updated einmal pro 60-Hz-Frame und rendert jeden Frame', () => {
    const fake = createFakeScheduler()
    const updates: number[] = []
    let renders = 0

    runLoop({
      tickRate: 60,
      update: (dt) => updates.push(dt),
      render: () => {
        renders += 1
      },
      scheduler: fake.scheduler,
    })

    fake.frame(0)
    fake.frame(STEP)

    expect(updates).toHaveLength(1)
    expect(updates[0]).toBeCloseTo(1 / 60)
    expect(renders).toBe(2)
  })

  it('holt zwei Updates in einem langen Frame nach', () => {
    const fake = createFakeScheduler()
    let updates = 0

    runLoop({
      tickRate: 60,
      update: () => {
        updates += 1
      },
      render: () => {},
      scheduler: fake.scheduler,
    })

    fake.frame(0)
    fake.frame(STEP * 2)

    expect(updates).toBe(2)
  })

  it('fordert nach stop keinen weiteren Frame an', () => {
    const fake = createFakeScheduler()
    const loop = runLoop({
      tickRate: 60,
      update: () => {},
      render: () => {},
      scheduler: fake.scheduler,
    })

    loop.stop()
    expect(fake.pending).toBe(false)
  })

  it('bricht den laufenden Frame ab, wenn update stop aufruft', () => {
    const fake = createFakeScheduler()
    let updates = 0
    let renders = 0

    const loop = runLoop({
      tickRate: 60,
      update: () => {
        updates += 1
        loop.stop()
      },
      render: () => {
        renders += 1
      },
      scheduler: fake.scheduler,
    })

    fake.frame(0)
    fake.frame(STEP * 2)

    expect(updates).toBe(1)
    expect(renders).toBe(1)
    expect(fake.pending).toBe(false)
  })

  it('bleibt angehalten, nachdem update geworfen hat', () => {
    // Eigener Scheduler statt createFakeScheduler: Der Test muss den Frame-Callback nach dem
    // Wurf erneut aufrufen können. Genau daran unterscheidet sich eine sauber angehaltene
    // Schleife von einer, die mit running === true als Zombie zurückbleibt.
    const callbacks: Array<(timeMs: number) => void> = []
    const scheduler: Scheduler = {
      requestFrame(cb) {
        callbacks.push(cb)
        return callbacks.length
      },
      cancelFrame() {},
    }
    let updates = 0

    runLoop({
      tickRate: 60,
      update: () => {
        updates += 1
        throw new Error('kaputt')
      },
      render: () => {},
      scheduler,
    })

    const frame = callbacks[0]
    if (!frame) throw new Error('runLoop hat keinen Frame angefordert')

    frame(0)
    expect(() => frame(STEP)).toThrow('kaputt')
    expect(updates).toBe(1)

    // Ein verspäteter Callback nach dem Wurf darf nichts mehr ausführen.
    try {
      frame(STEP * 2)
    } catch {
      // Die ungefixte Schleife wirft hier erneut; entscheidend ist der Zähler darunter.
    }
    expect(updates).toBe(1)
  })
})
