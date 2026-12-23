import type { Point } from '@walker/core'
import type { Frame } from './layout'

export type Ctx = CanvasRenderingContext2D
export type Rgb = readonly [number, number, number]
type Stop = readonly [offset: number, color: string]

/** Zeichenfläche einer Szene in Szenen-Einheiten. `px` sind Gerätepixel je Einheit. */
export type Art = Frame & {
  c: Ctx
  px: number
  /** Wiederholbarer Zufall: Dieselbe Szene sieht nach jedem Neuzeichnen gleich aus. */
  rand: () => number
  range: (from: number, to: number) => number
}

const TAU = Math.PI * 2

export function createCanvas(width: number, height: number): { canvas: HTMLCanvasElement; c: Ctx } {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const c = canvas.getContext('2d')
  if (!c) throw new Error('Canvas2D-Kontext nicht verfügbar')
  return { canvas, c }
}

export type Layer = { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number }

/** Malt einmal in ein eigenes Canvas; `x`/`y` ist seine linke obere Ecke in der Szene. */
export function paintLayer(
  frame: Frame,
  px: number,
  seed: number,
  box: { x: number; y: number; w: number; h: number },
  paint: (art: Art) => void,
): Layer {
  const { canvas, c } = createCanvas(box.w * px, box.h * px)
  c.setTransform(px, 0, 0, px, -box.x * px, -box.y * px)
  let state = (seed * 7919) % 2147483647
  const rand = () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
  paint({ ...frame, c, px, rand, range: (from, to) => from + (to - from) * rand() })
  return { canvas, ...box }
}

export function drawLayer(c: Ctx, layer: Layer, dx = 0, dy = 0): void {
  c.drawImage(layer.canvas, layer.x + dx, layer.y + dy, layer.w, layer.h)
}

export function shape(build: (p: Path2D) => void): Path2D {
  const path = new Path2D()
  build(path)
  return path
}

export function vertical(c: Ctx, y0: number, y1: number, ...stops: Stop[]): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1)
  for (const [offset, color] of stops) g.addColorStop(offset, color)
  return g
}

export function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, rotate = 0): void {
  c.beginPath()
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rotate, 0, TAU)
}

export function glow(c: Ctx, x: number, y: number, r: number, rgb: string, alpha: number): void {
  c.save()
  c.globalCompositeOperation = 'screen'
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${alpha})`)
  g.addColorStop(0.35, `rgba(${rgb},${alpha * 0.38})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}

export function rings(c: Ctx, at: Point, radii: readonly number[], rgb: string, alpha = 1): void {
  c.save()
  c.lineWidth = 1.2
  for (const r of radii) {
    c.strokeStyle = `rgba(${rgb},${alpha * Math.max(0.15, 0.75 - r * 0.008)})`
    ellipse(c, at.x, at.y, r, r * 0.27)
    c.stroke()
  }
  c.restore()
}

/* Rauschen */

function hash(x: number, y: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

export function noise(x: number, y: number): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const f = x - i
  const g = y - j
  const u = f * f * (3 - 2 * f)
  const v = g * g * (3 - 2 * g)
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u
  return top * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
}

export function fbm(x: number, y: number, octaves = 5): number {
  let sum = 0
  let gain = 0.5
  let u = x
  let v = y
  for (let i = 0; i < octaves; i += 1) {
    sum += gain * noise(u, v)
    u = u * 2.03 + 17
    v = v * 2.03 + 9
    gain *= 0.5
  }
  return sum
}

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Malt Pixel für Pixel über die ganze Breite; auf breiten Schirmen gröber, damit es schnell bleibt. */
function field(
  art: Art,
  y: number,
  height: number,
  alpha: (x: number, y: number, v: number) => number,
  color: (x: number, y: number, out: number[]) => void,
): void {
  const step = art.W > 700 ? 2 : 1
  const w = Math.ceil(art.W / step)
  const h = Math.ceil(height / step)
  const { canvas, c } = createCanvas(w, h)
  const data = c.createImageData(w, h)
  const out = [0, 0, 0]
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const a = alpha(i * step, j * step, j / h)
      if (a <= 0) continue
      color(i * step, j * step, out)
      data.data.set([out[0] ?? 0, out[1] ?? 0, out[2] ?? 0, a * 255], (j * w + i) * 4)
    }
  }
  c.putImageData(data, 0, 0)
  art.c.imageSmoothingQuality = 'high'
  art.c.drawImage(canvas, 0, y, art.W, height)
}

