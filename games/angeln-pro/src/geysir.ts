import { between, type Rng } from './random'
import { age, createBase, cue, type Round, type RoundBase, tell } from './round'
import { fishOf } from './species'

/** Garwunsch der Gäste, Kerntemperatur in Grad Celsius. */
export const ORDERS = [
  { id: 'glasig', degrees: 50 },
  { id: 'durch', degrees: 61 },
  { id: 'schwiegermutter', degrees: 73 },
] as const
export type Order = (typeof ORDERS)[number]

type Vent = { name: 'ruhig' | 'warnung' | 'ausbruch'; left: number; full: number }

type Step =
  | { name: 'bereit' }
  /** `out` zählt, wie lange der Fisch schon draußen hängt. */
  | { name: 'garen'; dipped: boolean; out: number }
  | { name: 'teller'; time: number; good: boolean }
  | { name: 'flug'; time: number }
  | { name: 'ende'; time: number }

export type Geysir = RoundBase & {
  step: Step
  orders: readonly Order[]
  vent: Vent
  /** Außen wird der Fisch schnell heiß, innen langsam. Darum gart er draußen weiter. */
  skin: number
  core: number
}

export const FISHES = 5
export const TOLERANCE = 3
/** So lange draußen, dann geht er an den Tisch. */
export const REST_SECONDS = 3
export const PLATE_SECONDS = 1.9
export const LAUNCH_SECONDS = 2.2
const END_SECONDS = 0.4
const COLD = 9
const SPRING = 93
const AIR = 12

const quiet = (rng: Rng): Vent => {
  const left = between(rng, 5, 10)
  return { name: 'ruhig', left, full: left }
}

function nextVent(vent: Vent, rng: Rng): Vent {
  if (vent.name === 'ausbruch') return quiet(rng)
  const [name, left] =
    vent.name === 'ruhig'
      ? (['warnung', between(rng, 0.9, 1.5)] as const)
      : (['ausbruch', 1.7] as const)
  return { name, left, full: left }
}

/** Ein Schritt Wärmeleitung: Quelle oder Luft → Haut → Kern. */
export function heat(
  { skin, core }: { skin: number; core: number },
  dipped: boolean,
  dt: number,
): { skin: number; core: number } {
  return {
    skin: skin + ((dipped ? SPRING : AIR) - skin) * (dipped ? 0.9 : 0.28) * dt,
    core: core + (skin - core) * 0.12 * dt,
  }
}

export const orderOf = (state: Geysir): Order =>
  state.orders[Math.min(state.scored, state.orders.length - 1)] ?? ORDERS[0]

function nextFish(state: Geysir): Geysir {
  const over = state.scored >= ORDERS.length || state.left < ORDERS.length - state.scored
  return {
    ...state,
    skin: over ? state.skin : COLD,
    core: over ? state.core : COLD,
    step: over ? { name: 'ende', time: 0 } : { name: 'bereit' },
  }
}

export const geysir: Round<Geysir> = {
  start(rng) {
    const orders = [...ORDERS]
      .map((order) => ({ order, key: rng() }))
      .sort((a, b) => a.key - b.key)
      .map(({ order }) => order)
    return {
      ...createBase(FISHES),
      step: { name: 'bereit' },
      orders,
      vent: quiet(rng),
      skin: COLD,
      core: COLD,
    }
  },

  press(state) {
    const { step } = state
    if (step.name === 'bereit') {
      return cue(
        { ...state, left: state.left - 1, step: { name: 'garen', dipped: true, out: 0 } },
        'zisch',
      )
    }
    if (step.name !== 'garen') return state
    return cue(
      { ...state, step: { name: 'garen', dipped: !step.dipped, out: 0 } },
      step.dipped ? 'heben' : 'zisch',
    )
  },

  tick(before, dt, rng) {
    let state = age(before, dt)
    const left = state.vent.left - dt
    if (left > 0) state = { ...state, vent: { ...state.vent, left } }
    else {
      const vent = nextVent(state.vent, rng)
      state = { ...state, vent }
      if (vent.name === 'warnung') state = cue(state, 'grollen')
      if (vent.name === 'ausbruch') state = cue(state, 'ausbruch')
    }
    const { step } = state
    switch (step.name) {
      case 'bereit':
        return state
      case 'garen': {
        if (step.dipped && state.vent.name === 'ausbruch')
          return tell({ ...state, step: { name: 'flug', time: 0 } }, 'ausbruch')
        const next = { ...state, ...heat(state, step.dipped, dt) }
        if (step.dipped) return next
        const out = step.out + dt
        if (out < REST_SECONDS) return { ...next, step: { ...step, out } }
        const off = next.core - orderOf(state).degrees
        const good = Math.abs(off) <= TOLERANCE
        return cue(
          tell(
            { ...next, step: { name: 'teller', time: 0, good } },
            good ? 'serviert' : off < 0 ? 'roh' : 'verkocht',
          ),
          good ? 'gut' : 'schlecht',
        )
      }
      case 'teller': {
        const time = step.time + dt
        if (time < PLATE_SECONDS) return { ...state, step: { ...step, time } }
        return nextFish({ ...state, scored: state.scored + (step.good ? 1 : 0) })
      }
      case 'flug': {
        const time = step.time + dt
        return time < LAUNCH_SECONDS ? { ...state, step: { ...step, time } } : nextFish(state)
      }
      case 'ende':
        return { ...state, step: { ...step, time: step.time + dt } }
    }
  },

  outcome({ step, scored, left, core }) {
    if (step.name !== 'ende' || step.time < END_SECONDS) return null
    if (scored < ORDERS.length) return 'verloren'
    const used = FISHES - left
    // Alle Gäste essen gleich große Fische, der Rekord hängt an der Ausbeute.
    const fish = fishOf('cutthroat', () => 1 - (used - 3) / 3, 0.6, 1.9)
    return { fish, stars: used <= 3 ? 3 : used === 4 ? 2 : 1, extra: Math.round(core) }
  },
}
