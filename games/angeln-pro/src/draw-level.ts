import type { Point } from '@walker/core'
import { drawAngler, type Pose } from './angler'
import { type Bergsee, powerOf, RISE_SHOWN, yOfPower } from './bergsee'
import { floatDepth } from './bite'
import { type Drill, swell } from './drill'
import { drawFish, mouthOf } from './fish'
import { type Frame, toScene } from './layout'
import { FLIGHT_SECONDS, type LevelId, type LevelState, SCOOP_SECONDS } from './level'
import { type Ctx, drawLayer, ellipse, glow, rings, shape, smooth, vertical } from './paint'
import { lighthouse } from './scene-hafen'
import { WAVES } from './scene-sturm'
import { bankAt } from './scene-wildbach'
import { bubbling, reedEdge, type Schilfsee } from './schilfsee'
import type { Species } from './species'
import type { Stage } from './stage'
import type { Spot } from './water'
import { CAST_LINE, current, halfWidth, MAX_MENDS, place, type Wildbach } from './wildbach'

export type View = { c: Ctx; frame: Frame; stage: Stage; id: LevelId; clock: number }

/** Sichtbare Größe im Wasser, unabhängig vom genauen Gewicht. */
const LENGTHS: Record<Species, number> = {
  forelle: 74,
  aesche: 62,
  hecht: 118,
  zander: 96,
  marlin: 190,
  stiefel: 58,
}

/** Fische unter Wasser sind nur Schatten. */
const SHADOW = '#0a1a22'

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Hintergrund samt allem, was sich auch ohne Angler bewegt. */
export function drawBackdrop(view: View): void {
  const { c, stage, id, clock } = view
  drawLayer(c, stage.back)
  if (id === 'sturm') {
    flash(view)
    drawWaves(view, 0, 3, idleSwell(clock))
    drawWaves(view, 3, WAVES.length, idleSwell(clock))
    rain(view)
    return
  }
  if (id === 'hafen') beam(view)
  if (id === 'wildbach') stream(view)
  else sparkle(view)
  if (stage.mist) drawMist(view)
}

const idleSwell = (clock: number) => Math.sin((clock / 5) * Math.PI * 2) * 0.6

export function drawLevel(view: View, level: LevelState): void {
  const { c, id, stage, clock, frame } = view
  const { phase, water } = level
  const drill = phase.name === 'drill' ? phase.drill : null
  const sea = drill ? swell(drill) : idleSwell(clock)

  if (id === 'sturm') {
    drawLayer(c, stage.back)
    flash(view)
    drawWaves(view, 0, 3, sea)
  } else drawBackdrop(view)

  if (water.id === 'bergsee') drawRisers(view, water.state)
  if (water.id === 'wildbach') drawStream(view, water.state, phase.name === 'zielen')
  if (water.id === 'schilfsee' && !drill) drawBubbles(view, water.state)

  const line = lineEnd(view, level, sea)
  if (drill && phase.name === 'drill') {
    drawFighter(view, drill, phase.hooked.fish.species, line)
    if (id === 'sturm') drawWaves(view, 3, 4, sea)
  } else if (id === 'sturm') drawWaves(view, 3, 4, sea)

  const stand = standAt(frame, id, sea, clock)
  if (id === 'schilfsee' || id === 'sturm') drawBoat(view, stand, sea, false)
  else if (stage.front) drawLayer(c, stage.front)

  const tip = drawAngler(c, id, stand, SCALES[id], poseOf(view, level, line))
  if (id === 'schilfsee' || id === 'sturm') drawBoat(view, stand, sea, true)
  if (id === 'wildbach') wade(view, stand)
  if (id === 'schilfsee' && stage.front) swayFront(view)
  if (id === 'sturm') {
    drawWaves(view, 4, WAVES.length, sea)
    rain(view)
  }

  drawLine(view, level, tip, line)
  if (phase.name === 'kescher') {
    const { species } = phase.hooked.fish
    drawLift(view, species, line, stand, phase.time / SCOOP_SECONDS)
  }
}

const SCALES: Record<LevelId, number> = {
  bergsee: 1.12,
  wildbach: 0.96,
  schilfsee: 1.1,
  hafen: 1,
  sturm: 0.66,
}

