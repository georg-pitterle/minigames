import type { Point } from '@walker/core'
import { drawAngler } from './angler'
import { drawHeader, pill } from './draw-hud'
import { cord, mix, type RoundArt, scatter, splash, type View } from './draw-tools'
import { button, gauge, text } from './hud'
import { drawJunk, drawMagnet } from './junk'
import {
  GOAL_KG,
  HOIST_SECONDS,
  type Junk,
  type Kanal,
  PULLS,
  SAFE_LOAD,
  SNAP_SECONDS,
  THROW_SECONDS,
  weightOf,
} from './kanal'
import { actionButton, type Frame, toScene } from './layout'
import { drawLayer, ellipse, glow, rings, smooth } from './paint'

/** Bildgröße je Stück; schwere Brocken sind auch größer. */
const SIZES = {
  topf: 0.42,
  schild: 0.5,
  rad: 0.6,
  scooter: 0.58,
  wagen: 0.62,
  deckel: 0.56,
  tresor: 0.6,
} as const

const scaleOf = ({ half }: Frame) => Math.min(1.35, half / 187)

function idle({ c, stage, frame, clock }: View): void {
  drawLayer(c, stage.back)
  c.save()
  c.fillStyle = '#fff2d2'
  for (let i = 0; i < 60; i += 1) {
    const t = scatter(i) ** 1.4
    const blink = Math.sin(clock * (0.9 + scatter(i, 0.27)) + i * 2.1)
    if (blink < 0.25) continue
    c.globalAlpha = (blink - 0.25) * 0.4
    const x = ((scatter(i, 0.377) * frame.W + clock * 7) % (frame.W + 40)) - 20
    ellipse(c, x, frame.hz + 6 + t * (frame.H - frame.hz) * 0.9, 3 + t * 15, 0.4 + t * 0.9)
    c.fill()
  }
  // Möwen.
  c.strokeStyle = 'rgba(40,52,66,0.75)'
  c.lineWidth = 1.5
  for (let i = 0; i < 3; i += 1) {
    const x = ((clock * (11 + i * 3) + i * 190) % (frame.W + 80)) - 40
    const y = frame.hz - 250 + i * 34 + Math.sin(clock * 0.7 + i * 2) * 9
    const flap = Math.sin(clock * 5 + i * 1.7) * 3.4
    c.globalAlpha = 1
    c.beginPath()
    c.moveTo(x - 8, y - flap)
    c.quadraticCurveTo(x - 3, y - 3, x, y)
    c.quadraticCurveTo(x + 3, y - 3, x + 8, y - flap)
    c.stroke()
  }
  c.restore()
}

function drawSunk(view: View, junk: Junk, i: number): void {
  const { c, frame, clock } = view
  const at = toScene(frame, junk.at)
  const size = SIZES[junk.kind] * scaleOf(frame) * (0.86 + junk.at.y * 0.3)
  c.save()
  c.translate(at.x + Math.sin(clock * 1.1 + i) * 1.4, at.y)
  c.rotate(junk.tilt + Math.sin(clock * 0.8 + i * 2) * 0.02)
  // Trüb, aber erkennbar: Schatten, darauf ein blasser Schein der echten Farben.
  c.globalAlpha = 0.62
  drawJunk(c, junk.kind, size, '#0b231e')
  c.globalAlpha = 0.2 + 0.05 * Math.sin(clock * 0.9 + i * 1.3)
  drawJunk(c, junk.kind, size)
  c.restore()
}

/** Magnet samt Fang, dicht aneinandergeklebt. */
function drawCluster(view: View, load: readonly Junk[], at: Point, alpha: number): void {
  const { c, frame } = view
  const scale = scaleOf(frame)
  c.save()
  c.translate(at.x, at.y)
  c.globalAlpha = alpha
  for (const [i, junk] of load.entries()) {
    const a = 1.2 + i * 2.4
    const d = i === 0 ? 8 : 13 + i * 3.4
    c.save()
    c.translate(Math.cos(a) * d * scale, (13 + Math.sin(a) * d * 0.6) * scale)
    c.rotate(junk.tilt + i * 0.5)
    drawJunk(c, junk.kind, SIZES[junk.kind] * scale * 0.9)
    c.restore()
  }
  c.globalAlpha = Math.max(alpha, 0.85)
  drawMagnet(c, 0.85 * scale)
  c.restore()
}

