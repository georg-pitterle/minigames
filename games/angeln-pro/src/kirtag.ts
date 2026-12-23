import { between, type Rng } from './random'
import { age, createBase, cue, type Round, type RoundBase, tell } from './round'
import { gap, type Spot } from './water'

type Swap = readonly [a: number, b: number]

type Step =
  | { name: 'zeigen'; time: number }
  | { name: 'mischen'; index: number; time: number }
  | { name: 'waehlen' }
  | { name: 'heben'; duck: number; time: number }
  | { name: 'ende'; time: number }

export type Kirtag = RoundBase & {
  step: Step
  /** Platz im Becken je Ente. */
  slots: readonly number[]
  star: number
  /** Je Zug ein oder zwei Paare, die gleichzeitig die Plätze tauschen. Nennt Enten, nicht Plätze. */
  plan: readonly (readonly Swap[])[]
  /** Drehung des ganzen Beckens. */
  spin: number
}

type Table = {
  ducks: number
  moves: number
  seconds: number
  spin: number
  pairs: 1 | 2
  /** In diesen Zügen flackert dem Budenbesitzer ganz zufällig das Licht. */
  dark: readonly [from: number, to: number] | null
}

/** Jeder Treffer führt an einen schnelleren Tisch. */
export const TABLES: readonly [Table, Table, Table] = [
  { ducks: 4, moves: 7, seconds: 0.62, spin: 0.2, pairs: 1, dark: null },
  { ducks: 5, moves: 10, seconds: 0.52, spin: -0.3, pairs: 1, dark: null },
  { ducks: 6, moves: 11, seconds: 0.52, spin: 0.34, pairs: 2, dark: [5, 7] },
]

export const TRIES = 5
export const PRIZES = 3
export const PRICE_EURO = 3
export const SHOW_SECONDS = 2.2
export const REVEAL_SECONDS = 1.7
const END_SECONDS = 0.4
const GRAB = 0.24
const POOL = { x: 0, y: 0.45, rx: 0.68, ry: 0.27 }
/** Mitte und Reichweite des Entenkreises, danach malt die Szene das Becken. */
export const duckAtRest = { mid: { x: POOL.x, y: POOL.y }, reach: { x: POOL.rx, y: POOL.ry } }

export const tableOf = (scored: number): Table =>
  TABLES[Math.min(scored, TABLES.length - 1)] ?? TABLES[0]

function pairOf(rng: Rng, free: readonly number[], must: number | null): Swap {
  const first = must ?? free[Math.floor(rng() * free.length)] ?? 0
  const rest = free.filter((duck) => duck !== first)
  return [first, rest[Math.floor(rng() * rest.length)] ?? first]
}

function planOf(rng: Rng, table: Table, star: number): Swap[][] {
  const ducks = Array.from({ length: table.ducks }, (_, i) => i)
  return Array.from({ length: table.moves }, (_, i) => {
    // Beim ersten Zug und meistens danach ist die gesuchte Ente dabei, sonst wäre Wegschauen billig.
    const first = pairOf(rng, ducks, i === 0 || rng() < 0.55 ? star : null)
    if (table.pairs === 1) return [first]
    return [
      first,
      pairOf(
        rng,
        ducks.filter((d) => !first.includes(d)),
        null,
      ),
    ]
  })
}

function deal(state: RoundBase, rng: Rng): Kirtag {
  const table = tableOf(state.scored)
  const star = Math.floor(rng() * table.ducks)
  return {
    ...state,
    step: { name: 'zeigen', time: 0 },
    slots: Array.from({ length: table.ducks }, (_, i) => i),
    star,
    plan: planOf(rng, table, star),
    spin: between(rng, 0, Math.PI * 2),
  }
}

const ease = (t: number) => t * t * (3 - 2 * t)

