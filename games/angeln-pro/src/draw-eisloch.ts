import type { Point } from '@walker/core'
import { drawAngler } from './angler'
import { floatDepth } from './bite'
import { drawHeader, pill } from './draw-hud'
import {
  cord,
  drawFloat,
  LENGTHS,
  mix,
  type RoundArt,
  scatter,
  splash,
  type View,
} from './draw-tools'
import {
  BREAK_SECONDS,
  DRILL_SECONDS,
  type Eisloch,
  HOLES,
  LIFT_SECONDS,
  METERS,
  SPACING_METERS,
  WANTED,
} from './eisloch'
import { drawFish } from './fish'
import { text } from './hud'
import { type Frame, toScene } from './layout'
import { drawLayer, ellipse, glow, rings, smooth, vertical } from './paint'
import type { Spot } from './water'

/** Halbachsen eines Kreises von `meters` auf dem Eis. */
function onIce(frame: Frame, meters: number): { rx: number; ry: number } {
  const from = toScene(frame, { x: 0, y: 0 })
  const to = toScene(frame, { x: meters / METERS.x, y: meters / METERS.y })
  return { rx: to.x - from.x, ry: to.y - from.y }
}

function idle({ c, stage, frame, clock }: View): void {
  drawLayer(c, stage.back)
  if (stage.mist) {
    c.save()
    c.globalCompositeOperation = 'screen'
    c.globalAlpha = 0.72 + 0.28 * Math.sin(clock * 0.5)
    drawLayer(c, stage.mist, Math.sin(clock * 0.11) * 14 - 20)
    c.restore()
  }
  c.save()
  c.fillStyle = '#f2fbff'
  for (let i = 0; i < 70; i += 1) {
    const near = 0.4 + scatter(i, 0.377)
    const y = (scatter(i, 0.733) * frame.H + clock * 26 * near) % frame.H
    const x = (scatter(i) * frame.W + Math.sin(clock * 0.6 + i) * 16 * near + frame.W) % frame.W
    c.globalAlpha = 0.25 + near * 0.4
    ellipse(c, x, y, near * 1.5, near * 1.5)
    c.fill()
  }
  c.restore()
}

function drawHole(view: View, at: Spot, size: number): void {
  const { c, frame } = view
  const p = toScene(frame, at)
  c.fillStyle = 'rgba(240,252,255,0.9)'
  ellipse(c, p.x, p.y + 1, 15 * size, 7.4 * size)
  c.fill()
  c.fillStyle = vertical(c, p.y - 6, p.y + 6, [0, '#020a14'], [1, '#12405a'])
  ellipse(c, p.x, p.y, 11 * size, 5 * size)
  c.fill()
}

/** Rissiger Rand: Hier trägt das Eis kein zweites Loch. */
function drawDanger({ c, frame }: View, at: Spot, seed: number): void {
  const p = toScene(frame, at)
  const { rx, ry } = onIce(frame, SPACING_METERS)
  c.save()
  c.fillStyle = 'rgba(8,36,56,0.2)'
  ellipse(c, p.x, p.y, rx, ry)
  c.fill()
  c.strokeStyle = 'rgba(236,252,255,0.75)'
  c.lineWidth = 1
  c.beginPath()
  for (let i = 0; i < 11; i += 1) {
    const a = (i / 11) * Math.PI * 2 + scatter(seed + i, 0.377) * 0.5
    const reach = 0.72 + scatter(i * 3 + seed) * 0.28
    const kink = a + (scatter(i + seed, 0.733) - 0.5) * 0.5
    c.moveTo(p.x + Math.cos(a) * rx * 0.3, p.y + Math.sin(a) * ry * 0.3)
    c.lineTo(p.x + Math.cos(kink) * rx * 0.62, p.y + Math.sin(kink) * ry * 0.62)
    c.lineTo(p.x + Math.cos(a) * rx * reach, p.y + Math.sin(a) * ry * reach)
  }
  c.stroke()
  c.restore()
}

const PING_SECONDS = 2.6