function scene(view: View, state: Kanal): void {
  const { c, frame, stage, clock } = view
  const { step } = state
  for (const [i, junk] of state.junk.entries()) drawSunk(view, junk, i)

  const magnet = toScene(frame, state.magnet)
  const load = weightOf(state.load)
  const strain = Math.min(1.2, load / SAFE_LOAD)
  const wet = step.name === 'ziehen' || step.name === 'riss' || step.name === 'heben'
  if (step.name === 'ziehen') {
    if (step.to) {
      // Geplante Strecke: Alles in diesem Streifen kommt mit.
      const to = toScene(frame, step.to)
      c.save()
      c.strokeStyle = 'rgba(255,240,205,0.8)'
      c.lineWidth = 1.8
      c.setLineDash([4, 6])
      c.beginPath()
      c.moveTo(magnet.x, magnet.y)
      c.lineTo(to.x, to.y)
      c.stroke()
      c.restore()
      rings(c, to, [9], '255,240,205', 1.2)
    }
    glow(c, magnet.x, magnet.y, 56 * scaleOf(frame), '255,170,130', 0.3)
    drawCluster(view, state.load, magnet, 0.72)
    rings(c, magnet, [20 + ((clock * 14) % 22)], '225,240,220', step.to ? 0.9 : 0.4)
  }
  if (step.name === 'riss') {
    const t = step.time / SNAP_SECONDS
    drawCluster(view, state.load, { x: magnet.x, y: magnet.y + t * 26 }, 0.7 * (1 - t))
    if (t < 0.4) splash(c, magnet, t * 2.5, 60, '235,240,220')
  }

  if (stage.front) drawLayer(c, stage.front)
  const stand = { x: frame.cx - frame.half * 0.66, y: frame.H - 46 }
  const throwing = step.name === 'wurf' ? step.time / THROW_SECONDS : 1
  const hoist = step.name === 'heben' ? step.time / HOIST_SECONDS : 0
  const shake = strain > 1 && wet ? Math.sin(clock * 34) * 0.016 : 0
  const pulling = wet && step.name !== 'riss'
  const goal = { x: stand.x + 92, y: stand.y - 64 }
  const k = smooth(0.05, 0.95, hoist)
  const lifted = {
    x: mix(magnet.x, goal.x, k),
    y: mix(magnet.y, goal.y, k) - Math.sin(Math.PI * k) * 54,
  }
  const tip = drawAngler(c, 'kanal', stand, 0.82, {
    lean: pulling ? -0.03 - strain * 0.2 : step.name === 'riss' ? -0.22 : 0.04,
    rod:
      step.name === 'wurf'
        ? mix(-2, -0.7, smooth(0.1, 0.6, throwing))
        : (pulling ? -1.25 : -1.05) + shake,
    bend: pulling ? 0.12 + strain * 0.62 : 0.05,
    pull: hoist > 0 ? lifted : magnet,
    reel: hoist * 5 + clock * (step.name === 'ziehen' && step.to ? 1.4 : 0),
    breath: Math.sin(clock * 1.7) * 0.6,
  })
  if (step.name === 'wurf') {
    const to = toScene(frame, step.to)
    const t = smooth(0.25, 1, throwing)
    const at = {
      x: mix(tip.x, to.x, t),
      y: mix(tip.y, to.y, t) - Math.sin(Math.PI * t) * 70,
    }
    cord(c, tip, at, 24 * t, 0.85)
    drawCluster(view, [], at, 1)
  } else if (step.name === 'heben') {
    cord(c, tip, lifted, 0, 0.95)
    if (hoist < 0.45) splash(c, magnet, hoist * 2.2, 70, '235,240,220')
    drawCluster(view, state.load, lifted, 1)
  } else if (step.name === 'ziehen') cord(c, tip, magnet, 10 * (1 - Math.min(1, strain)), 0.95)
  else if (step.name === 'riss') {
    const t = Math.min(1, step.time * 2.4)
    cord(c, tip, { x: tip.x + 34 * (1 - t), y: tip.y + 26 + 30 * t }, 18, 0.9)
  } else {
    const hang = { x: tip.x + Math.sin(clock) * 3, y: tip.y + 40 }
    cord(c, tip, hang, 0, 0.8)
    drawCluster(view, [], hang, 1)
  }
  const last = state.load.at(-1)
  if (step.name === 'ziehen' && last) {
    text(c, `+${last.weight} kg`, magnet.x, magnet.y - 30, {
      size: 16,
      weight: 700,
      align: 'center',
      color: load > SAFE_LOAD ? '#ffab9d' : '#ffe9bd',
      shadow: true,
    })
  }
}

/** Ende der Skala: So viel hält kein Seil. */
const SCALE_KG = 90

export const kanalArt: RoundArt<Kanal> = {
  idle,
  scene,
  hud({ c, clock }, state, size) {
    const { step } = state
    drawHeader(
      c,
      'kanal',
      `  ${state.scored}/${GOAL_KG} kg`,
      { left: state.left, total: PULLS, label: ['letztes Seil', 'Seile'] },
      size,
      'Schrott',
    )
    if (step.name === 'bereit') {
      if (!state.news)
        pill(c, state.left === PULLS ? 'Magnet auswerfen' : 'Nächstes Seil', size.height - 48, size)
      return
    }
    if (step.name === 'ende' || step.name === 'wurf') return
    const load = weightOf(state.load)
    const over = load > SAFE_LOAD
    gauge(
      c,
      size.width - 72,
      142,
      load / SCALE_KG,
      [
        [0, SAFE_LOAD / SCALE_KG, '#74d39a'],
        [SAFE_LOAD / SCALE_KG, 1, '#ef5b4c'],
      ],
      'SEIL',
      `${load} kg`,
    )
    if (over) {
      c.save()
      c.strokeStyle = '#ef5b4c'
      c.globalAlpha = 0.55 + 0.45 * Math.sin(clock * 12)
      c.lineWidth = 3
      c.beginPath()
      c.arc(size.width - 72, 142, 57, 0, Math.PI * 2)
      c.stroke()
      c.restore()
    }
    if (step.name !== 'ziehen') return
    button(c, actionButton(size, 'heben'), 'Hochziehen', true)
    if (state.news) return
    if (over) pill(c, 'Das Seil knarzt.', size.height - 112, size, '#ffab9d')
    else if (state.left === PULLS - 1 && !step.to)
      pill(c, 'Tippen: dorthin schleifen', size.height - 112, size)
  },
}
