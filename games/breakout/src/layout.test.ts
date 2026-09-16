import { describe, expect, it } from 'vitest'
import { brickRect, clamp, layout, orientationOf, playButton } from './layout'

describe('layout', () => {
  it('legt Steinfeld, Paddle und Ball für ein Hochkant-Feld an', () => {
    const l = layout({ width: 400, height: 800 }, 4)
    expect(l.bricks.x).toBeCloseTo(12)
    expect(l.bricks.y).toBeCloseTo(36)
    expect(l.bricks.width).toBeCloseTo(376)
    expect(l.bricks.height).toBeCloseTo(404)
    expect(l.brickWidth).toBeCloseTo(94)
    expect(l.brickHeight).toBeCloseTo(101)
    expect(l.paddleWidth).toBeCloseTo(100)
    expect(l.paddleHeight).toBeCloseTo(20)
    expect(l.paddleY).toBeCloseTo(720)
    expect(l.ballRadius).toBeCloseTo(8)
  })

  it('hält die Mindestgrößen auf einem kleinen Feld ein', () => {
    const l = layout({ width: 200, height: 300 }, 4)
    expect(l.bricks.x).toBeCloseTo(12)
    expect(l.paddleWidth).toBeCloseTo(80)
    expect(l.paddleHeight).toBeCloseTo(14)
    expect(l.paddleY).toBeCloseTo(252)
    expect(l.ballRadius).toBeCloseTo(8)
  })

  it('wächst mit großen Feldern', () => {
    const l = layout({ width: 1600, height: 1000 }, 8)
    expect(l.bricks.x).toBeCloseTo(30)
    expect(l.paddleWidth).toBeCloseTo(400)
    expect(l.paddleY).toBeCloseTo(900)
    expect(l.ballRadius).toBeCloseTo(20)
  })
})

describe('brickRect', () => {
  it('findet einen Stein über Reihe und Spalte', () => {
    const l = layout({ width: 400, height: 800 }, 4)
    const rect = brickRect(l, 4, 6)
    expect(rect.x).toBeCloseTo(12 + 2 * 94)
    expect(rect.y).toBeCloseTo(36 + 101)
    expect(rect.width).toBeCloseTo(94)
    expect(rect.height).toBeCloseTo(101)
  })
})

describe('playButton', () => {
  it('liegt mittig bei 72 % der Höhe', () => {
    const button = playButton({ width: 400, height: 800 })
    expect(button.x).toBeCloseTo(200)
    expect(button.y).toBeCloseTo(576)
    expect(button.radius).toBeCloseTo(56)
  })

  it('wird nie kleiner als 40 px', () => {
    expect(playButton({ width: 300, height: 200 }).radius).toBe(40)
  })
})

describe('orientationOf', () => {
  it('nennt höhere als breite Flächen Hochformat', () => {
    expect(orientationOf({ width: 400, height: 800 })).toBe('portrait')
    expect(orientationOf({ width: 800, height: 400 })).toBe('landscape')
    expect(orientationOf({ width: 500, height: 500 })).toBe('landscape')
  })
})

describe('clamp', () => {
  it('begrenzt auf den Bereich', () => {
    expect(clamp(-1, 0, 10)).toBe(0)
    expect(clamp(11, 0, 10)).toBe(10)
    expect(clamp(5, 0, 10)).toBe(5)
  })
})
