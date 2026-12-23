import {
  isOver,
  isWon,
  type LevelState,
  LOSS_SECONDS,
  nextCast,
  pressLevel,
  starsFor,
  tickLevel,
} from './level'
import { LEVELS, type LevelId, type Play, startPlay } from './levels'
import type { Rng } from './random'
import { outcomeOf, pressRound, tickRound } from './rounds'
import { isOpen, type Save } from './save'
import { type Fish, SPECIES } from './species'
import type { Press } from './water'

export type Catch = {
  fish: Fish
  /** Sekunden im Drill, 0 ohne Drill. */
  seconds: number
  record: boolean
  /** Sterne, wenn der Fang das Level beendet hat. */
  stars: number | null
  /** Dritte Angabe auf der Karte einer Runde, siehe `Result`. */
  extra: number
}

export type GameState = {
  mode: 'wahl' | 'einweisung' | 'level' | 'karte' | 'aus' | 'fangbuch'
  selected: LevelId
  level: Play | null
  caught: Catch | null
  save: Save
  /** Aufgeschlagene Seite im Fangbuch. */
  page: number
  /** Sekunden im aktuellen Modus, für Übergänge. */
  time: number
}

/** Arten je Seite im Fangbuch. */
export const PAGE_SIZE = 6
export const PAGES = Math.ceil(SPECIES.length / PAGE_SIZE)

/** Erst nach dieser Zeit reagieren Karten, damit das Kurbeln sie nicht wegtippt. */
export const CARD_LOCK = 0.7

export function createGame(save: Save): GameState {
  const open = LEVELS.filter((id) => isOpen(save, id))
  const next = open.find((id) => save.stars[id] === 0) ?? open.at(-1) ?? 'bergsee'
  return { mode: 'wahl', selected: next, level: null, caught: null, save, page: 0, time: 0 }
}

const enter = (state: GameState, change: Partial<GameState>): GameState => ({
  ...state,
  time: 0,
  ...change,
})

/** Eine Ebene zurück; `null` heißt: weiter zum Portal. */
export function goBack(state: GameState): GameState | null {
  return state.mode === 'wahl' ? null : enter(state, { mode: 'wahl', level: null, caught: null })
}

export function press(state: GameState, input: Press, rng: Rng): GameState {
  const { button } = input
  switch (state.mode) {
    case 'wahl': {
      const index = LEVELS.indexOf(state.selected)
      if (button === 'vor' || button === 'zurueck') {
        const selected = LEVELS[index + (button === 'vor' ? 1 : -1)]
        return selected ? enter(state, { selected }) : state
      }
      if (button === 'fangbuch') return enter(state, { mode: 'fangbuch', page: 0 })
      if (button !== 'los' || !isOpen(state.save, state.selected)) return state
      return enter(state, { mode: 'einweisung', level: startPlay(state.selected, rng) })
    }
    case 'einweisung':
      return button === 'los' ? enter(state, { mode: 'level' }) : state
    case 'level':
      if (!state.level) return state
      return {
        ...state,
        level:
          state.level.kind === 'runde'
            ? pressRound(state.level, input, rng)
            : pressLevel(state.level, input, rng),
      }
    case 'karte': {
      if (state.time < CARD_LOCK || button !== 'weiter' || !state.level || !state.caught)
        return state
      if (state.caught.stars !== null) {
        const selected = LEVELS[LEVELS.indexOf(state.selected) + 1] ?? state.selected
        return enter(state, { mode: 'wahl', level: null, caught: null, selected })
      }
      if (state.level.kind === 'runde') return state
      if (isOver(state.level)) return enter(state, { mode: 'aus', caught: null })
      return enter(state, {
        mode: 'level',
        caught: null,
        level: nextCast(state.level, true, rng),
      })
    }
    case 'aus':
      if (state.time < CARD_LOCK) return state
      if (button === 'wahl') return goBack(state) ?? state
      if (button !== 'nochmal') return state
      return enter(state, { mode: 'level', level: startPlay(state.selected, rng) })
    case 'fangbuch': {
      if (button !== 'vor' && button !== 'zurueck') return state
      const page = state.page + (button === 'vor' ? 1 : -1)
      return page < 0 || page >= PAGES ? state : enter(state, { page })
    }
  }
}

export function tick(state: GameState, dt: number, rng: Rng): GameState {
  const next = { ...state, time: state.time + dt }
  if (state.mode !== 'level' || !state.level) return next
  if (state.level.kind === 'runde') {
    const level = tickRound(state.level, dt, rng)
    const end = outcomeOf(level)
    if (end === 'verloren') return enter(next, { mode: 'aus', level })
    if (!end) return { ...next, level }
    return land({ ...next, level }, { ...end, seconds: 0 })
  }
  const level = tickLevel(state.level, dt, rng)
  const { phase } = level
  if (phase.name === 'fang') return settle({ ...next, level }, level, phase.fish, phase.seconds)
  if (phase.name === 'pech' && phase.time >= LOSS_SECONDS)
    return enter(next, { mode: 'aus', level })
  return { ...next, level }
}

const settle = (state: GameState, level: LevelState, fish: Fish, seconds: number): GameState =>
  land(state, {
    fish,
    seconds,
    stars: isWon(level) ? starsFor(level, seconds) : null,
    extra: 0,
  })

/** Zeigt den Fang auf der Karte und schreibt ihn ins Fangbuch. */
function land(state: GameState, landed: Omit<Catch, 'record'>): GameState {
  const { save, selected } = state
  const { fish, stars } = landed
  const old = save.records[fish.species]
  const record = !old || fish.weight > old.weight
  return enter(state, {
    mode: 'karte',
    caught: { ...landed, record },
    save: {
      stars: { ...save.stars, [selected]: Math.max(save.stars[selected], stars ?? 0) },
      records: {
        ...save.records,
        [fish.species]: {
          weight: Math.max(fish.weight, old?.weight ?? 0),
          count: (old?.count ?? 0) + 1,
        },
      },
    },
  })
}
