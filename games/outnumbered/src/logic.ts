import {
  barrelCount,
  type CardId,
  type Deck,
  drawCards,
  emptyDeck,
  fireRate,
  grenadeForce,
  lossRate,
  plateBonus,
  ramForce,
  supply,
  wirePace,
} from './cards'
import {
  approach,
  clamp,
  GATE_Z,
  LEFT_WALL,
  LEFT_X,
  MIDDLE_X,
  RANGE_Z,
  REACH,
  RIGHT_WALL,
  RIGHT_X,
  type Rng,
  SQUAD_Z,
  WIDTH,
} from './field'
import { barrelValue, gateHp, LAST_WAVE, plateValue, waveOf } from './waves'

export type Enemy = {
  id: number
  kind: 'soldat' | 'riese'
  x: number
  z: number
  hp: number
  maxHp: number
  bite: number
  /** Zeit bis zum nächsten Schlag, nur für Riesen am Trupp. */
  windup: number
}
export type Bullet = { x: number; z: number; damage: number }
/** Negative Tafeln kosten Soldaten; Beschuss dreht sie bis `cap` ins Plus. */
export type Plate = { z: number; value: number; cap: number }
export type Barrel = { z: number; value: number }
export type Gate = { hp: number; maxHp: number; wait: number }

/** Was in diesem Schritt passiert ist — für Ton und Effekte. Gilt genau einen Schritt. */
export type GameEvent =
  | { kind: 'schuss' | 'tor' | 'welle' | 'sieg' | 'ende'; x: number; z: number }
  | { kind: 'gefallen' | 'riese' | 'granate'; x: number; z: number }
  | { kind: 'plus' | 'fass' | 'minus' | 'schlag'; x: number; z: number; value: number }

export type Phase = 'start' | 'schlacht' | 'karten' | 'sieg' | 'aus'

export type GameState = {
  phase: Phase
  /** Zeit in der Phase; sperrt versehentliche Tipps kurz nach dem Wechsel. */
  phaseTime: number
  wave: number
  squad: { x: number; target: number; count: number }
  enemies: Enemy[]
  bullets: Bullet[]
  plates: Plate[]
  gate: Gate
  barrels: Barrel[]
  deck: Deck
  hand: CardId[]
  kills: number
  /** Größter Trupp des Laufs. */
  peak: number
  /** Bruchteile, die zwischen den Schritten übrig bleiben. */
  shotDebt: number
  lossDebt: number
  /** Zeit bis zur nächsten Granate. */
  grenadeWait: number
  platesMade: number
  nextId: number
  events: GameEvent[]
}

export type Command = { dt: number; steer: -1 | 0 | 1; target: number | null }

/** So lange reagieren Karten und Endbilder nicht auf Tipps. */
export const LOCK = 0.7

const SQUAD_SPEED = 7
const SHOTS_PER_SOLDIER = 2
const MAX_SHOTS = 36
const BULLET_SPEED = 26
const PLATE_GAP = 1.3
const PLATE_SPEED = 2.2
const PLATE_START = 25
const CURSE_EVERY = 6
const BARREL_GAP = 2.1
const BARREL_SPEED = 3.4
const GATE_WAIT = 3
const HOMING = 0.42
/** Wer so weit neben dem Trupp durchbricht, fällt ihm in die Flanke und kostet doppelt. */
const FLANK = 1.4
const GIANT_PAUSE = 1.1
const ROW = 12
const ROW_GAP = 0.42
const GRENADE_EVERY = 4
const GRENADE_RADIUS = 1.2
const GIANT_KILLS = 25

export function halfWidth(count: number): number {
  return Math.min(1.15, 0.12 * Math.sqrt(Math.max(0, count)))
}

/** Schaden des ganzen Trupps pro Sekunde. */
export function firepower(state: GameState): number {
  return state.squad.count * SHOTS_PER_SOLDIER * fireRate(state.deck)
}