export type CloudOptions = {
  seed: number
  lit: Rgb
  shade: Rgb
  from: number
  to: number
  alpha: number
  sx?: number
  sy?: number
}

/** Wolken mit angeleuchteter Oberkante: Die Helligkeit folgt dem Gefälle des Rauschens. */
export function clouds(art: Art, y0: number, y1: number, o: CloudOptions): void {
  const { sx = 0.011, sy = 0.035, seed, lit, shade } = o
  let light = 0
  field(
    art,
    y0,
    y1 - y0,
    (x, y, v) => {
      const warp = fbm(x * sx * 0.7 + seed, y * sy * 0.7 + seed, 3) * 1.4
      const u = x * sx + seed + warp
      const w = y * sy + warp * 0.6
      const n = fbm(u, w, 6)
      const a = smooth(o.from, o.to, n) * smooth(0, 0.16, v) * smooth(0, 0.25, 1 - v) * o.alpha
      if (a > 0) light = smooth(-0.12, 0.12, n - fbm(u + 0.12, w + 0.22, 5))
      return a
    },
    (_x, _y, out) => {
      for (const i of [0, 1, 2] as const) out[i] = shade[i] + (lit[i] - shade[i]) * light
    },
  )
}

export function mist(
  art: Art,
  y: number,
  height: number,
  rgb: Rgb,
  alpha: number,
  seed: number,
): void {
  field(
    art,
    y,
    height,
    (x, dy, v) =>
      alpha * Math.sin(Math.PI * v) * smooth(0.25, 0.7, fbm(x * 0.012 + seed, dy * 0.05 + seed, 5)),
    (_x, _y, out) => {
      out[0] = rgb[0]
      out[1] = rgb[1]
      out[2] = rgb[2]
    },
  )
}

/* Landschaft */

export type Ridge = {
  y: number
  height: number
  frequency: number
  seed: number
  top: string
  foot: string
  depth: number
  /** Fels: helle und dunkle Schraffur. */
  rock?: { lit: string; dark: string }
}

export function ridge(art: Art, r: Ridge): void {
  const { c, W, H } = art
  const crest = (x: number) => {
    const n = Math.abs(2 * fbm(x * r.frequency + r.seed, r.seed, 6) - 1)
    return r.y - r.height * 1.6 * (1 - 1.25 * n ** 0.72) + r.height * 0.8
  }
  const path = shape((p) => {
    p.moveTo(-5, H)
    for (let x = -5; x <= W + 5; x += 0.8) p.lineTo(x, crest(x))
    p.lineTo(W + 5, H)
    p.closePath()
  })
  c.fillStyle = vertical(c, r.y - r.height, r.y + r.depth, [0, r.top], [1, r.foot])
  c.fill(path)
  if (!r.rock) return
  c.save()
  c.clip(path)
  for (let i = 0; i < art.W * 2.3; i += 1) {
    const x = art.range(-5, W)
    const top = crest(x)
    const y = top + art.range(0, r.height * 1.6)
    const lit = fbm(x * 0.05 + r.seed, y * 0.05, 3) > 0.48
    c.globalAlpha = Math.max(0, 0.1 * (1 - (y - top) / (r.height * 1.7)))
    c.strokeStyle = lit ? r.rock.lit : r.rock.dark
    c.lineWidth = art.range(0.6, 2.4)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + art.range(4, 16) * (lit ? 1 : -1), y + art.range(6, 22))
    c.stroke()
  }
  c.restore()
}

