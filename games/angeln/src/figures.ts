import type { CatchKind, FishKind } from './catches'
import { at, box, CREAM, type Ctx, cut, fill, INK, oval, polygon, shape, stroke } from './paper'

const FISH_COLORS: Record<FishKind, { body: string; trim: string }> = {
  gelb: { body: '#f4b942', trim: '#e08a2e' },
  koralle: { body: '#ef7f64', trim: '#cf5744' },
  mint: { body: '#b7dfd0', trim: '#6fb3a5' },
  leucht: { body: '#8ff0df', trim: '#35b8ad' },
  glueh: { body: '#ffb3dc', trim: '#e070b0' },
  thun: { body: '#8db4e0', trim: '#4a78b5' },
  lachs: { body: '#f79a7c', trim: '#a8506a' },
}

type Hat = 'kappe' | 'suedwester' | 'strohhut' | 'bommel'
type Angler = { shirt: string; sleeve: string; hat: Hat; hatColor: string; trim: string }

/** Farbe und Hut unterscheiden die Spieler doppelt, auch ohne Farbsehen. */
const ANGLERS: readonly Angler[] = [
  { shirt: '#d9503f', sleeve: '#e2614f', hat: 'kappe', hatColor: '#c23f31', trim: '#a93227' },
  { shirt: '#3f78b5', sleeve: '#5089c6', hat: 'suedwester', hatColor: '#2f5f95', trim: '#264e7c' },
  { shirt: '#eeb23c', sleeve: '#f5c35c', hat: 'strohhut', hatColor: '#ecd296', trim: '#c9724a' },
  { shirt: '#5f9e5a', sleeve: '#74b06e', hat: 'bommel', hatColor: '#3f7d4c', trim: '#f2a65a' },
]

const fishBody = () =>
  shape((p) => {
    p.moveTo(-30, 0)
    p.bezierCurveTo(-18, -24, 18, -22, 32, 0)
    p.bezierCurveTo(18, 22, -18, 24, -30, 0)
    p.closePath()
  })

const fishTail = () =>
  shape((p) => {
    p.moveTo(-24, 0)
    p.quadraticCurveTo(-44, -22, -48, -18)
    p.quadraticCurveTo(-42, 0, -48, 18)
    p.quadraticCurveTo(-44, 22, -24, 0)
    p.closePath()
  })

/** Fisch, Nase nach rechts, etwa 80 breit um den Nullpunkt. `wag` bewegt die Schwanzflosse. */
export function drawFish(c: Ctx, kind: FishKind, wag = 0): void {
  const { body, trim } = FISH_COLORS[kind]
  c.save()
  c.translate(-24, 0)
  c.scale(1 - Math.abs(wag) * 0.3, 1)
  c.rotate(wag * 0.25)
  c.translate(24, 0)
  cut(c, fishTail(), trim, 3)
  c.restore()

  const outline = fishBody()
  cut(c, outline, body, 4)
  c.save()
  c.clip(outline)
  for (const x of [-15, -3]) {
    fill(
      c,
      shape((p) => p.ellipse(x, 0, 3.6, 30, 0.15, 0, Math.PI * 2)),
      trim,
    )
  }
  c.restore()
  cut(
    c,
    shape((p) => {
      p.moveTo(8, 4)
      p.quadraticCurveTo(-2, 18, -7, 9)
      p.closePath()
    }),
    trim,
    2,
  )
  fill(c, oval(18, -4, 5), '#ffffff')
  fill(c, oval(19, -4, 2.6), INK)
}

/** Leerer Platz in der Fischkiste. */
export function drawEmptySlot(c: Ctx): void {
  c.save()
  c.globalAlpha = 0.75
  fill(c, fishTail(), CREAM)
  fill(c, fishBody(), CREAM)
  c.restore()
}

