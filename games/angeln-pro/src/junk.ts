import type { JunkKind } from './kanal'
import { type Ctx, ellipse, vertical } from './paint'
import { createSprites } from './sprites'

/** Schrott aus dem Kanal, jeweils mittig und rund 100 breit. */
const line = (c: Ctx, color: string, width: number, ...points: [number, number][]) => {
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.stroke()
}
const ring = (c: Ctx, x: number, y: number, r: number, color: string, width: number) => {
  c.strokeStyle = color
  c.lineWidth = width
  ellipse(c, x, y, r, r)
  c.stroke()
}
const disc = (c: Ctx, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color
  ellipse(c, x, y, r, r)
  c.fill()
}

const PAINT: Record<JunkKind, (c: Ctx) => void> = {
  rad(c) {
    for (const x of [-30, 30]) {
      ring(c, x, 14, 20, '#22282a', 4.5)
      ring(c, x, 14, 17, '#9aa3a0', 1.4)
      for (let a = 0; a < Math.PI; a += Math.PI / 5) {
        const [dx, dy] = [Math.cos(a) * 17, Math.sin(a) * 17]
        line(c, 'rgba(190,198,192,0.6)', 0.8, [x - dx, 14 - dy], [x + dx, 14 + dy])
      }
    }
    const frame = '#2f8f7a'
    line(c, frame, 4, [-30, 14], [-14, -14], [19, -16], [-3, 14], [-30, 14])
    line(c, frame, 4, [-3, 14], [-16, -21])
    line(c, frame, 4, [30, 14], [17, -25])
    line(c, '#22282a', 5, [-24, -22], [-8, -22])
    line(c, '#22282a', 4, [17, -25], [28, -29], [31, -23])
    disc(c, -3, 14, 4.5, '#9aa3a0')
  },
  scooter(c) {
    line(c, '#2a2f33', 7, [-32, 22], [22, 22], [31, 16])
    line(c, '#7dd44a', 5, [31, 18], [22, -38])
    line(c, '#22282a', 5, [10, -40], [34, -36])
    disc(c, -34, 26, 8.5, '#22282a')
    disc(c, 34, 26, 8.5, '#22282a')
    disc(c, -34, 26, 3, '#9aa3a0')
    disc(c, 34, 26, 3, '#9aa3a0')
    c.fillStyle = '#7dd44a'
    c.fillRect(-24, 17, 40, 3.5)
    line(c, '#7dd44a', 4, [-40, 15], [-29, 14])
  },
  wagen(c) {
    const steel = '#aab4b8'
    c.fillStyle = 'rgba(170,180,184,0.4)'
    c.beginPath()
    c.moveTo(-34, -20)
    c.lineTo(42, -12)
    c.lineTo(32, 12)
    c.lineTo(-24, 12)
    c.fill()
    for (let i = 0; i <= 8; i += 1) {
      const t = i / 8
      line(c, steel, 1.6, [-34 + 76 * t, -20 + 8 * t], [-24 + 56 * t, 12])
    }
    for (const t of [0, 0.35, 0.7, 1]) {
      line(c, steel, 1.8, [-34 + 10 * t, -20 + 32 * t], [42 - 10 * t, -12 + 24 * t])
    }
    line(c, '#c9402f', 5.5, [-48, -30], [-36, -26])
    line(c, steel, 3, [-40, -28], [-34, -20], [-24, 12], [-26, 22], [32, 22])
    for (const x of [-24, 30]) disc(c, x, 28, 5.5, '#22282a')
  },
  deckel(c) {
    c.fillStyle = '#2b3032'
    ellipse(c, 0, 4, 38, 30)
    c.fill()
    c.fillStyle = vertical(c, -30, 26, [0, '#8b9290'], [1, '#4a5152'])
    ellipse(c, 0, 0, 38, 29)
    c.fill()
    for (const r of [0.82, 0.5]) {
      c.strokeStyle = '#2b3032'
      c.lineWidth = 2.4
      ellipse(c, 0, 0, 38 * r, 29 * r)
      c.stroke()
    }
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      line(
        c,
        '#2b3032',
        2.4,
        [Math.cos(a) * 20, Math.sin(a) * 15],
        [Math.cos(a) * 30, Math.sin(a) * 23],
      )
    }
  },
  tresor(c) {
    c.fillStyle = '#1d2326'
    c.fillRect(-38, 30, 16, 8)
    c.fillRect(22, 30, 16, 8)
    c.fillStyle = vertical(c, -36, 34, [0, '#6e7c86'], [1, '#37424a'])
    c.beginPath()
    c.roundRect(-42, -36, 84, 68, 6)
    c.fill()
    c.strokeStyle = '#20292e'
    c.lineWidth = 3
    c.beginPath()
    c.roundRect(-33, -28, 66, 52, 4)
    c.stroke()
    disc(c, -8, -2, 13, '#c9ced0')
    disc(c, -8, -2, 9, '#3a444a')
    for (let a = 0; a < 6; a += 1) {
      const t = (a * Math.PI) / 3
      line(c, '#c9ced0', 1.4, [-8, -2], [-8 + Math.cos(t) * 8, -2 + Math.sin(t) * 8])
    }
    line(c, '#d9b45a', 5, [18, -12], [18, 8])
  },
  topf(c) {
    line(c, '#22282a', 5, [-34, -6], [-26, -6])
    line(c, '#22282a', 5, [26, -6], [34, -6])
    c.fillStyle = vertical(c, -14, 22, [0, '#d5654a'], [1, '#7a2c20'])
    c.beginPath()
    c.roundRect(-26, -14, 52, 36, 7)
    c.fill()
    c.fillStyle = '#e9e2d2'
    ellipse(c, 0, -14, 26, 6)
    c.fill()
    c.fillStyle = '#2b1a16'
    ellipse(c, 0, -13.5, 22, 4.4)
    c.fill()
  },
  schild(c) {
    line(c, '#8e9896', 5, [0, 0], [6, 44])
    disc(c, 0, -14, 26, '#c23a2c')
    disc(c, 0, -14, 19, '#efeadc')
    c.fillStyle = '#20262a'
    c.font = '700 21px system-ui, sans-serif'
    c.textAlign = 'center'
    c.fillText('30', 0, -6.5)
  },
}

/** Mittig um den Nullpunkt; bei `scale` 1 rund 100 breit. */
export const drawJunk = createSprites<JunkKind>({ w: 116, h: 104 }, (c, kind) => PAINT[kind](c))

/** Hufeisenmagnet, Pole nach unten, rund 40 hoch. */
export function drawMagnet(c: Ctx, scale: number): void {
  c.save()
  c.scale(scale, scale)
  c.lineCap = 'butt'
  for (const [color, width] of [
    ['#5c1712', 13],
    ['#d23c2c', 10],
  ] as const) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(-12, 9)
    c.lineTo(-12, -3)
    c.arc(0, -3, 12, Math.PI, 0)
    c.lineTo(12, 9)
    c.stroke()
  }
  c.fillStyle = '#d9dfe0'
  c.fillRect(-17, 7, 10, 8)
  c.fillRect(7, 7, 10, 8)
  c.restore()
}
