import type { Point } from '@walker/core'
import { type BachState, jumpPoint, NET_TIME, SWING_TIME } from './bach'
import { drawAngler, drawArm, drawBucket, drawCatch, drawHint, HAND } from './figures'
import type { Layout } from './layout'
import { at, type Ctx, cut, fill, oval, shape, sheet } from './paper'
import {
  clamp01,
  drawNet,
  drawSplash,
  mix,
  mixPoint,
  paintSky,
  paintWeed,
  smooth,
  tapping,
  type View,
  WATER,
} from './props'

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

export function drawBach(view: View, state: BachState): void {
  const { c, l, player, landed, clock, hint, backdrops } = view
  const s = l.scale
  const { width, height } = l.field
  backdrops.draw(c, 'bach-hinten', (target) => paintBachBack(target, l))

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
  backdrops.draw(c, 'bach-vorn', (target) => paintBachFront(target, l))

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
