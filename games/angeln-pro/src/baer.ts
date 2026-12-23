import { between, type Rng } from './random'
import { age, createBase, cue, type Round, type RoundBase, tell } from './round'
import { type Fish, fishOf } from './species'
import { gap, type Spot } from './water'

/** Ein Lachs auf dem Weg über den Wasserfall. Rote sind Laicher und tabu. */
export type Leap = {
  id: number
  fish: Fish
  red: boolean
  from: number
  to: number
  time: number
  seconds: number
}

export type Baer = RoundBase & {
  leaps: readonly Leap[]
  next: number
  count: number
  /** Letzter Schlag mit dem Kescher; solange er läuft, geht kein zweiter. */
  net: { at: Spot; time: number; caught: Leap | null } | null
  /** Hunger des Bären, 0 satt bis 1. */
  hunger: number
  /** Er plündert gerade den Korb. */
  raid: number | null
  fed: number
  best: Fish | null
}

export const SALMON = 20
export const RUN_SECONDS = 75
export const NET_SECONDS = 0.5
const MISS_SECONDS = 0.8
export const RAID_SECONDS = 2.2
export const RAID_LOSS = 4
const HUNGER_SECONDS = 11
/** Ab hier brummt er und schaut auf den Korb. */
export const HUNGER_WARNING = 0.7
const FINE = 2
const REACH = 0.21
/** Wo der Bär steht, ein Tipp auf ihn füttert. */
export const BEAR: Spot = { x: 0.78, y: 0.34 }

/** Teich, aus dem sie springen, und Kante, über die sie wollen. */
export const POOL_Y = 0.3
export const LEDGE_Y = -0.22

export function leapAt({ from, to, time, seconds }: Leap): Spot {
  const t = Math.min(1, time / seconds)
  return {
    x: from + (to - from) * t,
    y: POOL_Y + (LEDGE_Y - POOL_Y) * t - 0.62 * t * (1 - t),
  }
}

export const netSeconds = (net: NonNullable<Baer['net']>) =>
  net.caught ? NET_SECONDS : MISS_SECONDS

function leapOf(state: Baer, rng: Rng): Leap {
  const from = between(rng, -0.42, 0.46)
  // Später im Zug sind sie schneller.
  const hurry = Math.min(1, state.time / RUN_SECONDS)
  return {
    id: state.count,
    fish: fishOf('lachs', rng, 2.4, 9.8),
    red: rng() < 0.32,
    from,
    to: from + between(rng, -0.22, 0.22),
    time: 0,
    seconds: between(rng, 1.15, 1.5) - hurry * 0.25,
  }
}

function feed(state: Baer): Baer {
  if (state.scored === 0) return tell(state, 'korb leer')
  return cue(
    tell({ ...state, scored: state.scored - 1, hunger: 0, fed: state.fed + 1 }, 'baer satt'),
    'baer',
  )
}

const isOver = (state: Baer) => state.scored >= SALMON || state.time >= RUN_SECONDS

export const baer: Round<Baer> = {
  start: () => ({
    ...createBase(1),
    leaps: [],
    next: 0.9,
    count: 0,
    net: null,
    hunger: 0.2,
    raid: null,
    fed: 0,
    best: null,
  }),

  press(state, { button, at }) {
    if (isOver(state) || state.raid !== null) return state
    if (button === 'fuettern') return feed(state)
    if (!at || state.net) return state
    if (gap(at, BEAR) < 0.24) return feed(state)
    const near = state.leaps
      .map((leap) => ({ leap, far: gap(leapAt(leap), at) }))
      .filter(({ far }) => far < REACH)
      .sort((a, b) => a.far - b.far)[0]?.leap
    const net = { at: near ? leapAt(near) : at, time: 0, caught: near ?? null }
    if (!near) return cue({ ...state, net }, 'daneben')
    const next = { ...state, net, leaps: state.leaps.filter((leap) => leap !== near) }
    if (near.red) {
      return cue(tell({ ...next, scored: Math.max(0, next.scored - FINE) }, 'laicher'), 'schlecht')
    }
    const best = state.best && state.best.weight > near.fish.weight ? state.best : near.fish
    return cue({ ...next, best, scored: next.scored + 1 }, 'netz')
  },

  tick(before, dt, rng) {
    if (isOver(before)) return { ...before, time: Math.max(before.time, 0) + dt }
    let state = age(before, dt)
    const net = state.net && { ...state.net, time: state.net.time + dt }
    state = {
      ...state,
      net: net && net.time < netSeconds(net) ? net : null,
      leaps: state.leaps
        .map((leap) => ({ ...leap, time: leap.time + dt }))
        .filter((leap) => leap.time < leap.seconds),
      next: state.next - dt,
    }
    if (state.next <= 0) {
      const hurry = state.time / RUN_SECONDS
      state = {
        ...state,
        leaps: [...state.leaps, leapOf(state, rng)],
        count: state.count + 1,
        next: between(rng, 0.75, 1.35) - hurry * 0.25,
      }
    }
    if (state.raid !== null) {
      const raid = state.raid + dt
      return { ...state, raid: raid < RAID_SECONDS ? raid : null }
    }
    const hunger = state.hunger + dt / HUNGER_SECONDS
    if (hunger >= 1) {
      const scored = Math.max(0, state.scored - RAID_LOSS)
      return cue(tell({ ...state, scored, hunger: 0, raid: 0, net: null }, 'baer nimmt'), 'baer')
    }
    const warned = state.hunger < HUNGER_WARNING && hunger >= HUNGER_WARNING
    return warned
      ? cue(tell({ ...state, hunger }, 'baer hungrig'), 'grollen')
      : { ...state, hunger }
  },

  outcome({ scored, time, best, fed }) {
    if (scored >= SALMON && best)
      return { fish: best, stars: time <= 45 ? 3 : time <= 60 ? 2 : 1, extra: fed }
    return time >= RUN_SECONDS + 0.6 ? 'verloren' : null
  },
}
