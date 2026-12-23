import { type LevelState, startLevel, WATERS, type WaterId } from './level'
import type { Rng } from './random'
import { isRound, ROUNDS, type RoundId, type RoundLevel, startRound } from './rounds'

/** Reihenfolge in der Levelwahl. */
export const LEVELS = [...WATERS, ...ROUNDS] as const
export type LevelId = WaterId | RoundId

/** Laufendes Level: ein Gewässer mit Wurf und Drill oder eine Runde mit eigenem Ablauf. */
export type Play = LevelState | RoundLevel

export function startPlay(id: LevelId, rng: Rng): Play {
  return isRound(id) ? startRound(id, rng) : startLevel(id, rng)
}
