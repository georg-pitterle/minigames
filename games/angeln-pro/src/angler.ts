import type { Point } from '@walker/core'
import type { LevelId } from './levels'
import { type Ctx, ellipse, shape, vertical } from './paint'

/** Haltung in einem Bild. Alle Winkel im Bogenmaß, 0 zeigt nach rechts, negativ nach oben. */
export type Pose = {
  /** Oberkörper: positiv nach rechts geneigt. */
  lean: number
  rod: number
  /** 0 gerade bis 1 zum Halbkreis gebogen. */
  bend: number
  /** Dahin zieht die Schnur. */
  pull: Point
  /** Umdrehungen der Kurbel. */
  reel: number
  breath: number
  /** Statt der Rute ein Kescher, dessen Ring hier sitzt. */
  net?: Point
}

type Look = {
  jacket: readonly [string, string]
  legs: string
  rim: string
  hat: 'hut' | 'kappe' | 'muetze' | 'suedwester' | 'pelzmuetze' | 'kochmuetze'
  gear: 'rucksack' | 'kescher' | 'weste' | 'nichts'
  stance: 'stand' | 'sitzend' | 'breit'
  coat: boolean
}

/** Am Kirtag steht man selbst vor der Bude. */
export type AnglerId = Exclude<LevelId, 'kirtag'>

const LOOKS: Record<AnglerId, Look> = {
  bergsee: {
    jacket: ['#33424c', '#16202a'],
    legs: '#141c24',
    rim: '#ffd9a0',
    hat: 'hut',
    gear: 'rucksack',
    stance: 'stand',
    coat: false,
  },
  wildbach: {
    jacket: ['#5b5a3c', '#2c2f22'],
    legs: '#2a2d24',
    rim: '#ffe3a0',
    hat: 'kappe',
    gear: 'kescher',
    stance: 'stand',
    coat: false,
  },
  schilfsee: {
    jacket: ['#4a2f36', '#20131b'],
    legs: '#1a1018',
    rim: '#ffab62',
    hat: 'hut',
    gear: 'nichts',
    stance: 'sitzend',
    coat: false,
  },
  hafen: {
    jacket: ['#22344a', '#0e1826'],
    legs: '#0b131e',
    rim: '#a9cdf0',
    hat: 'muetze',
    gear: 'nichts',
    stance: 'stand',
    coat: true,
  },
  sturm: {
    jacket: ['#d1a52f', '#7a5a16'],
    legs: '#6b5015',
    rim: '#f4f0cf',
    hat: 'suedwester',
    gear: 'nichts',
    stance: 'breit',
    coat: true,
  },
  eisloch: {
    jacket: ['#a23b32', '#521c20'],
    legs: '#26303c',
    rim: '#b9f5d8',
    hat: 'pelzmuetze',
    gear: 'nichts',
    stance: 'sitzend',
    coat: false,
  },
  kanal: {
    jacket: ['#ee7f2c', '#a34a17'],
    legs: '#2b3440',
    rim: '#ffe9c2',
    hat: 'kappe',
    gear: 'weste',
    stance: 'stand',
    coat: false,
  },
  baer: {
    jacket: ['#4d6b8a', '#24384e'],
    legs: '#3a3f35',
    rim: '#fff3d2',
    hat: 'hut',
    gear: 'kescher',
    stance: 'breit',
    coat: false,
  },
  geysir: {
    jacket: ['#f1ece0', '#a79c94'],
    legs: '#2f3440',
    rim: '#ffd9b0',
    hat: 'kochmuetze',
    gear: 'nichts',
    stance: 'stand',
    coat: true,
  },
}

/** Grundfarbe mit schmaler Lichtkante oben rechts, ohne teuren Weichzeichner. */
function lit(c: Ctx, path: Path2D, base: string | CanvasGradient, rim: string, width = 2): void {
  c.fillStyle = rim
  c.fill(path)
  c.save()
  c.clip(path)
  c.translate(-width, width * 0.7)
  c.fillStyle = base
  c.fill(path)
  c.restore()
}

