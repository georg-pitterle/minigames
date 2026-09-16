import type { Renderer } from '@walker/core'
import type { Ball } from './ball'
import {
  brickRect,
  type Circle,
  clamp,
  type Field,
  type Layout,
  playButton,
  type Rect,
} from './layout'
import { BREAK_SECONDS, type Breaking, LOST_SECONDS } from './logic'
import type { SourceCrop } from './photo'

const TAU = Math.PI * 2
const BACKDROP = '#14213d'
/** Ersatzfarben je Reihe, solange kein Foto geladen ist. */
export const RAINBOW: readonly string[] = [
  '#e5484d',
  '#f76b15',
  '#f5c211',
  '#30a46c',
  '#3b82f6',
  '#8e4ec6',
]
const SMILEY_SHARE = 0.3
const SMILEY_MIN = 40
const SMILEY_FADE_IN = 0.2
const SMILEY_FADE_OUT = 0.3
const SPARKLE_COUNT = 14
const PROGRESS_SHARE = 0.6
const PROGRESS_HEIGHT = 12
const PROGRESS_TOP = 12
const PLAY_GREEN = '#30a46c'
const DIAGONALS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
]

/** Platz für den traurigen Smiley zwischen Steinfeld und Paddle. */
export function smileyCircle(field: Field, l: Layout): Circle {
  const top = l.bricks.y + l.bricks.height
  const bottom = l.paddleY - l.paddleHeight / 2
  const wanted = SMILEY_SHARE * Math.min(field.width, field.height)
  const diameter = Math.max(SMILEY_MIN, Math.min(wanted, bottom - top))
  return { x: field.width / 2, y: (top + bottom) / 2, radius: diameter / 2 }
}

export function smileyAlpha(lostTime: number): number {
  const fadeIn = lostTime / SMILEY_FADE_IN
  const fadeOut = (LOST_SECONDS - lostTime) / SMILEY_FADE_OUT
  return clamp(Math.min(fadeIn, fadeOut), 0, 1)
}

export function brickColor(colors: readonly string[] | null, size: number, index: number): string {
  const photoColor = colors?.[index]
  if (photoColor !== undefined) return photoColor
  return RAINBOW[Math.floor(index / size) % RAINBOW.length] ?? BACKDROP
}

export function drawBackdrop(g: Renderer): void {
  g.clear(BACKDROP)
}

/** Weicher Verlauf hinter den Steinen, wenn kein Foto da ist. */
export function drawFallbackBackdrop(ctx: CanvasRenderingContext2D, area: Rect): void {
  ctx.save()
  const gradient = ctx.createLinearGradient(
    area.x,
    area.y,
    area.x + area.width,
    area.y + area.height,
  )
  gradient.addColorStop(0, '#ffd6e8')
  gradient.addColorStop(0.5, '#fff4c2')
  gradient.addColorStop(1, '#c9f2ff')
  ctx.fillStyle = gradient
  ctx.fillRect(area.x, area.y, area.width, area.height)
  ctx.restore()
}

export function drawPhoto(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  crop: SourceCrop,
  area: Rect,
): void {
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, area.x, area.y, area.width, area.height)
  ctx.restore()
}

export function drawBricks(
  ctx: CanvasRenderingContext2D,
  bricks: readonly boolean[],
  size: number,
  l: Layout,
  colors: readonly string[] | null,
): void {
  const edge = Math.max(2, Math.min(l.brickWidth, l.brickHeight) * 0.08)
  ctx.save()
  for (let index = 0; index < bricks.length; index += 1) {
    if (bricks[index] !== true) continue
    const rect = brickRect(l, size, index)
    // Ein halber Pixel Überlappung, damit an Bruchteil-Kanten kein Foto durchblitzt.
    ctx.fillStyle = brickColor(colors, size, index)
    ctx.fillRect(rect.x, rect.y, rect.width + 0.5, rect.height + 0.5)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.fillRect(rect.x, rect.y, rect.width, edge)
    ctx.fillRect(rect.x, rect.y + edge, edge, rect.height - edge)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'
    ctx.fillRect(rect.x + edge, rect.y + rect.height - edge, rect.width - edge, edge)
    ctx.fillRect(rect.x + rect.width - edge, rect.y + edge, edge, rect.height - 2 * edge)
  }
  ctx.restore()
}

/** Schrumpfen und Verblassen, dazu vier Splitter diagonal. Alles aus `age`, ohne Zufall. */
export function drawBreaking(
  ctx: CanvasRenderingContext2D,
  breaking: readonly Breaking[],
  size: number,
  l: Layout,
  colors: readonly string[] | null,
): void {
  ctx.save()
  for (const piece of breaking) {
    const t = clamp(piece.age / BREAK_SECONDS, 0, 1)
    const rect = brickRect(l, size, piece.index)
    const cx = rect.x + rect.width / 2
    const cy = rect.y + rect.height / 2
    const scale = 1 - t
    const short = Math.min(rect.width, rect.height)

    ctx.globalAlpha = 1 - t
    ctx.fillStyle = brickColor(colors, size, piece.index)
    ctx.fillRect(
      cx - (rect.width * scale) / 2,
      cy - (rect.height * scale) / 2,
      rect.width * scale,
      rect.height * scale,
    )

    const shard = Math.max(3, short * 0.18)
    const distance = short * (0.3 + 0.9 * t)
    for (const [dx, dy] of DIAGONALS) {
      ctx.fillRect(cx + dx * distance - shard / 2, cy + dy * distance - shard / 2, shard, shard)
    }
  }
  ctx.restore()
}

