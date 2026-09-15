import { describe, expect, it } from 'vitest'
import { createGame, directionToward, placeFood, type SnakeState, tick, turn } from './logic'

/** Deterministischer Zufall: wählt immer die erste freie Zelle. */
const first: () => number = () => 0

describe('createGame', () => {
  it('startet mit zwei Segmenten in der Mitte, nach rechts gerichtet', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(state.body).toEqual([
      { x: 5, y: 5 },
      { x: 4, y: 5 },
    ])
    expect(state.direction).toBe('right')
    expect(state.score).toBe(0)
    expect(state.over).toBe(false)
  })

  it('legt das Futter nicht auf die Schlange', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(state.body).not.toContainEqual(state.food)
  })
})

describe('placeFood', () => {
  it('überspringt belegte Zellen', () => {
    expect(placeFood([{ x: 0, y: 0 }], 2, 1, first)).toEqual({ x: 1, y: 0 })
  })
})

describe('directionToward', () => {
  // Kopf in Zelle (5,5), ihre Mitte liegt bei (5.5, 5.5).
  const head = { x: 5, y: 5 }

  /** Punkt relativ zur Kopfmitte. */
  const at = (dx: number, dy: number) => ({ x: 5.5 + dx, y: 5.5 + dy })

  it('biegt quer zur Fahrtrichtung ab, wenn quer getippt wird', () => {
    expect(directionToward(head, at(0, -4), 'right')).toBe('up')
    expect(directionToward(head, at(0, 4), 'right')).toBe('down')
    expect(directionToward(head, at(-4, 0), 'up')).toBe('left')
    expect(directionToward(head, at(4, 0), 'up')).toBe('right')
  })

  it('gibt jeder Querrichtung 135 Grad, also bis 67,5 Grad neben ihrer Achse', () => {
    // 63,4 Grad neben der Achse nach oben, einmal nach vorn, einmal nach hinten geneigt.
    expect(directionToward(head, at(6, -3), 'right')).toBe('up')
    expect(directionToward(head, at(-6, -3), 'right')).toBe('up')
    expect(directionToward(head, at(6, 3), 'right')).toBe('down')
    expect(directionToward(head, at(-3, -6), 'up')).toBe('left')
  })

  it('fährt im 45-Grad-Keil nach vorn geradeaus weiter', () => {
    // 71,6 Grad neben der Querachse: schon außerhalb der 135 Grad.
    expect(directionToward(head, at(3, -1), 'right')).toBe('right')
    expect(directionToward(head, at(-1, -3), 'up')).toBe('up')
  })

  it('gibt null im 45-Grad-Keil hinter dem Kopf', () => {
    expect(directionToward(head, at(-3, -1), 'right')).toBeNull()
    expect(directionToward(head, at(1, 3), 'up')).toBeNull()
  })

  it('gibt null für einen Tipp auf den Kopf selbst', () => {
    expect(directionToward(head, at(-0.3, 0.3), 'right')).toBeNull()
  })
})

describe('turn', () => {
  it('nimmt eine Richtung quer zur aktuellen an', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(turn(state, 'up').pending).toBe('up')
  })

  it('ignoriert die Gegenrichtung', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(turn(state, 'left').pending).toBe('right')
  })
})

describe('tick', () => {
  it('bewegt den Kopf in die anstehende Richtung', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(tick(state, first).body[0]).toEqual({ x: 6, y: 5 })
  })

  it('lässt die Länge ohne Futter gleich', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(tick(state, first).body).toHaveLength(2)
  })

  it('wächst und zählt beim Fressen und legt neues Futter', () => {
    const before: SnakeState = {
      cols: 5,
      rows: 5,
      body: [
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      direction: 'right',
      pending: 'right',
      food: { x: 2, y: 1 },
      score: 0,
      over: false,
    }

    const after = tick(before, first)
    expect(after.score).toBe(1)
    expect(after.body).toHaveLength(3)
    expect(after.food).not.toEqual({ x: 2, y: 1 })
  })

  it('endet an der Wand', () => {
    const state = createGame({ cols: 3, rows: 3, rng: first })
    expect(tick(state, first).over).toBe(false)
    expect(tick(tick(state, first), first).over).toBe(true)
  })

  it('endet beim Biss in den eigenen Körper', () => {
    const trapped: SnakeState = {
      cols: 10,
      rows: 10,
      body: [
        { x: 3, y: 2 },
        { x: 3, y: 3 },
        { x: 2, y: 3 },
        { x: 2, y: 2 },
        { x: 1, y: 2 },
      ],
      direction: 'up',
      pending: 'left',
      food: { x: 9, y: 9 },
      score: 0,
      over: false,
    }

    expect(tick(trapped, first).over).toBe(true)
  })

  it('lässt den Kopf auf die weichende Schwanzzelle nachrücken', () => {
    const loop: SnakeState = {
      cols: 10,
      rows: 10,
      body: [
        { x: 3, y: 2 },
        { x: 3, y: 3 },
        { x: 2, y: 3 },
        { x: 2, y: 2 },
      ],
      direction: 'up',
      pending: 'left',
      food: { x: 9, y: 9 },
      score: 0,
      over: false,
    }

    expect(tick(loop, first).over).toBe(false)
  })

  it('bleibt nach dem Ende unverändert', () => {
    const over: SnakeState = {
      cols: 5,
      rows: 5,
      body: [{ x: 1, y: 1 }],
      direction: 'right',
      pending: 'right',
      food: { x: 3, y: 3 },
      score: 7,
      over: true,
    }

    expect(tick(over, first)).toBe(over)
  })
})
