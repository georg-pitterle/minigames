import type { Point } from '@walker/core'
import {
  drawAngler,
  drawArm,
  drawBucket,
  drawCatch,
  drawFish,
  drawHint,
  HAND,
  isFishKind,
} from './figures'
import { hookX, type Layout } from './layout'
import {
  at,
  box,
  CREAM,
  type Ctx,
  cut,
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
  drawFloat,
  drawLanding,
  drawLine,
  drawRings,
  drawRod,
  mix,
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
  WATER,
} from './props'
import {
  CAST_TIME,
  CATCH_TIME,
  nibbleStrength,
  RESIST_TIME,
  type StegState,
  WOBBLE_TIME,
} from './steg'

const SEA_SKY: SkyLook = {
  top: '#bfe3e6',
  bottom: '#f3f3df',
  sun: '#f7c65f',
  cloud: '#ffffff',
  hills: ['#a9d3d6', '#7dbcc6'],
  trees: [],
}
const SEA_WATER = ['#58abc0', '#3a8fb0', '#2a739b', '#1f5a84', '#18466c', '#123556']

/** Offenes Meer: Der Angler sitzt am Bug eines Kutters, in der Ferne steht ein Leuchtturm. */
function paintSea(c: Ctx, l: Layout): void {
  const { width } = l.field
  const s = l.scale
  paintSky(c, l, l.waterY, SEA_SKY)
  at(c, { x: width * 0.86, y: l.waterY - 26 * s }, { scale: s }, () => {
    cut(c, oval(0, 26, 46, 26), '#b9a28a', 5)
    cut(c, polygon([-13, 6], [-8, -66], [8, -66], [13, 6]), CREAM, 4)
    cut(c, polygon([-11, -16], [-9.4, -36], [9.4, -36], [11, -16]), '#d9503f', 1)
    cut(c, box(-11, -72, 22, 7, 2), '#3e5c76', 2)
    cut(c, box(-7, -88, 14, 16, 2), '#ffd97a', 2)
    cut(c, polygon([-11, -87], [0, -101], [11, -87]), '#d9503f', 3)
  })
  at(c, { x: width * 0.6, y: l.waterY - 22 * s }, { scale: 0.8 * s }, () => {
    cut(c, polygon([-2, -6], [-2, -56], [-32, -10]), CREAM, 3)
    cut(c, polygon([3, -6], [3, -48], [26, -10]), '#ef7f64', 3)
    cut(c, polygon([-32, -4], [30, -4], [20, 10], [-22, 10]), WOOD, 3)
  })
  paintDepth(c, l, SEA_WATER, '#c9ab82')
  paintGarden(c, l, ['#2f8577', '#58a68b'])
  paintStones(c, l, ['#8d8590', '#a79ca3'])

  const { right, y } = l.deck
  at(c, { x: 16 * s, y }, { scale: s }, () => {
    cut(c, box(-3, -118, 6, 122, 2), WOOD_DARK, 3)
    cut(c, polygon([3, -116], [40, -104], [3, -92]), '#f4b942', 3)
  })
  const hull = shape((p) => {
    p.moveTo(-20, y)
    p.lineTo(right + 14 * s, y)
    p.quadraticCurveTo(right - 6 * s, y + 62 * s, right - 46 * s, y + 78 * s)
    p.lineTo(-20, y + 78 * s)
    p.closePath()
  })
  cut(c, hull, CREAM, 8)
  c.save()
  c.clip(hull)
  c.fillStyle = '#c23f31'
  c.fillRect(-20, y + 34 * s, right + 60 * s, 60 * s)
  c.restore()
  cut(c, box(-20, y - 1 * s, right + 36 * s, 10 * s, 4), '#3e5c76', 3)
}

function paintSteg(c: Ctx, l: Layout): void {
  paintSky(c, l, l.waterY)
  paintDepth(c, l, WATER, '#e3c08c')
  paintGarden(c, l, ['#6aa84f', '#8cc063'])
  paintStones(c, l, ['#b9a28a', '#cdb79c'])
  paintPier(c, l)
}

/** Maßstab der Riesenfische, mehr als das Anderthalbfache eines Fischs am Steg. */
const BIG = 1.9

/** So dicht unter die Oberfläche kommt der Riese beim letzten Zug. */
const surfaceY = (l: Layout): number => l.waterY + 74 * l.scale

