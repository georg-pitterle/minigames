import { type Baer, baer } from './baer'
import { type Eisloch, eisloch } from './eisloch'
import { type Geysir, geysir } from './geysir'
import { type Kanal, kanal } from './kanal'
import { type Kirtag, kirtag } from './kirtag'
import type { Rng } from './random'
import type { Result, Round, RoundBase } from './round'
import type { Press } from './water'

/** Level mit eigenem Ablauf, siehe `Round`. */
export const ROUNDS = ['eisloch', 'kanal', 'kirtag', 'baer', 'geysir'] as const
export type RoundId = (typeof ROUNDS)[number]

export type RoundPlay =
  | { id: 'eisloch'; state: Eisloch }
  | { id: 'kanal'; state: Kanal }
  | { id: 'kirtag'; state: Kirtag }
  | { id: 'baer'; state: Baer }
  | { id: 'geysir'; state: Geysir }

export type RoundLevel = { kind: 'runde'; round: RoundPlay }

export const isRound = (id: string): id is RoundId => ROUNDS.some((round) => round === id)

export function startRound(id: RoundId, rng: Rng): RoundLevel {
  switch (id) {
    case 'eisloch':
      return { kind: 'runde', round: { id, state: eisloch.start(rng) } }
    case 'kanal':
      return { kind: 'runde', round: { id, state: kanal.start(rng) } }
    case 'kirtag':
      return { kind: 'runde', round: { id, state: kirtag.start(rng) } }
    case 'baer':
      return { kind: 'runde', round: { id, state: baer.start(rng) } }
    case 'geysir':
      return { kind: 'runde', round: { id, state: geysir.start(rng) } }
  }
}

/** Führt einen Schritt mit den passenden Regeln aus, ohne dass der Rest die Typen kennen muss. */
function onRound(
  round: RoundPlay,
  step: <S extends RoundBase>(rules: Round<S>, state: S) => S,
): RoundPlay {
  switch (round.id) {
    case 'eisloch':
      return { id: round.id, state: step(eisloch, round.state) }
    case 'kanal':
      return { id: round.id, state: step(kanal, round.state) }
    case 'kirtag':
      return { id: round.id, state: step(kirtag, round.state) }
    case 'baer':
      return { id: round.id, state: step(baer, round.state) }
    case 'geysir':
      return { id: round.id, state: step(geysir, round.state) }
  }
}

export function pressRound(level: RoundLevel, press: Press, rng: Rng): RoundLevel {
  return {
    ...level,
    round: onRound(level.round, (rules, state) => rules.press(state, press, rng)),
  }
}

export function tickRound(level: RoundLevel, dt: number, rng: Rng): RoundLevel {
  return { ...level, round: onRound(level.round, (rules, state) => rules.tick(state, dt, rng)) }
}

export function outcomeOf({ round }: RoundLevel): Result | 'verloren' | null {
  switch (round.id) {
    case 'eisloch':
      return eisloch.outcome(round.state)
    case 'kanal':
      return kanal.outcome(round.state)
    case 'kirtag':
      return kirtag.outcome(round.state)
    case 'baer':
      return baer.outcome(round.state)
    case 'geysir':
      return geysir.outcome(round.state)
  }
}