function createWave(number: number, firstId: number, startZ: number, rng: Rng): Enemy[] {
  const wave = waveOf(number)
  const enemies: Enemy[] = []
  const lane = RIGHT_WALL - LEFT_WALL
  const rows = Math.ceil(wave.count / ROW)
  for (let i = 0; i < wave.count; i++) {
    const row = Math.floor(i / ROW)
    // Jede zweite Reihe versetzt, dazu etwas Unordnung: eine Horde, keine Parade.
    const column = (i % ROW) + (row % 2 === 0 ? 0.3 : 0.7)
    enemies.push({
      id: firstId + i,
      kind: 'soldat',
      x: LEFT_WALL + (lane * (column + (rng() - 0.5) * 0.4)) / ROW,
      z: startZ + row * ROW_GAP + (rng() - 0.5) * 0.25,
      hp: wave.hp,
      maxHp: wave.hp,
      bite: wave.bite,
      windup: 0,
    })
  }
  for (let i = 0; i < wave.giants; i++) {
    enemies.push({
      id: firstId + wave.count + i,
      kind: 'riese',
      x: MIDDLE_X + (rng() - 0.5) * 1.6,
      z: startZ + (rows * ROW_GAP * (i + 1)) / wave.giants,
      hp: wave.giantHp,
      maxHp: wave.giantHp,
      bite: wave.giantBite,
      windup: 0,
    })
  }
  return enemies
}

function makeGate(wave: number): Gate {
  const hp = gateHp(wave)
  return { hp, maxHp: hp, wait: 0 }
}

function makeBarrels(wave: number, deck: Deck): Barrel[] {
  return Array.from({ length: barrelCount(deck) }, (_, i) => ({
    z: GATE_Z + 1.5 + i * BARREL_GAP,
    value: barrelValue(wave),
  }))
}

function makePlate(z: number, made: number, state: { wave: number; deck: Deck }): Plate {
  const value = plateValue(state.wave) * plateBonus(state.deck)
  const cursed = made > 12 && made % CURSE_EVERY === 0
  return cursed ? { z, value: -8 * value, cap: 8 * value } : { z, value, cap: value }
}

export function createGame(rng: Rng): GameState {
  const deck = emptyDeck()
  const enemies = createWave(1, 0, 16, rng)
  const plates: Plate[] = []
  for (let z = GATE_Z - 1; z < PLATE_START; z += PLATE_GAP) {
    plates.push(makePlate(z, plates.length + 1, { wave: 1, deck }))
  }
  return {
    phase: 'start',
    phaseTime: 0,
    wave: 1,
    squad: { x: MIDDLE_X, target: MIDDLE_X, count: 1 },
    enemies,
    bullets: [],
    plates,
    gate: makeGate(1),
    barrels: makeBarrels(1, deck),
    deck,
    hand: [],
    kills: 0,
    peak: 1,
    shotDebt: 0,
    lossDebt: 0,
    grenadeWait: GRENADE_EVERY,
    platesMade: plates.length,
    nextId: enemies.length,
    events: [],
  }
}

/** Tipp auf ▶, „Weiter“ oder „Nochmal“. */
export function proceed(state: GameState, rng: Rng): GameState {
  if (state.phase === 'start') return { ...state, phase: 'schlacht', phaseTime: 0 }
  if (state.phaseTime < LOCK) return state
  if (state.phase === 'aus') return { ...createGame(rng), phase: 'schlacht' }
  if (state.phase === 'sieg') {
    return { ...state, phase: 'karten', phaseTime: 0, hand: drawCards(rng, state.deck) }
  }
  return state
}

