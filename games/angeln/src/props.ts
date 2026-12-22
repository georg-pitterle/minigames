import type { Point } from '@walker/core'
import type { CatchKind } from './catches'
import { drawCatch } from './figures'
import type { Layout } from './layout'
import {
  at,
  type Backdrops,
  box,
  CREAM,
  type Ctx,
  cloud,
  cut,
  fill,
  oval,
  polygon,
  shape,
  sheet,
  stroke,
  tree,
  WOOD,
  WOOD_DARK,
} from './paper'

/** Alles, was jede Station zum Zeichnen braucht. */
export type View = {
  c: Ctx
  l: Layout
  player: number
  /** Inhalt des Eimers, ohne den Fang, der noch in der Luft ist. */
  landed: readonly CatchKind[]
  clock: number
  hint: boolean
  backdrops: Backdrops
}

export type SkyLook = {
  top: string
  bottom: string
  sun: string
  cloud: string
  hills: readonly [string, string]
  trees: readonly (readonly [x: number, size: number, color: string])[]
}

export const DAY: SkyLook = {
  top: '#f9d9a8',
  bottom: '#fbeedb',
  sun: '#f2a65a',
  cloud: CREAM,
  hills: ['#c9d3a4', '#97b58a'],
  trees: [
    [0.62, 0.7, '#6c9b7e'],
    [0.76, 0.9, '#5f8f74'],
    [0.87, 1.1, '#4f7f68'],
  ],
}

export const WATER = ['#8fcfc9', '#5fb3b6', '#3f93a3', '#2c738c', '#215672']

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t

export const mixPoint = (a: Point, b: Point, t: number): Point => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
})

export const smooth = (t: number): number => t * t * (3 - 2 * t)

/** Auf und Ab der vorzeigenden Hand, 0 bis 1. */
export function tapping(clock: number): number {
  return (1 - Math.cos(clock * 4)) / 2
}

export function paintSky(c: Ctx, l: Layout, horizon: number, look: SkyLook = DAY): void {
  const { width, height } = l.field
  const s = l.scale
  const sky = c.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, look.top)
  sky.addColorStop(1, look.bottom)
  c.fillStyle = sky
  c.fillRect(0, 0, width, height)
  cut(c, oval(width * 0.8, horizon * 0.4, 34 * s), look.sun, 9)
  at(c, { x: width * 0.3, y: horizon * 0.42 }, { scale: 0.7 * s }, () => cloud(c, look.cloud))
  at(c, { x: width * 0.9, y: horizon * 0.6 }, { scale: 0.55 * s }, () => cloud(c, look.cloud))
  const wave = (h: number, length: number, phase: number) => ({
    height: h * s,
    length: length * s,
    phase,
  })
  cut(c, sheet(width, height, horizon - 78 * s, wave(16, 58, 1)), look.hills[0], 7)
  cut(c, sheet(width, height, horizon - 46 * s, wave(12, 44, 3)), look.hills[1], 7)
  for (const [x, size, color] of look.trees) {
    at(c, { x: width * x, y: horizon - 48 * s }, { scale: size * s }, () => tree(c, color))
  }
}

export function paintWeed(c: Ctx, x: number, bottom: number, h: number, color: string): void {
  cut(
    c,
    shape((p) => {
      p.moveTo(x - 7, bottom)
      p.bezierCurveTo(x - 26, bottom - h * 0.4, x + 18, bottom - h * 0.7, x - 2, bottom - h)
      p.bezierCurveTo(x + 36, bottom - h * 0.6, x - 6, bottom - h * 0.35, x + 9, bottom)
      p.closePath()
    }),
    color,
    4,
  )
}

/** Aufgeschnittenes Wasser in Schichten, darunter der Grund mit Pflanzen und Steinen. */
export function paintDepth(c: Ctx, l: Layout, colors: readonly string[], sand: string): void {
  const { width, height } = l.field
  const s = l.scale
  const step = (l.groundY - l.waterY) / colors.length
  colors.forEach((color, i) => {
    const wave = { height: (4 + i * 1.6) * s, length: (30 + i * 7) * s, phase: i * 1.7 }
    cut(c, sheet(width, height, l.waterY + i * step, wave), color, 10)
  })
  cut(c, sheet(width, height, l.groundY, { height: 9 * s, length: 60 * s, phase: 2 }), sand, 9)
}

export function paintGarden(c: Ctx, l: Layout, greens: readonly [string, string]): void {
  const { width, height } = l.field
  const s = l.scale
  const bottom = height + 6
  const room = l.groundY - l.waterY
  paintWeed(c, 22 * s, bottom, room * 0.36, greens[0])
  paintWeed(c, 46 * s, bottom, room * 0.24, greens[1])
  paintWeed(c, width - 50 * s, bottom, room * 0.42, greens[0])
  paintWeed(c, width - 26 * s, bottom, room * 0.28, greens[1])
}

export function paintStones(c: Ctx, l: Layout, colors: readonly [string, string]): void {
  const { width } = l.field
  const s = l.scale
  cut(c, oval(width * 0.72, l.groundY + 14 * s, 30 * s, 17 * s), colors[0], 4)
  cut(c, oval(width * 0.64, l.groundY + 20 * s, 15 * s, 9 * s), colors[1], 4)
}

