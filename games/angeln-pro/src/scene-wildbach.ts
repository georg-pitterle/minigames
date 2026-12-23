import { toScene } from './layout'
import {
  type Art,
  clouds,
  ellipse,
  fbm,
  finish,
  forest,
  glow,
  mist,
  noise,
  reflect,
  ridge,
  shape,
  vertical,
} from './paint'
import { halfWidth, place, ROCKS } from './wildbach'

const AUTUMN = ['#4a2a18', '#7d3d1c', '#b25a1f', '#dd8a2c', '#f6bd52', '#ffe08e']
const GREEN = ['#1f2f22', '#34492c', '#5b6b34', '#8d9142', '#c4b75a', '#f0de8c']

/** Halbe Bachbreite in Szenen-Einheiten, knapp breiter als das bespielte Wasser. */
export function bankAt(art: Pick<Art, 'half' | 'hz' | 'H'>, y: number): number {
  const t = (y - art.hz) / (art.H * 0.9 - art.hz)
  return halfWidth(Math.max(0, t)) * art.half + 6
}

function tree(art: Art, x: number, y: number, size: number, colors: readonly string[]): void {
  const { c, rand, range, cx } = art
  c.save()
  c.strokeStyle = '#2a1f18'
  c.lineCap = 'round'
  c.lineWidth = size * 0.055
  c.beginPath()
  c.moveTo(x, y + 4)
  c.quadraticCurveTo(x + size * 0.03, y - size * 0.3, x - size * 0.01, y - size * 0.7)
  c.stroke()
  c.lineWidth = size * 0.022
  for (let i = 0; i < 6; i += 1) {
    const t = 0.3 + i * 0.08
    const side = i % 2 ? 1 : -1
    c.beginPath()
    c.moveTo(x + size * 0.012, y - size * t)
    c.quadraticCurveTo(
      x + side * size * 0.1,
      y - size * (t + 0.1),
      x + side * size * range(0.1, 0.17),
      y - size * (t + range(0.1, 0.18)),
    )
    c.stroke()
  }
  // Krone aus vielen Ballen, von hinten nach vorn; jedes Blatt wird nach seiner Lage beleuchtet.
  const balls = Array.from({ length: 24 }, () => {
    const t = rand()
    const w = Math.sin(Math.PI * (0.16 + t * 0.74)) * 0.33
    return {
      x: x + range(-1, 1) * w * size,
      y: y - size * (0.34 + t * 0.6),
      r: size * range(0.08, 0.15),
    }
  }).sort((a, b) => b.y - a.y)
  const sun = x < cx ? 1 : -1
  const leaf = 0.55 + size / 260
  for (const ball of balls) {
    const lift = (y - ball.y) / size - 0.6
    for (let i = 0; i < ball.r ** 2 * 0.7 + 14; i += 1) {
      const a = rand() * Math.PI * 2
      const d = Math.sqrt(rand()) * ball.r * range(0.75, 1.25)
      const dx = Math.cos(a) * d
      const dy = Math.sin(a) * d * 0.72
      const light =
        0.36 + (-dy * 0.42 + sun * dx * 0.22) / ball.r + lift * 0.45 + range(-0.13, 0.13)
      const index = Math.round(Math.max(0, Math.min(1, light)) * (colors.length - 1))
      c.globalAlpha = range(0.6, 1)
      c.fillStyle = colors[index] ?? '#000'
      ellipse(c, ball.x + dx, ball.y + dy, range(0.9, 2.1) * leaf, range(0.5, 1.2) * leaf, a)
      c.fill()
    }
  }
  c.restore()
}

function bank(art: Art, side: -1 | 1): void {
  const { c, W, H, hz, cx, rand, range } = art
  const seed = side + 6
  const edge = (y: number) => bankAt(art, y) + fbm(y * 0.045, seed) * 16 - 6
  const at = (out: number) => cx + side * out
  const far = W / 2 + 6
  const top = (out: number) =>
    hz -
    1 -
    15 * Math.min(1, Math.max(0, (out - edge(hz)) / 110)) ** 0.8 -
    fbm(out * 0.05, seed) * 4
  const path = shape((p) => {
    p.moveTo(at(far), H)
    for (let out = far; out >= edge(hz); out -= 2) p.lineTo(at(out), top(out))
    for (let y = hz; y <= H + 2; y += 2) p.lineTo(at(edge(y)), y)
    p.closePath()
  })
  c.save()
  c.fillStyle = vertical(
    c,
    hz - 16,
    H,
    [0, '#77703a'],
    [0.18, '#4a4a28'],
    [0.5, '#232a1a'],
    [1, '#0a100d'],
  )
  c.fill(path)
  c.clip(path)
  for (let i = 0; i < W * 13; i += 1) {
    const t = rand() ** 1.25
    const y = hz - 14 + t * (H - hz + 14)
    const out = range(edge(Math.max(hz, y)) - 3, far)
    const size = 0.5 + t * 2.2
    const color =
      rand() < 0.34
        ? (AUTUMN[2 + Math.floor(rand() * 4)] ?? '#000')
        : fbm(out * 0.05 + seed, y * 0.03, 3) > 0.5
          ? '#8f8c48'
          : '#1a2114'
    c.globalAlpha = range(0.25, 0.8) * (1 - t * 0.72)
    if (rand() < 0.6) {
      c.strokeStyle = color
      c.lineWidth = 0.45 * size
      c.beginPath()
      c.moveTo(at(out), y)
      c.quadraticCurveTo(
        at(out + range(-1, 1) * size),
        y - 3 * size,
        at(out + range(-3, 3) * size),
        y - range(4, 8) * size,
      )
      c.stroke()
    } else {
      c.fillStyle = color
      ellipse(c, at(out), y, range(0.7, 1.6) * size, range(0.3, 0.8) * size, rand() * 6)
      c.fill()
    }
  }
  c.restore()
  // Kies an der Wasserkante.
  const stones = ['#5e5a48', '#37372d', '#8a8266']
  for (let y = hz + 4; y < H; y += range(1.5, 4)) {
    const t = (y - hz) / (H - hz)
    const size = 0.5 + t * 2.4
    c.globalAlpha = 1 - t * 0.55
    c.fillStyle = stones[Math.floor(rand() * 3)] ?? '#000'
    ellipse(c, at(edge(y) + range(-3, 2) * size), y, range(1.2, 3.4) * size, range(0.7, 1.8) * size)
    c.fill()
    c.globalAlpha = 0.35 * (1 - t * 0.5)
    c.fillStyle = '#fff6df'
    ellipse(c, at(edge(y) - 5 * size), y + 1, range(1, 5) * size, 0.35 * size)
    c.fill()
  }
  c.globalAlpha = 1
}