export function drawCatch(c: Ctx, kind: CatchKind, wag = 0): void {
  switch (kind) {
    case 'stiefel':
      cut(
        c,
        shape((p) => {
          p.moveTo(-18, -26)
          p.lineTo(6, -26)
          p.lineTo(7, 2)
          p.quadraticCurveTo(28, 2, 29, 20)
          p.lineTo(-18, 20)
          p.closePath()
        }),
        '#5f9e5a',
        4,
      )
      cut(c, box(-21, -30, 30, 9, 4), '#74b06e', 2)
      cut(c, box(-20, 18, 51, 7, 3), '#3f6b46', 2)
      return
    case 'ente':
      cut(
        c,
        shape((p) => {
          p.moveTo(-32, -8)
          p.quadraticCurveTo(-14, 2, 2, -4)
          p.quadraticCurveTo(30, -4, 26, 12)
          p.quadraticCurveTo(20, 26, -6, 25)
          p.quadraticCurveTo(-32, 22, -32, -8)
          p.closePath()
        }),
        '#ffd24a',
        4,
      )
      cut(c, polygon([22, -18], [38, -12], [22, -7]), '#e8703a', 2)
      cut(c, oval(12, -14, 15), '#ffd24a', 3)
      cut(c, oval(-8, 9, 12, 7), '#f0b429', 2)
      fill(c, oval(17, -17, 2.8), INK)
      return
    case 'schatz':
      cut(c, box(-27, -4, 54, 27, 3), '#a4653a', 4)
      cut(
        c,
        shape((p) => {
          p.moveTo(-29, -4)
          p.quadraticCurveTo(-29, -26, 0, -26)
          p.quadraticCurveTo(29, -26, 29, -4)
          p.closePath()
        }),
        '#b67a4d',
        3,
      )
      cut(c, box(-29, -7, 58, 6, 2), '#f4b942', 2)
      cut(c, box(-7, -10, 14, 15, 3), '#ffd97a', 2)
      fill(c, oval(0, -3, 2.4), INK)
      return
    default:
      drawFish(c, kind, wag)
  }
}

function drawHat(c: Ctx, { hat, hatColor, trim }: Angler): void {
  const dome = (top: number) =>
    shape((p) => {
      p.moveTo(-20, -72)
      p.bezierCurveTo(-20, top, 24, top, 25, -72)
      p.closePath()
    })
  switch (hat) {
    case 'kappe':
      cut(c, dome(-100), hatColor, 4)
      cut(c, box(8, -76, 32, 7, 4), trim, 3)
      return
    case 'suedwester':
      cut(c, dome(-104), hatColor, 4)
      cut(
        c,
        shape((p) => {
          p.moveTo(-36, -58)
          p.quadraticCurveTo(-26, -78, 2, -78)
          p.quadraticCurveTo(26, -78, 34, -67)
          p.quadraticCurveTo(4, -73, -36, -58)
          p.closePath()
        }),
        trim,
        3,
      )
      return
    case 'strohhut':
      cut(c, oval(3, -73, 37, 7), hatColor, 4)
      cut(
        c,
        shape((p) => {
          p.moveTo(-15, -74)
          p.bezierCurveTo(-14, -100, 20, -100, 21, -74)
          p.closePath()
        }),
        hatColor,
        2,
      )
      cut(c, box(-15, -80, 36, 6, 1), trim, 1)
      return
    case 'bommel':
      cut(c, oval(3, -99, 9), trim, 3)
      cut(c, dome(-104), hatColor, 4)
      cut(c, box(-22, -78, 50, 10, 5), trim, 3)
  }
}

/**
 * Angler, etwa 100 hoch. Sitzend liegt der Nullpunkt auf der Sitzfläche und die Hand bei
 * `HAND`; stehend ist er am unteren Rand des Pullovers.
 */