/** Lage einer Ente, auch mitten im Tausch. Beide weichen einander seitlich aus. */
export function duckAt(state: Kirtag, duck: number): Spot {
  const { slots, step, spin } = state
  const angle = (slot: number) => (slot / slots.length) * Math.PI * 2 + spin
  const on = (a: number) => ({ x: Math.cos(a), y: Math.sin(a) })
  let at = on(angle(slots[duck] ?? 0))
  if (step.name === 'mischen') {
    const swap = state.plan[step.index]?.find((pair) => pair.includes(duck))
    const other = swap?.find((d) => d !== duck)
    if (other !== undefined) {
      const to = on(angle(slots[other] ?? 0))
      const p = ease(Math.min(1, step.time / tableOf(state.scored).seconds))
      const [dx, dy] = [to.x - at.x, to.y - at.y]
      const far = Math.hypot(dx, dy) || 1
      const side = Math.sin(Math.PI * p) * Math.max(0.24, far * 0.16)
      at = { x: at.x + dx * p - (dy / far) * side, y: at.y + dy * p + (dx / far) * side }
    }
  }
  return { x: POOL.x + at.x * POOL.rx, y: POOL.y + at.y * POOL.ry }
}

/** Wie dunkel es gerade ist, 0 bis 1. */
export function darkness({ step, scored }: Kirtag): number {
  const table = tableOf(scored)
  if (step.name !== 'mischen' || !table.dark) return 0
  const [from, to] = table.dark
  const t = (step.index + step.time / table.seconds - from) / (to - from)
  return t <= 0 || t >= 1 ? 0 : Math.min(1, Math.sin(Math.PI * t) * 1.6)
}

export const kirtag: Round<Kirtag> = {
  start: (rng) => deal(createBase(TRIES), rng),

  press(state, { at }) {
    if (state.step.name !== 'waehlen' || !at) return state
    let best = { duck: -1, far: GRAB }
    for (const duck of state.slots.keys()) {
      const far = gap(duckAt(state, duck), at)
      if (far < best.far) best = { duck, far }
    }
    if (best.duck < 0) return state
    return cue(
      { ...state, left: state.left - 1, step: { name: 'heben', duck: best.duck, time: 0 } },
      'haken',
    )
  },

  tick(before, dt, rng) {
    const state = age(before, dt)
    const { step } = state
    if (step.name === 'waehlen') return state
    const time = step.time + dt
    const table = tableOf(state.scored)
    switch (step.name) {
      case 'zeigen':
        if (time < SHOW_SECONDS) return { ...state, step: { ...step, time } }
        return cue({ ...state, step: { name: 'mischen', index: 0, time: 0 } }, 'tausch')
      case 'mischen': {
        const spin = state.spin + table.spin * dt
        if (time < table.seconds) return { ...state, spin, step: { ...step, time } }
        const slots = [...state.slots]
        for (const [a, b] of state.plan[step.index] ?? []) {
          const [sa, sb] = [slots[a] ?? 0, slots[b] ?? 0]
          slots[a] = sb
          slots[b] = sa
        }
        const index = step.index + 1
        const next = { ...state, spin, slots }
        return index < state.plan.length
          ? cue({ ...next, step: { name: 'mischen', index, time: 0 } }, 'tausch')
          : { ...next, step: { name: 'waehlen' } }
      }
      case 'heben': {
        const right = step.duck === state.star
        const shown = step.time < REVEAL_SECONDS * 0.35 && time >= REVEAL_SECONDS * 0.35
        if (time < REVEAL_SECONDS) {
          const next = { ...state, step: { ...step, time } }
          if (!shown) return next
          return cue(tell(next, right ? 'hauptpreis' : 'trostpreis'), right ? 'gut' : 'schlecht')
        }
        const next = { ...state, scored: state.scored + (right ? 1 : 0) }
        const over = next.scored >= PRIZES || next.left < PRIZES - next.scored
        return over ? { ...next, step: { name: 'ende', time: 0 } } : deal(next, rng)
      }
      case 'ende':
        return { ...state, step: { ...step, time } }
    }
  },

  outcome({ step, scored, left }) {
    if (step.name !== 'ende' || step.time < END_SECONDS) return null
    if (scored < PRIZES) return 'verloren'
    const used = TRIES - left
    return {
      fish: { species: 'ente', weight: 0.09 },
      stars: used <= 3 ? 3 : used === 4 ? 2 : 1,
      extra: used * PRICE_EURO,
    }
  },
}