/** Ellbogen zwischen Schulter und Hand bei festen Armlängen. */
function elbow(from: Point, to: Point, upper: number, lower: number, side: number): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const d = Math.min(upper + lower - 0.5, Math.max(4, Math.hypot(dx, dy)))
  const a = (upper * upper - lower * lower + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, upper * upper - a * a)) * side
  return { x: from.x + (dx * a - dy * h) / d, y: from.y + (dy * a + dx * h) / d }
}

function arm(c: Ctx, from: Point, to: Point, side: number, look: Look): void {
  const mid = elbow(from, to, 30, 30, side)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const draw = (color: string, width: number, dx: number, dy: number) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(from.x + dx, from.y + dy)
    c.lineTo(mid.x + dx, mid.y + dy)
    c.lineTo(to.x + dx, to.y + dy)
    c.stroke()
  }
  draw(look.rim, 14.5, 0, 0)
  draw(look.jacket[1], 13, -0.9, 0.9)
  c.fillStyle = look.rim
  ellipse(c, to.x, to.y, 6.2, 6.2)
  c.fill()
  c.fillStyle = '#6e4c3b'
  ellipse(c, to.x - 0.8, to.y + 0.8, 5.6, 5.6)
  c.fill()
}

function legs(c: Ctx, look: Look): void {
  const wide = look.stance === 'breit' ? 9 : 0
  if (look.stance === 'sitzend') {
    lit(
      c,
      shape((p) => {
        p.moveTo(-26, -92)
        p.lineTo(24, -92)
        p.bezierCurveTo(52, -92, 58, -84, 56, -60)
        p.lineTo(58, -30)
        p.lineTo(-30, -30)
        p.closePath()
      }),
      look.legs,
      look.rim,
      1.6,
    )
    return
  }
  for (const side of [-1, 1]) {
    lit(
      c,
      shape((p) => {
        p.moveTo(side * 1, -92)
        p.lineTo(side * 25, -92)
        p.bezierCurveTo(side * 27, -58, side * (27 + wide), -30, side * (25 + wide), 0)
        p.lineTo(side * (34 + wide), 5)
        p.lineTo(side * (8 + wide), 5)
        p.bezierCurveTo(side * (7 + wide), -30, side * 5, -48, side * 1, -68)
        p.closePath()
      }),
      look.legs,
      look.rim,
      1.6,
    )
  }
}

function torso(c: Ctx, look: Look): void {
  const hem = look.coat ? -58 : -78
  const cloth = vertical(c, -162, hem, [0, look.jacket[0]], [1, look.jacket[1]])
  lit(
    c,
    shape((p) => {
      p.moveTo(-9, -162)
      p.bezierCurveTo(-24, -159, -34, -151, -35, -137)
      p.bezierCurveTo(-34, -116, -28, -100, -29 - (look.coat ? 5 : 0), hem)
      p.quadraticCurveTo(0, hem + 8, 28 + (look.coat ? 5 : 0), hem)
      p.bezierCurveTo(27, -100, 34, -118, 34, -138)
      p.bezierCurveTo(32, -152, 23, -159, 9, -162)
      p.closePath()
    }),
    cloth,
    look.rim,
    2.4,
  )
  c.strokeStyle = 'rgba(0,0,0,0.28)'
  c.lineWidth = 1.4
  c.beginPath()
  if (look.gear === 'kescher') {
    // Hosenträger der Wathose.
    c.moveTo(-17, -158)
    c.lineTo(14, -84)
    c.moveTo(17, -158)
    c.lineTo(-14, -84)
  } else {
    c.moveTo(0, -156)
    c.quadraticCurveTo(-2, -110, 0, hem + 3)
    c.moveTo(-24, -128)
    c.quadraticCurveTo(-14, -112, -20, -92)
    c.moveTo(24, -124)
    c.quadraticCurveTo(16, -110, 20, -92)
  }
  c.stroke()
}

