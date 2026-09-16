import type { Renderer } from '@walker/core'
import {
  type Button,
  CELEBRATION_LOCK,
  HUD_HEIGHT,
  isComplete,
  LIFT,
  POUR_SECONDS,
  type Pour,
  type Rect,
  SHAKE_SECONDS,
  type Shake,
  type Tube,
} from './logic'

const TAU = Math.PI * 2
const INK = '#3b2f63'
const GLASS = 'rgba(255, 255, 255, 0.55)'
const GLASS_EDGE = '#ffffff'
const STAR = '#ffd43b'
const ACCENT = '#7e57c2'

/** Eine Farbe je Farbindex der Logik, klar unterscheidbar. */
export const PALETTE: readonly string[] = [
  '#e53935',
  '#1e88e5',
  '#43a047',
  '#fdd835',
  '#8e24aa',
  '#fb8c00',
  '#f06292',
]

/** Kopfschütteln: seitlich hin und her, höchstens 12 % der Glasbreite, am Ende ruhig. */
export function shakeOffset(shake: Shake | null, tube: number, width: number): number {
  if (!shake || shake.tube !== tube) return 0
  const t = Math.min(Math.max(shake.age / SHAKE_SECONDS, 0), 1)
  return Math.sin(t * Math.PI * 4) * width * 0.12 * (1 - t)
}

/**
 * Wie viele Einheiten ein Glas gerade zeigt. Das Ziel eines Umfüllens füllt sich über die
 * Gießdauer auf; die Logik hat die Farbe schon hineingelegt.
 */
export function visibleUnits(tube: Tube, index: number, pour: Pour | null): number {
  if (!pour || pour.to !== index) return tube.length
  const t = Math.min(Math.max(pour.age / POUR_SECONDS, 0), 1)
  return tube.length - pour.amount * (1 - t)
}

export function drawBackground(g: Renderer): void {
  const ctx = g.context
  ctx.save()
  const gradient = ctx.createLinearGradient(0, 0, 0, g.height)
  gradient.addColorStop(0, '#efe4ff')
  gradient.addColorStop(1, '#cdb8f5')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, g.width, g.height)
  ctx.restore()
}

export type TubeView = {
  rect: Rect
  tube: Tube
  index: number
  selected: boolean
  pour: Pour | null
  shake: Shake | null
}

/** Obere Kante eines Glases, wie es gerade steht: angehoben und geschüttelt. */
export function tubeOrigin(view: Pick<TubeView, 'rect' | 'index' | 'selected' | 'shake'>): {
  x: number
  y: number
} {
  const { rect, index, selected, shake } = view
  return {
    x: rect.x + shakeOffset(shake, index, rect.width),
    y: rect.y - (selected ? rect.width * LIFT : 0),
  }
}

export function drawTube(ctx: CanvasRenderingContext2D, view: TubeView): void {
  const { rect, tube, index, pour } = view
  const w = rect.width
  const h = rect.height
  if (w <= 0) return
  const { x, y } = tubeOrigin(view)
  const unit = w
  const bottom = y + h

  ctx.save()
  glassPath(ctx, x, y, w, h)
  ctx.fillStyle = GLASS
  ctx.fill()

  ctx.save()
  glassPath(ctx, x, y, w, h)
  ctx.clip()
  const shown = visibleUnits(tube, index, pour)
  for (let i = 0; i < tube.length && i < shown; i += 1) {
    const amount = Math.min(1, shown - i)
    const color = PALETTE[tube[i] ?? 0] ?? INK
    ctx.fillStyle = color
    // Einheiten überlappen um 1 px, sonst schimmert zwischen gleichen Farben eine Naht durch.
    ctx.fillRect(x, bottom - (i + amount) * unit, w, amount * unit + 1)
  }
  // Glanzstreifen links.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.fillRect(x + w * 0.16, y + w * 0.3, w * 0.12, h - w * 0.9)
  ctx.restore()

  glassPath(ctx, x, y, w, h)
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = Math.max(2, w * 0.07)
  ctx.stroke()
  ctx.restore()

  if (isComplete(tube)) drawStar(ctx, x + w / 2, y - w * 0.35, w * 0.28)
}

