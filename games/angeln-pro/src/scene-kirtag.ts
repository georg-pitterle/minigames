import { duckAtRest } from './kirtag'
import { toScene } from './layout'
import { type Art, ellipse, finish, glow, vertical } from './paint'

/** Becken in Szenen-Einheiten: Mitte und Halbachsen des Wassers. */
export function basinOf(f: Pick<Art, 'scale' | 'W' | 'H' | 'hz' | 'cx' | 'half'>) {
  const mid = toScene(f, duckAtRest.mid)
  const edge = toScene(f, {
    x: duckAtRest.mid.x + duckAtRest.reach.x,
    y: duckAtRest.mid.y + duckAtRest.reach.y,
  })
  return { x: mid.x, y: mid.y, rx: edge.x - mid.x + 46, ry: edge.y - mid.y + 34 }
}

/** Untere Kante der Markise. */
export const awningOf = (f: Pick<Art, 'hz'>) => f.hz - 176

const LIGHTS = ['255,196,90', '255,110,110', '120,210,255', '180,255,150'] as const

function wheel(art: Art, x: number, y: number, r: number): void {
  const { c, hz } = art
  c.strokeStyle = 'rgba(150,140,190,0.5)'
  c.lineWidth = 1.4
  for (const k of [1, 0.88]) {
    ellipse(c, x, y, r * k, r * k)
    c.stroke()
  }
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2
    const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r]
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(px, py)
    c.stroke()
    const rgb = LIGHTS[i % LIGHTS.length] ?? '255,255,255'
    c.fillStyle = `rgb(${rgb})`
    c.fillRect(px - 5, py, 10, 8)
    glow(c, px, py, 22, rgb, 0.6)
  }
  c.beginPath()
  c.moveTo(x - r * 0.5, hz + 10)
  c.lineTo(x, y)
  c.lineTo(x + r * 0.5, hz + 10)
  c.lineWidth = 3
  c.stroke()
}

function teddy(art: Art, x: number, y: number, s: number, fur: string, dark: string): void {
  const { c } = art
  c.strokeStyle = 'rgba(240,230,210,0.7)'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, y - s * 2.6)
  c.lineTo(x, y - s * 1.6)
  c.stroke()
  const blob = (dx: number, dy: number, rx: number, ry: number, color: string) => {
    c.fillStyle = color
    ellipse(c, x + dx * s, y + dy * s, rx * s, ry * s)
    c.fill()
  }
  for (const side of [-1, 1]) {
    blob(side * 0.62, -1.42, 0.3, 0.3, dark)
    blob(side * 0.86, 0.1, 0.28, 0.48, dark)
    blob(side * 0.46, 0.98, 0.36, 0.42, dark)
  }
  blob(0, 0.2, 0.8, 0.92, fur)
  blob(0, -0.92, 0.76, 0.7, fur)
  blob(0, 0.3, 0.46, 0.56, 'rgba(255,240,215,0.45)')
  blob(0, -0.72, 0.36, 0.27, 'rgba(255,240,215,0.8)')
  blob(0, -0.82, 0.12, 0.09, '#2a1712')
  for (const side of [-1, 1]) blob(side * 0.28, -1.05, 0.085, 0.1, '#2a1712')
}

function heart(art: Art, x: number, y: number, s: number): void {
  const { c } = art
  c.strokeStyle = '#e9dcc0'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, y - s * 1.9)
  c.lineTo(x, y - s * 0.4)
  c.stroke()
  for (const [k, color] of [
    [1, '#7a3f1f'],
    [0.84, '#a85c2c'],
  ] as const) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x, y + s * k)
    c.bezierCurveTo(x - s * 1.7 * k, y - s * 0.1, x - s * 0.8 * k, y - s * 1.25 * k, x, y - s * 0.4)
    c.bezierCurveTo(x + s * 0.8 * k, y - s * 1.25 * k, x + s * 1.7 * k, y - s * 0.1, x, y + s * k)
    c.fill()
  }
  c.fillStyle = '#fff3e0'
  c.font = `700 ${s * 0.42}px system-ui, sans-serif`
  c.textAlign = 'center'
  c.fillText('Petri', x, y - s * 0.1)
  c.fillText('Heil', x, y + s * 0.32)
}

