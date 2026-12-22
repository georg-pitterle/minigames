import type { Point } from '@walker/core'
import { type BachState, jumpPoint, NET_TIME, SWING_TIME } from './bach'
import type { CatchKind } from './catches'
import { tapping } from './draw-map'
import {
  drawAngler,
  drawArm,
  drawBucket,
  drawCatch,
  drawEmptySlot,
  drawFish,
  drawHint,
  HAND,
  isFishKind,
} from './figures'
import { BOX_SIZE, hookX, type Layout } from './layout'
import { type GameState, PARTY_TIME, SPARKLE_TIME, showsHint } from './logic'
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
import { CAST_TIME, CATCH_TIME, nibbleStrength, type StegState, WOBBLE_TIME } from './steg'

const WATER = ['#8fcfc9', '#5fb3b6', '#3f93a3', '#2c738c', '#215672']
const CONFETTI = ['#d9503f', '#f4b942', '#5fb3b6', '#5f9e5a', '#ef7f64']

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))
const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const mixPoint = (a: Point, b: Point, t: number): Point => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
})
const smooth = (t: number): number => t * t * (3 - 2 * t)

export function drawStation(
  c: Ctx,
  l: Layout,
  state: GameState,
  clock: number,
  b: Backdrops,
): void {
  const { station } = state
  if (!station) return
  // Der Fang ist noch in der Luft: Sein Platz in der Kiste füllt sich erst danach.
  const landed = station.state.phase === 'fang' ? state.box.slice(0, -1) : state.box
  const hint = showsHint(state)

  if (station.id === 'steg') drawSteg(c, l, station.state, state.player, landed, clock, hint, b)
  else drawBach(c, l, station.state, state.player, landed, clock, hint, b)

  drawSlots(c, l, landed, state.sparkle, clock)
  if (state.mode === 'feier') drawParty(c, l, state)
}

function paintSky(c: Ctx, l: Layout, horizon: number): void {
  const { width, height } = l.field
  const s = l.scale
  const sky = c.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, '#f9d9a8')
  sky.addColorStop(1, '#fbeedb')
  c.fillStyle = sky
  c.fillRect(0, 0, width, height)
  cut(c, oval(width * 0.8, horizon * 0.4, 34 * s), '#f2a65a', 9)
  at(c, { x: width * 0.3, y: horizon * 0.42 }, { scale: 0.7 * s }, () => cloud(c))
  at(c, { x: width * 0.9, y: horizon * 0.6 }, { scale: 0.55 * s }, () => cloud(c))
  const wave = (h: number, length: number, phase: number) => ({
    height: h * s,
    length: length * s,
    phase,
  })
  cut(c, sheet(width, height, horizon - 78 * s, wave(16, 58, 1)), '#c9d3a4', 7)
  cut(c, sheet(width, height, horizon - 46 * s, wave(12, 44, 3)), '#97b58a', 7)
  for (const [x, size, color] of [
    [0.62, 0.7, '#6c9b7e'],
    [0.76, 0.9, '#5f8f74'],
    [0.87, 1.1, '#4f7f68'],
  ] as const) {
    at(c, { x: width * x, y: horizon - 48 * s }, { scale: size * s }, () => tree(c, color))
  }
}

