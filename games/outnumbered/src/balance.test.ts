import { describe, expect, it } from 'vitest'
import { type Bot, camper, pendulum, planner, play } from './bots'
import { LEFT_X, MIDDLE_X, RIGHT_X } from './field'
import { seeded } from './random'

describe('Balance', () => {
  const RUNS = 10
  const wins = (bot: Bot) =>
    Array.from({ length: RUNS }, (_, i) => play(bot, seeded(i + 1))).filter(
      (end) => end.phase === 'sieg',
    ).length

  it('belohnt, wer zwischen den Spuren abwägt', () => {
    expect(wins(planner)).toBeGreaterThanOrEqual(5)
  }, 30_000)

  it('bestraft stures Stehen und blindes Pendeln', () => {
    expect(wins(camper(LEFT_X))).toBeLessThanOrEqual(2)
    expect(wins(camper(MIDDLE_X))).toBe(0)
    expect(wins(camper(RIGHT_X))).toBe(0)
    expect(wins(pendulum)).toBe(0)
  }, 30_000)
})