/** Bude am Volksfest bei Nacht, dahinter das Riesenrad. */
export function paintKirtag(art: Art): void {
  const { c, W, H, hz, cx, rand, range } = art
  c.fillStyle = vertical(c, 0, hz, [0, '#0b0a24'], [0.6, '#2b1a4a'], [1, '#6a2f5a'])
  c.fillRect(0, 0, W, H)
  c.fillStyle = '#fff'
  for (let i = 0; i < W * 0.4; i += 1) {
    c.globalAlpha = range(0.15, 0.8)
    const r = range(0.3, 0.9)
    ellipse(c, rand() * W, rand() * hz * 0.7, r, r)
    c.fill()
  }
  c.globalAlpha = 1
  const wide = W > 640
  wheel(art, wide ? cx + 430 : cx + 96, wide ? hz - 110 : hz - 262, wide ? 150 : 92)
  if (wide) wheel(art, cx - 520, hz - 50, 96)
  // Menge und Buden im Hintergrund, nur Lichter und Köpfe.
  for (let i = 0; i < W / 9; i += 1) {
    const x = rand() * W
    const rgb = LIGHTS[Math.floor(rand() * 4)] ?? '255,255,255'
    glow(c, x, hz - range(20, 110), range(8, 26), rgb, range(0.2, 0.65))
  }
  c.fillStyle = '#120c22'
  for (let x = -10; x < W + 10; x += range(9, 19)) {
    const y = hz + range(-14, 4)
    ellipse(c, x, y - 12, 6.4, 7.6)
    c.fill()
    c.beginPath()
    c.roundRect(x - 10, y - 5, 20, 90, 8)
    c.fill()
  }
  // Boden.
  c.fillStyle = vertical(c, hz + 40, H, [0, '#241630'], [1, '#0a0614'])
  c.fillRect(0, hz + 40, W, H)

  const span = Math.min(W / 2 + 6, art.half + 60)
  const [left, right] = [cx - span, cx + span]
  const awning = awningOf(art)
  // Rückwand mit Brettern und Regal.
  c.fillStyle = vertical(c, awning, hz + 60, [0, '#5a2438'], [0.6, '#7c3240'], [1, '#3a1626'])
  c.fillRect(left + 12, awning, right - left - 24, hz + 60 - awning)
  c.strokeStyle = 'rgba(30,8,18,0.5)'
  c.lineWidth = 1.2
  for (let x = left + 12; x < right - 12; x += 17) {
    c.beginPath()
    c.moveTo(x, awning)
    c.lineTo(x, hz + 60)
    c.stroke()
  }
  glow(c, cx, awning + 60, span * 1.15, '255,190,110', 0.55)
  // Preise hängen links und rechts vom Budenbesitzer.
  const fur = [
    ['#c98a4a', '#8a5528'],
    ['#e58fb0', '#a8506e'],
    ['#8fb8e0', '#4e7bab'],
    ['#e9c25a', '#b08428'],
  ] as const
  let i = 0
  for (let out = 92; out < span - 18; out += 46) {
    for (const side of [-1, 1]) {
      const [light, dark] = fur[i % fur.length] ?? fur[0]
      if (i % 3 === 2) heart(art, cx + side * out, awning + 76, 21)
      else teddy(art, cx + side * out, awning + 78, 19, light, dark)
      i += 1
    }
  }
  // Markise mit Bogenkante.
  const stripe = 26
  const count = Math.ceil((right - left) / stripe)
  for (let k = 0; k < count; k += 1) {
    const x = left + k * stripe
    c.fillStyle = k % 2 ? '#f6ead2' : '#c8322f'
    c.beginPath()
    c.moveTo(cx + (x - cx) * 0.9, awning - 62)
    c.lineTo(cx + (x + stripe - cx) * 0.9, awning - 62)
    c.lineTo(x + stripe, awning)
    c.arc(x + stripe / 2, awning, stripe / 2, 0, Math.PI)
    c.fill()
  }
  c.fillStyle = vertical(
    c,
    awning - 62,
    awning + 13,
    [0, 'rgba(20,4,30,0.55)'],
    [0.7, 'rgba(20,4,30,0)'],
  )
  c.fillRect(left, awning - 62, right - left, 76)
  // Pfosten.
  for (const x of [left + 8, right - 18]) {
    c.fillStyle = vertical(c, awning, H, [0, '#f0e0c2'], [1, '#6a4c48'])
    c.fillRect(x, awning + 6, 10, hz + 90 - awning)
  }
  basin(art)
  finish(art, 0.5)
}

function basin(art: Art): void {
  const { c, cx, range, rand } = art
  const { y, rx, ry } = basinOf(art)
  const deep = 74
  c.fillStyle = 'rgba(4,2,10,0.55)'
  ellipse(c, cx, y + deep + 14, rx + 34, ry + 12)
  c.fill()
  // Außenwand mit Rautenmuster.
  c.save()
  c.beginPath()
  c.moveTo(cx - rx - 14, y)
  c.lineTo(cx - rx - 4, y + deep)
  c.ellipse(cx, y + deep, rx + 4, ry + 6, 0, Math.PI, 0, true)
  c.lineTo(cx + rx + 14, y)
  c.closePath()
  c.fillStyle = vertical(c, y, y + deep + ry, [0, '#1f7f86'], [1, '#0a3442'])
  c.fill()
  c.clip()
  c.fillStyle = 'rgba(255,214,120,0.8)'
  for (let k = -9; k <= 9; k += 1) {
    const a = (k / 9) * 1.35
    const x = cx + Math.sin(a) * (rx + 8)
    const by = y + Math.cos(a) * (ry + 8) + deep * 0.5
    const w = 13 * Math.cos(a)
    c.beginPath()
    c.moveTo(x, by - 19)
    c.lineTo(x + w, by)
    c.lineTo(x, by + 19)
    c.lineTo(x - w, by)
    c.fill()
  }
  c.restore()
  // Rand und Wasser.
  c.fillStyle = vertical(c, y - ry, y + ry, [0, '#e9c98a'], [1, '#fff0cc'])
  ellipse(c, cx, y, rx + 14, ry + 12)
  c.fill()
  c.fillStyle = '#0d3a48'
  ellipse(c, cx, y, rx + 3, ry + 3)
  c.fill()
  c.save()
  ellipse(c, cx, y + 3, rx, ry)
  c.clip()
  c.fillStyle = vertical(c, y - ry, y + ry, [0, '#1b7f96'], [0.5, '#2fb3bd'], [1, '#7fe0d4'])
  c.fillRect(cx - rx, y - ry, rx * 2, ry * 2 + 6)
  for (let i = 0; i < 110; i += 1) {
    c.globalAlpha = range(0.06, 0.26)
    c.fillStyle = rand() < 0.7 ? '#e9fff6' : '#0b5a70'
    ellipse(
      c,
      cx + range(-rx, rx),
      y + range(-ry, ry),
      range(6, 34),
      range(0.6, 2.4),
      range(-0.1, 0.1),
    )
    c.fill()
  }
  c.restore()
  c.globalAlpha = 1
}
