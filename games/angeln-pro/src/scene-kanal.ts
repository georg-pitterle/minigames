import { type Art, clouds, ellipse, finish, glow, mist, reflect, ripples, vertical } from './paint'

const WALLS = ['#e7b98f', '#d98f72', '#efd9a4', '#a9c3b4', '#dba9a0', '#c9b6cf', '#e3c58a'] as const
const ROOFS = ['#8a4434', '#6f3a34', '#5a4a52'] as const

function house(art: Art, x: number, w: number, h: number, i: number): void {
  const { c, hz, range, rand } = art
  const wall = hz - 22
  const top = wall - h
  c.fillStyle = WALLS[i % WALLS.length] ?? '#ccc'
  c.fillRect(x, top, w, h)
  // Licht von rechts oben: linke Kante im Schatten.
  const shade = c.createLinearGradient(x, 0, x + w, 0)
  shade.addColorStop(0, 'rgba(70,40,60,0.38)')
  shade.addColorStop(0.35, 'rgba(70,40,60,0.06)')
  shade.addColorStop(1, 'rgba(255,240,200,0.22)')
  c.fillStyle = shade
  c.fillRect(x, top, w, h)
  c.fillStyle = ROOFS[i % ROOFS.length] ?? '#844'
  c.beginPath()
  const rise = range(15, 27)
  if (i % 3 === 0) {
    // Geschwungener Giebel.
    c.moveTo(x - 1, top)
    c.quadraticCurveTo(x + w * 0.18, top - rise * 0.3, x + w * 0.25, top - rise)
    c.quadraticCurveTo(x + w * 0.5, top - rise * 1.9, x + w * 0.75, top - rise)
    c.quadraticCurveTo(x + w * 0.82, top - rise * 0.3, x + w + 1, top)
    c.fillStyle = WALLS[i % WALLS.length] ?? '#ccc'
  } else {
    c.moveTo(x - 2, top)
    c.lineTo(x + 5, top - rise)
    c.lineTo(x + w - 5, top - rise)
    c.lineTo(x + w + 2, top)
  }
  c.fill()
  c.fillStyle = 'rgba(255,248,230,0.75)'
  c.fillRect(x, top - 1, w, 2.4)
  const columns = Math.max(2, Math.floor(w / 14))
  const step = w / columns
  for (let row = 0; row * 21 + 30 < h; row += 1) {
    for (let k = 0; k < columns; k += 1) {
      const wx = x + (k + 0.5) * step
      const wy = top + 9 + row * 21
      c.fillStyle = 'rgba(255,250,235,0.85)'
      c.fillRect(wx - 4.4, wy - 1.4, 8.8, 14)
      c.fillStyle = rand() < 0.18 ? '#ffe3a0' : '#41586a'
      c.fillRect(wx - 3.2, wy, 6.4, 11.4)
      c.fillStyle = 'rgba(255,255,255,0.5)'
      c.fillRect(wx - 0.4, wy, 0.8, 11.4)
      if (rand() < 0.16) {
        c.fillStyle = '#5f8a46'
        c.fillRect(wx - 5, wy + 11, 10, 3)
        c.fillStyle = '#e0563f'
        for (let f = -4; f < 5; f += 2.4) c.fillRect(wx + f, wy + 9.6, 1.6, 1.8)
      }
    }
  }
  c.fillStyle = 'rgba(60,34,40,0.75)'
  c.beginPath()
  c.roundRect(x + w * 0.4, wall - 17, 8, 17, [4, 4, 0, 0])
  c.fill()
}

function bridge(art: Art): void {
  const { c, hz, cx } = art
  const [left, right, top] = [cx + 34, cx + 178, hz - 46]
  c.fillStyle = vertical(c, top, hz + 6, [0, '#b59c86'], [1, '#6a5a58'])
  c.beginPath()
  c.moveTo(left - 60, hz - 18)
  c.quadraticCurveTo((left + right) / 2, top - 26, right + 60, hz - 18)
  c.lineTo(right + 60, hz + 5)
  c.lineTo(right, hz + 5)
  c.bezierCurveTo(right - 14, hz - 44, left + 14, hz - 44, left, hz + 5)
  c.lineTo(left - 60, hz + 5)
  c.fill()
  c.strokeStyle = '#e9d4b6'
  c.lineWidth = 2.4
  c.beginPath()
  c.moveTo(left - 60, hz - 18)
  c.quadraticCurveTo((left + right) / 2, top - 26, right + 60, hz - 18)
  c.stroke()
  c.strokeStyle = '#33343c'
  c.lineWidth = 1.2
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24
    const x = left - 60 + (right - left + 120) * t
    const y = hz - 18 - 54 * 2 * t * (1 - t)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x, y - 10)
    c.stroke()
  }
  c.beginPath()
  c.moveTo(left - 60, hz - 28)
  c.quadraticCurveTo((left + right) / 2, top - 36, right + 60, hz - 28)
  c.stroke()
}

