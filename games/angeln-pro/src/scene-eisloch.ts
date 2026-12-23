import {
  type Art,
  ellipse,
  fbm,
  finish,
  forest,
  glow,
  mist,
  noise,
  pine,
  ridge,
  smooth,
  vertical,
} from './paint'

/** Nordlicht als eigene Ebene, damit es langsam ziehen und atmen kann. */
export function paintAurora(art: Art): void {
  const { c, W, hz } = art
  c.globalCompositeOperation = 'screen'
  for (const [base, seed, rgb, high] of [
    [hz - 150, 3, '70,255,170', 210],
    [hz - 205, 11, '80,220,235', 170],
    [hz - 120, 23, '190,110,255', 130],
  ] as const) {
    for (let x = 0; x < W; x += 1.5) {
      const y = base + Math.sin(x * 0.012 + seed) * 34 + fbm(x * 0.008, seed, 4) * 70 - 40
      const rays = noise(x * 0.09, seed) * 0.6 + noise(x * 0.35, seed + 4) * 0.4
      const height = high * (0.45 + rays * 0.9)
      const alpha = 0.5 * smooth(0.2, 0.75, fbm(x * 0.006 + seed, seed, 3)) * (0.35 + rays * 0.65)
      c.fillStyle = vertical(
        c,
        y - height,
        y + 16,
        [0, `rgba(${rgb},0)`],
        [0.55, `rgba(${rgb},${alpha * 0.4})`],
        [0.92, `rgba(${rgb},${alpha})`],
        [1, `rgba(${rgb},0)`],
      )
      c.fillRect(x, y - height, 1.9, height + 16)
    }
  }
}

function crack(art: Art, x: number, y: number, angle: number, length: number, width: number): void {
  const { c, range, rand } = art
  let [px, py, a] = [x, y, angle]
  c.lineWidth = width
  c.beginPath()
  c.moveTo(px, py)
  for (let d = 0; d < length; d += 9) {
    a += range(-0.45, 0.45)
    px += Math.cos(a) * 9
    py += Math.sin(a) * 9 * 0.45
    c.lineTo(px, py)
    if (width > 0.7 && rand() < 0.1) {
      c.stroke()
      crack(art, px, py, a + range(-1.2, 1.2), length * 0.4, width * 0.55)
      c.lineWidth = width
      c.beginPath()
      c.moveTo(px, py)
    }
  }
  c.stroke()
}

/** Zugefrorener Bergsee in der Polarnacht. */
export function paintEisloch(art: Art): void {
  const { c, W, H, hz, cx, rand, range } = art
  c.fillStyle = vertical(c, 0, hz, [0, '#040a1c'], [0.6, '#0c2440'], [1, '#2a5a6c'])
  c.fillRect(0, 0, W, hz)
  c.fillStyle = '#eaf4ff'
  for (let i = 0; i < W * 0.9; i += 1) {
    c.globalAlpha = range(0.15, 0.95)
    const r = rand() < 0.05 ? 1.4 : range(0.3, 0.8)
    ellipse(c, rand() * W, rand() * (hz - 60), r, r)
    c.fill()
  }
  c.globalAlpha = 1
  for (const [y, height, frequency, seed, top, foot] of [
    [hz - 96, 78, 0.009, 5.1, '#6f9ab2', '#2c5468'],
    [hz - 48, 48, 0.013, 12.4, '#a9cfdc', '#3d6a7c'],
  ] as const) {
    ridge(art, {
      y,
      height,
      frequency,
      seed,
      top,
      foot,
      depth: 90,
      rock: { lit: '#e9fbff', dark: '#1c3a4e' },
    })
  }
  mist(art, hz - 74, 62, [150, 220, 215], 0.45, 4)
  forest(art, hz - 3, 34, '#17394a', 4, 3.6)
  for (let x = -10; x < W + 10; x += range(6, 15)) {
    const side = Math.abs(x - cx) / (W / 2)
    if (side < 0.42) continue
    pine(art, x, hz + 2, range(24, 40) + 52 * (side - 0.42), '#0c2432')
  }
  // Verschneites Ufer vor dem Wald.
  c.fillStyle = '#b9dbe2'
  c.beginPath()
  c.moveTo(-5, hz + 9)
  for (let x = -5; x <= W + 5; x += 4) c.lineTo(x, hz - 4 - fbm(x * 0.02, 7, 3) * 9)
  c.lineTo(W + 5, hz + 9)
  c.fill()

  c.fillStyle = vertical(
    c,
    hz,
    H,
    [0, '#8fc3cd'],
    [0.16, '#74adbd'],
    [0.55, '#4b8199'],
    [1, '#1f465e'],
  )
  c.fillRect(0, hz + 4, W, H - hz)
  // Das Nordlicht spiegelt sich als weicher Schimmer im Eis.
  glow(c, cx - 60, hz + 60, 230, '90,255,190', 0.4)
  glow(c, cx + 130, hz + 130, 200, '150,130,255', 0.28)
  for (let i = 0; i < W * 1.1; i += 1) {
    const t = rand() ** 1.4
    const y = hz + 8 + t * (H - hz)
    c.globalAlpha = range(0.03, 0.16)
    c.fillStyle = rand() < 0.62 ? '#e9fbff' : '#0e3048'
    ellipse(c, rand() * W, y, range(8, 46) * (0.4 + t), range(0.8, 5) * (0.4 + t))
    c.fill()
  }
  c.globalAlpha = 0.5
  c.strokeStyle = '#eafcff'
  c.lineCap = 'round'
  for (let i = 0; i < Math.max(9, W / 34); i += 1) {
    const t = rand() ** 0.9
    crack(art, rand() * W, hz + 18 + t * (H - hz - 20), rand() * 7, range(60, 210), 0.5 + t * 1.1)
  }
  c.globalAlpha = 1
  // Schneeverwehungen: Oberkante hell, darunter blauer Schatten.
  for (let i = 0; i < W / 20; i += 1) {
    const t = rand() ** 0.8
    const y = hz + 14 + t * (H - hz)
    const [x, w] = [rand() * W, range(18, 60) * (0.5 + t)]
    c.fillStyle = 'rgba(20,60,86,0.28)'
    ellipse(c, x, y + 2.4 * (0.5 + t), w, 4.4 * (0.5 + t))
    c.fill()
    c.fillStyle = 'rgba(232,248,250,0.8)'
    ellipse(c, x, y, w, 3.6 * (0.5 + t))
    c.fill()
  }
  finish(art, 0.6)
}

/** Schlitten und Schneehügel, vor denen der Angler sitzt. */
export function paintEislochFront(art: Art): void {
  const { c, H, cx, range, rand } = art
  const x = cx - 128
  c.fillStyle = vertical(c, H - 74, H, [0, '#dff3f5'], [0.35, '#86b3c2'], [1, '#1d4258'])
  c.beginPath()
  c.moveTo(-5, H + 5)
  for (let px = -5; px <= cx + 60; px += 4) {
    const fall = Math.max(0, px - x - 50) ** 2 * 0.004
    c.lineTo(px, H - 58 + fall + fbm(px * 0.03, 3, 3) * 16)
  }
  c.lineTo(cx + 60, H + 5)
  c.fill()
  c.fillStyle = '#ffffff'
  for (let i = 0; i < 90; i += 1) {
    c.globalAlpha = range(0.2, 0.7)
    c.fillRect(rand() * (cx + 20), H - range(2, 52), 1.2, 1.2)
  }
  c.globalAlpha = 1
}