function standAt(f: Frame, id: LevelId, sea: number, clock: number): Point {
  const x = f.cx - 100
  switch (id) {
    case 'bergsee':
      return { x, y: f.H - 78 }
    case 'wildbach':
      return { x: f.cx - f.half * 0.715, y: f.H - 30 }
    case 'schilfsee':
      return { x, y: f.H - 66 + Math.sin(clock * 1.1) * 2 }
    case 'hafen':
      return { x: x + 8, y: f.H - 131 }
    case 'sturm':
      return { x: x + 26, y: f.hz + (f.H - f.hz) * 0.46 - sea * 15 }
  }
}

/** Wohin die Schnur zeigt: Köder, Schwimmer oder das Maul des Fischs. */
function lineEnd(view: View, level: LevelState, sea: number): Point | null {
  const { frame } = view
  const { phase, water } = level
  switch (phase.name) {
    case 'zielen':
      return null
    case 'flug':
      return toScene(frame, phase.to)
    case 'wasser': {
      if (water.id === 'wildbach') {
        return water.state.float && toScene(frame, place(water.state.float))
      }
      return water.state.lure && toScene(frame, water.state.lure)
    }
    case 'biss':
    case 'kescher':
      return toScene(frame, phase.hooked.at)
    case 'drill':
      return fighterAt(view, phase.drill, phase.hooked.at, sea)
    case 'pech':
    case 'fang':
      return null
  }
}

function fighterAt({ frame, id }: View, drill: Drill, from: Spot, sea: number): Point {
  const far = Math.min(1.25, drill.distance / drill.tuning.start)
  if (id === 'sturm') {
    const at = toScene(frame, { x: 0.12 + drill.side * 0.28 + far * 0.18, y: 0 })
    return { x: at.x, y: frame.hz + mix(130, 62, Math.min(1, far)) - sea * 9 }
  }
  const y = mix(0.72, from.y, far)
  const x = drill.tuning.reeds
    ? mix(-0.12, reedEdge(y) + 0.04, drill.reeds)
    : mix(0.02, from.x, Math.min(1, far)) + drill.side * 0.22
  return toScene(frame, { x, y: Math.max(0.05, y) })
}

function poseOf({ clock, id, frame }: View, level: LevelState, line: Point | null): Pose {
  const { phase, water } = level
  const breath = Math.sin(clock * 1.7) * 0.7
  const still = { x: frame.W * 2, y: frame.H * 3 }
  const base: Pose = { lean: 0.02, rod: -1.02, bend: 0.07, pull: line ?? still, reel: 0, breath }
  switch (phase.name) {
    case 'zielen': {
      if (water.id === 'bergsee' && water.state.aim !== null) {
        // Mit der Kraft geht die Rute nach hinten.
        const power = powerOf(water.state)
        return { ...base, rod: -1.1 - power * 1.1, lean: -0.05 - power * 0.1, bend: 0.12 }
      }
      return { ...base, rod: -1.08 + Math.sin(clock * 0.8) * 0.02 }
    }
    case 'flug': {
      const t = phase.time / FLIGHT_SECONDS
      const back = smooth(0, 0.22, t)
      const whip = smooth(0.22, 0.42, t)
      const rod = mix(mix(-1.2, -2.25, back), -0.55, whip) - smooth(0.6, 1, t) * 0.4
      return {
        ...base,
        rod,
        lean: mix(-0.16 * back, 0.12, whip),
        bend: 0.32 * Math.sin(Math.PI * smooth(0.12, 0.6, t)),
      }
    }
    case 'wasser':
      return { ...base, rod: -1.22, lean: 0.03 }
    case 'biss':
      return {
        ...base,
        rod: -1.22 + floatDepth(phase.bite) * 0.12,
        bend: 0.08 + floatDepth(phase.bite) * 0.16,
        lean: 0.06,
      }
    case 'drill': {
      const { drill } = phase
      const load = Math.min(1.1, drill.tension)
      const shake = drill.running ? Math.sin(clock * 31) * 0.012 : 0
      const lean = -0.06 - load * 0.17 + (id === 'sturm' ? swell(drill) * 0.05 : 0)
      return { ...base, rod: -1.32 + shake, lean, bend: 0.2 + load * 0.75, reel: drill.cranks / 2 }
    }
    case 'kescher':
      return { ...base, rod: -1.3, lean: -0.05, bend: 0.4 * (1 - phase.time / SCOOP_SECONDS) + 0.1 }
    case 'pech':
      // Kopf hängen lassen.
      return { ...base, rod: -0.62, lean: 0.1 * Math.min(1, phase.time * 3), bend: 0.02 }
    case 'fang':
      return base
  }
}