function gear(c: Ctx, look: Look): void {
  if (look.gear === 'rucksack') {
    const cloth = vertical(c, -152, -88, [0, '#6b4a34'], [1, '#33231b'])
    lit(
      c,
      shape((p) => p.roundRect(-21, -150, 42, 60, 9)),
      cloth,
      look.rim,
      2,
    )
    lit(
      c,
      shape((p) => p.roundRect(-15, -118, 30, 24, 5)),
      '#4a3325',
      '#8d6a4c',
      1,
    )
    c.fillStyle = '#7c8a5a'
    c.beginPath()
    c.roundRect(-24, -160, 48, 12, 6)
    c.fill()
    c.strokeStyle = 'rgba(0,0,0,0.35)'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(-10, -160)
    c.lineTo(-10, -120)
    c.moveTo(10, -160)
    c.lineTo(10, -120)
    c.stroke()
  }
  if (look.gear === 'weste') {
    c.fillStyle = 'rgba(245,250,240,0.85)'
    c.fillRect(-30, -112, 59, 6)
    c.fillRect(-29, -96, 57, 6)
  }
  if (look.gear === 'kescher') {
    c.strokeStyle = '#8a6a42'
    c.lineWidth = 2.6
    ellipse(c, -16, -104, 13, 20, 0.2)
    c.stroke()
    c.strokeStyle = 'rgba(230,220,190,0.4)'
    c.lineWidth = 0.6
    for (let i = -10; i <= 10; i += 5) {
      c.beginPath()
      c.moveTo(-16 + i, -120)
      c.lineTo(-19 + i * 0.4, -86)
      c.stroke()
    }
  }
}

function head(c: Ctx, look: Look): void {
  const skin = shape((p) => p.ellipse(0, -176, 11.5, 14, 0, 0, Math.PI * 2))
  lit(c, skin, vertical(c, -190, -160, [0, '#3a2a24'], [1, '#6e4c3b']), look.rim, 1.8)
  const cloth = vertical(c, -206, -172, [0, look.jacket[0]], [1, look.jacket[1]])
  switch (look.hat) {
    case 'hut': {
      lit(
        c,
        shape((p) => {
          p.moveTo(-27, -180)
          p.bezierCurveTo(-18, -186, -14, -186, -13, -188)
          p.bezierCurveTo(-12, -202, -6, -206, 0, -204)
          p.bezierCurveTo(7, -206, 12, -201, 13, -188)
          p.bezierCurveTo(14, -186, 19, -185, 27, -180)
          p.bezierCurveTo(12, -174, -12, -174, -27, -180)
          p.closePath()
        }),
        cloth,
        look.rim,
        2,
      )
      c.fillStyle = '#a5522f'
      c.fillRect(-13, -190, 25, 4)
      return
    }
    case 'kappe':
      lit(
        c,
        shape((p) => {
          p.moveTo(-13, -180)
          p.bezierCurveTo(-14, -200, 12, -202, 13, -183)
          p.lineTo(27, -179)
          p.quadraticCurveTo(16, -176, 8, -177)
          p.closePath()
        }),
        vertical(c, -200, -176, [0, '#a5522f'], [1, '#5c2a1b']),
        look.rim,
        1.8,
      )
      return
    case 'muetze':
      lit(
        c,
        shape((p) => {
          p.moveTo(-14, -177)
          p.bezierCurveTo(-16, -200, -6, -205, 0, -204)
          p.bezierCurveTo(8, -205, 16, -198, 14, -177)
          p.quadraticCurveTo(0, -173, -14, -177)
          p.closePath()
        }),
        vertical(c, -204, -174, [0, '#8d3a3a'], [1, '#4a1f28']),
        look.rim,
        1.8,
      )
      c.fillStyle = 'rgba(0,0,0,0.25)'
      c.fillRect(-14, -184, 27, 2)
      return
    case 'pelzmuetze':
      lit(
        c,
        shape((p) => {
          p.moveTo(-15, -182)
          p.bezierCurveTo(-16, -206, 16, -206, 15, -182)
          p.lineTo(17, -166)
          p.quadraticCurveTo(13, -160, 9, -166)
          p.lineTo(8, -176)
          p.lineTo(-8, -176)
          p.lineTo(-9, -166)
          p.quadraticCurveTo(-13, -160, -17, -166)
          p.closePath()
        }),
        vertical(c, -206, -162, [0, '#7a5a3e'], [1, '#3e2a1e']),
        look.rim,
        1.8,
      )
      c.strokeStyle = '#c7a37a'
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(-15, -184)
      c.quadraticCurveTo(0, -189, 15, -184)
      c.stroke()
      return
    case 'kochmuetze':
      lit(
        c,
        shape((p) => {
          p.moveTo(-13, -180)
          p.lineTo(-14, -200)
          p.bezierCurveTo(-30, -206, -24, -226, -10, -220)
          p.bezierCurveTo(-6, -232, 8, -232, 11, -220)
          p.bezierCurveTo(26, -226, 28, -206, 14, -200)
          p.lineTo(13, -180)
          p.quadraticCurveTo(0, -176, -13, -180)
          p.closePath()
        }),
        vertical(c, -228, -178, [0, '#ffffff'], [1, '#c3b9b4']),
        look.rim,
        1.8,
      )
      return
    case 'suedwester':
      lit(
        c,
        shape((p) => {
          p.moveTo(-15, -184)
          p.bezierCurveTo(-14, -206, 14, -206, 15, -184)
          p.lineTo(27, -178)
          p.bezierCurveTo(16, -170, 6, -166, -4, -160)
          p.bezierCurveTo(-18, -160, -26, -168, -27, -174)
          p.closePath()
        }),
        cloth,
        look.rim,
        2,
      )
  }
}

