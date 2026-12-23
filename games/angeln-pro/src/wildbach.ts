import { createBite } from './bite'
import { between, clamp } from './random'
import { type Fish, fishOf } from './species'
import type { Miss, Spot, Water } from './water'

/** `q` ist die Lage quer im Bach, -1 linkes bis 1 rechtes Ufer. Er wird nach vorn hin breiter. */
export type Rock = { q: number; y: number; r: number }
export type Riffler = { fish: Fish; q: number; y: number }

/** Der Köder treibt mit der Strömung. Wer zu oft nachhilft, macht die Fische misstrauisch. */
export type Wildbach = {
  time: number
  fish: readonly Riffler[]
  /** Verlauf der Strömung, je Besuch anders, aber für alle Würfe gleich. */
  phase: number
  float: { q: number; y: number; push: number } | null
  mends: number
  trail: readonly Spot[]
  /** Bahn des vorigen Wurfs zum Lernen. */
  last: readonly Spot[]
  tooLow: number
}

export const ROCKS: readonly Rock[] = [
  { q: -0.42, y: 0.2, r: 0.085 },
  { q: 0.4, y: 0.33, r: 0.1 },
  { q: -0.38, y: 0.46, r: 0.13 },
  { q: 0.55, y: 0.62, r: 0.16 },
]

export const CAST_LINE = 0.15
export const MAX_MENDS = 2
const REACH = 0.1
/** So lange schwimmt die Äsche zum Köder, danach bleibt so viel Zeit für den Anhieb. */
export const APPROACH_SECONDS = 0.9
export const STRIKE_SECONDS = 1.3

export function halfWidth(y: number): number {
  return 0.42 + 0.36 * y
}

export function place({ q, y }: { q: number; y: number }): Spot {
  return { x: q * halfWidth(y), y }
}

/** Querströmung an einer Stelle: Schlängeln plus Ausweichen vor den Steinen. */
export function current(phase: number, q: number, y: number): number {
  let flow = 0.3 * Math.sin(y * 7 + phase) * (1 - q * q)
  for (const rock of ROCKS) {
    const ahead = rock.y - y
    const off = q - rock.q
    if (ahead > 0 && ahead < 0.16 && Math.abs(off) < 0.3) {
      flow += Math.sign(off || 1) * 0.5 * (1 - Math.abs(off) / 0.3)
    }
  }
  return flow
}

export function hitsRock({ q, y }: { q: number; y: number }): boolean {
  const at = place({ q, y })
  return ROCKS.some((rock) => {
    const stone = place(rock)
    return Math.hypot((at.x - stone.x) / rock.r, (at.y - stone.y) / (rock.r * 0.3)) < 0.7
  })
}

const LIES: readonly { q: number; y: number }[] = [
  { q: -0.2, y: 0.36 },
  { q: 0.3, y: 0.48 },
  { q: -0.36, y: 0.66 },
  { q: 0.15, y: 0.76 },
]

export const wildbach: Water<Wildbach> = {
  start: (rng) => ({
    time: 0,
    phase: between(rng, 0, Math.PI * 2),
    fish: LIES.map((lie) => ({
      fish: fishOf('aesche', rng, 0.35, 1.3),
      q: lie.q + between(rng, -0.08, 0.08),
      y: lie.y,
    })),
    float: null,
    mends: 0,
    trail: [],
    last: [],
    tooLow: 0,
  }),

  aim(state, { at }) {
    if (!at) return { state }
    // Zu weit unten: Der Wurf wird nicht verschenkt, die Linie leuchtet nur auf.
    if (at.y > CAST_LINE + 0.05) return { state: { ...state, tooLow: 1 } }
    const y = clamp(at.y, 0.03, CAST_LINE)
    const limit = halfWidth(y) * 0.88
    return { state, cast: { x: clamp(at.x, -limit, limit), y } }
  },

  land: (state, at) => ({
    ...state,
    float: { q: at.x / halfWidth(at.y), y: at.y, push: 0 },
    mends: 0,
    trail: [at],
  }),

  steer(state, { at }) {
    const { float } = state
    if (!float || !at) return state
    const push = at.x < place(float).x ? -0.3 : 0.3
    return { ...state, mends: state.mends + 1, float: { ...float, push } }
  },

  tick(state, dt, rng) {
    const next = { ...state, time: state.time + dt, tooLow: Math.max(0, state.tooLow - dt) }
    const { float } = state
    if (!float) return { state: next }

    const y = float.y + dt * (0.1 + 0.15 * float.y)
    const q = clamp(float.q + dt * (current(state.phase, float.q, y) + float.push), -0.96, 0.96)
    const push = float.push * Math.exp(-dt * 2.2)
    const at = place({ q, y })
    const drifted = { ...next, float: { q, y, push }, trail: [...state.trail, at] }
    const empty = (reason: Miss) => ({ state: drifted, event: { type: 'leer', reason } as const })

    if (hitsRock({ q, y })) return empty('stein')
    if (y > 0.92) return empty('vorbei')
    const taker = state.fish.find((f) => {
      const spot = place(f)
      return Math.hypot(at.x - spot.x, (at.y - spot.y) * 2) < REACH
    })
    if (!taker) return { state: drifted }
    if (state.mends > MAX_MENDS) return empty('unnatuerlich')
    // Erst schwimmt sie sichtbar heran, sonst käme der Biss aus dem Nichts. Probezupfer gibt es keine.
    const bite = { ...createBite(rng, 0, STRIKE_SECONDS), at: APPROACH_SECONDS }
    return {
      state: drifted,
      event: { type: 'biss', hooked: { fish: taker.fish, at, bite, drill: null } },
    }
  },

  reset(state, caught) {
    const { float } = state
    const at = float && place(float)
    const fish =
      caught && at
        ? state.fish.filter((f) => {
            const spot = place(f)
            return Math.hypot(at.x - spot.x, (at.y - spot.y) * 2) >= REACH
          })
        : state.fish
    return { ...state, fish, float: null, mends: 0, last: state.trail, trail: [] }
  },
}