function cord(c: Ctx, from: Point, to: Point, sag: number, alpha = 0.75): void {
  c.strokeStyle = `rgba(255,255,255,${alpha})`
  c.lineWidth = 0.9
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + sag, to.x, to.y)
  c.stroke()
}

function drawLine(view: View, level: LevelState, tip: Point, line: Point | null): void {
  const { c, id, clock } = view
  const { phase } = level
  if (phase.name === 'flug' && line) {
    const t = smooth(0.4, 1, phase.time / FLIGHT_SECONDS)
    if (t <= 0) {
      cord(c, tip, { x: tip.x - 12, y: tip.y + 26 }, 4, 0.5)
      return
    }
    const at = {
      x: mix(tip.x, line.x, t),
      y: mix(tip.y, line.y, t) - Math.sin(Math.PI * t) * 60 * (1 - t * 0.3),
    }
    cord(c, tip, at, 26 * t, 0.7)
    c.fillStyle = '#ff5436'
    ellipse(c, at.x, at.y, 3, 3)
    c.fill()
    return
  }
  if (!line) {
    cord(
      c,
      tip,
      { x: tip.x + Math.sin(clock) * 3, y: tip.y + 44 },
      0,
      phase.name === 'pech' ? 0.25 : 0.55,
    )
    if (phase.name !== 'pech') {
      c.fillStyle = '#ff5436'
      ellipse(c, tip.x + Math.sin(clock) * 3, tip.y + 46, 2.6, 3.6)
      c.fill()
    }
    return
  }
  if (phase.name === 'wasser' || phase.name === 'biss') {
    const depth = phase.name === 'biss' ? floatDepth(phase.bite) : 0
    const bob = Math.sin(clock * 2.4) * 0.8
    cord(c, tip, { x: line.x, y: line.y - 12 + depth * 10 }, 22 * (1 - depth))
    drawFloat(view, { x: line.x, y: line.y + bob }, depth)
    if (phase.name === 'biss' && phase.bite.time >= phase.bite.at) {
      const t = (phase.bite.time - phase.bite.at) * 2.2
      rings(c, line, [14 + t * 26, 26 + t * 34], '255,255,255', Math.max(0, 1.2 - t * 0.6))
    }
    return
  }
  if (phase.name === 'drill') {
    const jump = jumpOf(phase.drill, id)
    const mouth = jump === null ? line : jumpMouth(phase.hooked.fish.species, line, jump)
    cord(c, tip, mouth, 14 * Math.max(0, 0.4 - phase.drill.tension), 0.95)
  }
}

function drawFloat({ c, id }: View, at: Point, depth: number): void {
  const s = 1.1
  if (id === 'hafen') glow(c, at.x, at.y - 9, 34 * (1 - depth * 0.7), '120,255,170', 0.8)
  rings(c, at, [9, 18], '255,255,255', 0.7)
  const show = 16 * (1 - depth) * s
  if (show < 1) return
  c.save()
  c.beginPath()
  c.rect(at.x - 10, at.y - 40, 20, 40)
  c.clip()
  const top = at.y - show
  c.fillStyle = '#f4efe4'
  c.fillRect(at.x - 1.8, top + 8, 3.6, 12)
  c.fillStyle = id === 'hafen' ? '#8dffb0' : '#ff5436'
  c.beginPath()
  c.roundRect(at.x - 2.6, top, 5.2, 10, 2.4)
  c.fill()
  c.restore()
}

/* Fisch am Haken */

const JUMP_SECONDS = 1.15

/** Zu Beginn mancher Fluchten springt er: 0 bis 1, sonst `null`. */
function jumpOf(drill: Drill, id: LevelId): number | null {
  if (id === 'hafen' || !drill.running || drill.since > JUMP_SECONDS || drill.time < 0.4)
    return null
  return drill.since / JUMP_SECONDS
}

function jumpPose(
  line: Point,
  t: number,
  species: Species,
): { x: number; y: number; angle: number } {
  const height = species === 'marlin' ? 104 : species === 'hecht' ? 62 : 44
  return {
    x: line.x + (t - 0.5) * 40,
    y: line.y - Math.sin(Math.PI * t) * height,
    angle: mix(-1.15, 0.95, t),
  }
}

