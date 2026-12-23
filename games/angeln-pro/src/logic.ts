import {
  isOver,
  isWon,
  LEVELS,
  type LevelId,
  type LevelState,
  LOSS_SECONDS,
  nextCast,
  pressLevel,
  starsFor,
  startLevel,
  tickLevel,
} from './level'
import type { Rng } from './random'
import { isOpen, type Save } from './save'
import type { Fish } from './species'
import type { Press } from './water'

export type Catch = {
  fish: Fish
  /** Sekunden im Drill, 0 ohne Drill. */
  seconds: number
  record: boolean
  /** Sterne, wenn der Fang das Level beendet hat. */
  stars: number | null
}

export type GameState = {
  mode: 'wahl' | 'einweisung' | 'level' | 'karte' | 'aus' | 'fangbuch'
  selected: LevelId
  level: LevelState | null
  caught: Catch | null
  save: Save
  /** Sekunden im aktuellen Modus, für Übergänge. */
  time: number
}

/** Erst nach dieser Zeit reagieren Karten, damit das Kurbeln sie nicht wegtippt. */
export const CARD_LOCK = 0.7

export function createGame(save: Save): GameState {
  const open = LEVELS.filter((id) => isOpen(save, id))
  const next = open.find((id) => save.stars[id] === 0) ?? open.at(-1) ?? 'bergsee'
  return { mode: 'wahl', selected: next, level: null, caught: null, save, time: 0 }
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
      if (button === 'fangbuch') return enter(state, { mode: 'fangbuch' })
      if (button !== 'los' || !isOpen(state.save, state.selected)) return state
      return enter(state, { mode: 'einweisung', level: startLevel(state.selected, rng) })
    }
    case 'einweisung':
      return button === 'los' ? enter(state, { mode: 'level' }) : state
    case 'level':
      return state.level ? { ...state, level: pressLevel(state.level, input, rng) } : state
    case 'karte': {
      if (state.time < CARD_LOCK || button !== 'weiter' || !state.level || !state.caught)
        return state
      if (state.caught.stars !== null) {
        const selected = LEVELS[LEVELS.indexOf(state.selected) + 1] ?? state.selected
        return enter(state, { mode: 'wahl', level: null, caught: null, selected })
      }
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
      return enter(state, { mode: 'level', level: startLevel(state.selected, rng) })
    case 'fangbuch':
      return state
  }
}

export function tick(state: GameState, dt: number, rng: Rng): GameState {
  const next = { ...state, time: state.time + dt }
  if (state.mode !== 'level' || !state.level) return next
  const level = tickLevel(state.level, dt, rng)
  const { phase } = level
  if (phase.name === 'fang') return land({ ...next, level }, phase.fish, phase.seconds)
  if (phase.name === 'pech' && phase.time >= LOSS_SECONDS)
    return enter(next, { mode: 'aus', level })
  return { ...next, level }
}

function land(state: GameState, fish: Fish, seconds: number): GameState {
  const { level, save, selected } = state
  if (!level) return state
  const old = save.records[fish.species]
  const record = !old || fish.weight > old.weight
  const stars = isWon(level) ? starsFor(level, seconds) : null
  return enter(state, {
    mode: 'karte',
    caught: { fish, seconds, record, stars },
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