function paintWeed(c: Ctx, x: number, bottom: number, h: number, color: string): void {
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

function paintSteg(c: Ctx, l: Layout): void {
  const { width, height } = l.field
  const s = l.scale
  paintSky(c, l, l.waterY)
  const step = (l.groundY - l.waterY) / WATER.length
  WATER.forEach((color, i) => {
    const wave = { height: (4 + i * 1.6) * s, length: (30 + i * 7) * s, phase: i * 1.7 }
    cut(c, sheet(width, height, l.waterY + i * step, wave), color, 10)
  })
  const sand = { height: 9 * s, length: 60 * s, phase: 2 }
  cut(c, sheet(width, height, l.groundY, sand), '#e3c08c', 9)

  const bottom = height + 6
  const room = l.groundY - l.waterY
  paintWeed(c, 22 * s, bottom, room * 0.36, '#6aa84f')
  paintWeed(c, 46 * s, bottom, room * 0.24, '#8cc063')
  paintWeed(c, width - 50 * s, bottom, room * 0.42, '#5b9a4c')
  paintWeed(c, width - 26 * s, bottom, room * 0.28, '#8cc063')
  cut(c, oval(width * 0.72, l.groundY + 14 * s, 30 * s, 17 * s), '#b9a28a', 4)
  cut(c, oval(width * 0.64, l.groundY + 20 * s, 15 * s, 9 * s), '#cdb79c', 4)

  const { right, y } = l.deck
  for (const x of [28 * s, right - 42 * s]) {
    cut(c, box(x, y + 8 * s, 15 * s, l.groundY - y - 2 * s, 4), WOOD_DARK, 5)
  }
  cut(c, box(-12, y, right + 12, 17 * s, 4), WOOD, 6)
  for (const x of [28, 68, 108]) {
    fill(c, box(x * s, y + 3 * s, 2 * s, 11 * s, 1), 'rgba(90, 50, 30, 0.45)')
  }
}

function drawSteg(
  c: Ctx,
  l: Layout,
  state: StegState,
  player: number,
  landed: readonly CatchKind[],
  clock: number,
  hint: boolean,
  b: Backdrops,
): void {
  const s = l.scale
  b.draw(c, 'steg', (target) => paintSteg(target, l))
  drawAmbientFish(c, l, clock)

  const seat = { x: l.deck.right - 48 * s, y: l.deck.y - 3 * s }
  const bucket = { x: 44 * s, y: l.deck.y + 2 * s }
  at(c, bucket, { scale: s }, () => drawBucket(c, landed))
  at(c, seat, { scale: s }, () => drawAngler(c, player, 'sitzt'))

  const { phase } = state
  const t = clamp01(state.time / state.duration)
  const hand = { x: seat.x + HAND.x * s, y: seat.y + HAND.y * s }
  const rest = { x: hookX(l, state.cast), y: l.waterY }
  const hook = { x: rest.x, y: l.hook.y }

  // Beim Biss biegt sich die Rute, beim Fang schnellt sie hoch.
  const bend = phase === 'biss' ? 16 + Math.sin(clock * 18) * 3 : phase === 'fang' ? -14 : 0
  const reach = Math.min(118 * s, Math.max(60 * s, rest.x - hand.x))
  const tip = { x: hand.x + reach, y: hand.y + (-74 + bend) * s }
  stroke(
    c,
    shape((p) => {
      p.moveTo(hand.x, hand.y)
      p.quadraticCurveTo(hand.x + reach * 0.42, tip.y - 2 * s, tip.x, tip.y)
    }),
    '#6b4226',
    5 * s,
  )

  if (phase === 'bereit') {
    const float = { x: tip.x, y: tip.y + 34 * s + Math.sin(clock * 2) * 2 * s }
    drawLine(c, tip, float, 0, s)
    drawFloat(c, float, s, Math.sin(clock * 2) * 0.08)
  } else if (phase === 'wurf') {
    const p = clamp01(state.time / CAST_TIME)
    const float = mixPoint({ x: tip.x, y: tip.y + 34 * s }, rest, p)
    float.y -= Math.sin(p * Math.PI) * 60 * s
    drawLine(c, tip, float, 10, s)
    drawFloat(c, float, s, p * 6)
  } else if (phase === 'fang') {
    drawLanding(c, l, state.kind, { tip, hook, bucket }, clamp01(state.time / CATCH_TIME))
  } else {
    drawFishing(c, l, state, { tip, rest, hook }, t, clock)
  }
  at(c, seat, { scale: s }, () => drawArm(c, player))

  if (hint) {
    const target =
      phase === 'biss'
        ? { x: rest.x, y: l.waterY + 26 * s }
        : { x: hookX(l, 0.5), y: mix(l.waterY, l.groundY, 0.35) }
    at(c, target, { scale: s }, () => drawHint(c, tapping(clock)))
  }
}

/** Warten und Biss: Schwimmer, Schnur und der Fisch, der zum Haken schwimmt. */
function drawFishing(
  c: Ctx,
  l: Layout,
  state: StegState,
  points: { tip: Point; rest: Point; hook: Point },
  t: number,
  clock: number,
): void {
  const s = l.scale
  const { tip, rest, hook } = points
  const bites = state.phase === 'biss'
  const wobble = Math.sin(state.wobble * 30) * (state.wobble / WOBBLE_TIME) * 6
  const dive = bites ? 34 + Math.sin(clock * 14) * 4 : nibbleStrength(state) * 9
  const float = { x: rest.x, y: rest.y + (dive + wobble + Math.sin(clock * 2.4) * 1.5) * s }
  const bait = { x: hook.x, y: hook.y + dive * s }

  drawRings(c, rest, s, clock, bites ? 1 : nibbleStrength(state) * 0.8)
  stroke(
    c,
    shape((p) => {
      p.moveTo(float.x, float.y)
      p.lineTo(bait.x, bait.y)
    }),
    CREAM,
    1.6 * s,
  )
  drawLine(c, tip, float, bites ? 0 : 14, s)
  drawFloat(c, float, s, wobble * 0.05)

  // Er kommt von der Seite mit mehr Platz, sonst hinge er am Rand halb aus dem Bild.
  const fromLeft = state.cast > 0.5
  // Nach links gespiegelt zeigt die Nase immer zum Haken.
  const side = fromLeft ? -1 : 1
  const mouth = { x: bait.x + side * 34 * s, y: bait.y + 8 * s }
  const start = { x: fromLeft ? -60 * s : l.field.width + 60 * s, y: hook.y + 70 * s }
  const arrive = bites ? 1 : smooth(clamp01(t / 0.62)) * 0.94
  const fish = mixPoint(start, mouth, arrive)
  const pose = { scale: 1.1 * s, flip: side > 0, rotate: bites ? side * 0.3 : 0 }
  if (!bites && arrive < 0.9) fish.y += Math.sin(clock * 3) * 4 * s
  if (!isFishKind(state.kind)) pose.rotate = Math.sin(clock * 1.5) * 0.3
  at(c, fish, isFishKind(state.kind) ? pose : { ...pose, flip: false }, () =>
    drawCatch(c, state.kind, Math.sin(clock * (bites ? 22 : 9))),
  )
  if (bites) drawBubbles(c, { x: bait.x - side * 14 * s, y: bait.y }, s, clock)
}

function drawLanding(
  c: Ctx,
  l: Layout,
  kind: CatchKind,
  points: { tip: Point; hook: Point; bucket: Point },
  t: number,
): void {
  const s = l.scale
  const { tip, hook, bucket } = points
  const end = { x: bucket.x, y: bucket.y - 34 * s }
  const p = smooth(clamp01(t / 0.85))
  const fish = mixPoint(hook, end, p)
  fish.y -= Math.sin(p * Math.PI) * 190 * s
  // Bleibt unter der Fischkiste am oberen Rand.
  fish.y = Math.max(fish.y, 104)
  if (p < 0.6) drawLine(c, tip, fish, 0, s)
  drawSplash(c, { x: hook.x, y: l.waterY }, s, t * 1.4)
  at(c, fish, { scale: mix(1.15, 0.5, p) * s, rotate: -1.3 - p * 5 }, () =>
    drawCatch(c, kind, Math.sin(t * 40)),
  )
}

function drawLine(c: Ctx, from: Point, to: Point, sag: number, s: number): void {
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

function drawFloat(c: Ctx, point: Point, s: number, rotate: number): void {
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

function drawRings(c: Ctx, point: Point, s: number, clock: number, strength: number): void {
  if (strength <= 0) return
  c.save()
  for (let i = 0; i < 3; i++) {
    const t = (clock * 0.9 + i / 3) % 1
    c.globalAlpha = (1 - t) * strength
    stroke(c, oval(point.x, point.y + 4 * s, (14 + t * 46) * s, (4 + t * 9) * s), CREAM, 3 * s)
  }
  c.restore()
}

function drawBubbles(c: Ctx, point: Point, s: number, clock: number): void {
  c.save()
  for (let i = 0; i < 4; i++) {
    const t = (clock * 0.8 + i * 0.27) % 1
    c.globalAlpha = 0.8 * (1 - t)
    const x = point.x + Math.sin(i * 2.4 + t * 5) * 14 * s
    stroke(c, oval(x, point.y - t * 60 * s, (3 + (i % 3)) * s), '#ffffff', 2 * s)
  }
  c.restore()
}

function drawSplash(c: Ctx, point: Point, s: number, t: number): void {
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

/** Zwei kleine Fische ziehen in der Tiefe hin und her, nur zur Zierde. */
function drawAmbientFish(c: Ctx, l: Layout, clock: number): void {
  const { width } = l.field
  const depth = l.groundY - l.waterY
  for (const [kind, y, speed, offset] of [
    ['mint', 0.72, 22, 0],
    ['koralle', 0.86, 15, 300],
  ] as const) {
    const span = width + 160
    const way = (clock * speed + offset) % (span * 2)
    const back = way > span
    const x = (back ? span * 2 - way : way) - 80
    const point = { x, y: l.waterY + depth * y + Math.sin(clock + offset) * 4 }
    at(c, point, { scale: 0.5 * l.scale, flip: back }, () =>
      drawFish(c, kind, Math.sin(clock * 6 + offset)),
    )
  }
}

function paintBachBack(c: Ctx, l: Layout): void {
  const { width, height } = l.field
  const s = l.scale
  paintSky(c, l, l.streamY - 26 * s)
  const wave = (phase: number) => ({ height: 5 * s, length: 26 * s, phase })
  cut(c, sheet(width, height, l.streamY - 24 * s, wave(0)), '#a9dad4', 9)
  cut(c, sheet(width, height, l.streamY - 4 * s, wave(2)), '#8fcfc9', 9)
  for (const [x, size, color] of [
    [0.52, 1, '#b9a28a'],
    [0.94, 1.2, '#a8937d'],
  ] as const) {
    cut(c, oval(width * x, l.streamY + 2 * s, 34 * size * s, 20 * size * s), color, 5)
  }
}

/** Alles, was vor dem springenden Fisch liegt: Er taucht dahinter auf und wieder ein. */
function paintBachFront(c: Ctx, l: Layout): void {
  const { width, height } = l.field
  const s = l.scale
  const step = (height - l.streamY) / 4
  WATER.slice(1).forEach((color, i) => {
    const wave = { height: (5 + i) * s, length: (24 + i * 6) * s, phase: i * 1.9 }
    cut(c, sheet(width, height, l.streamY + 14 * s + i * step, wave), color, 10)
  })
  for (const [x, y, size, color] of [
    [0.7, 0.32, 1, '#cdb79c'],
    [0.42, 0.62, 0.8, '#b9a28a'],
    [0.86, 0.72, 1.1, '#b9a28a'],
  ] as const) {
    const point = { x: width * x, y: mix(l.streamY, height, y) }
    cut(c, oval(point.x, point.y, 36 * size * s, 21 * size * s), color, 6)
    fill(
      c,
      oval(point.x - 8 * size * s, point.y - 8 * size * s, 14 * size * s, 5 * size * s),
      'rgba(255, 250, 240, 0.35)',
    )
  }
  cut(
    c,
    shape((p) => {
      p.moveTo(-20, l.streamY - 12 * s)
      p.quadraticCurveTo(70 * s, l.streamY - 22 * s, 112 * s, l.streamY + 6 * s)
      p.quadraticCurveTo(126 * s, l.streamY + 60 * s, 84 * s, height + 20)
      p.lineTo(-20, height + 20)
      p.closePath()
    }),
    '#84ab7a',
    8,
  )
  paintWeed(c, 18 * s, height + 6, 70 * s, '#5b9a4c')
  paintWeed(c, 40 * s, height + 6, 46 * s, '#8cc063')
}

function drawBach(
  c: Ctx,
  l: Layout,
  state: BachState,
  player: number,
  landed: readonly CatchKind[],
  clock: number,
  hint: boolean,
  b: Backdrops,
): void {
  const s = l.scale
  const { width, height } = l.field
  b.draw(c, 'bach-hinten', (target) => paintBachBack(target, l))

  const { kind } = state.jump
  const t = clamp01(state.time / state.duration)
  if (state.phase === 'sprung') {
    const fish = jumpPoint(l, state.jump, t)
    const ahead = jumpPoint(l, state.jump, t + 0.01)
    const flip = state.jump.to < state.jump.from
    const slope = Math.atan2(ahead.y - fish.y, Math.abs(ahead.x - fish.x))
    at(c, fish, { scale: 1.25 * s, flip, rotate: (flip ? -1 : 1) * slope * 0.8 }, () =>
      drawCatch(c, kind, Math.sin(clock * 16)),
    )
    if (t < 0.35) drawSplash(c, surface(l, state.jump.from), s, t / 0.35)
    if (t > 0.9) drawSplash(c, surface(l, state.jump.to), s, (t - 0.9) / 0.35)
  }
  b.draw(c, 'bach-vorn', (target) => paintBachFront(target, l))

  const feet = { x: 40 * s, y: l.streamY - 14 * s }
  const bucket = { x: 66 * s, y: l.streamY + 46 * s }
  const hand = { x: feet.x + HAND.x * s, y: feet.y + HAND.y * s }
  const idle = { x: hand.x + 34 * s, y: hand.y - 74 * s + Math.sin(clock * 2) * 3 * s }
  const drop = { x: bucket.x, y: bucket.y - 44 * s }

  let net = idle
  if (state.phase === 'fang') {
    const p = clamp01(state.time / NET_TIME)
    const caught = jumpPoint(l, state.jump, state.caughtAt)
    net = p < 0.3 ? caught : mixPoint(caught, drop, smooth(clamp01((p - 0.3) / 0.55)))
    if (p > 0.85) net = mixPoint(drop, idle, (p - 0.85) / 0.15)
  } else if (state.swing) {
    const target = { x: state.swing.x * width, y: state.swing.y * height }
    net = mixPoint(idle, target, Math.sin((state.swing.time / SWING_TIME) * Math.PI))
  }

  at(c, bucket, { scale: s }, () => drawBucket(c, landed))
  at(c, feet, { scale: s }, () => drawAngler(c, player, 'steht'))
  const holding = state.phase === 'fang' && state.time < NET_TIME * 0.85
  drawNet(c, hand, net, s, () => {
    if (holding) {
      at(c, { x: 0, y: 6 }, { scale: 0.8, rotate: Math.sin(clock * 20) * 0.2 }, () =>
        drawCatch(c, kind, Math.sin(clock * 20)),
      )
    }
  })
  at(c, feet, { scale: s }, () => drawArm(c, player))

  if (hint) {
    const target = jumpPoint(l, state.jump, t)
    if (target.y < l.streamY) at(c, target, { scale: s }, () => drawHint(c, tapping(clock * 1.5)))
  }
}

const surface = (l: Layout, x: number): Point => ({ x: l.field.width * x, y: l.streamY })

function drawNet(c: Ctx, hand: Point, net: Point, s: number, content: () => void): void {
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

function drawSlots(
  c: Ctx,
  l: Layout,
  kinds: readonly CatchKind[],
  sparkle: number,
  clock: number,
): void {
  const scale = l.slotGap / 104
  l.slots.forEach((slot, i) => {
    const kind = kinds[i]
    const jump = sparkle > 0 ? Math.abs(Math.sin(clock * 10 + i)) * 8 : 0
    at(c, { x: slot.x + 6 * scale, y: slot.y - jump }, { scale }, () =>
      kind ? drawCatch(c, kind) : drawEmptySlot(c),
    )
  })
  if (sparkle > 0) drawConfetti(c, l, 1 - sparkle / SPARKLE_TIME, 20)
}

function drawParty(c: Ctx, l: Layout, state: GameState): void {
  const { width, height } = l.field
  const t = state.time / PARTY_TIME
  const enter = smooth(clamp01(state.time / 0.4))
  c.save()
  c.globalAlpha = 0.45 * enter
  c.fillStyle = CREAM
  c.fillRect(0, 0, width, height)
  c.restore()

  const radius = Math.min(width, height) * 0.27 * enter
  const center = { x: width / 2, y: height * 0.54 }
  const size = Math.min(width, height) / 390
  state.box.slice(0, BOX_SIZE).forEach((kind, i) => {
    const angle = (i / BOX_SIZE) * Math.PI * 2 - Math.PI / 2 + t * 1.2
    const point = {
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
    }
    at(c, point, { scale: 1.05 * size * enter, rotate: Math.sin(state.time * 6 + i) * 0.2 }, () =>
      drawCatch(c, kind, Math.sin(state.time * 12 + i)),
    )
  })
  const hop = Math.abs(Math.sin(state.time * 6)) * 14 * size
  at(c, { x: center.x, y: center.y + 42 * size - hop }, { scale: 1.1 * size * enter }, () =>
    drawAngler(c, state.player, 'steht'),
  )
  drawConfetti(c, l, t, 46)
}

/** Papierschnipsel; Ort und Farbe folgen aus der Nummer, damit nichts gespeichert werden muss. */
function drawConfetti(c: Ctx, l: Layout, t: number, count: number): void {
  const { width, height } = l.field
  for (let i = 0; i < count; i++) {
    const start = ((i * 37) % 100) / 100
    const y = height * (t * (1 + start * 0.5) * 1.3 - start * 0.5)
    const x = width * (((i * 61) % 100) / 100) + Math.sin(t * 9 + i) * 14
    const color = CONFETTI[i % CONFETTI.length] ?? CREAM
    at(c, { x, y }, { scale: l.scale, rotate: i + t * 8 }, () =>
      fill(c, box(-5, -3, 10, 6, 1), color),
    )
  }
}