function jumpMouth(species: Species, line: Point, t: number): Point {
  const pose = jumpPose(line, t, species)
  const mouth = mouthOf(species, LENGTHS[species])
  const cos = Math.cos(pose.angle)
  const sin = Math.sin(pose.angle)
  return { x: pose.x + mouth.x * cos - mouth.y * sin, y: pose.y + mouth.x * sin + mouth.y * cos }
}

const FOAM: Record<LevelId, string> = {
  bergsee: '255,244,226',
  wildbach: '255,250,235',
  schilfsee: '255,222,178',
  hafen: '205,225,250',
  sturm: '242,248,244',
}

function drawFighter(view: View, drill: Drill, species: Species, line: Point | null): void {
  if (!line) return
  const { c, id, clock } = view
  const foam = FOAM[id]
  const jump = jumpOf(drill, id)
  const size = LENGTHS[species]
  if (jump !== null) {
    splash(c, { x: line.x - 20, y: line.y }, jump, size, foam)
    if (jump > 0.8) splash(c, { x: line.x + 22, y: line.y }, (jump - 0.8) * 2, size, foam)
    const pose = jumpPose(line, jump, species)
    c.save()
    // Unter der Wasserlinie ist nichts zu sehen.
    c.beginPath()
    c.rect(line.x - 300, line.y - 500, 600, 500 + size * 0.05)
    c.clip()
    c.translate(pose.x, pose.y)
    c.rotate(pose.angle)
    drawFish(c, species, size)
    c.restore()
    return
  }
  const speed = drill.running ? 1 : 0.35
  c.save()
  c.globalAlpha = 0.34
  c.translate(line.x, line.y + size * 0.1)
  c.scale(Math.cos(clock * 0.9) > 0 ? 1 : -1, 0.55)
  c.rotate(Math.sin(clock * (3 + speed * 7)) * 0.08)
  drawFish(c, species, size * 0.8, SHADOW)
  c.restore()
  const pulse = (clock * (0.6 + speed)) % 1
  rings(
    c,
    line,
    [size * 0.12 + pulse * size * 0.35, size * 0.12 + ((pulse + 0.5) % 1) * size * 0.35],
    foam,
    0.5 + speed * 0.5,
  )
  if (drill.running) splash(c, line, (clock * 2.4) % 1, size * 0.35, foam)
}

/** Tropfen auf festen Bahnen: gleiche Stelle, gleiches Bild. */
function splash(c: Ctx, at: Point, t: number, size: number, rgb: string): void {
  c.save()
  c.fillStyle = `rgb(${rgb})`
  const count = 14 + Math.floor(size / 3)
  for (let i = 0; i < count; i += 1) {
    const u = ((i * 0.618) % 1) * 2 - 1
    const v = 0.4 + ((i * 0.377) % 1) * 0.6
    const x = at.x + u * size * 0.45 * (0.3 + t)
    const y =
      at.y - (Math.sin(Math.min(1, t) * Math.PI) * v * (1 - Math.abs(u) * 0.55) * size) / 1.7
    c.globalAlpha = Math.max(0, 0.9 - t * 0.7)
    const r = 0.7 + ((i * 0.713) % 1) * (0.8 + size * 0.014)
    ellipse(c, x, y, r, r * 1.25)
    c.fill()
  }
  c.restore()
}

function drawLift(view: View, species: Species, from: Point | null, stand: Point, t: number): void {
  if (!from) return
  const { c, id } = view
  const goal = { x: stand.x + 118, y: stand.y - 128 * SCALES[id] }
  const k = smooth(0, 0.85, t)
  const x = mix(from.x, goal.x, k)
  const y = mix(from.y, goal.y, k) - Math.sin(Math.PI * k) * 46
  if (t < 0.5) splash(c, from, t * 2, LENGTHS[species], FOAM[id])
  c.save()
  c.translate(x, y)
  c.rotate(-0.9 * (1 - k) + Math.sin(t * 24) * 0.1)
  drawFish(c, species, LENGTHS[species] * mix(0.8, 1.15, k))
  c.restore()
}

/* Bergsee */

