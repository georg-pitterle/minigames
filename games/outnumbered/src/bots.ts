import { type CardId, type Deck, ramForce } from './cards'
import { GATE_Z, LEFT_X, MIDDLE_X, RIGHT_X, type Rng, SQUAD_Z } from './field'
import { chooseCard, createGame, firepower, type GameState, LOCK, proceed, step } from './logic'
import { LAST_WAVE, waveOf } from './waves'

/** Spielweisen für die Tests: Wer die Spuren abwägt, gewinnt; wer stehen bleibt, nicht. */
export type Bot = {
  target(state: GameState, time: number): number
  card(hand: CardId[], deck: Deck): number
}

/** Wie gern der Planer eine Karte nimmt. Jede gleiche im Deck halbiert die Lust: Mischen schlägt Stapeln. */
const TASTE: Record<CardId, number> = {
  fassbinder: 5,
  verstaerkung: 5,
  schnellfeuer: 3,
  rammbock: 3,
  sanitaeter: 2.5,
  stacheldraht: 2.5,
  granaten: 2,
  werbung: 1,
}

export const planner: Bot = {
  target(state) {
    const { enemies, gate, barrels } = state
    const front = Math.min(...enemies.map((enemy) => enemy.z))
    const power = firepower(state)
    const load = enemies.reduce((sum, enemy) => sum + enemy.hp, 0) / power
    const contact = (front - SQUAD_Z) / waveOf(state.wave).speed
    // In die Mitte, sobald die Horde nah ist oder die Zeit zum Ausdünnen knapp wird.
    if (front < GATE_Z || (front < GATE_Z + 4 && load > contact && load < contact * 3))
      return MIDDLE_X
    if (gate.hp <= 0 && barrels.length > 0) return RIGHT_X
    if (gate.hp > 0 && gate.hp / (power * ramForce(state.deck)) < 12) return RIGHT_X
    const curse = state.plates.find((plate) => plate.z < SQUAD_Z + 1.2)
    return curse && curse.value < 0 ? MIDDLE_X : LEFT_X
  },
  card: (hand, deck) => favourite(hand, (id) => TASTE[id] / (1 + deck[id])),
}

function favourite(hand: CardId[], worth: (id: CardId) => number): number {
  const values = hand.map(worth)
  return values.indexOf(Math.max(...values))
}

/** Läuft wie der Planer, stapelt aber stur, wovon schon am meisten da ist. */
export const stacker: Bot = {
  target: planner.target,
  card: (hand, deck) => favourite(hand, (id) => deck[id]),
}

export const camper = (x: number): Bot => ({ target: () => x, card: () => 0 })

/** Pendelt stur zwischen allen Spuren, ohne hinzusehen. */
export const pendulum: Bot = {
  target: (_, time) => [LEFT_X, MIDDLE_X, RIGHT_X][Math.floor(time / 4) % 3] ?? MIDDLE_X,
  card: () => 0,
}

/** Spielt einen Lauf bis zur Niederlage oder bis diese Welle überstanden ist. */
export function play(
  bot: Bot,
  rng: Rng,
  until = LAST_WAVE,
  onStep?: (state: GameState) => void,
): GameState {
  const dt = 1 / 30
  let state = proceed(createGame(rng), rng)
  for (let time = 0; ; time += dt) {
    if (state.phase === 'aus') break
    if (state.phase !== 'schlacht' && state.wave >= until) break
    if (state.phase === 'sieg') state = proceed(state, rng)
    if (state.phase === 'karten' && state.phaseTime >= LOCK) {
      state = chooseCard(state, bot.card(state.hand, state.deck), rng)
    }
    state = step(state, { dt, steer: 0, target: bot.target(state, time) }, rng)
    onStep?.(state)
  }
  return state
}