export function chooseCard(state: GameState, index: number, rng: Rng): GameState {
  const card = state.hand[index]
  if (state.phase !== 'karten' || state.phaseTime < LOCK || card === undefined) return state

  const deck = { ...state.deck, [card]: state.deck[card] + 1 }
  const wave = state.wave + 1
  const count = state.squad.count + Math.round(supply(deck) * barrelValue(wave))
  const enemies = createWave(wave, state.nextId, 18, rng)
  // Steht das Tor noch, kommt das neue Fass gleich hinten in die Reihe.
  const last = state.barrels.at(-1)
  const extra: Barrel[] =
    card === 'fassbinder' && state.gate.hp > 0 && last
      ? [{ z: last.z + BARREL_GAP, value: last.value }]
      : []
  return {
    ...state,
    phase: 'schlacht',
    phaseTime: 0,
    wave,
    deck,
    hand: [],
    squad: { ...state.squad, count },
    peak: Math.max(state.peak, count),
    barrels: [...state.barrels, ...extra],
    enemies,
    nextId: state.nextId + enemies.length,
    events: [{ kind: 'welle', x: MIDDLE_X, z: GATE_Z }],
  }
}

export function step(state: GameState, command: Command, rng: Rng): GameState {
  const { dt } = command
  const phaseTime = state.phaseTime + dt
  if (state.phase !== 'schlacht') return { ...state, phaseTime, events: [] }

  const events: GameEvent[] = []
  const squad = moveSquad(state.squad, command)
  const shots = shoot(state, squad, dt, rng)
  if (shots.fresh.length > 0) events.push({ kind: 'schuss', x: squad.x, z: SQUAD_Z })

  let next: GameState = {
    ...state,
    phaseTime,
    squad,
    shotDebt: shots.debt,
    bullets: [...state.bullets, ...shots.fresh],
    enemies: state.enemies.map((enemy) => march(enemy, state, squad, dt)),
    events,
  }
  next = hitThings(next, dt)
  next = collect(next, dt)
  next = clash(next)
  return finish(next, rng)
}

function moveSquad(squad: GameState['squad'], { dt, steer, target }: Command): GameState['squad'] {
  // Tasten schieben das Ziel direkt vor dem Trupp her, ein Tipp setzt es irgendwohin.
  const wanted = steer !== 0 ? squad.x + steer * SQUAD_SPEED * dt : (target ?? squad.target)
  const goal = clamp(wanted, 0.6, WIDTH - 0.6)
  return { ...squad, target: goal, x: approach(squad.x, goal, SQUAD_SPEED * dt) }
}

/** Ab `MAX_SHOTS` fliegen nicht mehr Kugeln, sondern stärkere. Der Schaden bleibt derselbe. */
function shoot(state: GameState, squad: GameState['squad'], dt: number, rng: Rng) {
  const power = firepower(state)
  const rate = Math.min(MAX_SHOTS, power)
  const due = state.shotDebt + rate * dt
  const half = halfWidth(squad.count)
  const fresh: Bullet[] = Array.from({ length: Math.floor(due) }, () => ({
    x: squad.x + (rng() * 2 - 1) * half,
    z: SQUAD_Z + 0.4,
    damage: rate > 0 ? power / rate : 0,
  }))
  return { fresh, debt: due - Math.floor(due) }
}

function march(enemy: Enemy, state: GameState, squad: GameState['squad'], dt: number): Enemy {
  const open = enemy.z < GATE_Z
  const slow = enemy.z < RANGE_Z - 5 ? wirePace(state.deck) : 1
  const pace = waveOf(state.wave).speed * slow * (enemy.kind === 'riese' ? 0.85 : 1)
  if (enemy.kind === 'riese' && enemy.z <= SQUAD_Z + 0.9) {
    return { ...enemy, x: approach(enemy.x, squad.x, HOMING * dt), windup: enemy.windup - dt }
  }
  // Vor dem Tor läuft jeder auf den Trupp zu, behält aber seinen Platz in der Breite.
  const spread = ((enemy.id % ROW) / (ROW - 1)) * 2 - 1
  const x = open
    ? approach(enemy.x, squad.x + spread * halfWidth(squad.count), HOMING * dt)
    : enemy.x
  return { ...enemy, x, z: enemy.z - pace * dt }
}