function drawRisers(view: View, state: Bergsee): void {
  const { c, frame } = view
  for (const [i, r] of state.risers.entries()) {
    const at = toScene(frame, r.at)
    const size = 8 + r.fish.weight * 9
    const hunting = i === state.taker && state.lure !== null
    if (!hunting && r.clock > RISE_SHOWN) continue
    const alpha = hunting ? 1 : Math.sin((r.clock / RISE_SHOWN) * Math.PI)
    const grow = (r.clock % 1.2) / 1.2
    rings(c, at, [size * (0.5 + grow * 0.7), size * (0.2 + grow * 0.5)], '255,255,255', alpha * 1.1)
    // Der Rücken bricht kurz durch die Oberfläche.
    c.save()
    c.globalAlpha = alpha * 0.8
    c.fillStyle = '#16232c'
    c.beginPath()
    c.moveTo(at.x - size * 0.42, at.y + 1)
    c.quadraticCurveTo(at.x - size * 0.05, at.y - size * 0.34, at.x + size * 0.36, at.y + 1)
    c.fill()
    c.restore()
  }
  if (state.aim === null || state.lure) return
  // Die Linie zeigt nur die Richtung; den Wind muss man selbst einrechnen.
  const from = toScene(frame, { x: state.aim, y: yOfPower(0) })
  const to = toScene(frame, { x: state.aim, y: yOfPower(1) })
  const now = toScene(frame, { x: state.aim, y: yOfPower(powerOf(state)) })
  c.save()
  c.strokeStyle = 'rgba(255,255,255,0.65)'
  c.lineWidth = 1.4
  c.setLineDash([3, 6])
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.lineTo(to.x, to.y)
  c.stroke()
  c.restore()
  rings(c, now, [11], '255,220,150', 1.5)
  c.fillStyle = '#ffdc96'
  ellipse(c, now.x, now.y, 3.4, 2)
  c.fill()
}

/* Wildbach */

/** Strömungsstreifen folgen derselben Strömung wie der Köder, sind also lesbar. */
function stream(view: View, phase = 1.2): void {
  const { c, frame, clock } = view
  c.save()
  c.lineCap = 'round'
  for (let i = 0; i < 110; i += 1) {
    const lane = ((i * 0.618) % 1) * 1.9 - 0.95
    const t = (clock * 0.2 + ((i * 0.377) % 1)) % 1
    const y = t ** 1.5
    const flow = current(phase, lane, y)
    const from = toScene(frame, { x: lane * halfWidth(y), y })
    const next = Math.min(1.15, y + 0.012 + y * 0.035)
    const to = toScene(frame, { x: (lane + flow * 0.16) * halfWidth(next), y: next })
    c.globalAlpha = 0.34 * Math.sin(Math.PI * t)
    c.strokeStyle = i % 3 ? '#fff4d6' : '#9cc9c2'
    c.lineWidth = 0.6 + y * 1.7
    c.beginPath()
    c.moveTo(from.x, from.y)
    c.lineTo(to.x, to.y)
    c.stroke()
  }
  c.restore()
}

function path(view: View, trail: readonly Spot[], color: string, dash: number[]): void {
  const { c, frame } = view
  if (trail.length < 2) return
  c.save()
  c.strokeStyle = color
  c.lineWidth = 1.8
  c.setLineDash(dash)
  c.beginPath()
  for (let i = 0; i < trail.length; i += 5) {
    const spot = trail[i]
    if (!spot) continue
    const at = toScene(frame, spot)
    c.lineTo(at.x, at.y)
  }
  c.stroke()
  c.restore()
}