/** Alte Häuserzeile am Kanal, später Sommernachmittag. */
export function paintKanal(art: Art): void {
  const { c, W, H, hz, cx, rand, range } = art
  c.fillStyle = vertical(c, 0, hz, [0, '#4f8fb0'], [0.55, '#a9d0d4'], [1, '#ffe6bd'])
  c.fillRect(0, 0, W, hz)
  clouds(art, Math.max(0, hz - 400), hz - 110, {
    seed: 17,
    lit: [255, 246, 226],
    shade: [160, 172, 186],
    from: 0.5,
    to: 0.74,
    alpha: 0.95,
  })
  glow(c, cx + 150, hz - 170, 260, '255,226,170', 0.7)
  // Kirchturm hinter den Dächern.
  const tower = cx - 62
  c.fillStyle = vertical(c, hz - 250, hz, [0, '#c9b3a0'], [1, '#a58f86'])
  c.fillRect(tower - 15, hz - 190, 30, 170)
  c.fillStyle = '#4f7f72'
  c.beginPath()
  c.moveTo(tower - 18, hz - 188)
  c.bezierCurveTo(tower - 24, hz - 216, tower - 6, hz - 216, tower - 4, hz - 230)
  c.lineTo(tower, hz - 262)
  c.lineTo(tower + 4, hz - 230)
  c.bezierCurveTo(tower + 6, hz - 216, tower + 24, hz - 216, tower + 18, hz - 188)
  c.fill()
  c.fillStyle = '#f6eeda'
  ellipse(c, tower, hz - 168, 8, 8)
  c.fill()
  c.strokeStyle = '#3a2c2c'
  c.lineWidth = 1.3
  c.beginPath()
  c.moveTo(tower + 4, hz - 171)
  c.lineTo(tower, hz - 168)
  c.lineTo(tower, hz - 174)
  c.stroke()

  let x = -8
  for (let i = 0; x < W; i += 1) {
    const w = range(34, 58)
    house(art, x, w, range(78, 138), i)
    x += w
  }
  mist(art, hz - 70, 60, [255, 232, 200], 0.35, 5)
  // Kaimauer unter den Häusern.
  c.fillStyle = vertical(c, hz - 23, hz + 3, [0, '#a08c7c'], [1, '#4d4648'])
  c.fillRect(0, hz - 23, W, 26)
  c.strokeStyle = 'rgba(40,28,30,0.4)'
  c.lineWidth = 0.8
  for (let row = 0; row < 3; row += 1) {
    for (let bx = (row % 2) * 8 - 8; bx < W; bx += 16) {
      c.strokeRect(bx, hz - 22 + row * 8, 16, 8)
    }
  }
  bridge(art)
  reflect(
    art,
    2,
    vertical(
      c,
      hz,
      H,
      [0, 'rgba(44,74,58,0.34)'],
      [0.35, 'rgba(38,74,58,0.68)'],
      [1, 'rgba(18,44,38,0.9)'],
    ),
  )
  // Trübes Wasser: Schwebstoffe und Algenschlieren.
  for (let i = 0; i < W * 0.7; i += 1) {
    const t = rand()
    c.globalAlpha = range(0.03, 0.12)
    c.fillStyle = rand() < 0.5 ? '#9fb36a' : '#0c2a24'
    ellipse(c, rand() * W, hz + 30 + t * (H - hz), range(8, 50), range(2, 9))
    c.fill()
  }
  c.globalAlpha = 1
  ripples(art, 150, '255,238,205', 0.3, cx + 120)
  ripples(art, 90, '200,226,214', 0.13)
  finish(art, 0.42)
}

/** Kai aus Pflaster mit Poller, auf dem der Angler steht. */
export function paintKanalFront(art: Art): void {
  const { c, H, cx, half, rand, range } = art
  const right = cx - half * 0.36
  const top = H - 70
  c.fillStyle = vertical(c, top, H, [0, '#b7a493'], [0.14, '#8a786c'], [1, '#2c2628'])
  c.beginPath()
  c.moveTo(-5, top - 6)
  c.lineTo(right, top)
  c.lineTo(right + 16, H + 5)
  c.lineTo(-5, H + 5)
  c.fill()
  c.save()
  c.clip()
  for (let row = 0; row < 7; row += 1) {
    const y = top + row * row * 1.5 + row * 5
    for (let x = -12 + (row % 2) * 9; x < right + 20; x += 18) {
      c.fillStyle = `rgba(${rand() < 0.5 ? '255,238,214' : '30,20,24'},${range(0.04, 0.16)})`
      c.fillRect(x, y, 16.5, 5 + row * 2.6)
    }
  }
  c.restore()
  c.strokeStyle = '#f3e2c8'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(-5, top - 6)
  c.lineTo(right, top)
  c.stroke()
  c.fillStyle = '#2a2c33'
  c.beginPath()
  c.roundRect(right - 21, top - 22, 13, 25, 3)
  c.fill()
  ellipse(c, right - 14.5, top - 22, 10, 4.5)
  c.fill()
}
