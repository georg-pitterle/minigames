import type { Moon } from './hafen'
import {
  type Art,
  clouds,
  ellipse,
  finish,
  glow,
  mist,
  noise,
  reflect,
  ridge,
  ripples,
  vertical,
} from './paint'

export const lighthouse = (art: { cx: number; hz: number }) => ({ x: art.cx + 97, y: art.hz - 126 })

type Light = { x: number; y: number; rgb: string }

function moonDisc(art: Art, x: number, y: number, moon: Moon): void {
  const { c, range } = art
  if (moon === 'neu') {
    c.strokeStyle = 'rgba(170,195,230,0.28)'
    c.lineWidth = 1
    c.beginPath()
    c.arc(x, y, 25, 0, Math.PI * 2)
    c.stroke()
    return
  }
  glow(c, x, y, moon === 'voll' ? 190 : 110, '150,190,235', moon === 'voll' ? 0.6 : 0.4)
  c.save()
  c.beginPath()
  if (moon === 'voll') c.arc(x, y, 25, 0, Math.PI * 2)
  else {
    c.arc(x, y, 25, -Math.PI / 2, Math.PI / 2)
    c.ellipse(x, y, 4, 25, 0, Math.PI / 2, -Math.PI / 2)
  }
  c.clip()
  c.fillStyle = '#f1f0e2'
  c.fillRect(x - 26, y - 26, 52, 52)
  c.fillStyle = 'rgba(93,107,124,0.1)'
  for (let i = 0; i < 26; i += 1) {
    ellipse(c, x + range(-24, 24), y + range(-24, 24), range(2, 9), range(2, 9))
    c.fill()
  }
  c.restore()
  glow(c, x, y, 60, '230,240,255', moon === 'voll' ? 0.45 : 0.25)
}

function houses(art: Art): Light[] {
  const { c, W, hz, cx, rand, range } = art
  const lights: Light[] = []
  let x = -6
  while (x < W) {
    const w = range(17, 36)
    const h = range(24, 62) * (0.7 + 0.6 * noise(x * 0.02, 2))
    if (x < cx + 60 || x > cx + 125) {
      c.fillStyle = '#0b1524'
      c.fillRect(x, hz - h, w, h)
      c.beginPath()
      c.moveTo(x - 2, hz - h)
      c.lineTo(x + w / 2, hz - h - range(8, 17))
      c.lineTo(x + w + 2, hz - h)
      c.fill()
      for (let y = hz - h + 7; y < hz - 7; y += 10) {
        for (let k = x + 4; k < x + w - 5; k += 8) {
          if (rand() < 0.52) continue
          const rgb = rand() > 0.25 ? '255,196,110' : '255,232,185'
          c.fillStyle = `rgb(${rgb})`
          c.fillRect(k, y, 3, 4.4)
          lights.push({ x: k + 1.5, y: y + 2, rgb })
        }
      }
    }
    x += w + range(-2, 3)
  }
  return lights
}

function tower(art: Art): void {
  const { c, hz } = art
  const { x, y } = lighthouse(art)
  c.fillStyle = '#0d1828'
  c.beginPath()
  c.moveTo(x - 12, hz)
  c.lineTo(x - 7, y + 12)
  c.lineTo(x + 7, y + 12)
  c.lineTo(x + 12, hz)
  c.fill()
  c.fillRect(x - 10, y + 6, 20, 6)
  c.fillRect(x - 6, y - 7, 12, 14)
  c.beginPath()
  c.moveTo(x - 9, y - 6)
  c.lineTo(x, y - 17)
  c.lineTo(x + 9, y - 6)
  c.fill()
  c.fillStyle = '#fff2c4'
  c.fillRect(x - 4.5, y - 5, 9, 10)
}

function boats(art: Art): void {
  const { c, hz, cx } = art
  c.fillStyle = '#0a1422'
  c.strokeStyle = '#0a1422'
  for (const [dx, mast] of [
    [145, 93],
    [168, 74],
    [-158, 80],
  ] as const) {
    const x = cx + dx
    c.lineWidth = 1.6
    c.beginPath()
    c.moveTo(x, hz)
    c.lineTo(x, hz - mast)
    c.stroke()
    c.lineWidth = 0.5
    c.beginPath()
    c.moveTo(x - 15, hz - 6)
    c.lineTo(x, hz - mast)
    c.lineTo(x + 15, hz - 6)
    c.stroke()
    c.beginPath()
    c.moveTo(x - 20, hz - 9)
    c.lineTo(x + 20, hz - 11)
    c.lineTo(x + 14, hz)
    c.lineTo(x - 14, hz)
    c.fill()
  }
}

