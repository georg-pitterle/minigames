import type { Renderer } from '@walker/core'
import { type Card, CELEBRATION_LOCK, FLIP_SECONDS, HUD_HEIGHT, type Rect } from './logic'

const TAU = Math.PI * 2
const STAR = '#ffd43b'
const BACK = '#5c6bc0'
const BACK_DARK = '#3949ab'
const FRONT = '#fffdf6'
const INK = '#2b2d5c'

export const FOUND_SECONDS = 0.8

/** Farbe je Ersatzform, gleicher Index wie in SHAPE_DRAWERS. Jede Form hat ihre eigene Farbe. */
export const SHAPE_COLORS: readonly string[] = [
  '#e53935',
  '#1e88e5',
  '#43a047',
  '#fbc02d',
  '#ec407a',
  '#8e24aa',
  '#fb8c00',
  '#00acc1',
  '#6d4c41',
  '#37474f',
]

type ShapeDrawer = (ctx: CanvasRenderingContext2D, r: number) => void

/** Formen um den Ursprung, Radius r. Nur Pfade: Füllen übernimmt drawShape. */
export const SHAPE_DRAWERS: readonly ShapeDrawer[] = [
  (ctx, r) => ctx.arc(0, 0, r, 0, TAU),
  (ctx, r) => ctx.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7),
  (ctx, r) => polygon(ctx, 3, r * 1.1, -Math.PI / 2, r * 0.15),
  (ctx, r) => star(ctx, r * 1.1, r * 0.48),
  heart,
  (ctx, r) => polygon(ctx, 4, r * 1.05, -Math.PI / 2, 0),
  moon,
  flower,
  plus,
  (ctx, r) => polygon(ctx, 6, r, 0, 0),
]

/** Wie weit sich eine Karte gedreht hat. `scale` ist die sichtbare Breite von 0 bis 1. */
export function flipView(card: Pick<Card, 'up' | 'age'>): { scale: number; front: boolean } {
  const t = Math.min(Math.max(card.age / FLIP_SECONDS, 0), 1)
  return { scale: Math.abs(Math.cos(t * Math.PI)), front: card.up ? t >= 0.5 : t < 0.5 }
}

/** Gefundene Karten hüpfen zweimal und werden dabei ruhiger. */
export function foundBounce(found: number | null): number {
  if (found === null) return 1
  const t = Math.min(Math.max(found / FOUND_SECONDS, 0), 1)
  return 1 + 0.12 * Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t)
}

export function drawTable(g: Renderer): void {
  const ctx = g.context
  ctx.save()
  const gradient = ctx.createLinearGradient(0, 0, 0, g.height)
  gradient.addColorStop(0, '#ffe8c7')
  gradient.addColorStop(1, '#ffc9a8')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, g.width, g.height)
  ctx.restore()
}

export type CardView = {
  rect: Rect
  card: Card
  face: CanvasImageSource | null
  clock: number
}

export function drawCard(ctx: CanvasRenderingContext2D, view: CardView): void {
  const { rect, card, face, clock } = view
  if (rect.width <= 0) return

  const { scale, front } = flipView(card)
  const bounce = foundBounce(card.found)
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  const half = rect.width / 2

  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(Math.max(scale, 0.02) * bounce, bounce)

  ctx.shadowColor = 'rgba(90, 50, 20, 0.25)'
  ctx.shadowBlur = half * 0.12
  ctx.shadowOffsetY = half * 0.05
  ctx.fillStyle = front ? FRONT : BACK
  roundedRect(ctx, -half, -half, half * 2, half * 2, half * 0.18)
  ctx.fill()
  ctx.shadowColor = 'transparent'

  if (front) drawPicture(ctx, card, face, half)
  else drawBack(ctx, half)
  ctx.restore()

  if (card.found !== null && card.found < FOUND_SECONDS) {
    drawStars(ctx, cx, cy, half, card.found, clock)
  }
}

function drawBack(ctx: CanvasRenderingContext2D, half: number): void {
  ctx.fillStyle = BACK_DARK
  roundedRect(ctx, -half * 0.8, -half * 0.8, half * 1.6, half * 1.6, half * 0.12)
  ctx.fill()

  ctx.fillStyle = BACK
  ctx.beginPath()
  star(ctx, half * 0.45, half * 0.2)
  ctx.fill()
}

function drawPicture(
  ctx: CanvasRenderingContext2D,
  card: Card,
  face: CanvasImageSource | null,
  half: number,
): void {
  const { kind, index } = card.picture
  const r = half * 0.78
  if (kind === 'face' && face) {
    ctx.drawImage(face, -r, -r, r * 2, r * 2)
    return
  }
  // Ein Gesicht ohne geladenes Bild kann nicht vorkommen, main.ts teilt erst nach dem Laden aus.
  // Fällt es trotzdem weg, bleibt die Karte ein Paar mit derselben Form.
  drawShape(ctx, index, half * 0.55)
}