function scene(view: View, state: Eisloch): void {
  const { c, frame, clock, stage } = view
  const { step, holes } = state
  for (const [i, hole] of holes.entries()) drawDanger(view, hole.at, i * 7)
  // Das Lot zeigt kurz, wie weit die Messung reicht. Merken muss man es sich selbst.
  const last = holes.at(-1)
  const hidden = toScene(frame, state.target.at)
  const reveal = step.name === 'ende' && step.reveal
  if (reveal) drawBearings(view, state, step.time)
  else if (last && state.ping < PING_SECONDS) {
    const p = toScene(frame, last.at)
    const { rx, ry } = onIce(frame, last.meters)
    const grow = smooth(0, 0.7, state.ping)
    c.save()
    c.globalAlpha = 1 - smooth(1.3, PING_SECONDS, state.ping)
    c.lineWidth = 2.4
    c.strokeStyle = '#a4ffd8'
    ellipse(c, p.x, p.y, rx * grow, ry * grow)
    c.stroke()
    c.restore()
  }
  for (const hole of holes) drawHole(view, hole.at, 1)

  const at = step.name === 'suchen' || step.name === 'ende' ? null : step.at
  const spot = at && toScene(frame, at)
  if (step.name === 'bohren' && spot) drawAuger(view, spot, step.time)
  if (step.name === 'bruch' && spot) drawBreak(view, spot, step.time)
  if ((step.name === 'biss' || step.name === 'heben') && at) drawHole(view, at, 1.25)

  if (stage.front) drawLayer(c, stage.front)
  const stand = { x: frame.cx - frame.half * 0.65, y: frame.H - 24 }
  const lantern = { x: stand.x + 62, y: stand.y - 8 }
  glow(c, lantern.x, lantern.y - 10, 90, '255,190,100', 0.6 + Math.sin(clock * 7) * 0.03)
  const depth = step.name === 'biss' ? floatDepth(step.bite) : 0
  const lift = step.name === 'heben' ? step.time / LIFT_SECONDS : 0
  const tip = drawAngler(c, 'eisloch', stand, 0.74, {
    lean: 0.04 - lift * 0.18,
    rod: -0.95 + depth * 0.12 - smooth(0, 0.4, lift) * 0.5,
    bend: 0.08 + depth * 0.2 + (lift > 0 ? 0.35 * (1 - lift) : 0),
    pull: spot ?? { x: frame.W, y: frame.H * 2 },
    reel: lift * 4,
    breath: Math.sin(clock * 1.6) * 0.6,
  })
  drawCrate(view, stand, lantern)

  const near = last ? toScene(frame, last.at) : null
  const target = step.name === 'biss' ? spot : step.name === 'suchen' ? near : null
  if (target) {
    cord(
      c,
      tip,
      { x: target.x, y: target.y - (step.name === 'biss' ? 10 : 0) },
      16 * (1 - depth),
      0.6,
    )
    if (step.name === 'biss') drawFloat(c, target, depth, true)
  }
  if (step.name === 'heben' && spot) drawCatchOut(view, spot, stand, lift, state)
  for (const hole of holes) {
    const p = toScene(frame, hole.at)
    // Neben dem aufgedeckten Fisch ist kein Platz für zwei Beschriftungen.
    if (reveal && Math.abs(p.x - hidden.x) < 82 && Math.abs(p.y - hidden.y) < 44) continue
    text(c, `${hole.meters} m`, p.x, p.y - 13, {
      size: 15,
      weight: 700,
      align: 'center',
      shadow: true,
    })
  }
  if (reveal) drawHidden(view, state, step.time)
}

/** Alle Messungen auf einmal: Wo sich die Ringe kreuzen, war der Fisch. */
function drawBearings({ c, frame }: View, { holes }: Eisloch, time: number): void {
  c.save()
  c.beginPath()
  c.rect(0, frame.hz + 8, frame.W, frame.H)
  c.clip()
  c.lineWidth = 1.8
  c.strokeStyle = '#a4ffd8'
  for (const [i, hole] of holes.entries()) {
    const p = toScene(frame, hole.at)
    const { rx, ry } = onIce(frame, hole.meters)
    const grow = smooth(0, 0.6, time - i * 0.09)
    c.globalAlpha = 0.6 * grow
    ellipse(c, p.x, p.y, rx * grow, ry * grow)
    c.stroke()
  }
  c.restore()
}

/** Der Saibling, der die ganze Zeit da war. */
function drawHidden({ c, frame, clock }: View, { target }: Eisloch, time: number): void {
  const show = smooth(0.9, 1.5, time)
  if (show <= 0) return
  const p = toScene(frame, target.at)
  glow(c, p.x, p.y, 74, '255,214,140', show * 0.8)
  c.save()
  c.globalAlpha = show
  c.translate(p.x + Math.sin(clock * 1.4) * 3, p.y)
  c.rotate(Math.sin(clock * 2.2) * 0.07)
  drawFish(c, 'saibling', LENGTHS.saibling * (0.75 + target.fish.weight * 0.1))
  c.restore()
  const x = Math.max(58, Math.min(frame.W - 58, p.x))
  text(c, 'Hier war er', x, p.y - 28, {
    size: 18,
    weight: 700,
    align: 'center',
    color: '#ffdca0',
    alpha: show,
    shadow: true,
  })
}