export function pine(art: Art, x: number, y: number, h: number, color: string): void {
  const { c, range } = art
  const rows = Math.max(5, Math.floor(h / 3.2))
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x, y - h)
  for (const side of [1, -1]) {
    for (let k = 1; k <= rows; k += 1) {
      const t = (side > 0 ? k : rows + 1 - k) / rows
      const w = h * 0.2 * t * range(0.75, 1.15) * side
      const outer = [x + w, y - h + h * t * 0.96 + range(0, 1.5)] as const
      const inner = [x + w * 0.45, y - h + h * t * 0.94] as const
      const [first, second] = side > 0 ? [outer, inner] : [inner, outer]
      c.lineTo(...first)
      c.lineTo(...second)
    }
    if (side > 0) {
      c.lineTo(x + h * 0.02, y)
      c.lineTo(x - h * 0.02, y)
    }
  }
  c.closePath()
  c.fill()
}

export function forest(
  art: Art,
  y: number,
  h: number,
  color: string,
  seed: number,
  step = 4,
): void {
  for (let x = -10; x < art.W + 10; x += art.range(step * 0.5, step * 1.4)) {
    const k = 0.45 + fbm(x * 0.02 + seed, seed, 3)
    pine(art, x, y + art.range(0, 3), h * k * art.range(0.75, 1.15), color)
  }
  art.c.fillStyle = color
  art.c.fillRect(-10, y - h * 0.1, art.W + 20, h * 0.1 + 4)
}

/** Spiegelt alles über dem Horizont zeilenweise ins Wasser, nach vorn hin unruhiger. */
export function reflect(art: Art, amp: number, tint: CanvasGradient): void {
  const { c, hz, W, H, px } = art
  const source = createCanvas(W * px, Math.ceil(hz * px))
  source.c.drawImage(c.canvas, 0, 0)
  const step = Math.max(0.5, 1 / px)
  for (let y = hz; y < H; y += step) {
    const d = y - hz
    const phase = (y * 2.6) / (1 + d * 0.035)
    const n = (noise(phase * 2.1, 3) - 0.5) * 2 + Math.sin(phase * 3.1) * 0.6
    const from = hz - d * 0.85 - 1 + n * amp * (0.4 + d * 0.028)
    const sy = Math.max(1, Math.min(hz - 1.5, from))
    const dx = n * amp * (0.5 + d * 0.03) - 6
    c.drawImage(source.canvas, 0, sy * px, W * px, 1, dx, y, W + 12, step + 0.4)
  }
  c.fillStyle = tint
  c.fillRect(0, hz, W, H - hz)
}

export function ripples(art: Art, count: number, rgb: string, alpha: number, focus?: number): void {
  const { c, hz, H, W, rand, range } = art
  c.fillStyle = `rgb(${rgb})`
  const total = focus === undefined ? (count * W) / 390 : count
  for (let i = 0; i < total; i += 1) {
    const t = rand() ** 1.7
    const k = 0.25 + t * 2.4
    const x =
      focus === undefined ? range(0, W) : focus + (rand() + rand() + rand() - 1.5) * (14 + t * 95)
    c.globalAlpha = alpha * range(0.2, 1)
    ellipse(c, x, hz + 2 + t * (H - hz), range(3, 15) * k, range(0.25, 0.62) * k)
    c.fill()
  }
  c.globalAlpha = 1
}

/** Vignette und feines Korn, damit Verläufe nicht streifig wirken. */
export function finish(art: Art, strength: number): void {
  const { c, W, H, rand } = art
  const reach = Math.hypot(W, H) / 2
  const g = c.createRadialGradient(W / 2, H * 0.47, reach * 0.55, W / 2, H * 0.5, reach * 1.05)
  g.addColorStop(0, 'rgba(0,4,12,0)')
  g.addColorStop(1, `rgba(0,4,12,${strength})`)
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
  for (let i = 0; i < (W * H) / 26; i += 1) {
    c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.05)'
    c.fillRect(rand() * W, rand() * H, 1, 1)
  }
}
