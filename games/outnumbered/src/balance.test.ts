import { describe, expect, it } from 'vitest'
import { type Bot, camper, pendulum, planner, play, stacker } from './bots'
import { LEFT_X, MIDDLE_X, RIGHT_X } from './field'
import { seeded } from './random'
import { LAST_WAVE } from './waves'

/** Wie viele von so vielen Läufen diese Welle überstehen. */
function survivors(bot: Bot, runs: number, wave = LAST_WAVE): number {
  return Array.from({ length: runs }, (_, i) => play(bot, seeded(i + 1), wave)).filter(
    (end) => end.phase !== 'aus',
  ).length
}

describe('Balance', () => {
  it('lässt gutes Spiel weit über den Sieg hinaus weiterlaufen', () => {
    expect(survivors(planner, 3, 30)).toBeGreaterThanOrEqual(2)
  }, 60_000)

  it('macht die Kartenwahl entscheidend', () => {
    const wave = 15
    expect(survivors(planner, 8, wave)).toBeGreaterThanOrEqual(7)
    expect(survivors(stacker, 8, wave)).toBeLessThanOrEqual(5)
  }, 60_000)

  it('bestraft stures Stehen und blindes Pendeln', () => {
    for (const bot of [camper(LEFT_X), camper(MIDDLE_X), camper(RIGHT_X), pendulum]) {
      expect(survivors(bot, 8)).toBe(0)
    }
  }, 60_000)
})
