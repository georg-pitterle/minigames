import { describe, expect, it } from 'vitest'
import { brickColor, RAINBOW, smileyAlpha, smileyCircle } from './draw'
import { layout } from './layout'

describe('smileyCircle', () => {
  it('liegt mittig zwischen Steinfeld und Paddle mit 30 % der kürzeren Seite', () => {
    const field = { width: 400, height: 800 }
    const circle = smileyCircle(field, layout(field, 4))
    expect(circle.x).toBeCloseTo(200)
    expect(circle.y).toBeCloseTo(575)
    expect(circle.radius).toBeCloseTo(60)
  })

  it('schrumpft auf den freien Raum eines flachen Feldes', () => {
    const field = { width: 800, height: 300 }
    const circle = smileyCircle(field, layout(field, 4))
    expect(circle.y).toBeCloseTo(205)
    expect(circle.radius).toBeCloseTo(40)
  })

  it('wird nie kleiner als 40 px Durchmesser', () => {
    const field = { width: 800, height: 200 }
    const circle = smileyCircle(field, layout(field, 4))
    expect(circle.radius).toBeCloseTo(20)
    expect(circle.y).toBeCloseTo(127.5)
  })
})

describe('smileyAlpha', () => {
  it('blendet in 0,2 s ein und in den letzten 0,3 s aus', () => {
    expect(smileyAlpha(0)).toBe(0)
    expect(smileyAlpha(0.1)).toBeCloseTo(0.5)
    expect(smileyAlpha(1)).toBe(1)
    expect(smileyAlpha(2.85)).toBeCloseTo(0.5)
    expect(smileyAlpha(3)).toBe(0)
  })
})

describe('brickColor', () => {
  it('nimmt die Mosaik-Farbe des Steins', () => {
    expect(brickColor(['#111111', '#222222', '#333333', '#444444'], 2, 3)).toBe('#444444')
  })

  it('färbt ohne Foto jede Reihe aus dem Regenbogen', () => {
    expect(brickColor(null, 4, 0)).toBe(RAINBOW[0])
    expect(brickColor(null, 4, 3)).toBe(RAINBOW[0])
    expect(brickColor(null, 4, 4)).toBe(RAINBOW[1])
  })
})