export function paintPier(c: Ctx, l: Layout, plank = WOOD, post = WOOD_DARK): void {
  const s = l.scale
  const { right, y } = l.deck
  for (const x of [28 * s, right - 42 * s]) {
    cut(c, box(x, y + 8 * s, 15 * s, l.groundY - y - 2 * s, 4), post, 5)
  }
  cut(c, box(-12, y, right + 12, 17 * s, 4), plank, 6)
  for (const x of [28, 68, 108]) {
    fill(c, box(x * s, y + 3 * s, 2 * s, 11 * s, 1), 'rgba(60, 35, 25, 0.45)')
  }
}

/** Gebogene Rute von der Hand zur Spitze. */
export function drawRod(c: Ctx, hand: Point, tip: Point, width: number): void {
  stroke(
    c,
    shape((p) => {
      p.moveTo(hand.x, hand.y)
      p.quadraticCurveTo(mix(hand.x, tip.x, 0.42), tip.y - width * 0.4, tip.x, tip.y)
    }),
    '#6b4226',
    width,
  )
}

export function drawLanding(
  c: Ctx,
  l: Layout,
  kind: CatchKind,
  points: { tip: Point; hook: Point; bucket: Point },
  t: number,
  size = 1.15,
): void {
  const s = l.scale
  const { tip, hook, bucket } = points
  const end = { x: bucket.x, y: bucket.y - 34 * s }
  const p = smooth(clamp01(t / 0.85))
  const fish = mixPoint(hook, end, p)
  fish.y -= Math.sin(p * Math.PI) * 190 * s
  // Bleibt unter der Fischkiste am oberen Rand.
  fish.y = Math.max(fish.y, 62 + 38 * size)
  if (p < 0.6) drawLine(c, tip, fish, 0, s)
  drawSplash(c, { x: hook.x, y: l.waterY }, s, t * 1.4)
  at(c, fish, { scale: mix(size, 0.5, p) * s, rotate: -1.3 - p * 5 }, () =>
    drawCatch(c, kind, Math.sin(t * 40)),
  )
}

export function drawLine(c: Ctx, from: Point, to: Point, sag: number, s: number): void {
  stroke(
    c,
    shape((p) => {
      p.moveTo(from.x, from.y)
      p.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + sag * s, to.x, to.y)
    }),
    CREAM,
    1.8 * s,
  )
}

export function drawFloat(c: Ctx, point: Point, s: number, rotate: number): void {
  at(c, point, { scale: s * 1.15, rotate }, () => {
    const body = oval(0, 0, 11, 14)
    cut(c, body, CREAM, 4)
    c.save()
    c.clip(body)
    c.fillStyle = '#e8503a'
    c.fillRect(-20, -20, 40, 20)
    c.restore()
  })
}

export function drawRings(c: Ctx, point: Point, s: number, clock: number, strength: number): void {
  if (strength <= 0) return
  c.save()
  for (let i = 0; i < 3; i++) {
    const t = (clock * 0.9 + i / 3) % 1
    c.globalAlpha = (1 - t) * strength
    stroke(c, oval(point.x, point.y + 4 * s, (14 + t * 46) * s, (4 + t * 9) * s), CREAM, 3 * s)
  }
  c.restore()
}

export function drawBubbles(c: Ctx, point: Point, s: number, clock: number): void {
  c.save()
  for (let i = 0; i < 4; i++) {
    const t = (clock * 0.8 + i * 0.27) % 1
    c.globalAlpha = 0.8 * (1 - t)
    const x = point.x + Math.sin(i * 2.4 + t * 5) * 14 * s
    stroke(c, oval(x, point.y - t * 60 * s, (3 + (i % 3)) * s), '#ffffff', 2 * s)
  }
  c.restore()
}

export function drawSplash(c: Ctx, point: Point, s: number, t: number): void {
  if (t >= 1) return
  c.save()
  c.globalAlpha = 1 - t
  for (let i = 0; i < 7; i++) {
    const angle = -Math.PI * (0.15 + (i / 6) * 0.7)
    const x = point.x + Math.cos(angle) * t * 60 * s
    const y = point.y + Math.sin(angle) * t * 90 * s + t * t * 70 * s
    fill(c, oval(x, y, (3 + (i % 3)) * s), '#dff3f1')
  }
  c.restore()
}

export function drawNet(c: Ctx, hand: Point, net: Point, s: number, content: () => void): void {
  stroke(
    c,
    shape((p) => {
      p.moveTo(hand.x, hand.y)
      p.lineTo(net.x, net.y + 24 * s)
    }),
    '#6b4226',
    5 * s,
  )
  at(c, net, { scale: s }, () => {
    const bag = shape((p) => {
      p.moveTo(-32, -8)
      p.bezierCurveTo(-30, 36, 30, 36, 32, -8)
      p.closePath()
    })
    content()
    c.save()
    c.globalAlpha = 0.45
    fill(c, bag, CREAM)
    c.clip(bag)
    for (let x = -60; x <= 60; x += 11) {
      stroke(c, polygon([x, -20], [x + 40, 40]), '#6f8fa8', 1.5)
      stroke(c, polygon([x, -20], [x - 40, 40]), '#6f8fa8', 1.5)
    }
    c.restore()
    stroke(c, oval(0, -8, 33, 9), '#d9503f', 5)
  })
}
