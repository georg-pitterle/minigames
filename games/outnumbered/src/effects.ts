import { signed } from './format'
import type { GameEvent } from './logic'

/** Kurzlebiges Beiwerk fürs Bild: Es ändert nichts am Spiel und steht deshalb nicht im Zustand. */
export type Effect = {
  kind: 'staub' | 'splitter' | 'knall' | 'text'
  x: number
  z: number
  age: number
  life: number
  /** Seitliche Bewegung, bei Splittern auch Höhe. */
  drift: number
  text: string
  good: boolean
}

const MAX_EFFECTS = 90

export function advanceEffects(
  effects: readonly Effect[],
  events: readonly GameEvent[],
  dt: number,
  rng: () => number,
): Effect[] {
  const next = effects
    .map((effect) => ({ ...effect, age: effect.age + dt }))
    .filter((effect) => effect.age < effect.life)
  const base = { age: 0, text: '', good: false }
  let gain = 0
  let loss = 0
  let spot = { x: 0, z: 0 }
  for (const event of events) {
    const { x, z } = event
    if (event.kind === 'gefallen') {
      next.push({ ...base, kind: 'staub', x, z, life: 0.35, drift: rng() - 0.5 })
    } else if (event.kind === 'granate') {
      next.push({ ...base, kind: 'knall', x, z, life: 0.45, drift: 0 })
    } else if (event.kind === 'riese' || event.kind === 'tor') {
      for (let i = 0; i < 16; i++) {
        const drift = rng() * 2 - 1
        next.push({ ...base, kind: 'splitter', x, z, life: 0.5 + rng() * 0.4, drift })
      }
    } else if ('value' in event) {
      // Mehrere Treffer im selben Schritt ergeben eine Zahl statt eines Zahlenhaufens.
      if (event.value > 0) gain += event.value
      else loss += event.value
      if (event.kind !== 'schlag' || spot.z === 0) spot = { x, z }
    }
  }
  for (const value of [gain, loss]) {
    if (value === 0) continue
    next.push({
      ...base,
      ...spot,
      kind: 'text',
      life: 0.9,
      drift: rng() - 0.5,
      text: signed(value),
      good: value > 0,
    })
  }
  return next.slice(-MAX_EFFECTS)
}