export function drawAngler(
  c: Ctx,
  player: number,
  pose: 'sitzt' | 'steht' | 'im Boot',
  step = 0,
): void {
  const angler = ANGLERS[player % ANGLERS.length] ?? ANGLERS[0]
  if (!angler) return
  const sits = pose !== 'steht'

  // Im Boot verschwinden die Beine hinter der Bordwand.
  if (pose === 'sitzt') {
    cut(
      c,
      shape((p) => {
        p.roundRect(-4, -8, 42, 15, 7)
        p.roundRect(27, -6, 14, 42, 7)
      }),
      '#3e5c76',
      3,
    )
    cut(c, box(25, 30, 24, 12, 6), '#7a4a34', 3)
  } else if (pose === 'steht') {
    const lift = Math.sin(step) * 5
    cut(c, box(-13, -6 - Math.max(0, lift), 11, 28, 5), '#3e5c76', 3)
    cut(c, box(2, -6 - Math.max(0, -lift), 11, 28, 5), '#3e5c76', 3)
  }

  cut(
    c,
    shape((p) => {
      p.moveTo(-18, 4)
      p.quadraticCurveTo(-22, -48, 0, -50)
      p.quadraticCurveTo(22, -48, 18, 4)
      p.closePath()
    }),
    angler.shirt,
    4,
  )
  cut(c, oval(3, -65, 21), '#f3c9a5', 4)
  fill(c, oval(12, -63, 2.4), INK)
  if (!sits) fill(c, oval(-3, -63, 2.4), INK)
  const mouth = sits ? 13 : 5
  stroke(
    c,
    shape((p) => {
      p.moveTo(mouth - 5, -55)
      p.quadraticCurveTo(mouth, -50, mouth + 5, -55)
    }),
    INK,
    2,
  )
  fill(c, oval(sits ? 0 : -9, -56, 3.6), 'rgba(217, 80, 63, 0.35)')
  drawHat(c, angler)
}

/** Handpunkt relativ zum Nullpunkt des Anglers, für Rute und Kescher. */
export const HAND = { x: 37, y: -26 }

/** Der vordere Arm; er liegt über Rute oder Kescherstiel. */
export function drawArm(c: Ctx, player: number): void {
  const angler = ANGLERS[player % ANGLERS.length] ?? ANGLERS[0]
  if (!angler) return
  cut(c, polygon([-6, -38], [34, -32], [33, -20], [-6, -22]), angler.sleeve, 3)
  cut(c, oval(HAND.x, HAND.y, 6.5), '#f3c9a5', 2)
}

export function drawBucket(c: Ctx, kinds: readonly CatchKind[]): void {
  const last = kinds.slice(-2)
  last.forEach((kind, i) => {
    at(c, { x: -8 + i * 16, y: -24 }, { scale: 0.42, rotate: isFishKind(kind) ? -1.4 : 0 }, () =>
      drawCatch(c, kind),
    )
  })
  cut(c, polygon([-23, -26], [23, -26], [17, 0], [-17, 0]), '#6f8fa8', 4)
  cut(c, box(-26, -31, 52, 8, 4), '#8daabf', 3)
}

export function isFishKind(kind: CatchKind): kind is FishKind {
  return kind in FISH_COLORS
}

/** Zeigende Hand, die Fingerspitze liegt im Nullpunkt. `press` von 0 (oben) bis 1 (tippt). */
export function drawHint(c: Ctx, press: number): void {
  if (press > 0.6) {
    const spread = (press - 0.6) / 0.4
    c.save()
    c.globalAlpha = 0.8
    stroke(c, oval(0, 0, 14 + spread * 12), CREAM, 4)
    c.restore()
  }
  c.save()
  c.translate((1 - press) * 12, (1 - press) * 20)
  c.rotate(-0.35)
  cut(
    c,
    shape((p) => {
      p.roundRect(-7, 0, 14, 44, 7)
      p.roundRect(-9, 26, 42, 36, 14)
      p.roundRect(5, 20, 13, 26, 6.5)
      p.roundRect(16, 23, 12, 24, 6)
    }),
    '#fbdcc0',
    7,
  )
  cut(c, box(-7, 58, 38, 18, 5), '#d9503f', 3)
  c.restore()
}
