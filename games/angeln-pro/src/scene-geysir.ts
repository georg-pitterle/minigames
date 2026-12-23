import {
  type Art,
  clouds,
  ellipse,
  fbm,
  finish,
  forest,
  glow,
  mist,
  ridge,
  smooth,
  vertical,
} from './paint'

type Place = Pick<Art, 'W' | 'H' | 'hz' | 'cx' | 'half'>

/** Quelltopf in Szenen-Einheiten, dazu Platz für Koch und Tisch. */
export function springOf({ H, hz, cx, half }: Place) {
  const y = hz + (H - hz) * 0.42
  const wide = Math.min(1.25, half / 187)
  return {
    x: cx + 52,
    y,
    rx: 74 * wide,
    ry: 21,
    stand: { x: cx - 98, y: y + 74 },
    table: { x: cx + half * 0.6, y: Math.min(H - 74, y + 168) },
  }
}

/** Von außen nach innen: Algenteppiche, Schwefel, heißes Wasser. */
const BANDS = [
  [2.5, '#b9704a'],
  [2.22, '#d8843f'],
  [1.94, '#efa845'],
  [1.7, '#f6cf66'],
  [1.48, '#cfd98a'],
  [1.3, '#7fd0b0'],
  [1.14, '#f3ead6'],
  [1, '#2fb0c8'],
  [0.8, '#1684b4'],
  [0.52, '#0c5590'],
] as const

export function paintGeysir(art: Art): void {
  const { c, W, H, hz, cx, rand, range } = art
  c.fillStyle = vertical(
    c,
    0,
    hz,
    [0, '#5b78b0'],
    [0.45, '#d79ab4'],
    [0.8, '#ffc59a'],
    [1, '#ffe6b4'],
  )
  c.fillRect(0, 0, W, hz + 4)
  clouds(art, Math.max(0, hz - 390), hz - 120, {
    seed: 61,
    lit: [255, 226, 196],
    shade: [150, 116, 158],
    from: 0.48,
    to: 0.72,
    alpha: 0.85,
  })
  glow(c, cx - 120, hz - 54, 250, '255,214,140', 0.9)
  ridge(art, {
    y: hz - 78,
    height: 84,
    frequency: 0.007,
    seed: 15.2,
    top: '#b98fae',
    foot: '#8a7aa0',
    depth: 100,
    rock: { lit: '#ffe2c6', dark: '#6a5a88' },
  })
  mist(art, hz - 66, 60, [255, 220, 190], 0.6, 9)
  forest(art, hz + 2, 32, '#5a5a78', 4, 3.4)
  forest(art, hz + 6, 22, '#37405a', 5, 3)
  // Weite Sinterebene.
  c.fillStyle = vertical(c, hz, H, [0, '#f0d3b4'], [0.25, '#dcb698'], [1, '#6a4a4c'])
  c.fillRect(0, hz + 3, W, H - hz)
  for (let i = 0; i < W * 1.7; i += 1) {
    const t = rand() ** 1.2
    c.globalAlpha = range(0.06, 0.28)
    c.fillStyle = ['#fff2dc', '#a8644a', '#e39a4e', '#6f4c54'][i % 4] ?? '#fff'
    ellipse(
      c,
      rand() * W,
      hz + 6 + t * (H - hz),
      range(6, 38) * (0.4 + t),
      range(0.7, 4) * (0.4 + t),
    )
    c.fill()
  }
  c.globalAlpha = 1
  // Kleine Nebentümpel in der Ferne.
  for (let i = 0; i < Math.max(3, W / 130); i += 1) {
    const [x, y, r] = [rand() * W, hz + range(14, 44), range(14, 30)]
    for (const [k, color] of [
      [1.35, '#e7a24a'],
      [1.12, '#f6e3b4'],
      [1, '#3fa9c0'],
    ] as const) {
      c.fillStyle = color
      ellipse(c, x, y, r * k, r * k * 0.2)
      c.fill()
    }
  }
  const spring = springOf(art)
  // Farbringe mit ausgefranstem Rand.
  for (const [k, color] of BANDS) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i <= 120; i += 1) {
      const a = (i / 120) * Math.PI * 2
      const wild = k > 1.2 ? (fbm(Math.cos(a) * 2 + 7, Math.sin(a) * 2 + k * 3, 4) - 0.5) * 0.7 : 0
      const r = k * (1 + wild * smooth(1.1, 2, k))
      c.lineTo(
        spring.x + Math.cos(a) * spring.rx * r,
        spring.y + Math.sin(a) * spring.ry * r * 1.15,
      )
    }
    c.fill()
  }
  // Feine Terrassenkanten.
  c.lineWidth = 0.8
  for (let k = 1.2; k < 3; k += 0.16) {
    c.strokeStyle = `rgba(255,246,224,${0.42 - k * 0.1})`
    ellipse(
      c,
      spring.x + range(-3, 3),
      spring.y + k * 2,
      spring.rx * k * range(0.98, 1.03),
      spring.ry * k * 1.16,
    )
    c.stroke()
  }
  // Schatten unter dem Koch.
  c.fillStyle = 'rgba(70,30,50,0.35)'
  ellipse(c, spring.stand.x + 14, spring.stand.y + 2, 48, 7)
  c.fill()
  finish(art, 0.4)
}