export function drawPaddle(ctx: CanvasRenderingContext2D, paddleX: number, l: Layout): void {
  const w = l.paddleWidth
  const h = l.paddleHeight
  const x = paddleX - w / 2
  const y = l.paddleY - h / 2

  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'
  ctx.shadowBlur = h * 0.6
  ctx.shadowOffsetY = 2
  ctx.fillStyle = '#7cc4ff'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()

  ctx.shadowColor = 'transparent'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.beginPath()
  ctx.roundRect(x + h * 0.4, y + h * 0.18, Math.max(0, w - h * 0.8), h * 0.28, h * 0.14)
  ctx.fill()
  ctx.restore()
}

export function drawBall(ctx: CanvasRenderingContext2D, ball: Ball, radius: number): void {
  ctx.save()
  ctx.shadowColor = 'rgba(255, 255, 255, 0.6)'
  ctx.shadowBlur = radius
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(ball.x, ball.y, radius, 0, TAU)
  ctx.fill()
  ctx.restore()
}

/** Balken statt Zahl: Das Kind sieht, wie viel vom Foto schon frei ist. */
export function drawProgress(g: Renderer, share: number): void {
  const ctx = g.context
  const width = g.width * PROGRESS_SHARE
  const x = (g.width - width) / 2

  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'
  ctx.beginPath()
  ctx.roundRect(x, PROGRESS_TOP, width, PROGRESS_HEIGHT, PROGRESS_HEIGHT / 2)
  ctx.fill()
  if (share > 0) {
    ctx.fillStyle = '#f5c211'
    ctx.beginPath()
    ctx.roundRect(
      x,
      PROGRESS_TOP,
      Math.max(PROGRESS_HEIGHT, width * clamp(share, 0, 1)),
      PROGRESS_HEIGHT,
      PROGRESS_HEIGHT / 2,
    )
    ctx.fill()
  }
  ctx.restore()
}

/** Blinkende Sterne über dem freien Foto. Lage aus dem Index, damit sie stillstehen. */
export function drawSparkles(ctx: CanvasRenderingContext2D, area: Rect, clock: number): void {
  const base = Math.max(6, Math.min(area.width, area.height) * 0.035)
  ctx.save()
  ctx.fillStyle = '#fffbe6'
  for (let i = 0; i < SPARKLE_COUNT; i += 1) {
    const glow = 0.5 + 0.5 * Math.sin(clock * 5 + i * 1.7)
    ctx.globalAlpha = glow
    drawStar(
      ctx,
      area.x + fract(Math.sin(i * 12.9898) * 43758.5453) * area.width,
      area.y + fract(Math.sin(i * 78.233) * 43758.5453) * area.height,
      base * (0.6 + 0.4 * glow),
    )
  }
  ctx.restore()
}

export function drawSadSmiley(ctx: CanvasRenderingContext2D, circle: Circle, alpha: number): void {
  if (alpha <= 0) return
  const { x, y, radius: r } = circle

  ctx.save()
  ctx.globalAlpha = alpha

  ctx.fillStyle = '#ffd23f'
  ctx.strokeStyle = '#8a6400'
  ctx.lineWidth = Math.max(2, r * 0.07)
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#3a2a00'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(x + side * r * 0.35, y - r * 0.2, r * 0.1, 0, TAU)
    ctx.fill()
  }

  // Bogen über seinem Mittelpunkt, von 1,2π bis 1,8π: Mundwinkel zeigen nach unten.
  ctx.strokeStyle = '#3a2a00'
  ctx.lineWidth = Math.max(2, r * 0.09)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(x, y + r * 0.6, r * 0.38, Math.PI * 1.2, Math.PI * 1.8)
  ctx.stroke()

  ctx.fillStyle = '#5ab0ff'
  ctx.beginPath()
  ctx.ellipse(x - r * 0.38, y + r * 0.08, r * 0.06, r * 0.1, 0, 0, TAU)
  ctx.fill()

  ctx.restore()
}

/** Großes, pulsierendes ▶ an der Stelle, an der logic.ts Tipps darauf erkennt. */
export function drawPlayButton(g: Renderer, clock: number): void {
  const ctx = g.context
  const button = playButton({ width: g.width, height: g.height })
  const radius = button.radius * (1 + 0.08 * Math.sin(clock * 4))
  const { x, y } = button

  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'
  ctx.shadowBlur = radius * 0.3
  ctx.shadowOffsetY = radius * 0.06
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()

  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = PLAY_GREEN
  ctx.lineWidth = Math.max(3, radius * 0.1)
  ctx.stroke()

  ctx.fillStyle = PLAY_GREEN
  ctx.beginPath()
  ctx.moveTo(x - radius * 0.3, y - radius * 0.45)
  ctx.lineTo(x + radius * 0.5, y)
  ctx.lineTo(x - radius * 0.3, y + radius * 0.45)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number): void {
  const inner = outer * 0.45
  ctx.beginPath()
  for (let k = 0; k < 10; k += 1) {
    const radius = k % 2 === 0 ? outer : inner
    const angle = -Math.PI / 2 + (k * Math.PI) / 5
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius
    if (k === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
}

function fract(value: number): number {
  return value - Math.floor(value)
}
