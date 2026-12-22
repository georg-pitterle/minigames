import type { Point } from '@walker/core'
import { type AbendState, abendWaits, startAbend, tapAbend, tickAbend } from './abend'
import { type BachState, startBach, tapBach, tickBach } from './bach'
import { type BootState, bootWaits, startBoot, tapBoot, tickBoot } from './boot'
import { type CatchKind, FISH, type FishPool, NIGHT_FISH, SEA_FISH } from './catches'
import type { Layout } from './layout'
import type { StationId } from './save'
import { type StegState, startSteg, stegWaits, tapSteg, tickSteg } from './steg'

/** Steg und Meer teilen sich das Angeln; am Meer braucht der Fang zusätzliche Züge. */
export type Station =
  | { id: 'steg' | 'meer'; state: StegState }
  | { id: 'bach'; state: BachState }
  | { id: 'ruderboot'; state: BootState }
  | { id: 'abend'; state: AbendState }

const SEA_TUGS = 2

export function startStation(id: StationId): Station {
  switch (id) {
    case 'steg':
      return { id, state: startSteg() }
    case 'meer':
      return { id, state: startSteg(SEA_TUGS) }
    case 'bach':
      return { id, state: startBach() }
    case 'ruderboot':
      return { id, state: startBoot() }
    case 'abend':
      return { id, state: startAbend() }
  }
}

export function tapStation(station: Station, point: Point, l: Layout): Station {
  switch (station.id) {
    case 'steg':
    case 'meer':
      return { id: station.id, state: tapSteg(station.state, point, l) }
    case 'bach':
      return { id: station.id, state: tapBach(station.state, point, l) }
    case 'ruderboot':
      return { id: station.id, state: tapBoot(station.state, point, l) }
    case 'abend':
      return { id: station.id, state: tapAbend(station.state, point, l) }
  }
}

export function tickStation(
  station: Station,
  dt: number,
  rng: () => number,
  fishOnly: boolean,
  l: Layout,
): Station {
  switch (station.id) {
    case 'steg':
    case 'meer':
      return { id: station.id, state: tickSteg(station.state, dt, rng, fishOnly) }
    case 'bach':
      return { id: station.id, state: tickBach(station.state, dt, rng, fishOnly) }
    case 'ruderboot':
      return { id: station.id, state: tickBoot(station.state, dt, rng, fishOnly, l) }
    case 'abend':
      return { id: station.id, state: tickAbend(station.state, dt, rng, fishOnly, l) }
  }
}

export function caughtKind(station: Station): CatchKind {
  return station.id === 'bach' ? station.state.jump.kind : station.state.kind
}

/** Würde ein Tipp gerade etwas bewirken? */
export function waitsForTap(station: Station): boolean {
  switch (station.id) {
    case 'steg':
    case 'meer':
      return stegWaits(station.state)
    case 'bach':
      return station.state.phase === 'sprung'
    case 'ruderboot':
      return bootWaits(station.state)
    case 'abend':
      return abendWaits(station.state)
  }
}

export function poolOf(id: StationId): FishPool {
  if (id === 'abend') return NIGHT_FISH
  return id === 'meer' ? SEA_FISH : FISH
}
