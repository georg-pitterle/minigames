import { type BootState, HAUL_TIME } from './boot'
import { drawAngler, drawArm, drawBucket, drawCatch, drawHint, HAND, isFishKind } from './figures'
import type { Layout } from './layout'
import {
  at,
  box,
  type Ctx,
  cut,
  fill,
  oval,
  polygon,
  shape,
  stroke,
  WOOD,
  WOOD_DARK,
} from './paper'
import {
  clamp01,
  drawBubbles,
  drawLanding,
  drawLine,
  drawRod,
  paintDepth,
  paintGarden,
  paintSky,
  paintStones,
  type SkyLook,
  tapping,
  type View,
} from './props'
import { inPool } from './swimmers'

const LAKE_SKY: SkyLook = {
  top: '#cfe6dc',
  bottom: '#fbf1dc',
  sun: '#f6bd5c',
  cloud: '#ffffff',
  hills: ['#b5cfae', '#7fae93'],
  trees: [
    [0.12, 0.9, '#5f8f74'],
    [0.24, 0.7, '#6c9b7e'],
    [0.9, 1, '#4f7f68'],
  ],
}
const LAKE_WATER = ['#8ecbd6', '#62aec4', '#4391b0', '#317599', '#265d80']
/** Waagrechter Abstand von der Hand zur Rutenspitze. */
const ROD_REACH = 50

function paintLake(c: Ctx, l: Layout): void {
  paintSky(c, l, l.waterY, LAKE_SKY)
  paintDepth(c, l, LAKE_WATER, '#dcc08f')
  paintGarden(c, l, ['#4f9a68', '#86bf74'])
  paintStones(c, l, ['#a79a8c', '#c2b5a3'])
}

export function drawBoot(view: View, state: BootState): void {
  const { c, l, player, landed, clock, hint, backdrops } = view
  const s = l.scale
  backdrops.draw(c, 'boot', (target) => paintLake(target, l))

  const hauling = state.phase === 'fang'
  state.fish.forEach((fish, i) => {
    if (hauling && i === state.caught) return
    const point = inPool(l.lake, fish)
    point.y += Math.sin(clock * 2 + i * 2) * 4 * s
    const swims = isFishKind(fish.kind)
    const rotate = swims ? 0 : Math.sin(clock * 1.5 + i) * 0.25
    at(c, point, { scale: 0.95 * s, flip: swims && fish.dir < 0, rotate }, () =>
      drawCatch(c, fish.kind, Math.sin(clock * 9 + i)),
    )
  })

  // Das Boot folgt dem Haken: Seine Rutenspitze steht immer senkrecht darüber.
  const hook = inPool(l.lake, state.hook)
  const rows = Math.abs(state.target.x - state.hook.x) * l.lake.width > 3
  const boat = {
    x: hook.x - (HAND.x + ROD_REACH) * s,
    y: l.waterY - 10 * s + Math.sin(clock * 2) * 2 * s,
  }
  const hand = { x: boat.x + HAND.x * s, y: boat.y + HAND.y * s }
  const tip = { x: hook.x, y: hand.y - (hauling ? 66 : 54) * s }
  const bucket = { x: boat.x - 42 * s, y: boat.y + 6 * s }

  drawRod(c, hand, tip, 5 * s)
  at(c, bucket, { scale: s * 0.9 }, () => drawBucket(c, landed))
  at(c, boat, { scale: s }, () => {
    drawAngler(c, player, 'im Boot')
    paintHull(c)
    drawOar(c, rows ? Math.sin(clock * 9) : 0)
    drawArm(c, player)
  })

  if (hauling) {
    drawLanding(c, l, state.kind, { tip, hook, bucket }, clamp01(state.time / HAUL_TIME))
  } else {
    drawLine(c, tip, hook, 0, s)
    drawBait(c, hook.x, hook.y, s)
    if (state.lure > 0) drawBubbles(c, hook, s, clock)
  }

  const nearest = state.fish[1] ?? state.fish[0]
  if (hint && nearest) {
    at(c, inPool(l.lake, nearest), { scale: s }, () => drawHint(c, tapping(clock)))
  }
}

function paintHull(c: Ctx): void {
  cut(
    c,
    shape((p) => {
      p.moveTo(-76, -7)
      p.lineTo(72, -9)
      p.quadraticCurveTo(62, 28, 34, 31)
      p.lineTo(-50, 31)
      p.quadraticCurveTo(-70, 26, -76, -7)
      p.closePath()
    }),
    WOOD,
    6,
  )
  cut(c, polygon([-79, -10], [76, -12], [74, -3], [-77, -1]), '#d9503f', 2)
  stroke(c, polygon([-64, 13], [60, 12]), 'rgba(90, 50, 30, 0.35)', 2)
}

function drawOar(c: Ctx, swing: number): void {
  at(c, { x: -14, y: -4 }, { rotate: 0.5 + swing * 0.45 }, () => {
    cut(c, box(-2.5, -26, 5, 66, 2), WOOD_DARK, 2)
    cut(c, oval(0, 46, 7, 14), WOOD_DARK, 2)
  })
}

/** Köder: ein kleiner Wurm, damit der Haken im tiefen Wasser auffällt. */
function drawBait(c: Ctx, x: number, y: number, s: number): void {
  at(c, { x, y }, { scale: s }, () => {
    cut(c, oval(0, 0, 8), '#e8503a', 3)
    fill(c, oval(-2.5, -3, 2.5), 'rgba(255, 255, 255, 0.7)')
  })
}
