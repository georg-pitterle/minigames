import type { Point } from '@walker/core'
import { type CatchKind, restoredBox } from './catches'
import { BOX_SIZE, cardAt, isEmpty, type Layout, stopAt } from './layout'
import { emptySave, isDone, isOpen, type PlayerSave, STATIONS, type StationId } from './save'
import {
  caughtKind,
  poolOf,
  type Station,
  startStation,
  tapStation,
  tickStation,
  waitsForTap,
} from './stations'

export type Mode = 'wahl' | 'karte' | 'station' | 'feier'

export type GameState = {
  mode: Mode
  /** Sekunden im aktuellen Modus. */
  time: number
  saves: readonly PlayerSave[]
  player: number
  /** Der Angler ist auf der Karte unterwegs. Positionen zählen in Stationen. */
  walk: { from: number; to: number; time: number; duration: number } | null
  /** Eine Station im Nebel wurde angetippt und wackelt. */
  wiggle: { stop: number; time: number } | null
  /** Station, über der gerade der Nebel abzieht. */
  unlocking: StationId | null
  station: Station | null
  box: readonly CatchKind[]
  /** Die Station war beim Betreten schon geschafft: keine Feier, die Kiste leert sich. */
  revisit: boolean
  /** Restzeit, in der die volle Kiste funkelt, bevor sie sich leert. */
  sparkle: number
  /** Sekunden ohne Tipp auf Wahl oder Karte. */
  idle: number
}

export const WALK_TIME = 1.2
export const UNLOCK_TIME = 1.8
export const WIGGLE_TIME = 0.5
export const PARTY_TIME = 3
export const SPARKLE_TIME = 1
export const HINT_AFTER = 8

export function createGame(saves: readonly PlayerSave[]): GameState {
  return {
    mode: 'wahl',
    time: 0,
    saves,
    player: 0,
    walk: null,
    wiggle: null,
    unlocking: null,
    station: null,
    box: [],
    revisit: false,
    sparkle: 0,
    idle: 0,
  }
}

export function currentSave(state: GameState): PlayerSave {
  return state.saves[state.player] ?? emptySave()
}

function withSave(state: GameState, save: PlayerSave): GameState {
  return { ...state, saves: state.saves.map((old, i) => (i === state.player ? save : old)) }
}

export function tap(state: GameState, point: Point, l: Layout): GameState {
  if (isEmpty(l.field)) return state
  switch (state.mode) {
    case 'wahl': {
      const player = cardAt(l, point)
      if (player === null) return { ...state, idle: 0 }
      return { ...state, mode: 'karte', time: 0, idle: 0, player }
    }
    case 'karte':
      return tapMap({ ...state, idle: 0 }, point, l)
    case 'station':
      return tapWater(state, point, l)
    case 'feier':
      return state
  }
}

function tapMap(state: GameState, point: Point, l: Layout): GameState {
  if (state.walk) return state
  const stop = stopAt(l, point)
  if (stop === null) return state

  const save = currentSave(state)
  const id = STATIONS[stop]
  if (id === undefined || !isOpen(save, id)) return { ...state, wiggle: { stop, time: 0 } }

  const from = STATIONS.indexOf(save.last)
  // Steht er schon dort, bleibt nur ein kurzer Moment als Antwort auf den Tipp.
  const duration = from === stop ? 0.25 : WALK_TIME
  return { ...state, unlocking: null, walk: { from, to: stop, time: 0, duration } }
}

function tapWater(state: GameState, point: Point, l: Layout): GameState {
  const { station } = state
  if (!station) return state
  // Die Kiste ist voll, gleich kommt die Feier: kein weiterer Fang.
  if (!state.revisit && state.box.length >= BOX_SIZE) return state

  return applyStation(state, station, tapStation(station, point, l))
}

/** Übernimmt den neuen Zustand der Station. Ein Fang kann aus einem Tipp oder von selbst kommen. */
function applyStation(state: GameState, before: Station, after: Station): GameState {
  const next = { ...state, station: after }
  return after.state.catches > before.state.catches ? addCatch(next, after) : next
}

