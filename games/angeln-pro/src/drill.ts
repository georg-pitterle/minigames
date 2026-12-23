import { approach, between, clamp, type Rng } from './random'

export type DrillTuning = {
  /** Meter Schnur beim Anhieb und höchstens auf der Rolle. */
  start: number
  max: number
  /** Zug des Fischs in der Flucht, 0 bis 1. */
  strength: number
  /** Meter pro Sekunde in der Flucht. */
  speed: number
  /** Meter pro Kurbelschlag. */
  reel: number
  /** So viel Ausdauer verliert er pro Sekunde bei gutem Zug. */
  tire: number
  rest: readonly [number, number]
  run: readonly [number, number]
  reeds: boolean
  waves: boolean
}

export type DrillEnd = 'gelandet' | 'riss' | 'ausgeschlitzt' | 'schilf' | 'leer'

export type Drill = {
  tuning: DrillTuning
  time: number
  distance: number
  /** Zug auf der Schnur; über 1 reißt sie gleich. */
  tension: number
  stamina: number
  over: number
  slack: number
  running: boolean
  /** Restzeit der Flucht oder der Pause. */
  left: number
  /** Sekunden seit Beginn der Flucht oder Pause; zu Beginn einer Flucht springt der Fisch. */
  since: number
  /** Nähe zum Schilf, 0 frei bis 1 verloren. */
  reeds: number
  /** Seitliche Lage des Fischs, nur fürs Bild, -1 bis 1. */
  side: number
  /** Flucht kurz vor dem Kescher, höchstens einmal. */
  dashed: boolean
  cranks: number
  end: DrillEnd | null
}

/** Zug, ab dem der Fisch müde wird, und Obergrenze des sicheren Bereichs. */
export const GOOD_FROM = 0.38
export const GOOD_TO = 0.8
export const SLACK_AT = 0.28
export const SLACK_LIMIT = 2.4
const OVER_LIMIT = 0.22
const REST_PULL = 0.14
const TENSION_PER_CRANK = 0.13
const WAVE_SECONDS = 5

export function createDrill(tuning: DrillTuning, rng: Rng): Drill {
  return {
    tuning,
    time: 0,
    distance: tuning.start,
    tension: 0.5,
    stamina: 1,
    over: 0,
    slack: 0,
    running: true,
    left: between(rng, ...tuning.run),
    since: 0,
    reeds: tuning.reeds ? 0.25 : 0,
    side: 0,
    dashed: false,
    cranks: 0,
    end: null,
  }
}

/** Seegang, -1 im Tal bis 1 auf dem Kamm. */
export function swell({ tuning, time }: Drill): number {
  return tuning.waves ? Math.sin((time / WAVE_SECONDS) * Math.PI * 2) : 0
}

export function crank(drill: Drill): Drill {
  if (drill.end) return drill
  const { tuning, running, stamina } = drill
  const wave = swell(drill)
  // In der Flucht bringt Kurbeln fast nichts und kostet Schnur. Im Wellental holt es mehr.
  const gain = tuning.reel * (running ? 0.25 : 1.2 - 0.45 * stamina) * (1 - 0.45 * wave)
  return {
    ...drill,
    cranks: drill.cranks + 1,
    distance: Math.max(0, drill.distance - gain),
    tension: drill.tension + TENSION_PER_CRANK * (running ? 1.35 : 1) * (1 + 0.35 * wave),
  }
}

export function tickDrill(drill: Drill, dt: number, rng: Rng): Drill {
  if (drill.end) return drill
  const { tuning } = drill
  let { running, left, dashed, since } = drill
  left -= dt
  since += dt
  if (left <= 0) {
    // Ein müder Fisch flieht kürzer und ruht länger.
    running = !running
    since = 0
    left = running
      ? between(rng, ...tuning.run) * (0.4 + 0.6 * drill.stamina)
      : between(rng, ...tuning.rest) * (1.5 - 0.5 * drill.stamina)
  }
  if (!dashed && drill.distance < tuning.start * 0.18) {
    dashed = true
    since = running ? since : 0
    running = true
    left = tuning.run[0]
  }

  const pull = running ? tuning.strength * (0.55 + 0.45 * drill.stamina) : REST_PULL
  const target = pull + (tuning.waves ? 0.16 * swell(drill) : 0)
  const tension = drill.tension + (Math.max(0, target) - drill.tension) * Math.min(1, dt * 1.1)

  const good = tension >= GOOD_FROM && tension <= 1
  // An schlaffer Schnur erholt er sich.
  const stamina = clamp(drill.stamina - dt * tuning.tire * (good ? 1 : -0.5), 0, 1)
  const flight = running ? tuning.speed * (0.35 + 0.65 * stamina) * (1.25 - 0.6 * tension) : 0
  const distance = Math.max(0, drill.distance + flight * dt)

  const over = tension > 1 ? drill.over + dt : Math.max(0, drill.over - dt)
  const slack = tension < SLACK_AT ? drill.slack + dt : 0
  // Ins Schilf zieht er in der Flucht; straffe Schnur hält ihn draußen.
  const toReeds = running ? 0.42 * (1 - tension * 1.12) : -0.12
  const reeds = tuning.reeds ? clamp(drill.reeds + toReeds * dt, 0, 1) : 0
  const side = tuning.reeds
    ? reeds
    : approach(drill.side, Math.sin(drill.time * 0.7) * 0.8, dt * (running ? 0.9 : 0.25))

  const next = {
    ...drill,
    time: drill.time + dt,
    running,
    left,
    since,
    dashed,
    tension,
    stamina,
    distance,
    over,
    slack,
    reeds,
    side,
  }
  return { ...next, end: endOf(next) }
}

function endOf(d: Drill): DrillEnd | null {
  if (d.over > OVER_LIMIT) return 'riss'
  if (d.slack > SLACK_LIMIT) return 'ausgeschlitzt'
  if (d.reeds >= 1) return 'schilf'
  if (d.distance > d.tuning.max) return 'leer'
  return d.distance <= 0 ? 'gelandet' : null
}
