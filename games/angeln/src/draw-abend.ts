import type { Point } from '@walker/core'
import { type AbendState, isLit, lightRadius, SWAY_TIME } from './abend'
import { drawAngler, drawArm, drawBucket, drawCatch, drawHint, HAND, isFishKind } from './figures'
import type { Layout } from './layout'
import { at, box, CREAM, type Ctx, cut, fill, oval, polygon, shape, stroke } from './paper'
import {
  clamp01,
  drawLine,
  drawNet,
  drawRod,
  mixPoint,
  paintDepth,
  paintGarden,
  paintPier,
  paintSky,
  paintStones,
  type SkyLook,
  smooth,
  tapping,
  type View,
} from './props'
import { inPool, type Swimmer } from './swimmers'

const NIGHT: SkyLook = {
  top: '#2f3160',
  bottom: '#e59a7c',
  sun: '#fbeec2',
  cloud: '#8f82a8',
  hills: ['#6b6391', '#4d4d7d'],
  trees: [
    [0.62, 0.7, '#3f4270'],
    [0.76, 0.9, '#383c67'],
    [0.87, 1.1, '#30345d'],
  ],
}
const NIGHT_WATER = ['#3c4d80', '#303f70', '#263360', '#1d2850', '#161f42']

function paintEvening(c: Ctx, l: Layout): void {
  paintSky(c, l, l.waterY, NIGHT)
  for (let i = 0; i < 16; i++) {
    const x = l.field.width * (((i * 37 + 9) % 100) / 100)
    const y = l.waterY * (0.06 + ((i * 23) % 40) / 100)
    fill(c, oval(x, y, (1 + (i % 3) * 0.6) * l.scale), 'rgba(255, 250, 230, 0.8)')
  }
  paintDepth(c, l, NIGHT_WATER, '#4d4868')
  paintGarden(c, l, ['#234b58', '#2f5f64'])
  paintStones(c, l, ['#3f3d5e', '#4c496b'])
  paintPier(c, l, '#7d5a56', '#5a4249')
}

export function drawAbend(view: View, state: AbendState): void {
  const { c, l, player, landed, clock, hint, backdrops } = view
  const s = l.scale
  backdrops.draw(c, 'abend', (target) => paintEvening(target, l))

  const post = { x: l.deck.right - 14 * s, y: l.deck.y }
  const tip = { x: l.deck.right + 26 * s, y: l.deck.y - 58 * s }
  const lamp = state.lamp
    ? inPool(l.bay, state.lamp)
    : { x: tip.x, y: tip.y + 30 * s + Math.sin(clock * 2) * 2 * s }
  const sway = Math.sin(state.sway * 30) * (state.sway / SWAY_TIME) * 0.35

  drawLight(c, lamp, lightRadius(l) * (state.lamp ? 1.25 : 0.55), clock)
  state.fish.forEach((fish, i) => {
    if (state.phase === 'fang' && i === state.caught) return
    drawNightFish(c, l, fish, isLit(l, state.lamp, fish), clock + i * 1.7)
  })

  drawRod(c, post, tip, 5 * s)
  drawLine(c, tip, lamp, 0, s)
  at(c, lamp, { scale: s, rotate: sway + Math.sin(clock * 1.6) * 0.06 }, () => drawLantern(c))

  const feet = { x: 84 * s, y: l.deck.y - 21 * s }
  const bucket = { x: 34 * s, y: l.deck.y + 2 * s }
  const hand = { x: feet.x + HAND.x * s, y: feet.y + HAND.y * s }
  const idle = { x: hand.x - 6 * s, y: hand.y - 78 * s + Math.sin(clock * 2) * 3 * s }
  at(c, bucket, { scale: s }, () => drawBucket(c, landed))
  at(c, feet, { scale: s }, () => drawAngler(c, player, 'steht'))

  let net = idle
  const scooping = state.phase === 'fang'
  const t = scooping ? clamp01(state.time / state.duration) : 0
  const caught = state.fish[state.caught]
  if (scooping && caught) {
    const from = inPool(l.bay, caught)
    const drop = { x: bucket.x + 6 * s, y: bucket.y - 46 * s }
    net = t < 0.25 ? from : mixPoint(from, drop, smooth(clamp01((t - 0.25) / 0.6)))
    if (t > 0.85) net = mixPoint(drop, idle, (t - 0.85) / 0.15)
  }
  drawNet(c, hand, net, s, () => {
    if (!scooping || t >= 0.85) return
    at(c, { x: 0, y: 6 }, { scale: 0.8, rotate: Math.sin(clock * 20) * 0.2 }, () =>
      drawCatch(c, state.kind, Math.sin(clock * 20)),
    )
  })
  at(c, feet, { scale: s }, () => drawArm(c, player))

  if (hint) {
    const fish = state.lit === null ? null : state.fish[state.lit]
    const target = fish ? inPool(l.bay, fish) : inPool(l.bay, { x: 0.5, y: 0.5 })
    at(c, target, { scale: s }, () => drawHint(c, tapping(clock)))
  }
}

function drawLight(c: Ctx, point: Point, radius: number, clock: number): void {
  const r = radius * (1 + Math.sin(clock * 5) * 0.015)
  const glow = c.createRadialGradient(point.x, point.y, 0, point.x, point.y, r)
  glow.addColorStop(0, 'rgba(255, 224, 140, 0.75)')
  glow.addColorStop(0.65, 'rgba(255, 210, 120, 0.32)')
  glow.addColorStop(1, 'rgba(255, 200, 110, 0)')
  c.save()
  c.fillStyle = glow
  c.fill(oval(point.x, point.y, r))
  c.restore()
}

function drawLantern(c: Ctx): void {
  stroke(
    c,
    shape((p) => p.arc(0, -17, 7, Math.PI, 0)),
    '#6b4226',
    2.5,
  )
  cut(c, box(-11, -13, 22, 28, 6), '#ffe08a', 4)
  fill(c, oval(0, 2, 5, 8), CREAM)
  cut(c, polygon([-14, -11], [-8, -19], [8, -19], [14, -11]), '#d9503f', 2)
  cut(c, box(-13, 13, 26, 6, 3), '#d9503f', 2)
}

/** Im Dunkeln schimmert ein Fisch nur, im Licht ist er ganz zu sehen. */
function drawNightFish(c: Ctx, l: Layout, fish: Swimmer, lit: boolean, clock: number): void {
  const point = inPool(l.bay, fish)
  point.y += Math.sin(clock * 2) * 3 * l.scale
  const halo = 34 * l.scale * (1 + Math.sin(clock * 3) * 0.12)
  const glow = c.createRadialGradient(point.x, point.y, 0, point.x, point.y, halo)
  const color = fish.kind === 'glueh' ? '255, 179, 220' : '143, 240, 223'
  glow.addColorStop(0, `rgba(${color}, 0.55)`)
  glow.addColorStop(1, `rgba(${color}, 0)`)
  c.save()
  c.fillStyle = glow
  c.fill(oval(point.x, point.y, halo))
  c.globalAlpha = lit ? 1 : 0.45
  const flip = isFishKind(fish.kind) && fish.dir < 0
  at(c, point, { scale: 0.85 * l.scale, flip }, () => drawCatch(c, fish.kind, Math.sin(clock * 8)))
  c.restore()
}
