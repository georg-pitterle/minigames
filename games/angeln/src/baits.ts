import type { Bait } from './abend'
import { box, CREAM, type Ctx, cut, fill, INK, oval, polygon, shape, stroke } from './paper'

const SPRINKLES: readonly [x: number, y: number, color: string][] = [
  [-12, -5, '#fffaf0'],
  [-5, -13, '#5fb3b6'],
  [6, -12, '#f4b942'],
  [13, -4, '#fffaf0'],
  [11, 7, '#5fb3b6'],
  [-1, 12, '#f4b942'],
  [-11, 6, '#8cc063'],
]

/** Köder, etwa 44 groß um den Nullpunkt. `clock` lässt die Socke müffeln. */
export function drawBait(c: Ctx, bait: Bait, clock: number): void {
  switch (bait) {
    case 'donut':
      drawDonut(c)
      return
    case 'kaese':
      drawCheese(c)
      return
    case 'socke':
      drawSock(c, clock)
  }
}

function ring(outer: number, inner: number): Path2D {
  return shape((p) => {
    p.arc(0, 0, outer, 0, Math.PI * 2)
    p.closePath()
    // Gegenläufig, damit das Loch offen bleibt.
    p.moveTo(inner, 0)
    p.arc(0, 0, inner, 0, Math.PI * 2, true)
    p.closePath()
  })
}

function drawDonut(c: Ctx): void {
  cut(c, ring(21, 6), '#d99a56', 4)
  cut(c, ring(18, 7.5), '#f287b5', 2)
  for (const [x, y, color] of SPRINKLES) fill(c, box(x - 2.5, y - 1.2, 5, 2.4, 1.2), color)
}

function drawCheese(c: Ctx): void {
  cut(c, polygon([-22, 2], [16, -17], [22, 2]), '#ffe08a', 4)
  cut(c, box(-22, 1, 44, 16, 2), '#f4b942', 3)
  for (const [x, y, r] of [
    [-11, 9, 4],
    [4, 6, 2.8],
    [14, 11, 3.6],
    [9, -5, 3],
  ] as const) {
    fill(c, oval(x, y, r), '#d9952a')
  }
}

function drawSock(c: Ctx, clock: number): void {
  const sock = shape((p) => {
    p.moveTo(-12, -20)
    p.lineTo(5, -20)
    p.lineTo(6, 2)
    p.quadraticCurveTo(22, 4, 21, 13)
    p.quadraticCurveTo(20, 21, 8, 20)
    p.lineTo(-5, 19)
    p.quadraticCurveTo(-13, 17, -12, 6)
    p.closePath()
  })
  cut(c, sock, CREAM, 4)
  c.save()
  c.clip(sock)
  for (const y of [-13, -3, 7]) fill(c, box(-16, y, 24, 5, 0), '#d9503f')
  fill(c, oval(19, 14, 7, 9), '#3f78b5')
  c.restore()
  fill(c, oval(3, 13, 2.6), INK)
  // Müffelschwaden steigen auf.
  c.save()
  for (const x of [-9, 1, 11]) {
    const sway = Math.sin(clock * 3 + x) * 2.5
    c.globalAlpha = 0.65 + Math.sin(clock * 2 + x) * 0.25
    stroke(
      c,
      shape((p) => {
        p.moveTo(x, -23)
        p.quadraticCurveTo(x + 4 + sway, -27, x, -30)
        p.quadraticCurveTo(x - 4 - sway, -34, x, -37)
      }),
      '#a5cf5a',
      2.4,
    )
  }
  c.restore()
}