function drawStream(view: View, state: Wildbach, aiming: boolean): void {
  const { c, frame, clock } = view
  for (const [i, f] of state.fish.entries()) {
    const at = toScene(frame, place(f))
    const size = (44 + f.fish.weight * 18) * (0.6 + f.y * 0.55)
    c.save()
    c.globalAlpha = 0.5
    c.translate(at.x + Math.sin(clock * 0.9 + i) * 2, at.y)
    // Steht gegen die Strömung, von oben gesehen schmal.
    c.rotate(-Math.PI / 2 + Math.sin(clock * 3.2 + i * 2) * 0.09)
    c.scale(1, 0.62)
    drawFish(c, 'aesche', size, SHADOW)
    c.restore()
    if ((clock + i * 1.3) % 4 < 1)
      rings(c, at, [6 + ((clock + i * 1.3) % 4) * 14], '255,250,230', 0.8)
  }
  path(view, state.last, 'rgba(255,240,200,0.45)', [2, 7])
  path(view, state.trail, 'rgba(255,255,255,0.75)', [4, 6])
  if (!aiming) return
  const y = CAST_LINE + 0.02
  const from = toScene(frame, { x: -halfWidth(y) * 0.94, y })
  const to = toScene(frame, { x: halfWidth(y) * 0.94, y })
  const alarm = Math.min(1, state.tooLow * 1.4)
  c.save()
  c.strokeStyle =
    alarm > 0 ? `rgba(255,${190 - alarm * 90},${120 - alarm * 60},0.95)` : 'rgba(255,255,255,0.75)'
  c.lineWidth = 1.6 + alarm * 2
  c.setLineDash([7, 6])
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.lineTo(to.x, to.y)
  c.stroke()
  c.restore()
  c.fillStyle = `rgba(255,240,200,${0.1 + Math.sin(clock * 2.5) * 0.04})`
  const top = toScene(frame, { x: 0, y: 0.01 }).y
  const wide = bankAt(frame, frame.hz)
  c.beginPath()
  c.moveTo(frame.cx - wide, top)
  c.lineTo(frame.cx + wide, top)
  c.lineTo(to.x, to.y)
  c.lineTo(from.x, from.y)
  c.fill()
}

export function mendsLeft(state: Wildbach): number {
  return Math.max(0, MAX_MENDS - state.mends)
}

function wade({ c, frame, clock }: View, stand: Point): void {
  const g = vertical(
    c,
    stand.y - 26,
    frame.H,
    [0, 'rgba(8,28,30,0)'],
    [0.4, 'rgba(8,28,30,0.8)'],
    [1, 'rgba(6,20,22,0.97)'],
  )
  c.fillStyle = g
  c.fillRect(0, stand.y - 26, frame.W, frame.H - stand.y + 26)
  const pulse = (clock * 0.4) % 1
  rings(
    c,
    { x: stand.x, y: stand.y - 12 },
    [36 + pulse * 18, 48 + pulse * 26],
    '255,250,230',
    0.7 * (1 - pulse),
  )
}

/* Schilfsee */

function drawBubbles(view: View, state: Schilfsee): void {
  if (state.lure) return
  const { c, frame } = view
  const { index, progress } = bubbling(state)
  const lurker = state.lurkers[index]
  if (!lurker) return
  const at = toScene(frame, lurker.at)
  const size = 1.4 + lurker.fish.weight * 0.42
  const count = 4 + Math.floor(lurker.fish.weight * 0.7)
  const fade = Math.sin(Math.PI * progress)
  rings(c, at, [size * 3.2 * (0.6 + progress)], '255,225,180', fade)
  c.save()
  for (let i = 0; i < count; i += 1) {
    const t = (progress * 1.6 + i * 0.37) % 1
    const x = at.x + (((i * 0.618) % 1) - 0.5) * size * 5
    const r = size * (0.5 + ((i * 0.41) % 1) * 0.7) * t
    c.globalAlpha = fade * (1 - t * 0.4)
    c.fillStyle = 'rgba(255,226,180,0.3)'
    c.strokeStyle = 'rgba(255,238,210,0.95)'
    c.lineWidth = 1
    ellipse(c, x, at.y - t * 5, r, r * 0.85)
    c.fill()
    c.stroke()
  }
  c.restore()
}

function swayFront({ c, stage, frame, clock }: View): void {
  if (!stage.front) return
  c.save()
  // Um den unteren Bildrand scheren: Halme wiegen sich, die Wurzeln bleiben.
  c.transform(1, 0, Math.sin(clock * 0.9) * 0.028, 1, -Math.sin(clock * 0.9) * 0.028 * frame.H, 0)
  drawLayer(c, stage.front)
  c.restore()
}

/* Boote: hintere Bordwand vor, vordere nach dem Angler. */