function drawShape(ctx: CanvasRenderingContext2D, index: number, r: number): void {
  const draw = SHAPE_DRAWERS[index % SHAPE_DRAWERS.length]
  if (!draw) return
  ctx.fillStyle = SHAPE_COLORS[index % SHAPE_COLORS.length] ?? INK
  ctx.beginPath()
  draw(ctx, r)
  ctx.fill()
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function polygon(
  ctx: CanvasRenderingContext2D,
  sides: number,
  r: number,
  start: number,
  lift: number,
): void {
  for (let k = 0; k < sides; k += 1) {
    const angle = start + (k / sides) * TAU
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r + lift
    if (k === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function star(ctx: CanvasRenderingContext2D, outer: number, inner: number): void {
  for (let k = 0; k < 10; k += 1) {
    const radius = k % 2 === 0 ? outer : inner
    const angle = -Math.PI / 2 + (k * Math.PI) / 5
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (k === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function heart(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.moveTo(0, r * 0.95)
  ctx.bezierCurveTo(-r * 1.4, 0, -r * 0.9, -r * 1.1, 0, -r * 0.45)
  ctx.bezierCurveTo(r * 0.9, -r * 1.1, r * 1.4, 0, 0, r * 0.95)
  ctx.closePath()
}

/** Sichel: linker Bogen des Kreises, zurück über den Bogen eines gleich großen, versetzten Kreises. */
function moon(ctx: CanvasRenderingContext2D, r: number): void {
  const shift = r * 0.7
  const h = Math.sqrt(r * r - (shift / 2) ** 2)
  const outer = Math.atan2(h, shift / 2)
  ctx.arc(0, 0, r, outer, TAU - outer)
  ctx.arc(shift, 0, r, Math.atan2(-h, -shift / 2), Math.atan2(h, -shift / 2), true)
  ctx.closePath()
}

function flower(ctx: CanvasRenderingContext2D, r: number): void {
  for (let k = 0; k < 6; k += 1) {
    const angle = (k / 6) * TAU
    const x = Math.cos(angle) * r * 0.62
    const y = Math.sin(angle) * r * 0.62
    ctx.moveTo(x + r * 0.46, y)
    ctx.arc(x, y, r * 0.46, 0, TAU)
  }
}

function plus(ctx: CanvasRenderingContext2D, r: number): void {
  const arm = r * 0.36
  ctx.rect(-arm, -r, arm * 2, r * 2)
  ctx.rect(-r, -arm, r * 2, arm * 2)
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  half: number,
  time: number,
  clock: number,
): void {
  const fade = 1 - Math.min(time / FOUND_SECONDS, 1)
  const orbit = half * (0.9 + 0.4 * (1 - fade))

  ctx.save()
  ctx.globalAlpha = fade
  ctx.fillStyle = STAR
  for (let k = 0; k < 5; k += 1) {
    const angle = clock * 3 + (k / 5) * TAU
    ctx.save()
    ctx.translate(x + Math.cos(angle) * orbit, y + Math.sin(angle) * orbit)
    ctx.beginPath()
    star(ctx, half * 0.2, half * 0.09)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

/** Runde links, rechts ein Stern je Paar, gelb sobald gefunden. */
export function drawHud(g: Renderer, round: number, pairs: number, found: number): void {
  const ctx = g.context
  const y = HUD_HEIGHT / 2
  g.text(`Runde ${round}`, 16, y, { color: INK, size: 18, baseline: 'middle' })

  const dot = Math.min(10, Math.max(4, (g.width * 0.55) / pairs / 2.6))
  const step = dot * 2.6
  const left = g.width - 16 - pairs * step + step / 2

  ctx.save()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#e0a800'
  for (let i = 0; i < pairs; i += 1) {
    ctx.save()
    ctx.fillStyle = i < found ? STAR : 'rgba(255, 255, 255, 0.7)'
    ctx.translate(left + i * step, y)
    ctx.beginPath()
    star(ctx, dot, dot * 0.45)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

/** Pulsierender ▶ in der Mitte, erst nach der Sperrzeit der Feier. */
export function drawPlayHint(g: Renderer, phaseTime: number, clock: number): void {
  if (phaseTime < CELEBRATION_LOCK) return
  const ctx = g.context
  const x = g.width / 2
  const y = g.height / 2
  const base = Math.max(40, Math.min(g.width, g.height) * 0.14)
  const radius = base * (1 + 0.08 * Math.sin(clock * 4))

  ctx.save()
  ctx.fillStyle = 'rgba(255, 240, 225, 0.55)'
  ctx.fillRect(0, 0, g.width, g.height)

  ctx.shadowColor = 'rgba(90, 50, 20, 0.35)'
  ctx.shadowBlur = radius * 0.3
  ctx.shadowOffsetY = radius * 0.06
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()

  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = BACK
  ctx.lineWidth = Math.max(3, radius * 0.1)
  ctx.stroke()

  ctx.fillStyle = BACK
  ctx.beginPath()
  ctx.moveTo(x - radius * 0.3, y - radius * 0.45)
  ctx.lineTo(x + radius * 0.5, y)
  ctx.lineTo(x - radius * 0.3, y + radius * 0.45)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