function hitThings(state: GameState, dt: number): GameState {
  const events = [...state.events]
  const hp = state.enemies.map((enemy) => enemy.hp)
  const plates = state.plates.map((plate) => ({ ...plate }))
  const gate = { ...state.gate }
  const bullets: Bullet[] = []
  const reach = BULLET_SPEED * dt
  // Mit den Wellen etwas zäher: Sonst drehte ein großer Trupp jede Tafel nebenbei.
  const curse = Math.min(3, 0.55 + 0.3 * (state.wave - 1))
  const ram = ramForce(state.deck)

  for (const bullet of state.bullets) {
    const { x, z } = bullet
    let { damage } = bullet
    const end = z + reach

    // Überschüssiger Schaden trifft den Nächsten dahinter, sonst verpuffte die Kraft großer Trupps.
    while (damage > 0) {
      let hit = -1
      let nearest = Number.POSITIVE_INFINITY
      for (let i = 0; i < state.enemies.length; i++) {
        const enemy = state.enemies[i]
        if (!enemy || (hp[i] ?? 0) <= 0 || enemy.z > end || enemy.z < z - 0.3) continue
        const radius = enemy.kind === 'riese' ? 0.75 : 0.24
        if (enemy.z < nearest && Math.abs(enemy.x - x) < radius) {
          nearest = enemy.z
          hit = i
        }
      }
      if (hit < 0) break
      const left = hp[hit] ?? 0
      const force = state.enemies[hit]?.kind === 'riese' ? ram : 1
      hp[hit] = left - damage * force
      damage -= left / force
    }
    if (damage <= 0) continue

    if (x < LEFT_WALL) {
      const cursed = plates.find(
        (plate) => plate.value < plate.cap && plate.z >= z - 0.2 && plate.z <= end,
      )
      if (cursed) {
        cursed.value = Math.min(cursed.cap, cursed.value + damage / curse)
        continue
      }
    }
    if (x > RIGHT_WALL && gate.hp > 0 && z <= GATE_Z && end > GATE_Z) {
      gate.hp = Math.max(0, gate.hp - damage * ram)
      if (gate.hp === 0) events.push({ kind: 'tor', x: RIGHT_X, z: GATE_Z })
      continue
    }
    if (end < RANGE_Z) bullets.push({ x, z: end, damage })
  }

  const grenadeWait = throwGrenade(state, hp, events, dt)
  let kills = state.kills
  const enemies: Enemy[] = []
  state.enemies.forEach((enemy, i) => {
    const left = hp[i] ?? 0
    if (left > 0) {
      enemies.push(left === enemy.hp ? enemy : { ...enemy, hp: left })
      return
    }
    const giant = enemy.kind === 'riese'
    kills += giant ? GIANT_KILLS : 1
    events.push({ kind: giant ? 'riese' : 'gefallen', x: enemy.x, z: enemy.z })
  })
  return { ...state, bullets, enemies, plates, gate, kills, grenadeWait, events }
}

/** Trifft die vorderste Reihe, egal wo der Trupp steht. Zieht von `hp` ab, gibt die Wartezeit zurück. */
function throwGrenade(state: GameState, hp: number[], events: GameEvent[], dt: number): number {
  const force = grenadeForce(state.deck)
  if (force === 0) return state.grenadeWait
  const wait = state.grenadeWait - dt
  if (wait > 0) return wait
  let front: Enemy | null = null
  state.enemies.forEach((enemy, i) => {
    if ((hp[i] ?? 0) > 0 && enemy.z < (front?.z ?? RANGE_Z)) front = enemy
  })
  if (!front) return 0
  // Etwas hinter dem Vordersten, damit nicht die halbe Wirkung ins Leere geht.
  const { x, z } = front as Enemy
  const center = z + GRENADE_RADIUS * 0.6
  const damage = firepower(state) * force
  state.enemies.forEach((enemy, i) => {
    if (Math.hypot(enemy.x - x, enemy.z - center) < GRENADE_RADIUS) hp[i] = (hp[i] ?? 0) - damage
  })
  events.push({ kind: 'granate', x, z: center })
  return GRENADE_EVERY
}