const ROD_LENGTH = 205

/**
 * Angler von hinten, Nullpunkt zwischen den Füßen, rund 200 hoch. Gibt die Rutenspitze in
 * denselben Koordinaten zurück wie `at`; `pose.pull` ist ebenfalls eine Stelle in der Szene.
 */
export function drawAngler(c: Ctx, id: AnglerId, at: Point, scale: number, pose: Pose): Point {
  const look = LOOKS[id]
  const drop = look.stance === 'sitzend' ? 22 : 0
  const pull = { x: (pose.pull.x - at.x) / scale, y: (pose.pull.y - at.y) / scale }

  // Der Oberkörper dreht um die Hüfte, die Hände folgen.
  const cos = Math.cos(pose.lean)
  const sin = Math.sin(pose.lean)
  const turn = (x: number, y: number): Point => ({
    x: x * cos - (y + 86) * sin,
    y: x * sin + (y + 86) * cos - 86 + drop + pose.breath,
  })
  const grip = turn(50 + Math.cos(pose.rod) * 5, -118 + Math.sin(pose.rod) * 14)
  const dir = { x: Math.cos(pose.rod), y: Math.sin(pose.rod) }
  const reel = { x: grip.x - dir.x * 13 - dir.y * 7, y: grip.y - dir.y * 13 + dir.x * 7 }
  const crank = {
    x: reel.x + Math.cos(pose.reel * Math.PI * 2) * 6,
    y: reel.y + Math.sin(pose.reel * Math.PI * 2) * 6,
  }

  const bow = { x: grip.x + dir.x * ROD_LENGTH * 0.62, y: grip.y + dir.y * ROD_LENGTH * 0.62 }
  const away = Math.hypot(pull.x - bow.x, pull.y - bow.y) || 1
  const k = pose.bend * ROD_LENGTH * 0.44
  const hoop = pose.net && {
    x: (pose.net.x - at.x) / scale,
    y: (pose.net.y - at.y) / scale,
  }
  const tip = hoop ?? {
    x: grip.x + dir.x * ROD_LENGTH * (1 - 0.32 * pose.bend) + ((pull.x - bow.x) / away) * k,
    y: grip.y + dir.y * ROD_LENGTH * (1 - 0.32 * pose.bend) + ((pull.y - bow.y) / away) * k,
  }

  c.save()
  c.translate(at.x, at.y)
  c.scale(scale, scale)
  c.save()
  c.translate(0, drop)
  legs(c, look)
  c.restore()
  arm(c, turn(-27, -146), crank, -1, look)
  c.save()
  c.translate(0, -86 + drop + pose.breath)
  c.rotate(pose.lean)
  c.translate(0, 86)
  torso(c, look)
  gear(c, look)
  head(c, look)
  c.restore()
  if (hoop) drawNet(c, turn(20, -96), hoop)
  else {
    drawRod(c, grip, dir, bow, tip, look.rim)
    c.fillStyle = '#0d1218'
    ellipse(c, reel.x, reel.y, 7, 7)
    c.fill()
    c.strokeStyle = look.rim
    c.lineWidth = 1.2
    c.stroke()
  }
  arm(c, turn(26, -144), grip, 1, look)
  c.restore()
  return { x: at.x + tip.x * scale, y: at.y + tip.y * scale }
}