/** Strahl vom angehobenen Rand der Quelle bis in die Öffnung des Ziels. */
export function drawStream(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number; width: number },
  pour: Pour,
): void {
  const t = pour.age / POUR_SECONDS
  if (t >= 1) return
  ctx.save()
  ctx.strokeStyle = PALETTE[pour.color] ?? INK
  ctx.lineWidth = Math.max(3, to.width * 0.16) * (1 - t * 0.5)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - to.width, to.x, to.y)
  ctx.stroke()
  ctx.restore()
}

/** Reagenzglas: gerade Wände, unten rund, oben ein schmaler Rand. */
function glassPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = w / 2
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x, y + h - r)
  ctx.arc(x + r, y + h - r, r, Math.PI, 0, true)
  ctx.lineTo(x + w, y)
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number): void {
  ctx.save()
  ctx.fillStyle = STAR
  ctx.strokeStyle = '#e0a800'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let k = 0; k < 10; k += 1) {
    const radius = k % 2 === 0 ? outer : outer * 0.45
    const angle = -Math.PI / 2 + (k * Math.PI) / 5
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius
    if (k === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function drawHud(
  g: Renderer,
  round: number,
  buttons: { undo: Button; restart: Button },
  canUndo: boolean,
): void {
  g.text(`Runde ${round}`, 16, HUD_HEIGHT / 2, { color: INK, size: 18, baseline: 'middle' })
  drawButton(g.context, buttons.undo, canUndo, drawUndoIcon)
  drawButton(g.context, buttons.restart, canUndo, drawRestartIcon)
}

type Icon = (ctx: CanvasRenderingContext2D, r: number) => void

/** Runder Knopf. Ohne Zug zum Zurücknehmen blass, aber weiter antippbar. */
function drawButton(ctx: CanvasRenderingContext2D, button: Button, active: boolean, icon: Icon) {
  const { x, y, radius } = button
  ctx.save()
  ctx.globalAlpha = active ? 1 : 0.45
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = ACCENT
  ctx.fillStyle = ACCENT
  ctx.lineWidth = Math.max(2.5, radius * 0.14)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.translate(x, y)
  icon(ctx, radius)
  ctx.restore()
}

/** Pfeil nach links, der oben nach rechts umbiegt. */
function drawUndoIcon(ctx: CanvasRenderingContext2D, r: number): void {
  const s = r * 0.5
  ctx.beginPath()
  ctx.moveTo(-s, -s * 0.2)
  ctx.lineTo(s * 0.35, -s * 0.2)
  ctx.arc(s * 0.35, s * 0.35, s * 0.55, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(-s * 0.3, s * 0.9)
  ctx.stroke()
  arrowHead(ctx, -s, -s * 0.2, Math.PI, s * 0.5)
}

/** Kreis mit Pfeilspitze: von vorn anfangen. */
function drawRestartIcon(ctx: CanvasRenderingContext2D, r: number): void {
  const s = r * 0.52
  const end = Math.PI * 1.6
  ctx.beginPath()
  ctx.arc(0, 0, s, Math.PI * -0.1, end)
  ctx.stroke()
  arrowHead(ctx, Math.cos(end) * s, Math.sin(end) * s, end + Math.PI / 2, s * 0.55)
}

function arrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(size * 0.6, 0)
  ctx.lineTo(-size * 0.4, -size * 0.6)
  ctx.lineTo(-size * 0.4, size * 0.6)
  ctx.closePath()
  ctx.fill()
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
  ctx.fillStyle = 'rgba(245, 238, 255, 0.55)'
  ctx.fillRect(0, 0, g.width, g.height)

  ctx.shadowColor = 'rgba(60, 30, 100, 0.35)'
  ctx.shadowBlur = radius * 0.3
  ctx.shadowOffsetY = radius * 0.06
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()

  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = ACCENT
  ctx.lineWidth = Math.max(3, radius * 0.1)
  ctx.stroke()

  ctx.fillStyle = ACCENT
  ctx.beginPath()
  ctx.moveTo(x - radius * 0.3, y - radius * 0.45)
  ctx.lineTo(x + radius * 0.5, y)
  ctx.lineTo(x - radius * 0.3, y + radius * 0.45)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