/** Bewegt Tafeln und Fässer und sammelt ein, was den Trupp erreicht. */
function collect(state: GameState, dt: number): GameState {
  const events = [...state.events]
  const { x } = state.squad
  let { count } = state.squad
  let { platesMade, gate } = state

  const plates: Plate[] = []
  for (const plate of state.plates) {
    const z = plate.z - PLATE_SPEED * dt
    if (z > SQUAD_Z) {
      plates.push({ ...plate, z })
    } else if (Math.abs(x - LEFT_X) < REACH) {
      const value = Math.trunc(plate.value)
      count += value
      if (value !== 0) events.push({ kind: value > 0 ? 'plus' : 'minus', x, z: SQUAD_Z, value })
    }
  }
  const last = plates.at(-1)?.z ?? PLATE_START - PLATE_GAP
  if (last <= PLATE_START - PLATE_GAP) {
    platesMade += 1
    plates.push(makePlate(last + PLATE_GAP, platesMade, state))
  }

  let barrels = state.barrels
  if (gate.hp <= 0) {
    const rolling: Barrel[] = []
    for (const barrel of barrels) {
      const z = barrel.z - BARREL_SPEED * dt
      if (z > SQUAD_Z) {
        rolling.push({ ...barrel, z })
      } else if (Math.abs(x - RIGHT_X) < REACH) {
        count += barrel.value
        events.push({ kind: 'fass', x, z: SQUAD_Z, value: barrel.value })
      }
    }
    barrels = rolling
    if (barrels.length === 0) {
      gate = { ...gate, wait: gate.wait + dt }
      if (gate.wait >= GATE_WAIT) {
        gate = makeGate(state.wave)
        barrels = makeBarrels(state.wave, state.deck)
      }
    }
  }

  count = Math.max(0, count)
  return {
    ...state,
    squad: { ...state.squad, count },
    peak: Math.max(state.peak, count),
    plates,
    platesMade,
    barrels,
    gate,
    events,
  }
}

function clash(state: GameState): GameState {
  const events = [...state.events]
  const care = lossRate(state.deck)
  let { lossDebt, kills } = state
  let lost = 0
  const strike = (enemy: Enemy, bite: number) => {
    lossDebt += bite * care
    const fallen = Math.floor(lossDebt)
    lossDebt -= fallen
    lost += fallen
    if (fallen > 0) events.push({ kind: 'schlag', x: enemy.x, z: SQUAD_Z, value: -fallen })
  }

  const enemies: Enemy[] = []
  for (const enemy of state.enemies) {
    if (enemy.kind === 'riese') {
      if (enemy.windup < 0) {
        strike(enemy, enemy.bite)
        enemies.push({ ...enemy, windup: GIANT_PAUSE })
      } else enemies.push(enemy)
    } else if (enemy.z <= SQUAD_Z + 0.4) {
      const flanked = Math.abs(enemy.x - state.squad.x) > FLANK
      strike(enemy, flanked ? enemy.bite * 2 : enemy.bite)
      kills += 1
    } else enemies.push(enemy)
  }
  if (enemies.length === state.enemies.length && lost === 0) return { ...state, enemies }
  const count = Math.max(0, state.squad.count - lost)
  return { ...state, enemies, kills, lossDebt, squad: { ...state.squad, count }, events }
}

function finish(state: GameState, rng: Rng): GameState {
  if (state.squad.count <= 0) {
    const events: GameEvent[] = [...state.events, { kind: 'ende', x: state.squad.x, z: SQUAD_Z }]
    return { ...state, phase: 'aus', phaseTime: 0, bullets: [], events }
  }
  if (state.enemies.length > 0) return state
  const won = state.wave === LAST_WAVE
  return {
    ...state,
    phase: won ? 'sieg' : 'karten',
    phaseTime: 0,
    bullets: [],
    hand: won ? [] : drawCards(rng, state.deck),
    events: [...state.events, { kind: won ? 'sieg' : 'welle', x: MIDDLE_X, z: GATE_Z }],
  }
}