function drawBoat({ c, id }: View, stand: Point, sea: number, front: boolean): void {
  c.save()
  if (id === 'schilfsee') {
    c.translate(stand.x, stand.y)
    const inside = shape((p) => {
      p.moveTo(-150, -44)
      p.quadraticCurveTo(10, -26, 168, -62)
      p.quadraticCurveTo(140, 0, 90, 20)
      p.lineTo(-150, 20)
      p.closePath()
    })
    const hull = shape((p) => {
      p.moveTo(-150, -38)
      p.quadraticCurveTo(10, -16, 168, -62)
      p.quadraticCurveTo(150, 22, 92, 40)
      p.lineTo(-150, 46)
      p.closePath()
    })
    if (!front) {
      c.fillStyle = vertical(c, -50, 20, [0, '#2a1820'], [1, '#120a10'])
      c.fill(inside)
    } else {
      c.fillStyle = vertical(c, -56, 46, [0, '#6b3f34'], [0.4, '#3a2026'], [1, '#120a12'])
      c.fill(hull)
      c.save()
      c.clip(hull)
      c.strokeStyle = 'rgba(0,0,0,0.35)'
      c.lineWidth = 1.4
      for (const dy of [16, 32, 48]) {
        c.beginPath()
        c.moveTo(-150, -38 + dy)
        c.quadraticCurveTo(10, -16 + dy, 168, -62 + dy)
        c.stroke()
      }
      c.restore()
      c.strokeStyle = '#ffb56b'
      c.lineWidth = 1.8
      c.beginPath()
      c.moveTo(-150, -38)
      c.quadraticCurveTo(10, -16, 168, -62)
      c.stroke()
      c.fillStyle = 'rgba(12,7,20,0.75)'
      ellipse(c, -10, 44, 160, 9)
      c.fill()
    }
    c.restore()
    return
  }
  c.translate(stand.x - 42, stand.y + 16)
  c.rotate(-0.09 + sea * 0.05)
  if (!front) {
    c.fillStyle = vertical(c, -100, 0, [0, '#e8e2d2'], [1, '#7f8a88'])
    c.fillRect(-70, -84, 66, 66)
    c.fillStyle = '#ffd99a'
    c.fillRect(-60, -72, 21, 20)
    c.fillRect(-32, -72, 20, 20)
    c.fillStyle = '#8c2f27'
    c.fillRect(-76, -93, 78, 10)
    c.fillStyle = '#2a343a'
    c.fillRect(-42, -152, 4, 60)
    c.strokeStyle = '#2a343a'
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(-40, -150)
    c.lineTo(108, -32)
    c.stroke()
    glow(c, -40, -62, 70, '255,205,130', 0.6)
    glow(c, -40, -154, 26, '255,90,70', 1)
  } else {
    c.fillStyle = vertical(
      c,
      -40,
      60,
      [0, '#a83c31'],
      [0.42, '#6a2620'],
      [0.44, '#16232a'],
      [1, '#070c10'],
    )
    c.fill(
      shape((p) => {
        p.moveTo(-120, -24)
        p.quadraticCurveTo(20, -14, 138, -48)
        p.quadraticCurveTo(112, 14, 76, 52)
        p.lineTo(-120, 64)
        p.closePath()
      }),
    )
    c.strokeStyle = '#e9efe8'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(-120, -24)
    c.quadraticCurveTo(20, -14, 138, -48)
    c.stroke()
  }
  c.restore()
}

/* Luft, Licht, Wasser */

function drawMist({ c, stage, frame, clock }: View): void {
  if (!stage.mist) return
  // Abwechselnd gespiegelt aneinandergesetzt, so zieht der Nebel ohne sichtbare Kante durch.
  const { W } = frame
  const shift = (clock * 5) % (W * 2)
  for (const k of [-2, -1, 0]) {
    c.save()
    c.translate(shift + k * W + (k % 2 ? W : 0), 0)
    if (k % 2) c.scale(-1, 1)
    drawLayer(c, stage.mist)
    c.restore()
  }
}

const GLINTS: Partial<Record<LevelId, readonly [rgb: string, dx: number]>> = {
  bergsee: ['255,232,196', 87],
  schilfsee: ['255,220,150', -75],
  hafen: ['205,222,245', 63],
}

