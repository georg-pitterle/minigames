import { type Baer, leapAt } from './baer'
import { type Eisloch, metersBetween, onIce, REACH_METERS, SPACING_METERS } from './eisloch'
import { type Geysir, heat, orderOf, REST_SECONDS } from './geysir'
import { type Junk, type Kanal, PICKUP, SAFE_LOAD, weightOf } from './kanal'
import { duckAt, type Kirtag } from './kirtag'
import type { Rng } from './random'
import { gap, type Press, type Spot } from './water'

/** Spielweisen für die Tests, mit menschlichen Schwächen. Liefern höchstens einen Tipp pro Schritt. */
export type Player<S> = (state: S, dt: number) => Press | null

const at = (spot: Spot): Press => ({ button: null, at: spot })
const button = (id: string): Press => ({ button: id, at: null })

/** Tippt dreimal pro Sekunde irgendwohin und erwischt dabei auch die Knöpfe. */
export function masher<S>(rng: Rng, buttons: readonly string[] = []): Player<S> {
  let since = 0
  return (_, dt) => {
    since += dt
    if (since < 1 / 3) return null
    since = 0
    const id = buttons[Math.floor(rng() * buttons.length)]
    if (id && rng() < 0.12) return button(id)
    return at({ x: rng() * 2 - 1, y: rng() })
  }
}

/** Bohrt dort, wo nach allen Messungen die meisten möglichen Verstecke liegen. */
export function driller(rng: Rng): Player<Eisloch> {
  return ({ step, holes }) => {
    if (step.name === 'biss') return step.bite.time > step.bite.at + 0.25 ? at(step.at) : null
    if (step.name !== 'suchen') return null
    const spots = Array.from({ length: 700 }, () => ({
      x: rng() * 1.8 - 0.9,
      y: rng() * 0.7 + 0.04,
    }))
    // Ein Mensch schätzt Entfernungen, deshalb gilt ein halber Meter mehr als noch passend.
    const possible = spots.filter((s) =>
      holes.every((h) => Math.abs(metersBetween(s, h.at) - h.meters) < 1),
    )
    let best = { spot: onIce({ x: 0.1, y: 0.35 }), hits: -1 }
    for (const spot of possible) {
      if (holes.some((h) => metersBetween(h.at, spot) < SPACING_METERS + 0.2)) continue
      const hits = possible.filter((p) => metersBetween(p, spot) < REACH_METERS).length
      if (holes.length > 0 && hits > best.hits) best = { spot, hits }
    }
    if (best.hits < 0 && holes.length > 0) {
      const spot = spots.find((s) =>
        holes.every((h) => metersBetween(h.at, s) > SPACING_METERS + 0.2),
      )
      return spot ? at(spot) : null
    }
    return at(best.spot)
  }
}

/** Was eine gerade Strecke einsammelt. */
function along(junk: readonly Junk[], from: Spot, to: Spot): Junk[] {
  const steps = 24
  return junk.filter((j) => {
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps
      const spot = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
      if (gap(j.at, spot) < PICKUP) return true
    }
    return false
  })
}

/** Plant Stück für Stück die Strecke, die das Seil am besten füllt, ohne es zu überladen. */
export const hauler: Player<Kanal> = ({ step, junk, magnet, load }) => {
  if (step.name === 'bereit') {
    const heavy = [...junk].sort((a, b) => b.weight - a.weight)[0]
    return heavy ? at(heavy.at) : null
  }
  if (step.name !== 'ziehen' || step.to) return null
  const now = weightOf(load)
  let best: { spot: Spot; sum: number } | null = null
  for (const goal of junk) {
    const sum = now + weightOf(along(junk, magnet, goal.at))
    if (sum <= SAFE_LOAD && sum > (best?.sum ?? now)) best = { spot: goal.at, sum }
  }
  return best ? at(best.spot) : button('heben')
}

/** Nimmt einfach das Nächstliegende und zieht hoch, sobald es ihm schwer vorkommt. */
export const lazyHauler: Player<Kanal> = ({ step, junk, magnet, load }) => {
  const near = [...junk].sort((a, b) => gap(a.at, magnet) - gap(b.at, magnet))[0]
  if (step.name === 'bereit') return near ? at(near.at) : null
  if (step.name !== 'ziehen' || step.to) return null
  return weightOf(load) > 45 || !near ? button('heben') : at(near.at)
}

/** Behält die Ente im Auge, verliert sie aber in jedem Zug mit einer kleinen Wahrscheinlichkeit. */
export function watcher(rng: Rng, slip: number): Player<Kirtag> {
  let lost = false
  let index = -1
  return (state) => {
    const { step } = state
    if (step.name === 'zeigen') lost = false
    if (step.name === 'mischen' && step.index !== index) lost ||= rng() < slip
    index = step.name === 'mischen' ? step.index : -1
    if (step.name !== 'waehlen') return null
    return at(duckAt(state, lost ? Math.floor(rng() * state.slots.length) : state.star))
  }
}

/** Braucht `reaction` Sekunden je Lachs, zielt ungenau und füttert rechtzeitig. */
export function netter(rng: Rng, reaction = 0.55): Player<Baer> {
  let since = 0
  return (state, dt) => {
    since += dt
    if (state.raid !== null || state.net) {
      since = 0
      return null
    }
    if (state.hunger > 0.78 && state.scored > 0) return button('fuettern')
    if (since < reaction) return null
    const leap = state.leaps.find((l) => l.time > 0.4 && l.seconds - l.time > 0.15 && !l.red)
    if (!leap) return null
    since = 0
    const spot = leapAt(leap)
    return at({ x: spot.x + (rng() - 0.5) * 0.36, y: spot.y + (rng() - 0.5) * 0.24 })
  }
}

/** Rechnet das Nachgaren ein und weicht dem Ausbruch mit Verzögerung aus. */
export function cook(delay = 0.4, error: () => number = () => 0, naive = false): Player<Geysir> {
  let warned = 0
  let off = error()
  return (state, dt) => {
    const { step, vent } = state
    warned = vent.name === 'warnung' ? warned + dt : 0
    if (step.name === 'bereit') return vent.name === 'ruhig' ? button('') : null
    if (step.name !== 'garen') return null
    if (!step.dipped && step.out < 0.02) off = error()
    const target = orderOf(state).degrees + off
    let after = { skin: state.skin, core: state.core }
    // Wer das Nachgaren vergisst, liest nur das Thermometer ab.
    for (let t = step.out; !naive && t < REST_SECONDS; t += 0.05) after = heat(after, false, 0.05)
    if (step.dipped) return warned > delay || after.core >= target ? button('') : null
    // Draußen: zurück hinein, sobald es ruhig ist und noch Hitze fehlt.
    return vent.name === 'ruhig' && after.core < target - 1.5 ? button('') : null
  }
}