export function paintHafen(art: Art, moon: Moon): void {
  const { c, W, H, hz, cx, rand, range } = art
  const bright = moon === 'voll' ? 1 : moon === 'halb' ? 0.6 : 0.25
  c.fillStyle = vertical(c, 0, hz, [0, '#050b1c'], [0.5, '#10233f'], [1, '#31506a'])
  c.fillRect(0, 0, W, hz)
  c.fillStyle = '#e9f1ff'
  // Je dunkler der Mond, desto mehr Sterne.
  for (let i = 0; i < (W * (1.5 - bright)) / 1.4; i += 1) {
    c.globalAlpha = range(0.15, 0.9)
    const r = rand() < 0.06 ? 1.3 : range(0.3, 0.8)
    ellipse(c, rand() * W, rand() * (hz - 110), r, r)
    c.fill()
  }
  c.globalAlpha = 1
  const light = (v: number) => v * (0.45 + 0.55 * bright)
  clouds(art, Math.max(0, hz - 360), hz - 60, {
    seed: 41,
    lit: [light(150), light(175), light(205)],
    shade: [22, 38, 62],
    from: 0.5,
    to: 0.76,
    alpha: 0.8,
  })
  const at = { x: cx + 63, y: Math.max(118, hz - 255) }
  moonDisc(art, at.x, at.y, moon)
  ridge(art, {
    y: hz - 20,
    height: 46,
    frequency: 0.01,
    seed: 14,
    top: '#1a3048',
    foot: '#27455d',
    depth: 50,
  })
  const lights = houses(art)
  tower(art)
  boats(art)
  for (const l of lights) glow(c, l.x, l.y, 9, l.rgb, 0.55)
  mist(art, hz - 25, 34, [120, 155, 185], 0.45, 3)
  reflect(
    art,
    2.1,
    vertical(
      c,
      hz,
      H,
      [0, 'rgba(4,14,30,0.12)'],
      [0.5, 'rgba(4,12,26,0.52)'],
      [1, 'rgba(2,6,14,0.92)'],
    ),
  )
  c.save()
  c.globalCompositeOperation = 'screen'
  for (const l of lights) {
    if (rand() > 0.55) continue
    c.fillStyle = `rgb(${l.rgb})`
    for (let i = 0; i < 24; i += 1) {
      const t = rand()
      c.globalAlpha = 0.3 * (1 - t)
      ellipse(
        c,
        l.x + range(-2, 2) * (1 + t * 3),
        hz + 3 + t * 105,
        range(2, 6) * (1 + t),
        range(0.4, 1),
      )
      c.fill()
    }
  }
  c.restore()
  ripples(art, 300, '205,222,245', 0.5 * bright, at.x)
  ripples(art, 110, '130,165,205', 0.15)
  finish(art, 0.55)
}

/** Kaimauer mit Laterne. */
export function paintHafenFront(art: Art): void {
  const { c, H, cx } = art
  const right = cx + 17
  const top = H - 128
  c.fillStyle = vertical(c, top - 16, H, [0, '#22303f'], [0.2, '#0e1620'], [1, '#05090e'])
  c.beginPath()
  c.moveTo(-5, top - 10)
  c.lineTo(right, top)
  c.lineTo(right + 24, H)
  c.lineTo(-5, H)
  c.fill()
  c.strokeStyle = 'rgba(170,200,230,0.5)'
  c.lineWidth = 1.2
  c.beginPath()
  c.moveTo(-5, top - 10)
  c.lineTo(right, top)
  c.stroke()
  c.strokeStyle = 'rgba(0,0,0,0.45)'
  for (let x = right % 27; x < right; x += 27) {
    c.beginPath()
    c.moveTo(x, top - 10 + (x / right) * 10)
    c.lineTo(x + (x / right) * 24, H)
    c.stroke()
  }
  for (let y = top + 22; y < H; y += 26) {
    c.beginPath()
    c.moveTo(0, y - 6)
    c.lineTo(right + ((y - top) / (H - top)) * 24, y)
    c.stroke()
  }
  const lamp = cx - 172
  glow(c, lamp, top - 18, 75, '255,180,90', 0.75)
  c.fillStyle = '#1a1410'
  c.fillRect(lamp - 8, top - 32, 16, 24)
  c.fillStyle = '#ffd58a'
  c.fillRect(lamp - 5, top - 28, 10, 15)
}
