import { FAR, GATE_Z, LEFT_WALL, RIGHT_WALL, WIDTH } from './field'
import { project, type Size } from './projection'
import { seeded } from './random'

type Context = CanvasRenderingContext2D
type Mark = readonly [x: number, z: number]

const TOP = FAR + 1

/** Punkte entlang einer Linie in die Tiefe, damit der Trichter rund wird. */
function rail(x: number, from: number, to: number): Mark[] {
  return Array.from({ length: 25 }, (_, i) => [x, from + ((to - from) * i) / 24] as const)
}

function trace(c: Context, size: Size, marks: readonly Mark[], lift = 0): void {
  marks.forEach(([x, z], i) => {
    const spot = project(x, z, size)
    if (i === 0) c.moveTo(spot.x, spot.y - lift * spot.unit)
    else c.lineTo(spot.x, spot.y - lift * spot.unit)
  })
}

function strip(c: Context, size: Size, a: readonly Mark[], b: readonly Mark[], fill: string): void {
  c.beginPath()
  trace(c, size, a)
  for (const [x, z] of [...b].reverse()) {
    const spot = project(x, z, size)
    c.lineTo(spot.x, spot.y)
  }
  c.closePath()
  c.fillStyle = fill
  c.fill()
}

/** Alles Unbewegte, einmal je Fenstergröße gemalt. */
export function createBackdrop(size: Size, pixelRatio: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(size.width * pixelRatio))
  canvas.height = Math.max(1, Math.round(size.height * pixelRatio))
  const c = canvas.getContext('2d')
  if (!c) throw new Error('Canvas2D-Kontext nicht verfügbar')
  c.scale(pixelRatio, pixelRatio)
  const { width, height } = size
  const rng = seeded(7)

  // Schlucht mit grünem Wasser, links wie rechts.
  const water = c.createLinearGradient(0, 0, 0, height)
  water.addColorStop(0, '#1c3a30')
  water.addColorStop(1, '#2f7a63')
  c.fillStyle = water
  c.fillRect(0, 0, width, height)
  for (let i = 0; i < 90; i++) {
    const x = rng() * width
    const y = rng() * height
    const long = 20 + rng() * 90
    c.fillStyle = rng() < 0.5 ? 'rgba(130, 230, 190, 0.07)' : 'rgba(4, 25, 20, 0.16)'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + 8 + rng() * 26, y + long * 0.3)
    c.lineTo(x + rng() * 14, y + long)
    c.lineTo(x - 10 - rng() * 14, y + long * 0.5)
    c.closePath()
    c.fill()
  }

  // Felskante und Boden.
  strip(c, size, rail(-0.55, 0, TOP), rail(WIDTH + 0.55, 0, TOP), '#14100c')
  strip(c, size, rail(-0.4, 0, TOP), rail(WIDTH + 0.4, 0, TOP), '#3a3630')
  strip(c, size, rail(-0.15, 0, TOP), rail(WIDTH + 0.15, 0, TOP), '#1f1913')
  c.save()
  c.beginPath()
  trace(c, size, [...rail(0, 0, TOP), ...rail(WIDTH, 0, TOP).reverse()])
  c.closePath()
  c.clip()
  const ground = c.createLinearGradient(0, 0, 0, height)
  ground.addColorStop(0, '#3b2a20')
  ground.addColorStop(0.45, '#4f4233')
  ground.addColorStop(1, '#7a6345')
  c.fillStyle = ground
  c.fillRect(0, 0, width, height)
  for (let i = 0; i < 700; i++) {
    const spot = project(rng() * WIDTH, rng() * TOP, size)
    const r = (0.04 + rng() ** 3 * 0.7) * spot.unit
    c.fillStyle = rng() < 0.55 ? 'rgba(20, 13, 7, 0.1)' : 'rgba(215, 175, 120, 0.07)'
    c.beginPath()
    c.ellipse(spot.x, spot.y, r * 1.6, r * 0.7, 0, 0, Math.PI * 2)
    c.fill()
  }
  // Risse
  c.strokeStyle = 'rgba(15, 9, 4, 0.35)'
  for (let i = 0; i < 26; i++) {
    let x = rng() * WIDTH
    let z = rng() * 14
    c.lineWidth = 0.6 + rng()
    c.beginPath()
    for (let j = 0; j < 6; j++) {
      const spot = project(x, z, size)
      if (j === 0) c.moveTo(spot.x, spot.y)
      else c.lineTo(spot.x, spot.y)
      x += (rng() - 0.5) * 0.7
      z += (rng() - 0.35) * 0.5
    }
    c.stroke()
  }
  c.restore()

  // Die äußeren Spuren liegen im Schatten ihrer Mauern.
  strip(c, size, rail(0, GATE_Z, TOP), rail(LEFT_WALL, GATE_Z, TOP), 'rgba(5, 10, 25, 0.4)')
  strip(c, size, rail(RIGHT_WALL, GATE_Z, TOP), rail(WIDTH, GATE_Z, TOP), 'rgba(15, 8, 3, 0.4)')
  for (const x of [LEFT_WALL, RIGHT_WALL]) wall(c, size, x)

  const shade = c.createLinearGradient(0, 0, 0, height)
  shade.addColorStop(0, 'rgba(60, 6, 6, 0.45)')
  shade.addColorStop(0.3, 'rgba(60, 6, 6, 0)')
  shade.addColorStop(0.8, 'rgba(0, 0, 0, 0)')
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.35)')
  c.fillStyle = shade
  c.fillRect(0, 0, width, height)
  return canvas
}

function wall(c: Context, size: Size, x: number): void {
  const line = rail(x, GATE_Z, TOP)
  const back = [...line].reverse()
  c.beginPath()
  trace(c, size, line)
  for (const [bx, z] of back) {
    const spot = project(bx, z, size)
    c.lineTo(spot.x, spot.y - 0.55 * spot.unit)
  }
  c.closePath()
  c.fillStyle = '#2a333b'
  c.fill()
  c.lineJoin = 'round'
  for (const [color, wide] of [
    ['#12171b', 0.24],
    ['#5b6a76', 0.15],
  ] as const) {
    c.beginPath()
    trace(c, size, line, 0.55)
    c.strokeStyle = color
    c.lineWidth = wide * project(x, GATE_Z, size).unit
    c.stroke()
  }
  // Steinpfosten am Ende der Mauer.
  const foot = project(x, GATE_Z, size)
  const u = foot.unit
  c.lineWidth = Math.max(1, u * 0.04)
  c.strokeStyle = '#1c1c1a'
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 === 0 ? '#8d8b80' : '#747268'
    c.beginPath()
    c.roundRect(foot.x - u * 0.24, foot.y - u * (0.26 * (i + 1)), u * 0.48, u * 0.26, u * 0.05)
    c.fill()
    c.stroke()
  }
}