function rock(art: Art, x: number, y: number, r: number): void {
  const { c, rand, range } = art
  const path = shape((p) => {
    for (let i = 0; i <= 22; i += 1) {
      const a = Math.PI * (1 + i / 22)
      const px = x + Math.cos(a) * r * (0.85 + 0.3 * noise(i * 0.6, x))
      const py = y + Math.sin(a) * r * 0.62 * (0.75 + 0.45 * noise(i * 0.7, y))
      if (i === 0) p.moveTo(px, py)
      else p.lineTo(px, py)
    }
    p.quadraticCurveTo(x, y + r * 0.2, x - r * 0.95, y)
  })
  c.save()
  c.fillStyle = vertical(c, y - r * 0.7, y + 4, [0, '#a3997c'], [0.3, '#5d5c4f'], [1, '#141b1b'])
  c.fill(path)
  c.clip(path)
  for (let i = 0; i < r * 9; i += 1) {
    c.globalAlpha = range(0.05, 0.25)
    c.fillStyle = rand() > 0.5 ? '#e8d9ad' : '#0d1414'
    c.fillRect(x + range(-r, r), y - rand() * r * 0.7, range(1, 4), range(0.6, 2))
  }
  c.restore()
  c.fillStyle = '#fff8e6'
  for (let i = 0; i < r * 2.6; i += 1) {
    c.globalAlpha = range(0.2, 0.75)
    ellipse(
      c,
      x + range(-1.08, 1.08) * r,
      y + range(-1, r * 0.17),
      range(1, r * 0.13),
      range(0.4, 1.5),
    )
    c.fill()
  }
  c.globalAlpha = 1
}

/** Herbstwald, durch den der Bach auf den Betrachter zuläuft. */
export function paintWildbach(art: Art): void {
  const { c, W, H, hz, cx, range } = art
  c.fillStyle = vertical(c, 0, hz, [0, '#6f8d93'], [0.5, '#d9d2ae'], [1, '#fff0c2'])
  c.fillRect(0, 0, W, hz)
  clouds(art, 0, hz - 130, {
    seed: 29,
    lit: [255, 246, 214],
    shade: [150, 165, 160],
    from: 0.52,
    to: 0.85,
    alpha: 0.6,
  })
  glow(c, cx + 5, hz - 122, 300, '255,236,180', 0.8)
  ridge(art, {
    y: hz - 157,
    height: 80,
    frequency: 0.01,
    seed: 21,
    top: '#8fa19c',
    foot: '#e7ddb6',
    depth: 160,
    rock: { lit: '#fff6d8', dark: '#5f7a78' },
  })
  mist(art, hz - 132, 90, [255, 242, 205], 0.7, 3)
  forest(art, hz - 18, 60, '#7f8f80', 3, 4)
  c.fillRect(0, hz - 20, W, 20)
  mist(art, hz - 72, 70, [255, 240, 200], 0.6, 8)
  const far = bankAt(art, hz)
  for (let i = 9; i >= 0; i -= 1) {
    const out = far + 8 + (9 - i) * 0 + i * i * 2.6 + i * 14
    if (out > W / 2 + 90) continue
    const size = 72 + i * 21
    for (const side of [-1, 1]) {
      const colors = (i + (side > 0 ? 1 : 0)) % 2 ? GREEN : AUTUMN
      tree(art, cx + side * (out + range(-5, 5)), hz - 6 + i * 2, size * range(0.9, 1.08), colors)
    }
  }
  mist(art, hz - 40, 54, [255, 240, 205], 0.6, 13)
  reflect(
    art,
    2.2,
    vertical(
      c,
      hz,
      H,
      [0, 'rgba(60,70,50,0.12)'],
      [0.45, 'rgba(20,48,46,0.5)'],
      [1, 'rgba(6,24,26,0.88)'],
    ),
  )
  bank(art, -1)
  bank(art, 1)
  mist(art, hz - 30, 44, [255, 240, 205], 0.45, 19)
  for (const stone of ROCKS) {
    const at = toScene(art, place(stone))
    rock(art, at.x, at.y, stone.r * art.half)
  }
  finish(art, 0.45)
}
