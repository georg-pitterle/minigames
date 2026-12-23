import {
  type Art,
  clouds,
  fbm,
  finish,
  forest,
  glow,
  mist,
  pine,
  reflect,
  ridge,
  ripples,
  vertical,
} from './paint'

/** Morgennebel vor zwei Bergketten, die Sonne kommt gleich über den Grat. */
export function paintBergsee(art: Art): void {
  const { c, W, H, hz, cx, range } = art
  const sun = cx + 87
  c.fillStyle = vertical(
    c,
    0,
    hz,
    [0, '#3f5f86'],
    [0.45, '#9db0bf'],
    [0.75, '#f3cfa6'],
    [1, '#ffe2b4'],
  )
  c.fillRect(0, 0, W, hz)
  clouds(art, Math.max(0, hz - 390), hz - 100, {
    seed: 4,
    lit: [255, 226, 190],
    shade: [150, 150, 170],
    from: 0.5,
    to: 0.8,
    alpha: 0.8,
  })
  glow(c, sun, hz - 130, 260, '255,205,140', 0.9)
  ridge(art, {
    y: hz - 165,
    height: 95,
    frequency: 0.0085,
    seed: 3.3,
    top: '#8296ad',
    foot: '#e6c9ae',
    depth: 150,
    rock: { lit: '#fff0d8', dark: '#4b6484' },
  })
  glow(c, sun, hz - 138, 120, '255,236,190', 0.75)
  mist(art, hz - 130, 90, [255, 226, 190], 0.6, 2)
  ridge(art, {
    y: hz - 90,
    height: 70,
    frequency: 0.011,
    seed: 8.7,
    top: '#5d7590',
    foot: '#d9bfa8',
    depth: 110,
    rock: { lit: '#ffe3bd', dark: '#33506d' },
  })
  mist(art, hz - 85, 70, [250, 220, 190], 0.7, 6)
  forest(art, hz - 22, 46, '#4c6474', 2, 3.4)
  mist(art, hz - 62, 56, [250, 222, 192], 0.75, 9)
  forest(art, hz, 44, '#2c4353', 5, 4)
  forest(art, hz, 30, '#24394a', 7, 3.5)
  const wood = cx - 30
  for (let x = -10; x < wood; x += range(3, 7)) {
    const rise = Math.max(0, 1 - (x + 10) / wood) ** 0.8
    pine(art, x, hz + 1, range(0.75, 1.1) * (24 + 62 * rise), '#1d3040')
  }
  mist(art, hz - 32, 36, [250, 226, 200], 0.55, 12)
  reflect(
    art,
    0.9,
    vertical(
      c,
      hz,
      H,
      [0, 'rgba(20,45,65,0.10)'],
      [0.5, 'rgba(14,36,54,0.42)'],
      [1, 'rgba(6,18,30,0.86)'],
    ),
  )
  ripples(art, 160, '255,226,185', 0.32, sun)
  ripples(art, 90, '200,222,235', 0.12)
  mist(art, hz - 18, 60, [255, 232, 205], 0.8, 15)
  mist(art, hz + 25, 60, [255, 230, 205], 0.3, 22)
  finish(art, 0.5)
}

/** Ufer mit Gras, auf dem der Angler steht. */
export function paintBergseeFront(art: Art): void {
  const { c, H, cx, range } = art
  const left = cx - 103
  const ground = (x: number) => H - 82 + Math.max(0, x - left + 100) ** 2 * 0.0016
  c.fillStyle = vertical(c, H - 100, H, [0, '#101d26'], [1, '#060b10'])
  c.beginPath()
  c.moveTo(-5, H + 5)
  for (let x = -5; x <= left + 180; x += 3) c.lineTo(x, ground(x) + fbm(x * 0.06, 4) * 13 - 6)
  c.lineTo(left + 185, H + 5)
  c.fill()
  for (let x = -5; x < left + 140; x += range(1.5, 5)) {
    const y = ground(x) + 8
    c.strokeStyle = range(0, 1) > 0.8 ? '#4d4a3c' : '#0c151c'
    c.lineWidth = range(0.8, 1.8)
    c.beginPath()
    c.moveTo(x, y + 8)
    c.quadraticCurveTo(x + range(-3, 3), y - 12, x + range(-9, 9), y - range(10, 32))
    c.stroke()
  }
}
