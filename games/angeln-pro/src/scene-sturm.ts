import { type Art, clouds, ellipse, fbm, glow, noise, shape, vertical } from './paint'

export function paintSturm(art: Art): void {
  const { c, W, H, hz, cx, rand } = art
  c.fillStyle = vertical(
    c,
    0,
    hz + 90,
    [0, '#0d161d'],
    [0.5, '#31444c'],
    [0.85, '#7f9391'],
    [1, '#a9b5a8'],
  )
  c.fillRect(0, 0, W, H)
  clouds(art, -30, hz, {
    seed: 71,
    lit: [165, 180, 178],
    shade: [18, 28, 36],
    from: 0.3,
    to: 0.62,
    alpha: 1,
    sx: 0.009,
    sy: 0.022,
  })
  glow(c, cx + 55, hz - 90, 190, '215,230,205', 0.55)
  for (let i = 0; i < (W * hz) / 26; i += 1) {
    c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.05)'
    c.fillRect(rand() * W, rand() * hz, 1, 1)
  }
}

export type Wave = {
  /** Lage unter dem Horizont als Anteil der Wasserhöhe. */
  at: number
  amp: number
  length: number
  phase: number
  colors: readonly [string, string, string]
  foam: string
}

/** Von hinten nach vorn. Marlin zwischen der dritten und vierten, das Boot zwischen vierter und fünfter. */
export const WAVES: readonly Wave[] = [
  {
    at: 0,
    amp: 9,
    length: 120,
    phase: 0.1,
    colors: ['#8fa5a3', '#5f7a7c', '#3b565c'],
    foam: '#cfdcd6',
  },
  {
    at: 0.06,
    amp: 17,
    length: 170,
    phase: 0.62,
    colors: ['#7b9896', '#456469', '#28434b'],
    foam: '#d2dfd9',
  },
  {
    at: 0.17,
    amp: 27,
    length: 300,
    phase: 0.93,
    colors: ['#6f9691', '#2f5258', '#17323b'],
    foam: '#cfe0da',
  },
  {
    at: 0.34,
    amp: 28,
    length: 330,
    phase: 0.2,
    colors: ['#5c8783', '#234950', '#10272f'],
    foam: '#c9dcd5',
  },
  {
    at: 0.68,
    amp: 32,
    length: 380,
    phase: 0.7,
    colors: ['#4d7774', '#1a3b42', '#0a1c23'],
    foam: '#c2d8d1',
  },
  {
    at: 0.9,
    amp: 28,
    length: 300,
    phase: 0.33,
    colors: ['#3a5f5f', '#12303a', '#061218'],
    foam: '#a9c5be',
  },
]

/** So weit ragt eine Welle links und rechts über das Bild, damit sie wandern kann. */
export const WAVE_MARGIN = 80

export function waveTop(art: { hz: number; H: number }, wave: Wave): number {
  return art.hz + 6 + wave.at * (art.H - art.hz)
}

export function paintWave(art: Art, wave: Wave): void {
  const { c, W, H, rand, range } = art
  const { amp, length, phase, colors, foam } = wave
  const y = waveTop(art, wave)
  const from = -WAVE_MARGIN
  const to = W + WAVE_MARGIN
  const crest = (x: number) => {
    const a = (x / length + phase) * Math.PI * 2
    const steep = (0.5 + 0.5 * Math.sin(a + 0.5 * Math.sin(a))) ** 1.7 * 2 - 1
    return y - amp * steep - (fbm(x * 0.035 + phase * 9, phase * 7, 4) - 0.5) * amp * 0.7
  }
  const lift = (x: number) => (y + amp - crest(x)) / (2 * amp)
  const path = shape((p) => {
    p.moveTo(from, H + 60)
    for (let x = from; x <= to; x += 1.5) p.lineTo(x, crest(x))
    p.lineTo(to, H + 60)
  })
  c.fillStyle = vertical(
    c,
    y - amp * 1.3,
    y + amp * 2.4,
    [0, colors[0]],
    [0.3, colors[1]],
    [1, colors[2]],
  )
  c.fill(path)
  c.save()
  c.clip(path)
  const wide = (to - from) / 390
  for (let i = 0; i < amp * 22 * wide; i += 1) {
    const x = range(from, to)
    const d = rand() ** 1.3 * amp * 3
    const light = noise(x * 0.04 + phase * 5, d * 0.06) > 0.5
    const w = range(5, 18) * (0.5 + amp / 45)
    c.globalAlpha = range(0.05, 0.32) * (light ? 1 : 0.7)
    c.strokeStyle = light ? foam : '#04121a'
    c.lineWidth = range(0.4, 1.3 + amp * 0.016)
    c.beginPath()
    c.moveTo(x - w, crest(x - w) + d + 1)
    c.quadraticCurveTo(x, crest(x) + d - 1.5, x + w, crest(x + w) + d + 1)
    c.stroke()
  }
  c.fillStyle = '#eef5ef'
  for (let i = 0; i < amp * 30 * wide; i += 1) {
    const x = range(from, to)
    const d = rand() ** 2.6 * amp * 0.9
    if (lift(x) < 0.55 + rand() * 0.25) continue
    c.globalAlpha = range(0.15, 0.8) * (1 - d / amp)
    ellipse(c, x, crest(x) + d, range(0.6, 1.6 + amp * 0.06), range(0.4, 0.8 + amp * 0.022))
    c.fill()
  }
  c.restore()
  c.fillStyle = '#ffffff'
  for (let i = 0; i < amp * 5 * wide; i += 1) {
    const x = range(from, to)
    if (lift(x) < 0.8) continue
    c.globalAlpha = range(0.1, 0.6)
    const r = range(0.3, 1.2)
    ellipse(c, x + range(0, 26), crest(x) - rand() * rand() * amp * 0.7, r, r)
    c.fill()
  }
  c.globalAlpha = 1
}
