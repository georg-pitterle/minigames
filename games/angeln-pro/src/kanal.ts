import { between, clamp, type Rng } from './random'
import { age, createBase, cue, type Round, type RoundBase, tell } from './round'
import { gap, type Spot } from './water'

/** Ungefähres Gewicht in Kilogramm. Wer die Umrisse kennt, kann rechnen. */
export const JUNK = {
  topf: 3,
  schild: 9,
  rad: 15,
  scooter: 23,
  wagen: 29,
  deckel: 40,
  tresor: 55,
} as const
export type JunkKind = keyof typeof JUNK
export type Junk = { kind: JunkKind; at: Spot; weight: number; tilt: number }

type Step =
  | { name: 'bereit' }
  | { name: 'wurf'; to: Spot; time: number }
  | { name: 'ziehen'; to: Spot | null }
  | { name: 'heben'; time: number }
  | { name: 'riss'; time: number }
  | { name: 'ende'; time: number }

export type Kanal = RoundBase & {
  step: Step
  junk: readonly Junk[]
  magnet: Spot
  load: readonly Junk[]
  /** Ab hier reißt dieses Seil wirklich; angeschrieben ist nur `SAFE_LOAD`. */
  strength: number
  pieces: number
  snaps: number
}

export const PULLS = 5
export const GOAL_KG = 275
export const SAFE_LOAD = 70
export const PICKUP = 0.1
export const THROW_SECONDS = 0.7
export const HOIST_SECONDS = 1.3
export const SNAP_SECONDS = 1.9
const END_SECONDS = 0.5

const FIELD: readonly JunkKind[] = [
  'tresor',
  'deckel',
  'deckel',
  'wagen',
  'wagen',
  'wagen',
  'scooter',
  'scooter',
  'scooter',
  'scooter',
  'rad',
  'rad',
  'rad',
  'rad',
  'schild',
  'schild',
  'topf',
  'topf',
]

export const weightOf = (load: readonly Junk[]) => load.reduce((sum, j) => sum + j.weight, 0)

/** Unten links steht der Angler, dort läge der Schrott unsichtbar. */
const hidden = ({ x, y }: Spot) => x < -0.3 && y > 0.5

function scatter(rng: Rng): Junk[] {
  const junk: Junk[] = []
  for (const kind of FIELD) {
    let at: Spot = { x: 0, y: 0.4 }
    let room = 0.24
    // Mit jedem Fehlversuch etwas enger, damit es immer aufgeht.
    do {
      at = { x: between(rng, -0.86, 0.9), y: between(rng, 0.1, 0.84) }
      room *= 0.995
    } while (hidden(at) || junk.some((j) => gap(j.at, at) < room))
    const weight = Math.round(JUNK[kind] * between(rng, 0.88, 1.12))
    junk.push({ kind, at, weight, tilt: between(rng, -0.6, 0.6) })
  }
  return junk
}

const inWater = (at: Spot): Spot => ({ x: clamp(at.x, -0.95, 0.97), y: clamp(at.y, 0.05, 0.9) })

/** Alles in Reichweite springt an den Magneten, auch was man gar nicht wollte. */
function collect(state: Kanal): Kanal {
  const near = state.junk.filter((j) => gap(j.at, state.magnet) < PICKUP)
  if (near.length === 0) return state
  const load = [...state.load, ...near]
  const next = cue({ ...state, load, junk: state.junk.filter((j) => !near.includes(j)) }, 'klonk')
  if (weightOf(load) <= state.strength) return next
  return cue(
    tell({ ...next, snaps: state.snaps + 1, step: { name: 'riss', time: 0 } }, 'seil riss'),
    'riss',
  )
}

/** Nächstes Seil, oder Schluss, wenn das Ziel erreicht oder nicht mehr erreichbar ist. */
function nextPull(state: Kanal, rng: Rng): Kanal {
  const possible =
    state.left > 0 && state.scored + weightOf(state.junk) >= GOAL_KG && state.scored < GOAL_KG
  return {
    ...state,
    load: [],
    strength: between(rng, SAFE_LOAD + 2, SAFE_LOAD + 14),
    step: possible ? { name: 'bereit' } : { name: 'ende', time: 0 },
  }
}

export const kanal: Round<Kanal> = {
  start: (rng) => ({
    ...createBase(PULLS),
    step: { name: 'bereit' },
    junk: scatter(rng),
    magnet: { x: 0, y: 0 },
    load: [],
    strength: between(rng, SAFE_LOAD + 2, SAFE_LOAD + 14),
    pieces: 0,
    snaps: 0,
  }),

  press(state, { button, at }) {
    const { step } = state
    if (step.name === 'bereit' && at && at.y >= 0) {
      return cue(
        { ...state, left: state.left - 1, step: { name: 'wurf', to: inWater(at), time: 0 } },
        'heben',
      )
    }
    if (step.name !== 'ziehen') return state
    if (button === 'heben') return cue({ ...state, step: { name: 'heben', time: 0 } }, 'heben')
    return at && at.y >= 0 ? { ...state, step: { name: 'ziehen', to: inWater(at) } } : state
  },

  tick(before, dt, rng) {
    const state = age(before, dt)
    const { step } = state
    switch (step.name) {
      case 'bereit':
        return state
      case 'wurf': {
        const time = step.time + dt
        if (time < THROW_SECONDS) return { ...state, step: { ...step, time } }
        return collect(
          cue({ ...state, magnet: step.to, step: { name: 'ziehen', to: null } }, 'platsch'),
        )
      }
      case 'ziehen': {
        if (!step.to) return state
        const { magnet } = state
        const far = gap(magnet, step.to)
        // Je schwerer der Klumpen, desto zäher.
        const reach = dt * 0.62 * (1 - weightOf(state.load) / 170)
        const arrived = far <= reach
        const k = arrived ? 1 : reach / far
        const at = {
          x: magnet.x + (step.to.x - magnet.x) * k,
          y: magnet.y + (step.to.y - magnet.y) * k,
        }
        return collect({
          ...state,
          magnet: at,
          step: arrived ? { name: 'ziehen', to: null } : step,
        })
      }
      case 'heben': {
        const time = step.time + dt
        if (time < HOIST_SECONDS) return { ...state, step: { ...step, time } }
        const raised = {
          ...state,
          scored: state.scored + weightOf(state.load),
          pieces: state.pieces + state.load.length,
        }
        const next = nextPull(raised, rng)
        return cue(
          tell(next, state.load.length > 0 ? 'geborgen' : 'nichts dran'),
          state.load.length > 0 ? 'gut' : 'schlecht',
        )
      }
      case 'riss': {
        const time = step.time + dt
        return time < SNAP_SECONDS ? { ...state, step: { ...step, time } } : nextPull(state, rng)
      }
      case 'ende':
        return { ...state, step: { ...step, time: step.time + dt } }
    }
  },

  outcome({ step, scored, left, snaps }) {
    if (step.name !== 'ende' || step.time < END_SECONDS) return null
    if (scored < GOAL_KG) return 'verloren'
    return {
      fish: { species: 'schrott', weight: scored },
      stars: left >= 1 ? 3 : snaps === 0 ? 2 : 1,
      extra: 0,
    }
  },
}
