import { BEAR, LEDGE_Y, POOL_Y } from './baer'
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
  pine,
  ridge,
  ripples,
  smooth,
  vertical,
} from './paint'

type Place = Pick<Art, 'scale' | 'W' | 'H' | 'hz' | 'cx' | 'half'>

/** Wasserfall in Szenen-Einheiten: Kante, Becken und halbe Breite. */
export function fallOf(f: Place) {
  return {
    x: f.cx + f.half * 0.02,
    top: toScene(f, { x: 0, y: LEDGE_Y }).y,
    foot: toScene(f, { x: 0, y: POOL_Y }).y,
    wide: f.half * 0.72,
  }
}

/** Felsblock mit heller Oberseite. */
function boulder(art: Art, x: number, y: number, w: number, h: number, tone = 0): void {
  const { c, range } = art
  const points = Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI + (i / 10) * Math.PI
    const r = range(0.86, 1.08)
    return { x: x + Math.cos(a) * w * r, y: y + Math.sin(a) * h * r }
  })
  c.beginPath()
  const base = Math.min(h * 0.25, 9)
  c.moveTo(x - w, y + base)
  for (const p of points) c.lineTo(p.x, p.y)
  c.lineTo(x + w, y + base)
  c.quadraticCurveTo(x, y + base * 1.6, x - w, y + base)
  c.fillStyle = vertical(
    c,
    y - h,
    y + h * 0.4,
    [0, tone ? '#a9a58c' : '#c4bda6'],
    [0.35, '#7d7c72'],
    [1, '#2f3a40'],
  )
  c.fill()
  c.save()
  c.clip()
  for (let i = 0; i < 16; i += 1) {
    c.globalAlpha = range(0.08, 0.3)
    c.fillStyle = i % 3 ? '#26313a' : '#e9e2c8'
    ellipse(
      c,
      x + range(-w, w),
      y - h * range(0, 1),
      w * range(0.05, 0.3),
      h * range(0.02, 0.09),
      range(-0.5, 0.5),
    )
    c.fill()
  }
  // Moos an der Schattenseite.
  c.globalAlpha = 0.55
  c.fillStyle = '#6f8a3a'
  ellipse(c, x - w * 0.3, y - h * 0.96, w * 0.5, h * 0.16)
  c.fill()
  c.restore()
}