function drawAuger({ c }: View, at: Point, time: number): void {
  const deep = smooth(0, DRILL_SECONDS, time)
  c.save()
  c.fillStyle = 'rgba(4,20,34,0.8)'
  ellipse(c, at.x, at.y, 11 * deep, 5 * deep)
  c.fill()
  c.translate(at.x, at.y - 40 + deep * 16)
  c.strokeStyle = '#d9e4e8'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(0, -34)
  c.lineTo(0, 24 - deep * 16)
  c.stroke()
  // Die Wendel dreht sich, also wandern die Windungen.
  c.strokeStyle = '#e2743a'
  c.lineWidth = 3.4
  c.beginPath()
  for (let y = -8; y < 24 - deep * 16; y += 1) {
    c.lineTo(Math.sin(y * 0.6 - time * 30) * 8, y)
  }
  c.stroke()
  c.strokeStyle = '#22303a'
  c.lineWidth = 5
  c.lineCap = 'round'
  c.beginPath()
  const swing = Math.cos(time * 15) * 17
  c.moveTo(-swing, -34)
  c.lineTo(swing, -34)
  c.stroke()
  c.restore()
  splash(c, at, (time * 2.6) % 1, 30, '240,252,255')
}

function drawBreak(view: View, at: Point, time: number): void {
  const { c } = view
  const t = Math.min(1, time / (BREAK_SECONDS * 0.4))
  const wide = 46 * smooth(0, 1, t)
  c.fillStyle = vertical(c, at.y - 20, at.y + 20, [0, '#020a14'], [1, '#155068'])
  ellipse(c, at.x, at.y, wide, wide * 0.45)
  c.fill()
  c.fillStyle = '#e6f8fb'
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2
    const d = wide * (0.62 + scatter(i, 0.377) * 0.45)
    c.save()
    c.translate(
      at.x + Math.cos(a) * d,
      at.y + Math.sin(a) * d * 0.45 + Math.sin(time * 4 + i) * 1.5,
    )
    c.rotate(a + time * 0.4)
    c.beginPath()
    c.moveTo(-9, -2)
    c.lineTo(2, -5)
    c.lineTo(10, 1)
    c.lineTo(-1, 5)
    c.fill()
    c.restore()
  }
  splash(c, at, Math.min(1, time * 1.3), 80, '225,246,252')
  rings(c, at, [20 + time * 20, 34 + time * 24], '230,250,255', Math.max(0, 1.2 - time * 0.6))
}

function drawCrate({ c }: View, stand: Point, lantern: Point): void {
  // Der Angler sitzt auf seiner Kiste.
  c.fillStyle = vertical(c, stand.y - 28, stand.y + 10, [0, '#8a5b38'], [1, '#33211a'])
  c.fillRect(stand.x - 27, stand.y - 22, 54, 30)
  c.strokeStyle = 'rgba(0,0,0,0.4)'
  c.lineWidth = 1.4
  c.strokeRect(stand.x - 27, stand.y - 22, 54, 30)
  c.beginPath()
  c.moveTo(stand.x - 27, stand.y - 7)
  c.lineTo(stand.x + 27, stand.y - 7)
  c.stroke()
  c.fillStyle = '#1a1410'
  c.fillRect(lantern.x - 7, lantern.y - 21, 14, 22)
  c.fillStyle = '#ffd58a'
  c.fillRect(lantern.x - 4.4, lantern.y - 17, 8.8, 13)
}

function drawCatchOut({ c }: View, from: Point, stand: Point, t: number, state: Eisloch): void {
  const goal = { x: stand.x + 84, y: stand.y - 96 }
  const k = smooth(0.05, 0.85, t)
  if (t < 0.5) splash(c, from, t * 2, 62, '230,250,255')
  c.save()
  c.translate(mix(from.x, goal.x, k), mix(from.y, goal.y, k) - Math.sin(Math.PI * k) * 60)
  c.rotate(-1 * (1 - k) + Math.sin(t * 26) * 0.12)
  drawFish(c, 'saibling', LENGTHS.saibling * (0.85 + state.target.fish.weight * 0.1))
  c.restore()
}

function hintOf({ step, holes, scored }: Eisloch): string | null {
  if (step.name === 'ende' && step.reveal && holes.length > 0)
    return `Dein bestes Loch: ${Math.min(...holes.map((h) => h.meters))} m daneben`
  if (step.name === 'biss')
    return step.bite.time >= step.bite.at ? 'Jetzt!' : 'Er ist da. Warten, bis er untergeht'
  if (step.name !== 'suchen') return null
  if (holes.length === 0) return scored === 0 ? 'Aufs Eis tippen und bohren' : 'Weiter bohren'
  return holes.length === 1 && scored === 0 ? 'So weit weg ist er. Richtung unbekannt' : null
}

export const eislochArt: RoundArt<Eisloch> = {
  idle,
  scene,
  hud({ c }, state, size) {
    drawHeader(
      c,
      'eisloch',
      `  ${state.scored}/${WANTED}`,
      { left: state.left, total: HOLES, label: ['letztes Loch', 'Bohrungen'] },
      size,
    )
    const hint = hintOf(state)
    if (hint) pill(c, hint, size.height - 48, size)
  },
}