function addCatch(state: GameState, station: Station): GameState {
  const box = state.box.length >= BOX_SIZE ? [] : state.box
  const save = currentSave(state)
  const count = Math.min(BOX_SIZE, save.catches[station.id] + 1)
  return withSave(
    { ...state, box: [...box, caughtKind(station)], sparkle: 0 },
    { ...save, catches: { ...save.catches, [station.id]: count } },
  )
}

export function tick(state: GameState, dt: number, rng: () => number, l: Layout): GameState {
  const next = { ...state, time: state.time + dt }
  switch (state.mode) {
    case 'wahl':
      return { ...next, idle: state.idle + dt }
    case 'karte':
      return tickMap({ ...next, idle: state.idle + dt }, dt)
    case 'station':
      return tickWater(next, dt, rng, l)
    case 'feier':
      return next.time >= PARTY_TIME ? toMap(next) : next
  }
}

function tickMap(state: GameState, dt: number): GameState {
  const wiggle = state.wiggle && { ...state.wiggle, time: state.wiggle.time + dt }
  const next: GameState = {
    ...state,
    wiggle: wiggle && wiggle.time < WIGGLE_TIME ? wiggle : null,
    unlocking: state.time < UNLOCK_TIME ? state.unlocking : null,
  }
  if (!next.walk) return next

  const walk = { ...next.walk, time: next.walk.time + dt }
  const id = STATIONS[walk.to]
  if (walk.time < walk.duration || id === undefined) return { ...next, walk }
  return enterStation(next, id)
}

function enterStation(state: GameState, id: StationId): GameState {
  const save = currentSave(state)
  const revisit = isDone(save, id)
  return withSave(
    {
      ...state,
      mode: 'station',
      time: 0,
      walk: null,
      wiggle: null,
      unlocking: null,
      station: startStation(id),
      box: revisit ? [] : restoredBox(save.catches[id], poolOf(id)),
      revisit,
      sparkle: 0,
    },
    { ...save, last: id },
  )
}

function tickWater(state: GameState, dt: number, rng: () => number, l: Layout): GameState {
  const { station } = state
  if (!station) return state
  // Der allererste Fang einer Station ist immer ein Fisch.
  const fishOnly = currentSave(state).catches[station.id] === 0
  const after = tickStation(station, dt, rng, fishOnly, l)
  const next = applyStation(state, station, after)
  if (next.box !== state.box) return next

  if (state.sparkle > 0) {
    const sparkle = Math.max(0, state.sparkle - dt)
    return { ...next, sparkle, box: sparkle === 0 ? [] : state.box }
  }
  // Erst den Fang zu Ende zeigen, dann feiern oder funkeln.
  if (state.box.length < BOX_SIZE || after.state.phase === 'fang') return next
  return state.revisit ? { ...next, sparkle: SPARKLE_TIME } : { ...next, mode: 'feier', time: 0 }
}

function toMap(state: GameState): GameState {
  const { station } = state
  const save = currentSave(state)
  const justDone = station !== null && !state.revisit && isDone(save, station.id)
  const following = station ? STATIONS[STATIONS.indexOf(station.id) + 1] : undefined
  return {
    ...state,
    mode: 'karte',
    time: 0,
    idle: 0,
    station: null,
    unlocking: justDone && following !== undefined ? following : null,
  }
}

/** Ein Schritt zurück. `null` heißt: Es gibt keinen mehr, weiter ins Portal. */
export function goBack(state: GameState): GameState | null {
  switch (state.mode) {
    case 'wahl':
      return null
    case 'karte':
      return { ...state, mode: 'wahl', time: 0, idle: 0, walk: null, wiggle: null, unlocking: null }
    default:
      return toMap(state)
  }
}

/** Zeigt die Hand den Tipp vor? Bis zum ersten Fang immer, danach nur, wenn lange nichts kam. */
export function showsHint(state: GameState): boolean {
  if (state.mode === 'wahl') return state.idle >= HINT_AFTER
  if (state.mode === 'karte') return !state.walk && state.idle >= HINT_AFTER
  if (state.mode !== 'station' || !state.station) return false

  const { id, state: inner } = state.station
  if (!waitsForTap(state.station)) return false
  return currentSave(state).catches[id] === 0 || inner.idle >= HINT_AFTER
}