/** Einzelne Glanzlichter blinken auf dem gemalten Wasser. */
function sparkle({ c, frame, id, clock }: View): void {
  const glint = GLINTS[id]
  if (!glint) return
  c.save()
  c.fillStyle = `rgb(${glint[0]})`
  for (let i = 0; i < 70; i += 1) {
    const t = ((i * 0.618) % 1) ** 1.5
    const blink = Math.sin(clock * (1 + ((i * 0.27) % 1)) + i * 2.1)
    if (blink < 0.2) continue
    const u = ((i * 0.377) % 1) - 0.5
    const x = frame.cx + glint[1] + u * (40 + t * 330) + Math.sin(clock * 0.7 + i) * 3
    c.globalAlpha = (blink - 0.2) * 0.5
    ellipse(c, x, frame.hz + 6 + t * (frame.H - frame.hz) * 0.85, 3 + t * 17, 0.4 + t * 0.9)
    c.fill()
  }
  c.restore()
}

function beam({ c, frame, clock }: View): void {
  const { x, y } = lighthouse(frame)
  const turn = clock * 0.55
  c.save()
  c.globalCompositeOperation = 'screen'
  for (const half of [0, Math.PI]) {
    // Der Strahl kreist: Von der Seite gesehen wird er länger und kürzer.
    const reach = Math.cos(turn + half) * 420
    const strength = 0.2 + Math.abs(Math.cos(turn)) * 0.36
    const g = c.createLinearGradient(x, 0, x + reach, 0)
    g.addColorStop(0, `rgba(255,236,180,${strength})`)
    g.addColorStop(1, 'rgba(255,236,180,0)')
    c.fillStyle = g
    const open = 9 + 26 * Math.abs(Math.cos(turn))
    c.beginPath()
    c.moveTo(x, y - 2)
    c.lineTo(x + reach, y - open)
    c.lineTo(x + reach, y + open)
    c.lineTo(x, y + 2)
    c.fill()
  }
  c.restore()
  glow(c, x, y, 40 + 26 * Math.max(0, Math.sin(turn)) ** 8, '255,232,170', 1)
}

function drawWaves({ c, stage, clock }: View, from: number, to: number, sea: number): void {
  for (let i = from; i < to; i += 1) {
    const layer = stage.waves[i]
    if (!layer) continue
    const depth = (i + 1) / WAVES.length
    const dx = Math.sin(clock * 0.45 + i * 1.7) * (18 + depth * 50)
    drawLayer(c, layer, dx, -sea * 22 * depth * (i % 2 ? 1 : 0.7) + Math.sin(clock * 1.2 + i) * 3)
  }
}

function rain({ c, frame, clock }: View): void {
  c.save()
  c.strokeStyle = '#dfeaf0'
  for (const [alpha, width, length, speed, count] of [
    [0.16, 0.7, 18, 620, 70],
    [0.26, 1.1, 32, 900, 40],
  ] as const) {
    c.globalAlpha = alpha
    c.lineWidth = width
    c.beginPath()
    for (let i = 0; i < (count * frame.W) / 390; i += 1) {
      const y = ((((i * 0.377) % 1) * frame.H + clock * speed) % (frame.H + 60)) - 30
      const x = ((((i * 0.618) % 1) * (frame.W + 200) - y * 0.3) % (frame.W + 60)) + 40
      c.moveTo(x, y)
      c.lineTo(x - length * 0.32, y + length)
    }
    c.stroke()
  }
  c.restore()
}

/** Alle paar Sekunden ein Blitz. Weich ein- und ausgeblendet, kein Stroboskop. */
function flash({ c, frame, clock }: View): void {
  const cycle = 8.5
  const n = Math.floor(clock / cycle)
  const t = clock % cycle
  if (t > 0.9) return
  const alpha = smooth(0, 0.12, t) * (1 - smooth(0.25, 0.9, t))
  const x = frame.cx + (((n * 0.618) % 1) - 0.65) * 260
  c.save()
  glow(c, x, frame.hz * 0.45, 260, '190,210,240', alpha * 0.7)
  c.globalAlpha = alpha
  c.lineJoin = 'round'
  for (const [width, color] of [
    [6, 'rgba(170,205,255,0.35)'],
    [2, '#f6faff'],
  ] as const) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    let at = x
    let y = frame.hz * 0.2
    c.moveTo(at, y)
    for (let i = 0; y < frame.hz * 0.93; i += 1) {
      at += (((n * 13 + i * 7) % 11) / 10 - 0.5) * 30
      y += 13 + ((n * 5 + i * 3) % 9)
      c.lineTo(at, y)
    }
    c.stroke()
  }
  c.restore()
}
