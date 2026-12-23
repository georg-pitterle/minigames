import { dipCount } from './bite'
import type { LevelState } from './level'
import type { GameState } from './logic'

export type Note = {
  at: number
  freq: number
  durationMs: number
  type: OscillatorType
  gain: number
}

const note = (
  at: number,
  freq: number,
  durationMs: number,
  type: OscillatorType = 'sine',
  gain = 0.06,
): Note => ({
  at,
  freq,
  durationMs,
  type,
  gain,
})

const TAP = [note(0, 420, 40, 'sine', 0.04)]
const START = [note(0, 294, 160, 'triangle'), note(0.12, 440, 240, 'triangle')]
const CAST = [note(0.18, 620, 60), note(0.26, 480, 80), note(0.36, 360, 160, 'sine', 0.03)]
const SPLASH = [note(0, 190, 120), note(0.05, 130, 160)]
const NIBBLE = [note(0, 760, 45)]
const BITE = [note(0, 160, 140, 'triangle', 0.09), note(0.1, 110, 220, 'triangle', 0.09)]
const HOOK = [note(0, 330, 70, 'triangle'), note(0.07, 495, 130, 'triangle')]
/** Rollenklick, höher bei mehr Zug. */
const click = (tension: number) => [note(0, 260 + tension * 420, 24, 'square', 0.022)]
const RUN = [0, 0.05, 0.1, 0.15, 0.2, 0.25].map((at) =>
  note(at, 900 - at * 900, 26, 'square', 0.02),
)
const ALARM = [note(0, 980, 60, 'triangle', 0.05)]
const SNAP = [note(0, 1200, 40, 'square', 0.05), note(0.05, 140, 260, 'sawtooth', 0.05)]
const LOSS = [note(0, 247, 180, 'triangle'), note(0.18, 185, 320, 'triangle')]
const CATCH = [
  note(0, 392, 120, 'triangle'),
  note(0.12, 523, 120, 'triangle'),
  note(0.24, 659, 260, 'triangle'),
]
const WIN = [...CATCH, note(0.46, 784, 200, 'triangle'), note(0.64, 1047, 520, 'triangle')]
const BOOT = [
  note(0, 220, 160, 'sawtooth', 0.04),
  note(0.18, 165, 160, 'sawtooth', 0.04),
  note(0.36, 110, 380, 'sawtooth', 0.04),
]

export function soundsFor(before: GameState, after: GameState): readonly Note[] {
  if (before.mode !== after.mode) {
    if (after.mode === 'karte') {
      if (after.caught?.fish.species === 'stiefel') return BOOT
      return after.caught?.stars != null ? WIN : CATCH
    }
    if (after.mode === 'aus') return LOSS
    return after.mode === 'level' ? START : TAP
  }
  if (before.selected !== after.selected) return TAP
  return before.level && after.level && after.mode === 'level'
    ? levelSounds(before.level, after.level)
    : []
}

function levelSounds(before: LevelState, after: LevelState): readonly Note[] {
  const a = before.phase
  const b = after.phase
  if (a.name !== b.name) {
    switch (b.name) {
      case 'flug':
        return CAST
      case 'wasser':
        return SPLASH
      case 'drill':
        return HOOK
      case 'kescher':
        return HOOK
      case 'pech':
        return b.reason === 'riss' ? SNAP : LOSS
      default:
        return []
    }
  }
  if (a.name === 'biss' && b.name === 'biss') {
    if (a.bite.time < a.bite.at && b.bite.time >= b.bite.at) return BITE
    return dipCount(b.bite) > dipCount(a.bite) ? NIBBLE : []
  }
  if (a.name === 'drill' && b.name === 'drill') {
    if (b.drill.cranks > a.drill.cranks) return click(b.drill.tension)
    if (b.drill.tension > 0.9 && a.drill.tension <= 0.9) return ALARM
    return b.drill.running && !a.drill.running ? RUN : []
  }
  const [x, y] = [before.water, after.water]
  if (x.id === 'hafen' && y.id === 'hafen') {
    return x.state.bait !== y.state.bait || x.state.depth !== y.state.depth ? TAP : []
  }
  if (x.id === 'bergsee' && y.id === 'bergsee')
    return x.state.aim === null && y.state.aim !== null ? TAP : []
  if (x.id === 'wildbach' && y.id === 'wildbach') return y.state.mends > x.state.mends ? NIBBLE : []
  return []
}
