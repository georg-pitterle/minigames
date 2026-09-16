import { describe, expect, it } from 'vitest'
import { type Ball, bounceFlip, moveBall } from './ball'
import { type Field, layout } from './layout'

const FIELD: Field = { width: 400, height: 800 }
const L = layout(FIELD, 4)
const PADDLE_X = 200
const ALL: readonly boolean[] = Array.from({ length: 16 }, () => true)

function only(...indices: number[]): boolean[] {
  return Array.from({ length: 16 }, (_, index) => indices.includes(index))
}

function move(ball: Ball, bricks: readonly boolean[] = ALL, dt = 0.01) {
  return moveBall(ball, bricks, 4, L, FIELD, PADDLE_X, dt)
}

function degreesToHorizontal(ball: Ball): number {
  return (Math.atan2(Math.abs(ball.vy), Math.abs(ball.vx)) * 180) / Math.PI
}

describe('Wände', () => {
  it('lassen den Ball links, rechts und oben abprallen', () => {
    expect(move({ x: 5, y: 600, vx: -100, vy: -10 }).ball.vx).toBeGreaterThan(0)
    expect(move({ x: 395, y: 600, vx: 100, vy: -10 }).ball.vx).toBeLessThan(0)
    expect(move({ x: 50, y: 5, vx: 0, vy: -100 }, only(15)).ball.vy).toBeGreaterThan(0)
  })
})

describe('Steine', () => {
  it('bricht einen Stein von unten und dreht vy', () => {
    const result = move({ x: 59, y: 452, vx: 0, vy: -300 }, ALL, 0.05)
    expect(result.broken).toEqual([12])
    expect(result.bricks[12]).toBe(false)
    expect(result.bricks[8]).toBe(true)
    expect(result.ball.vy).toBeGreaterThan(0)
  })

  it('bricht an einer Fuge beide Steine und dreht nur einmal', () => {
    const result = move({ x: 106, y: 452, vx: 0, vy: -300 }, ALL, 0.05)
    expect([...result.broken].sort((a, b) => a - b)).toEqual([12, 13])
    expect(result.ball.vy).toBeGreaterThan(0)
  })

  it('dreht vx bei einem Treffer von der Seite', () => {
    const bricks = ALL.map((_, index) => index !== 12)
    const result = move({ x: 98, y: 400, vx: 300, vy: 0 }, bricks, 0.05)
    expect(result.broken).toEqual([13])
    expect(result.ball.vx).toBeLessThan(0)
  })

  it('tunnelt auch bei großem Schritt nicht durch einen Stein', () => {
    const result = move({ x: 59, y: 600, vx: 0, vy: -10000 }, ALL, 0.1)
    expect(result.broken).toEqual([12])
    expect(result.bricks[8]).toBe(true)
  })

  it('hält den Ball an, sobald der letzte Stein bricht', () => {
    const result = move({ x: 59, y: 452, vx: 0, vy: -300 }, only(12), 0.05)
    expect(result.bricks.every((standing) => !standing)).toBe(true)
    expect(result.ball.y).toBeCloseTo(444.5)
  })
})

describe('bounceFlip', () => {
  const rect = { x: 0, y: 0, width: 10, height: 10 }

  it('dreht vy, wenn der Mittelpunkt im Stein liegt', () => {
    expect(bounceFlip(rect, { x: 5, y: 5, vx: 1, vy: 1 })).toEqual({ x: false, y: true })
  })

  it('dreht an einer Ecke die Achse mit der kleineren Eindringtiefe', () => {
    expect(bounceFlip(rect, { x: 13, y: 11, vx: -1, vy: -1 })).toEqual({ x: true, y: false })
    expect(bounceFlip(rect, { x: 11, y: 13, vx: -1, vy: -1 })).toEqual({ x: false, y: true })
  })

  it('dreht nichts, wenn der Ball sich schon entfernt', () => {
    expect(bounceFlip(rect, { x: 5, y: 12, vx: 0, vy: 1 })).toEqual({ x: false, y: false })
  })
})

describe('Paddle', () => {
  it('lenkt am Rand flach ab, aber nie flacher als 25°', () => {
    const result = move({ x: 250, y: 700, vx: 0, vy: 300 })
    expect(result.paddleHits).toBe(1)
    expect(result.ball.vy).toBeLessThan(0)
    expect(result.ball.vx).toBeGreaterThan(0)
    expect(degreesToHorizontal(result.ball)).toBeCloseTo(25)
    expect(Math.hypot(result.ball.vx, result.ball.vy)).toBeCloseTo(300)
    expect(result.ball.y).toBeCloseTo(702)
  })

  it('schickt den Ball in der Mitte senkrecht zurück', () => {
    const result = move({ x: 200, y: 700, vx: 0, vy: 300 })
    expect(result.ball.vx).toBeCloseTo(0)
    expect(result.ball.vy).toBeCloseTo(-300)
  })

  it('lässt einen aufwärts fliegenden Ball durch', () => {
    const result = move({ x: 200, y: 715, vx: 0, vy: -300 })
    expect(result.paddleHits).toBe(0)
    expect(result.ball.vy).toBe(-300)
  })
})

describe('Unten raus', () => {
  it('meldet den Ball als verloren', () => {
    expect(move({ x: 200, y: 810, vx: 0, vy: 300 }).lost).toBe(true)
    expect(move({ x: 200, y: 600, vx: 0, vy: 300 }).lost).toBe(false)
  })
})
