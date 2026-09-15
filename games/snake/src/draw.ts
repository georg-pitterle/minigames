import type { Renderer } from '@walker/core'
import type { Direction, Vec } from './logic'

export type Board = { offsetX: number; offsetY: number; cell: number }

type Point = { x: number; y: number }

/** Lage des Spielfelds im Canvas: zentriert, 12 px nach unten versetzt für den Punktestand. */
export function boardLayout(width: number, height: number, cols: number, rows: number): Board {
  // Mindestens 1: Ein Canvas unter 40 px Höhe ergäbe sonst eine negative Zelle,
  // und ctx.arc wirft bei negativem Radius.
  const cell = Math.max(1, Math.floor(Math.min(width, height - 40) / Math.max(cols, rows)))
  return {
    offsetX: Math.floor((width - cell * cols) / 2),
    offsetY: Math.floor((height - cell * rows) / 2) + 12,
    cell,
  }
}

/** Rechnet einen Punkt in CSS-Pixeln in Zelleinheiten um, etwa einen Tipp. */
export function toCellUnits(board: Board, point: Point): Point {
  return { x: (point.x - board.offsetX) / board.cell, y: (point.y - board.offsetY) / board.cell }
}

const HEAD_ANGLE: Record<Direction, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
}

const BODY_WIDEST = 0.8
const BODY_NARROWEST = 0.45
const TONGUE_PERIOD = 1.5
const TONGUE_DURATION = 0.25

const SKIN_DARK = '#1f5f2c'
const SKIN = '#3f9e4f'
const SKIN_LIGHT = '#6cc36f'

export function headAngle(direction: Direction): number {
  return HEAD_ANGLE[direction]
}

/** Körperbreite als Anteil der Zelle: breit hinter dem Kopf, schmal am Schwanzende. */
export function bodyWidth(index: number, count: number): number {
  if (count <= 1) return BODY_WIDEST
  const t = Math.min(Math.max(index / (count - 1), 0), 1)
  return BODY_WIDEST - (BODY_WIDEST - BODY_NARROWEST) * t
}

/** Zunge draußen während der ersten 0,25 s jeder 1,5-s-Periode der Szenen-Uhr. */
export function tongueOut(clock: number): boolean {
  const phase = ((clock % TONGUE_PERIOD) + TONGUE_PERIOD) % TONGUE_PERIOD
  return phase < TONGUE_DURATION
}

function cellCenter(board: Board, cell: Vec): Point {
  return {
    x: board.offsetX + (cell.x + 0.5) * board.cell,
    y: board.offsetY + (cell.y + 0.5) * board.cell,
  }
}

function stroke(ctx: CanvasRenderingContext2D, from: Point, to: Point): void {
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

export function drawSnake(
  g: Renderer,
  board: Board,
  body: readonly Vec[],
  direction: Direction,
  clock: number,
): void {
  const head = body[0]
  if (!head) return

  const ctx = g.context
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const segments: Array<{ from: Point; to: Point; width: number; index: number }> = []
  for (let i = body.length - 1; i >= 1; i -= 1) {
    const segment = body[i]
    const ahead = body[i - 1]
    if (!segment || !ahead) continue
    segments.push({
      from: cellCenter(board, segment),
      to: cellCenter(board, ahead),
      width: bodyWidth(i, body.length) * board.cell,
      index: i,
    })
  }

  // Schicht für Schicht über den ganzen Körper: erst alle dunklen Ränder, dann alle Grundfarben,
  // dann alle hellen Rücken. Pro Segment gezeichnet, verdeckte der Rand des nächsten Segments
  // den Rücken des vorigen, und der Körper sah aus wie aneinandergereihte Würstchen.
  const layers: Array<[string, number]> = [
    [SKIN_DARK, 1],
    [SKIN, 0.72],
    [SKIN_LIGHT, 0.28],
  ]
  for (const [color, factor] of layers) {
    ctx.strokeStyle = color
    for (const { from, to, width } of segments) {
      ctx.lineWidth = width * factor
      stroke(ctx, from, to)
    }
  }

  for (const { from, to, width, index } of segments) {
    if (index % 2 === 0) drawScale(ctx, from, to, width)
  }

  drawHead(ctx, cellCenter(board, head), headAngle(direction), board.cell, tongueOut(clock))
  ctx.restore()
}

function drawScale(ctx: CanvasRenderingContext2D, from: Point, to: Point, width: number): void {
  const length = width * 0.32
  const half = width * 0.16

  ctx.save()
  ctx.translate((from.x + to.x) / 2, (from.y + to.y) / 2)
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x))
  ctx.fillStyle = SKIN_DARK
  ctx.beginPath()
  ctx.moveTo(-length, 0)
  ctx.lineTo(0, -half)
  ctx.lineTo(length, 0)
  ctx.lineTo(0, half)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Kopf in lokalen Koordinaten, Schnauze zeigt nach +x. */