function drawRod(c: Ctx, grip: Point, dir: Point, bow: Point, tip: Point, rim: string): void {
  const spot = (t: number): Point => {
    const u = 1 - t
    return {
      x: u * u * grip.x + 2 * u * t * bow.x + t * t * tip.x,
      y: u * u * grip.y + 2 * u * t * bow.y + t * t * tip.y,
    }
  }
  c.lineCap = 'round'
  c.strokeStyle = '#7a5236'
  c.lineWidth = 6
  c.beginPath()
  c.moveTo(grip.x - dir.x * 30, grip.y - dir.y * 30)
  c.lineTo(grip.x + dir.x * 16, grip.y + dir.y * 16)
  c.stroke()
  const steps = 22
  for (const [color, extra, shift] of [
    [rim, 0.9, 0.5],
    ['#11161c', 0, 0],
  ] as const) {
    c.strokeStyle = color
    for (let i = 0; i < steps; i += 1) {
      const a = spot(i / steps)
      const b = spot((i + 1) / steps)
      c.lineWidth = 3.2 * (1 - i / steps) + 0.7 + extra
      c.beginPath()
      c.moveTo(a.x + shift, a.y - shift)
      c.lineTo(b.x + shift, b.y - shift)
      c.stroke()
    }
  }
}

/** Kescher mit ausziehbarem Stiel, `to` ist die Mitte des Rings. */
function drawNet(c: Ctx, from: Point, to: Point): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const far = Math.hypot(to.x - from.x, to.y - from.y)
  c.save()
  c.translate(from.x, from.y)
  c.rotate(angle)
  c.lineCap = 'round'
  for (const [color, width, end] of [
    ['#2c1d12', 5.4, 1],
    ['#a97a48', 3.4, 1],
    ['#d9dfe0', 3, 0.6],
  ] as const) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(end < 1 ? far * 0.45 : -16, 0)
    c.lineTo(far - 24, 0)
    c.stroke()
  }
  c.translate(far, 0)
  const bag = shape((p) => {
    p.moveTo(-25, 0)
    p.bezierCurveTo(-22, 40, 22, 40, 25, 0)
    p.ellipse(0, 0, 25, 17, 0, 0, Math.PI, true)
  })
  c.rotate(-angle)
  c.fillStyle = 'rgba(235,240,230,0.16)'
  c.fill(bag)
  c.save()
  c.clip(bag)
  c.strokeStyle = 'rgba(240,244,236,0.55)'
  c.lineWidth = 0.8
  for (let i = -60; i <= 60; i += 7) {
    c.beginPath()
    c.moveTo(i, -20)
    c.lineTo(i + 34, 42)
    c.moveTo(i, -20)
    c.lineTo(i - 34, 42)
    c.stroke()
  }
  c.restore()
  c.strokeStyle = '#e4e9e6'
  c.lineWidth = 3
  ellipse(c, 0, 0, 25, 17)
  c.stroke()
  c.restore()
}
