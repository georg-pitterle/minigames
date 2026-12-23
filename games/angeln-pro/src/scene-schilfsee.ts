import { toScene } from './layout'
import {
  type Art,
  clouds,
  finish,
  forest,
  glow,
  mist,
  reflect,
  ridge,
  ripples,
  vertical,
} from './paint'
import { reedEdge } from './schilfsee'

/** Sonnenuntergang hinter einer niedrigen Hügelkette. */
export function paintSchilfsee(art: Art): void {
  const { c, W, H, hz, cx, range } = art
  const sun = cx - 75
  c.fillStyle = vertical(
    c,
    0,
    hz,
    [0, '#1d2346'],
    [0.35, '#6a3f69'],
    [0.68, '#e06a4e'],
    [0.9, '#ffb45f'],
    [1, '#ffd68a'],
  )
  c.fillRect(0, 0, W, hz)
  clouds(art, Math.max(0, hz - 390), hz - 40, {
    seed: 13,
    lit: [255, 150, 95],
    shade: [80, 48, 88],
    from: 0.42,
    to: 0.68,
    alpha: 0.95,
    sy: 0.045,
  })
  glow(c, sun, hz - 18, 280, '255,170,80', 0.95)
  c.fillStyle = '#fff0c0'
  c.beginPath()
  c.arc(sun, hz - 22, 21, 0, Math.PI * 2)
  c.fill()
  glow(c, sun, hz - 22, 80, '255,225,150', 0.9)
  ridge(art, {
    y: hz - 12,
    height: 20,
    frequency: 0.012,
    seed: 5,
    top: '#5d3850',
    foot: '#a2574f',
    depth: 30,
  })
  forest(art, hz, 20, '#3a2438', 4, 2.6)
  mist(art, hz - 25, 36, [255, 170, 110], 0.5, 4)
  reflect(
    art,
    1.5,
    vertical(
      c,
      hz,
      H,
      [0, 'rgba(60,20,40,0.10)'],
      [0.5, 'rgba(28,14,42,0.5)'],
      [1, 'rgba(8,6,20,0.9)'],
    ),
  )
  ripples(art, 330, '255,208,130', 0.55, sun)
  ripples(art, 140, '255,150,110', 0.16)
  // Schilfgürtel entlang der Kante, von hinten nach vorn.
  for (let y = 0.02; y < 0.95; y += 0.022) {
    const from = toScene(art, { x: reedEdge(y) + 0.05, y })
    for (let x = from.x; x < W + 20; x += range(3, 12) * (1 + (x - from.x) / 160)) {
      const tone = Math.round(52 - y * 34)
      reed(
        art,
        x,
        from.y + range(-2, 4),
        range(34, 58) * (0.75 + y * 0.8),
        `rgb(${tone},${tone * 0.6},${tone * 0.95})`,
      )
    }
  }
  finish(art, 0.5)
}

export function reed(art: Art, x: number, y: number, h: number, color: string): void {
  const { c, range, rand } = art
  const bend = range(-10, 14) * (h / 100)
  c.strokeStyle = color
  c.lineCap = 'round'
  c.lineWidth = range(0.9, 1.9) * (0.5 + h / 160)
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(x, y - h * 0.6, x + bend, y - h)
  c.stroke()
  if (rand() > 0.66) {
    c.lineWidth = 1.6 + h / 32
    c.beginPath()
    c.moveTo(x + bend * 0.82, y - h * 0.92)
    c.lineTo(x + bend * 0.98, y - h * 1.03)
    c.stroke()
    return
  }
  c.beginPath()
  c.moveTo(x + bend * 0.3, y - h * 0.55)
  c.quadraticCurveTo(
    x + bend + h * 0.1,
    y - h * 0.8,
    x + bend + range(0.14, 0.28) * h,
    y - h * range(0.55, 0.75),
  )
  c.stroke()
}

/** Dunkle Halme ganz vorn, die im Wind schwanken. */
export function paintSchilfseeFront(art: Art): void {
  const { W, H, range } = art
  for (let i = 0; i < 40 + W / 26; i += 1) {
    const x = W - Math.abs(range(-1, 1) * range(0, 1)) * Math.min(150, W * 0.3)
    reed(art, x + 12, H + 8, range(90, 210), '#0b0710')
  }
}