export function paintBaer(art: Art): void {
  const { c, W, H, hz, cx, rand, range } = art
  const fall = fallOf(art)
  const sky = fall.top - 30
  c.fillStyle = vertical(c, 0, sky, [0, '#2f7fc0'], [0.6, '#8cc4e0'], [1, '#e6f3ec'])
  c.fillRect(0, 0, W, hz)
  clouds(art, Math.max(0, sky - 330), sky - 90, {
    seed: 41,
    lit: [255, 255, 255],
    shade: [150, 180, 205],
    from: 0.52,
    to: 0.72,
    alpha: 0.9,
  })
  glow(c, cx + 110, sky - 220, 240, '255,246,214', 0.6)
  ridge(art, {
    y: sky - 66,
    height: 120,
    frequency: 0.008,
    seed: 9.3,
    top: '#b9cfdd',
    foot: '#6e94a6',
    depth: 130,
    rock: { lit: '#ffffff', dark: '#4e7088' },
  })
  mist(art, sky - 62, 60, [226, 240, 240], 0.55, 3)
  forest(art, sky + 6, 40, '#4e7a68', 4, 3.4)
  for (let x = -10; x < W + 10; x += range(8, 17)) {
    const side = Math.abs(x - fall.x) / fall.wide
    pine(art, x, fall.top + 6, range(38, 62) + 34 * smooth(0.5, 1.5, side), '#1f4a3a')
  }
  // Fluss oberhalb der Kante, dann die Felswand.
  c.fillStyle = vertical(c, fall.top - 16, fall.top, [0, '#4a9aa0'], [1, '#c9f0ea'])
  c.fillRect(0, fall.top - 12, W, 14)
  c.fillStyle = vertical(c, fall.top, fall.foot, [0, '#6f7a70'], [0.4, '#46534f'], [1, '#22363a'])
  c.fillRect(0, fall.top, W, fall.foot - fall.top + 8)
  for (let i = 0; i < W * 0.5; i += 1) {
    c.globalAlpha = range(0.08, 0.3)
    c.fillStyle = rand() < 0.4 ? '#a9ac94' : '#152428'
    ellipse(
      c,
      rand() * W,
      range(fall.top, fall.foot),
      range(6, 26),
      range(2, 7),
      range(-0.25, 0.25),
    )
    c.fill()
  }
  c.globalAlpha = 1
  // Fallendes Wasser, dicht aus Strähnen.
  for (let x = fall.x - fall.wide; x < fall.x + fall.wide; x += 1.1) {
    const t = Math.abs(x - fall.x) / fall.wide
    const thin = fbm(x * 0.05, 5, 4)
    const start = fall.top - 3 + fbm(x * 0.04, 2, 3) * 10
    c.globalAlpha = (0.45 + thin * 0.55) * (1 - smooth(0.86, 1, t))
    c.fillStyle = vertical(
      c,
      start,
      fall.foot,
      [0, '#6fc4c6'],
      [0.2, thin > 0.5 ? '#e4fbf8' : '#9fdedd'],
      [1, '#ffffff'],
    )
    c.fillRect(x, start, 1.7, fall.foot - start + 6)
  }
  c.globalAlpha = 1
  // Türkises Becken, vorn klarer und tiefer.
  c.fillStyle = vertical(
    c,
    fall.foot,
    H,
    [0, '#d6f7f0'],
    [0.1, '#6fd0c8'],
    [0.45, '#2a9ba0'],
    [1, '#0d4c60'],
  )
  c.fillRect(0, fall.foot, W, H - fall.foot)
  for (let i = 0; i < W * 0.9; i += 1) {
    const t = rand()
    c.globalAlpha = range(0.05, 0.2)
    c.fillStyle = rand() < 0.6 ? '#eafff8' : '#0a4a5a'
    ellipse(c, rand() * W, fall.foot + 10 + t * (H - fall.foot), range(8, 40), range(1, 4 + t * 3))
    c.fill()
  }
  c.globalAlpha = 1
  for (let i = 0; i < W * 1.2; i += 1) {
    c.globalAlpha = range(0.15, 0.6)
    c.fillStyle = '#ffffff'
    const r = range(2, 11)
    ellipse(c, fall.x + range(-1.05, 1.05) * fall.wide, fall.foot + range(-7, 14), r, r * 0.6)
    c.fill()
  }
  c.globalAlpha = 1
  ripples({ ...art, hz: fall.foot + 14 }, 110, '236,255,250', 0.28)
  // Felsen fassen den Fall ein; auf dem rechten sitzt der Bär.
  for (const side of [-1, 1]) {
    for (let i = 0; i < Math.max(3, W / 110); i += 1) {
      const x = fall.x + side * (fall.wide + 8 + i * 44)
      boulder(
        art,
        x,
        fall.foot + 12,
        range(30, 44),
        (fall.foot - fall.top) * range(0.7, 1.16),
        i % 2,
      )
    }
  }
  const bear = toScene(art, BEAR)
  boulder(art, bear.x + 8, bear.y + 44, 66, 34)
  mist(art, fall.foot - 26, 44, [255, 255, 255], 0.6, 7)
  finish(art, 0.35)
}

/** Kiesufer unten links, auf dem Angler und Korb stehen. */
export function paintBaerFront(art: Art): void {
  const { c, H, cx, half, rand, range } = art
  const right = cx + half * 0.02
  const top = H - 160
  c.fillStyle = vertical(c, top, H, [0, '#b5a988'], [0.3, '#7d745e'], [1, '#262a28'])
  c.beginPath()
  c.moveTo(-5, top - 8)
  for (let x = -5; x < right; x += 5) {
    const t = smooth(right - half * 0.5, right, x)
    c.lineTo(x, top - 6 + fbm(x * 0.03, 4, 3) * 14 + t * t * 160)
  }
  c.lineTo(right, H + 5)
  c.lineTo(-5, H + 5)
  c.fill()
  c.save()
  c.clip()
  for (let i = 0; i < right * 2.2; i += 1) {
    const t = rand()
    c.globalAlpha = range(0.3, 0.9)
    c.fillStyle = ['#d8cdae', '#8f8670', '#5a564a', '#a99a80'][i % 4] ?? '#888'
    const r = range(1.6, 4) * (0.6 + t)
    ellipse(c, rand() * right, top + t * 162, r * 1.4, r * 0.8, range(-0.4, 0.4))
    c.fill()
  }
  c.restore()
}
