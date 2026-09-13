import type { Point, Renderer } from '@walker/core'
import { FACE_RADIUS, FOUND_SECONDS, PEEK_RISE, WIGGLE_SECONDS } from './logic'

const TAU = Math.PI * 2
const BUSH_DARK = '#2e7d32'
const BUSH = '#43a047'
const BUSH_LIGHT = '#66bb6a'
const STAR = '#ffd43b'

/** Busch wackelt hin und her und kommt nach 0,4 s zur Ruhe. */
export function wiggleAngle(age: number): number {
  const t = Math.min(Math.max(age / WIGGLE_SECONDS, 0), 1)
  return Math.sin(t * Math.PI * 4) * 0.14 * (1 - t)
}

/** Gefundenes Gesicht hüpft dreimal und wird dabei ruhiger. */
export function foundBounce(time: number): number {
  const t = Math.min(Math.max(time / FOUND_SECONDS, 0), 1)
  return 1 + 0.18 * Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t)
}

export function drawMeadow(g: Renderer): void {
  const ctx = g.context
  const { width, height } = g
  const horizon = height * 0.3

  ctx.save()
  const sky = ctx.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, '#8fd0ff')
  sky.addColorStop(1, '#d8f0ff')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, horizon)

  const grass = ctx.createLinearGradient(0, horizon, 0, height)
  grass.addColorStop(0, '#b6e388')
  grass.addColorStop(1, '#7cc35a')
  ctx.fillStyle = grass
  ctx.fillRect(0, horizon, width, height - horizon)

  const sun = Math.min(width, height) * 0.07
  ctx.fillStyle = '#ffe066'
  ctx.beginPath()
  ctx.arc(width - sun * 1.8, sun * 1.8, sun, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export type SpotView = {
  center: Point
  size: number
  /** Wie weit das Gesicht hervorschaut, 0 bis 1. */
  height: number
  face: CanvasImageSource | null
  /** Sekunden seit dem Finden, null solange nicht gefunden. */
  foundTime: number | null
  /** Alter des Wackelns, null ohne Wackeln. */
  wiggleAge: number | null
  clock: number
}

/** Erst das Gesicht, dann der Busch darüber: So taucht das Gesicht hinter dem Busch auf. */
export function drawSpot(ctx: CanvasRenderingContext2D, view: SpotView): void {
  const { center, size, height, face, foundTime, wiggleAge, clock } = view
  if (size <= 0) return

  ctx.save()
  if (height > 0) {
    const scale = foundTime === null ? 1 : foundBounce(foundTime)
    const x = center.x
    const y = center.y - height * size * PEEK_RISE
    const radius = size * FACE_RADIUS * scale
    drawFace(ctx, x, y, radius, face)
    if (foundTime !== null) drawStars(ctx, x, y, size, foundTime, clock)
  }
  drawBush(ctx, center, size, wiggleAge === null ? 0 : wiggleAngle(wiggleAge))
  ctx.restore()
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  face: CanvasImageSource | null,
): void {
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()

  const inner = radius - Math.max(2, radius * 0.08)
  if (face) {
    ctx.drawImage(face, x - inner, y - inner, inner * 2, inner * 2)
    return
  }
  drawSmiley(ctx, x, y, inner)
}

/** Ersatz ohne Fotos: ein freundliches, gelbes Gesicht. */
function drawSmiley(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = '#ffd43b'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()

  ctx.fillStyle = '#3d2c00'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(x + side * r * 0.35, y - r * 0.2, r * 0.11, 0, TAU)
    ctx.fill()
  }

  ctx.strokeStyle = '#3d2c00'
  ctx.lineWidth = Math.max(2, r * 0.09)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(x, y + r * 0.05, r * 0.45, Math.PI * 0.15, Math.PI * 0.85)
  ctx.stroke()
}

/** Busch in lokalen Koordinaten, gedreht um seinen Fuß. Er deckt ein ganz abgetauchtes Gesicht. */
function drawBush(ctx: CanvasRenderingContext2D, center: Point, s: number, angle: number): void {
  ctx.save()
  ctx.translate(center.x, center.y + s * 0.7)
  ctx.rotate(angle)
  ctx.translate(0, -s * 0.7)

  const puffs: Array<[number, number, number]> = [
    [-s * 0.55, s * 0.05, s * 0.5],
    [0, -s * 0.2, s * 0.6],
    [s * 0.55, s * 0.05, s * 0.5],
  ]

  ctx.fillStyle = BUSH_DARK
  ctx.beginPath()
  ctx.ellipse(0, s * 0.25, s, s * 0.45, 0, 0, TAU)
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r, py)
    ctx.arc(px, py, r, 0, TAU)
  }
  ctx.fill()

  ctx.fillStyle = BUSH
  ctx.beginPath()
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r * 0.8, py - r * 0.1)
    ctx.arc(px, py - r * 0.1, r * 0.8, 0, TAU)
  }
  ctx.fill()

  ctx.fillStyle = BUSH_LIGHT
  for (const [px, py, r] of puffs) {
    ctx.beginPath()
    ctx.arc(px - r * 0.25, py - r * 0.35, r * 0.22, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  time: number,
  clock: number,
): void {
  const fade = 1 - Math.min(time / FOUND_SECONDS, 1)
  const orbit = size * (0.75 + 0.35 * (1 - fade))

  ctx.save()
  ctx.globalAlpha = fade
  ctx.fillStyle = STAR
  for (let k = 0; k < 5; k += 1) {
    const angle = clock * 3 + (k / 5) * TAU
    drawStar(ctx, x + Math.cos(angle) * orbit, y + Math.sin(angle) * orbit, size * 0.16)
  }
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

/** Stern mit Zahl oben links: wie oft ein Gesicht gefunden wurde. */
export function drawScore(g: Renderer, found: number): void {
  const ctx = g.context
  ctx.save()
  ctx.fillStyle = STAR
  ctx.strokeStyle = '#e0a800'
  ctx.lineWidth = 2
  drawStar(ctx, 30, 30, 16)
  ctx.stroke()
  ctx.restore()
  g.text(String(found), 54, 31, { color: '#1f4e2c', size: 24, baseline: 'middle' })
}