function drawHead(
  ctx: CanvasRenderingContext2D,
  center: Point,
  angle: number,
  s: number,
  tongue: boolean,
): void {
  ctx.save()
  ctx.translate(center.x, center.y)
  ctx.rotate(angle)

  if (tongue) {
    ctx.strokeStyle = '#d6336c'
    ctx.lineWidth = Math.max(1, s * 0.06)
    ctx.beginPath()
    ctx.moveTo(s * 0.42, 0)
    ctx.lineTo(s * 0.72, 0)
    ctx.lineTo(s * 0.85, -s * 0.1)
    ctx.moveTo(s * 0.72, 0)
    ctx.lineTo(s * 0.85, s * 0.1)
    ctx.stroke()
  }

  // Keilform: breiter Hinterkopf, abgerundete Schnauze.
  ctx.fillStyle = '#2f8a3f'
  ctx.strokeStyle = SKIN_DARK
  ctx.lineWidth = Math.max(1, s * 0.05)
  ctx.beginPath()
  ctx.moveTo(-s * 0.45, -s * 0.34)
  ctx.quadraticCurveTo(s * 0.15, -s * 0.5, s * 0.45, -s * 0.12)
  ctx.quadraticCurveTo(s * 0.55, 0, s * 0.45, s * 0.12)
  ctx.quadraticCurveTo(s * 0.15, s * 0.5, -s * 0.45, s * 0.34)
  ctx.quadraticCurveTo(-s * 0.58, 0, -s * 0.45, -s * 0.34)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Heller Stirnstreifen, passend zum Rücken.
  ctx.fillStyle = SKIN_LIGHT
  ctx.beginPath()
  ctx.ellipse(-s * 0.05, 0, s * 0.28, s * 0.07, 0, 0, Math.PI * 2)
  ctx.fill()

  for (const side of [-1, 1]) {
    // Gelbes Auge mit Schlitzpupille. Die Pupille wird gegen die Kopfdrehung zurückgedreht und
    // steht so immer senkrecht zum Bildschirm; mitgedreht läge sie bei waagerechtem Kopf quer
    // und sähe aus wie ein Minuszeichen.
    ctx.fillStyle = '#f2c230'
    ctx.beginPath()
    ctx.arc(s * 0.12, side * s * 0.24, s * 0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#111111'
    ctx.beginPath()
    ctx.ellipse(s * 0.12, side * s * 0.24, s * 0.025, s * 0.08, -angle, 0, Math.PI * 2)
    ctx.fill()

    // Nasenloch an der Schnauze.
    ctx.beginPath()
    ctx.arc(s * 0.4, side * s * 0.06, Math.max(0.8, s * 0.02), 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

export function drawFood(
  g: Renderer,
  board: Board,
  food: Vec,
  face: CanvasImageSource | null,
): void {
  const ctx = g.context
  const { x, y } = cellCenter(board, food)

  ctx.save()
  if (face) {
    // 1,3 Zellen Durchmesser, damit das Gesicht erkennbar bleibt; weißer Rand.
    const radius = board.cell * 0.65
    const inner = radius - Math.max(1.5, board.cell * 0.06)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.drawImage(face, x - inner, y - inner, inner * 2, inner * 2)
  } else {
    drawApple(ctx, x, y, board.cell)
  }
  ctx.restore()
}

function drawApple(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number): void {
  const r = cell * 0.38

  ctx.fillStyle = '#e5484d'
  ctx.beginPath()
  ctx.arc(x, y + cell * 0.04, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#6b4226'
  ctx.lineWidth = Math.max(1, cell * 0.06)
  ctx.beginPath()
  ctx.moveTo(x, y - r * 0.7)
  ctx.lineTo(x + cell * 0.05, y - r * 1.25)
  ctx.stroke()

  ctx.fillStyle = '#40c057'
  ctx.beginPath()
  ctx.ellipse(x + cell * 0.14, y - r * 1.1, cell * 0.1, cell * 0.05, -0.5, 0, Math.PI * 2)
  ctx.fill()
}
