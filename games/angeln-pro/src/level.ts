import { type Bergsee, bergsee } from './bergsee'
import { type Bite, isMissed, strike, tickBite } from './bite'
import { crank, createDrill, type Drill, type DrillEnd, tickDrill } from './drill'
import { type Hafen, hafen } from './hafen'
import type { Rng } from './random'
import { type Schilfsee, schilfsee } from './schilfsee'
import type { Fish, Species } from './species'
import { type Sturm, sturm } from './sturm'
import type { Hooked, Miss, Press, Spot, Water, WaterEvent } from './water'
import { type Wildbach, wildbach } from './wildbach'

/** Gewässer mit dem Ablauf Wurf, Biss, Drill. Alle Level samt Runden stehen in `levels.ts`. */
export const WATERS = ['bergsee', 'wildbach', 'schilfsee', 'hafen', 'sturm'] as const
export type WaterId = (typeof WATERS)[number]

export type LevelWater =
  | { id: 'bergsee'; state: Bergsee }
  | { id: 'wildbach'; state: Wildbach }
  | { id: 'schilfsee'; state: Schilfsee }
  | { id: 'hafen'; state: Hafen }
  | { id: 'sturm'; state: Sturm }

export type Loss = Miss | Exclude<DrillEnd, 'gelandet'> | 'zu frueh' | 'verpasst'

export type Phase =
  | { name: 'zielen' }
  | { name: 'flug'; time: number; to: Spot }
  | { name: 'wasser' }
  | { name: 'biss'; hooked: Hooked; bite: Bite }
  | { name: 'drill'; hooked: Hooked; drill: Drill }
  | { name: 'kescher'; time: number; hooked: Hooked; seconds: number }
  | { name: 'pech'; time: number; reason: Loss }
  /** Gefangen und gezeigt; `logic.ts` wechselt zur Fangkarte. */
  | { name: 'fang'; fish: Fish; seconds: number }

export type LevelState = {
  kind: 'wasser'
  water: LevelWater
  phase: Phase
  casts: number
  used: number
  /** Fische, die fürs Ziel zählen. */
  scored: number
}

export type Goal = { species: Species; count: number; minWeight: number; casts: number }

export const GOALS: Record<WaterId, Goal> = {
  bergsee: { species: 'forelle', count: 1, minWeight: 1.2, casts: 6 },
  wildbach: { species: 'aesche', count: 3, minWeight: 0, casts: 8 },
  schilfsee: { species: 'hecht', count: 1, minWeight: 6, casts: 4 },
  hafen: { species: 'zander', count: 2, minWeight: 0, casts: 6 },
  sturm: { species: 'marlin', count: 1, minWeight: 0, casts: 1 },
}

export const FLIGHT_SECONDS = 0.8
export const SCOOP_SECONDS = 1
export const LOSS_SECONDS = 2.4

export function startLevel(id: WaterId, rng: Rng): LevelState {
  return {
    kind: 'wasser',
    water: startWater(id, rng),
    phase: { name: 'zielen' },
    casts: GOALS[id].casts,
    used: 0,
    scored: 0,
  }
}

function startWater(id: WaterId, rng: Rng): LevelWater {
  switch (id) {
    case 'bergsee':
      return { id, state: bergsee.start(rng) }
    case 'wildbach':
      return { id, state: wildbach.start(rng) }
    case 'schilfsee':
      return { id, state: schilfsee.start(rng) }
    case 'hafen':
      return { id, state: hafen.start(rng) }
    case 'sturm':
      return { id, state: sturm.start(rng) }
  }
}

type Step<S> = { state: S; cast?: Spot; event?: WaterEvent }

/** Führt einen Schritt im passenden Gewässer aus, ohne dass der Rest die Typen kennen muss. */
function onWater(
  water: LevelWater,
  step: <S>(rules: Water<S>, state: S) => Step<S>,
): { water: LevelWater; cast?: Spot; event?: WaterEvent } {
  switch (water.id) {
    case 'bergsee': {
      const { state, ...rest } = step(bergsee, water.state)
      return { water: { id: water.id, state }, ...rest }
    }
    case 'wildbach': {
      const { state, ...rest } = step(wildbach, water.state)
      return { water: { id: water.id, state }, ...rest }
    }
    case 'schilfsee': {
      const { state, ...rest } = step(schilfsee, water.state)
      return { water: { id: water.id, state }, ...rest }
    }
    case 'hafen': {
      const { state, ...rest } = step(hafen, water.state)
      return { water: { id: water.id, state }, ...rest }
    }
    case 'sturm': {
      const { state, ...rest } = step(sturm, water.state)
      return { water: { id: water.id, state }, ...rest }
    }
  }
}