/** Wie weit der Riese schon oben ist, 0 bis 1. Züge und Zurückrutschen gleiten weich. */
function pulledUp({ time, duration, tugs, tugsNeeded }: StegState): number {
  if (tugs === 0) return 0
  const up = smooth(clamp01(time / 0.4))
  const slip = smooth(clamp01(time - duration + 1))
  return (tugs - 1 + up - slip) / tugsNeeded
}

/** Steg und Meer: dieselbe Rute, am Meer größer und mit Drill. */
export function drawSteg(view: View, state: StegState): void {
  const { c, l, player, landed, clock, hint, backdrops } = view
  const s = l.scale
  const sea = state.tugsNeeded > 0
  if (sea) backdrops.draw(c, 'meer', (target) => paintSea(target, l))
  else backdrops.draw(c, 'steg', (target) => paintSteg(target, l))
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
  const pulling = phase === 'biss' || phase === 'drill'
  const strain = sea && pulling ? 30 : 16
  const bend = pulling ? strain + Math.sin(clock * 18) * 3 : phase === 'fang' ? -14 : 0
  const reach = Math.min(118 * s, Math.max(60 * s, rest.x - hand.x))
  const tip = { x: hand.x + reach, y: hand.y + (-74 + bend) * s }
  drawRod(c, hand, tip, (sea ? 7 : 5) * s)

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
    const from = sea ? { x: hook.x, y: surfaceY(l) } : hook
    const p = clamp01(state.time / CATCH_TIME)
    drawLanding(c, l, state.kind, { tip, hook: from, bucket }, p, sea ? BIG : 1.15)
  } else {
    drawFishing(c, l, state, { tip, rest, hook }, t, clock)
  }
  at(c, seat, { scale: s }, () => drawArm(c, player))

  if (hint) {
    const target = pulling
      ? { x: rest.x, y: l.waterY + 26 * s }
      : { x: hookX(l, 0.5), y: mix(l.waterY, l.groundY, 0.35) }
    at(c, target, { scale: s }, () => drawHint(c, tapping(clock)))
  }
}

/** Warten, Biss und Drill: Schwimmer, Schnur und der Fisch, der zum Haken schwimmt. */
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
  const drill = state.phase === 'drill'
  const bites = state.phase === 'biss' || drill
  const size = state.tugsNeeded > 0 ? BIG : 1.1
  // Solange sich der Riese wehrt, reißt er an der Schnur; danach ist er kurz müde.
  const fights = drill && state.time < RESIST_TIME
  const wobble = Math.sin(state.wobble * 30) * (state.wobble / WOBBLE_TIME) * 6
  const dive = bites ? 34 + Math.sin(clock * 14) * 4 : nibbleStrength(state) * 9
  const float = { x: rest.x, y: rest.y + (dive + wobble + Math.sin(clock * 2.4) * 1.5) * s }
  const bait = { x: hook.x, y: mix(hook.y + dive * s, surfaceY(l), drill ? pulledUp(state) : 0) }
  if (fights) bait.x += Math.sin(clock * 40) * 5 * s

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
  const fromLeft = rest.x > l.field.width / 2
  // Nach links gespiegelt zeigt die Nase immer zum Haken.
  const side = fromLeft ? -1 : 1
  const mouth = { x: bait.x + side * 31 * size * s, y: bait.y + 8 * s }
  const start = { x: fromLeft ? -60 * size * s : l.field.width + 60 * size * s, y: hook.y + 70 * s }
  const arrive = bites ? 1 : smooth(clamp01(t / 0.62)) * 0.94
  const fish = mixPoint(start, mouth, arrive)
  const pose = { scale: size * s, flip: side > 0, rotate: bites ? side * 0.3 : 0 }
  if (!bites && arrive < 0.9) fish.y += Math.sin(clock * 3) * 4 * s
  if (!isFishKind(state.kind)) pose.rotate = Math.sin(clock * 1.5) * 0.3
  at(c, fish, isFishKind(state.kind) ? pose : { ...pose, flip: false }, () =>
    drawCatch(c, state.kind, Math.sin(clock * (fights ? 34 : bites ? 16 : 9))),
  )
  if (bites) drawBubbles(c, { x: bait.x - side * 14 * s, y: bait.y }, s, clock)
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
