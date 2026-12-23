import { createBite } from './bite'
import type { DrillTuning } from './drill'
import { clamp, pick, type Rng } from './random'
import { fishOf } from './species'
import type { Miss, Spot, Water } from './water'

export const HAFEN_BAITS = ['tauwurm', 'gummifisch', 'leberkaese'] as const
export type HafenBait = (typeof HAFEN_BAITS)[number]
export const DEPTHS = [2, 4, 6, 8, 10] as const

export type Moon = 'voll' | 'halb' | 'neu'
export type Breeze = 'auflandig' | 'still' | 'ablandig'
export type Conditions = { moon: Moon; breeze: Breeze /** Grad Celsius */; water: number }

/** Köder und Tiefe folgen aus den Bedingungen. Jeder Fehlwurf verrät, was nicht gestimmt hat. */
export type Hafen = {
  time: number
  conditions: Conditions
  bait: HafenBait
  depth: number
  lure: Spot | null
  waited: number
}

const DRILL: DrillTuning = {
  start: 18,
  max: 50,
  strength: 0.78,
  speed: 2.2,
  reel: 0.62,
  tire: 0.07,
  rest: [2, 3],
  run: [1.4, 2.2],
  reeds: false,
  waves: false,
}

const BY_MOON: Record<Moon, HafenBait> = {
  voll: 'gummifisch',
  halb: 'tauwurm',
  neu: 'leberkaese',
}

/** Bei Mondlicht jagt der Zander auf Sicht, im Dunkeln nach Geruch, dazwischen nimmt er den Klassiker. */
export function rightBait({ moon }: Conditions): HafenBait {
  return BY_MOON[moon]
}

/** Warmes Wasser lockt ihn nach oben, auflandiger Wind auch. Stufe in `DEPTHS`. */
export function rightDepth({ breeze, water }: Conditions): number {
  const base = water < 9 ? 3 : water < 15 ? 2 : 1
  return base + (breeze === 'auflandig' ? -1 : breeze === 'ablandig' ? 1 : 0)
}

function conditionsOf(rng: Rng, before?: Conditions): Conditions {
  const moons = (['voll', 'halb', 'neu'] as const).filter((m) => m !== before?.moon)
  return {
    moon: pick(rng, [moons[0] ?? 'voll', ...moons.slice(1)]),
    breeze: pick(rng, ['auflandig', 'still', 'ablandig']),
    water: pick(rng, [6, 7, 11, 12, 13, 17, 18]),
  }
}

function missOf(state: Hafen): Miss | null {
  const bait = state.bait === rightBait(state.conditions)
  const off = state.depth - rightDepth(state.conditions)
  if (!bait) return off === 0 ? 'koeder' : 'alles falsch'
  return off === 0 ? null : off > 0 ? 'zu tief' : 'zu flach'
}

export const hafen: Water<Hafen> = {
  start: (rng) => ({
    time: 0,
    conditions: conditionsOf(rng),
    bait: 'tauwurm',
    depth: 2,
    lure: null,
    waited: 0,
  }),

  aim(state, { button, at }) {
    const bait = HAFEN_BAITS.find((b) => button === `koeder-${b}`)
    if (bait) return { state: { ...state, bait } }
    if (button?.startsWith('tiefe-')) {
      const depth = clamp(Number(button.slice('tiefe-'.length)), 0, DEPTHS.length - 1)
      return { state: { ...state, depth } }
    }
    return at ? { state, cast: { x: clamp(at.x, 0, 0.7), y: clamp(at.y, 0.25, 0.6) } } : { state }
  },

  land: (state, at) => ({ ...state, lure: at, waited: 0 }),

  steer: (state) => state,

  tick(state, dt, rng) {
    const next = { ...state, time: state.time + dt, waited: state.lure ? state.waited + dt : 0 }
    if (!state.lure || next.waited < 1.6) return { state: next }
    const reason = missOf(state)
    const at = state.lure
    // Wer völlig danebenliegt, holt manchmal wenigstens den Hafen aus dem Hafen.
    if (reason === 'alles falsch' && rng() < 0.4) {
      const fish = { species: 'stiefel', weight: 1.1 } as const
      return {
        state: next,
        event: { type: 'biss', hooked: { fish, at, bite: createBite(rng, 0, 2), drill: null } },
      }
    }
    if (reason) return { state: next, event: { type: 'leer', reason } }
    const hooked = {
      fish: fishOf('zander', rng, 2.2, 7.5),
      at,
      bite: createBite(rng, 3, 0.7),
      drill: DRILL,
    }
    return { state: next, event: { type: 'biss', hooked } }
  },

  reset: (state, caught, rng) => ({
    ...state,
    conditions: caught ? conditionsOf(rng, state.conditions) : state.conditions,
    lure: null,
    waited: 0,
  }),
}