export function pressLevel(level: LevelState, press: Press, rng: Rng): LevelState {
  const { phase } = level
  switch (phase.name) {
    case 'zielen': {
      const { water, cast } = onWater(level.water, (rules, state) => rules.aim(state, press))
      if (!cast) return { ...level, water }
      return {
        ...level,
        water,
        casts: level.casts - 1,
        used: level.used + 1,
        phase: { name: 'flug', time: 0, to: cast },
      }
    }
    case 'wasser':
      return {
        ...level,
        water: onWater(level.water, (rules, state) => ({ state: rules.steer(state, press) })).water,
      }
    case 'biss': {
      const result = strike(phase.bite)
      if (result === 'nichts') return level
      if (result === 'zu frueh') return miss(level, 'zu frueh', rng)
      const { hooked } = phase
      if (!hooked.drill)
        return { ...level, phase: { name: 'kescher', time: 0, hooked, seconds: 0 } }
      return { ...level, phase: { name: 'drill', hooked, drill: createDrill(hooked.drill, rng) } }
    }
    case 'drill':
      return { ...level, phase: { ...phase, drill: crank(phase.drill) } }
    default:
      return level
  }
}

export function tickLevel(level: LevelState, dt: number, rng: Rng): LevelState {
  const { phase } = level
  switch (phase.name) {
    case 'zielen':
    case 'wasser': {
      const { water, event } = onWater(level.water, (rules, state) => rules.tick(state, dt, rng))
      const next = { ...level, water }
      if (!event) return next
      if (event.type === 'leer') return lose(next, event.reason)
      return { ...next, phase: { name: 'biss', hooked: event.hooked, bite: event.hooked.bite } }
    }
    case 'flug': {
      const time = phase.time + dt
      if (time < FLIGHT_SECONDS) return { ...level, phase: { ...phase, time } }
      const { water } = onWater(level.water, (rules, state) => ({
        state: rules.land(state, phase.to),
      }))
      return { ...level, water, phase: { name: 'wasser' } }
    }
    case 'biss': {
      const bite = tickBite(phase.bite, dt)
      return isMissed(bite) ? miss(level, 'verpasst', rng) : { ...level, phase: { ...phase, bite } }
    }
    case 'drill': {
      const drill = tickDrill(phase.drill, dt, rng)
      if (!drill.end) return { ...level, phase: { ...phase, drill } }
      if (drill.end !== 'gelandet') return lose(level, drill.end)
      const { hooked } = phase
      return { ...level, phase: { name: 'kescher', time: 0, hooked, seconds: drill.time } }
    }
    case 'kescher': {
      const time = phase.time + dt
      if (time < SCOOP_SECONDS) return { ...level, phase: { ...phase, time } }
      const { fish } = phase.hooked
      const goal = GOALS[level.water.id]
      const counts = fish.species === goal.species && fish.weight >= goal.minWeight
      return {
        ...level,
        scored: level.scored + (counts ? 1 : 0),
        phase: { name: 'fang', fish, seconds: phase.seconds },
      }
    }
    case 'pech': {
      const time = phase.time + dt
      if (time < LOSS_SECONDS) return { ...level, phase: { ...phase, time } }
      return isOver(level) ? { ...level, phase: { ...phase, time } } : nextCast(level, false, rng)
    }
    case 'fang':
      return level
  }
}

const lose = (level: LevelState, reason: Loss): LevelState => ({
  ...level,
  phase: { name: 'pech', time: 0, reason },
})

/** Verpatzter Anhieb. Der Marlin greift noch einmal an, sonst wäre der einzige Wurf sofort dahin. */
function miss(level: LevelState, reason: Loss, rng: Rng): LevelState {
  if (level.water.id !== 'sturm') return lose(level, reason)
  const { lure } = level.water.state
  const water = { id: level.water.id, state: sturm.reset(level.water.state, false, rng) }
  return {
    ...level,
    water: { ...water, state: { ...water.state, lure } },
    phase: { name: 'wasser' },
  }
}

export function isWon(level: LevelState): boolean {
  return level.scored >= GOALS[level.water.id].count
}

/** Keine Würfe mehr, oder die restlichen reichen nicht mehr fürs Ziel. */
export function isOver(level: LevelState): boolean {
  return level.scored + level.casts < GOALS[level.water.id].count
}

export function nextCast(level: LevelState, caught: boolean, rng: Rng): LevelState {
  const { water } = onWater(level.water, (rules, state) => ({
    state: rules.reset(state, caught, rng),
  }))
  return { ...level, water, phase: { name: 'zielen' } }
}

/** 1 bis 3 Sterne fürs geschaffte Level. Beim Marlin zählt die Zeit, sonst die Zahl der Würfe. */
export function starsFor(level: LevelState, seconds: number): number {
  const { count, casts } = GOALS[level.water.id]
  if (level.water.id === 'sturm') return seconds <= 60 ? 3 : seconds <= 90 ? 2 : 1
  const spare = (level.used - count) / (casts - count)
  return spare <= 0.2 ? 3 : spare <= 0.6 ? 2 : 1
}
