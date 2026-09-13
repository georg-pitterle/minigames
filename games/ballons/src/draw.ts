import type { Renderer } from '@walker/core'
import { type Balloon, COLOR_COUNT, type Confetti, POP_SECONDS, type Pop } from './logic'

/** Rot, Gelb, Blau, Grün, Lila — in der Reihenfolge der Farbindizes aus logic.ts. */
export const PALETTE: readonly string[] = ['#e5484d', '#f5c211', '#3b82f6', '#30a46c', '#8e4ec6']
const PALETTE_DARK: readonly string[] = ['#b3262b', '#c79a00', '#1d5fd0', '#1f7a4d', '#6a2fa0']

const TAU = Math.PI * 2
const SWAY_PIXELS = 6
const SWAY_SPEED = 1.6
const ICON_MAX = 32
const ICON_MIN = 14
const HUD_SIDE = 96
const HUD_TOP = 12
const OUTLINE = '#8aa1b8'

/** Relative Lage und Größe der feststehenden Wolken: x, y, Größenfaktor. */
const CLOUDS: ReadonlyArray<readonly [number, number, number]> = [
  [0.18, 0.22, 1],
  [0.74, 0.12, 0.8],
  [0.58, 0.46, 1.2],
]

export type ProgressLayout = { size: number; perRow: number; rows: number }

/** Symbole schrumpfen bis 14 px; reicht das nicht, bricht die Reihe um. */
export function progressLayout(goal: number, available: number): ProgressLayout {
  if (goal <= 0) return { size: ICON_MAX, perRow: 0, rows: 0 }
  const fitted = Math.min(ICON_MAX, available / goal)
  if (fitted >= ICON_MIN) return { size: fitted, perRow: goal, rows: 1 }
  const perRow = Math.max(1, Math.floor(available / ICON_MIN))
  return { size: ICON_MIN, perRow, rows: Math.ceil(goal / perRow) }
}

/** Seitliches Pendeln, nur Darstellung — die Trefferfläche bleibt am Mittelpunkt. */
export function swayOffset(clock: number, phase: number): number {
  return Math.sin(clock * SWAY_SPEED + phase) * SWAY_PIXELS
}

function paletteIndex(index: number): number {
  return ((index % COLOR_COUNT) + COLOR_COUNT) % COLOR_COUNT
}

function color(index: number): string {
  return PALETTE[paletteIndex(index)] ?? '#e5484d'
}

function darkColor(index: number): string {
  return PALETTE_DARK[paletteIndex(index)] ?? '#b3262b'
}

export function drawSky(g: Renderer): void {
  const ctx = g.context
  const { width, height } = g

  ctx.save()
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, '#9fd3ff')
  gradient.addColorStop(1, '#f4fbff')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)

  const unit = Math.min(width, height) * 0.08
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  for (const [cx, cy, scale] of CLOUDS) {
    drawCloud(ctx, cx * width, cy * height, unit * scale)
  }
  ctx.restore()
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  // Ein Pfad aus drei Kreisen, jeweils mit moveTo abgesetzt: gefüllt ergibt das eine Vereinigung
  // ohne dunklere Überlappungen.
  const puffs: Array<[number, number, number]> = [
    [x - s, y, s * 0.7],
    [x, y - s * 0.35, s],
    [x + s, y, s * 0.75],
  ]
  ctx.beginPath()
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r, py)
    ctx.arc(px, py, r, 0, TAU)
  }
  ctx.fill()
}

export function drawBalloon(
  ctx: CanvasRenderingContext2D,
  balloon: Balloon,
  face: CanvasImageSource | null,
  clock: number,
): void {
  const r = balloon.radius
  const sway = swayOffset(clock, balloon.swayPhase)
  const x = balloon.x + sway
  const y = balloon.y
  const bodyBottom = y + r * 1.12

  ctx.save()

  // Schnur: endet 1,97 Radien unter dem Mittelpunkt, also innerhalb der zwei Radien,
  // nach denen logic.ts den Ballon entfernt.
  ctx.strokeStyle = 'rgba(60, 60, 60, 0.7)'
  ctx.lineWidth = Math.max(1, r * 0.04)
  ctx.beginPath()
  ctx.moveTo(x, bodyBottom + r * 0.1)
  ctx.quadraticCurveTo(x - sway - r * 0.15, bodyBottom + r * 0.45, x, bodyBottom + r * 0.85)
  ctx.stroke()

  // Knoten.
  ctx.fillStyle = darkColor(balloon.color)
  ctx.beginPath()
  ctx.moveTo(x, bodyBottom - r * 0.04)
  ctx.lineTo(x + r * 0.12, bodyBottom + r * 0.12)
  ctx.lineTo(x - r * 0.12, bodyBottom + r * 0.12)
  ctx.closePath()
  ctx.fill()

  // Körper mit Verlauf von hell oben links nach dunkel am Rand.
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.15)
  body.addColorStop(0, color(balloon.color))
  body.addColorStop(1, darkColor(balloon.color))
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.ellipse(x, y, r, r * 1.12, 0, 0, TAU)
  ctx.fill()

  // Gesicht: Kreis mit 70 % der Ballonbreite, weißer Rand. Das Sprite ist schon kreisrund.
  if (face) {
    const outer = r * 0.7
    const inner = outer - Math.max(2, r * 0.06)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x, y, outer, 0, TAU)
    ctx.fill()
    ctx.drawImage(face, x - inner, y - inner, inner * 2, inner * 2)
  }

  // Glanzlicht zuletzt, damit es auch über dem Rand des Gesichts liegt.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.beginPath()
  ctx.ellipse(x - r * 0.52, y - r * 0.62, r * 0.13, r * 0.26, Math.PI / 5, 0, TAU)
  ctx.fill()

  ctx.restore()
}

export function drawPops(ctx: CanvasRenderingContext2D, pops: readonly Pop[]): void {
  ctx.save()
  for (const pop of pops) {
    const t = Math.min(pop.age / POP_SECONDS, 1)
    const fade = 1 - t
    ctx.globalAlpha = fade

    // Acht Fetzen fliegen vom Mittelpunkt auseinander und schrumpfen.
    ctx.fillStyle = color(pop.color)
    const distance = pop.radius * (0.3 + 1.2 * t)
    const size = pop.radius * 0.2 * fade + 1
    for (let k = 0; k < 8; k += 1) {
      const angle = (k / 8) * TAU
      ctx.beginPath()
      ctx.arc(pop.x + Math.cos(angle) * distance, pop.y + Math.sin(angle) * distance, size, 0, TAU)
      ctx.fill()
    }

    ctx.fillStyle = '#fffbe6'
    drawStar(ctx, pop.x, pop.y, pop.radius * 0.45 * (0.6 + 0.4 * fade))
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

export function drawConfetti(
  ctx: CanvasRenderingContext2D,
  confetti: readonly Confetti[],
  time: number,
): void {
  for (const piece of confetti) {
    ctx.save()
    ctx.translate(piece.x, piece.y)
    ctx.rotate(piece.spin * time)
    ctx.fillStyle = color(piece.color)
    ctx.fillRect(-5, -3, 10, 6)
    ctx.restore()
  }
}

export function drawProgress(g: Renderer, goal: number, popped: number): void {
  const available = Math.max(0, g.width - 2 * HUD_SIDE)
  const { size, perRow, rows } = progressLayout(goal, available)
  const ctx = g.context

  ctx.save()
  for (let i = 0; i < goal; i += 1) {
    const row = Math.floor(i / perRow)
    const column = i % perRow
    const inRow = row === rows - 1 ? goal - perRow * (rows - 1) : perRow
    const left = (g.width - inRow * size) / 2
    const cx = left + (column + 0.5) * size
    const cy = HUD_TOP + (row + 0.5) * size
    drawIcon(ctx, cx, cy, size, i < popped ? color(i) : null)
  }
  ctx.restore()
}

/** Kleiner Ballon: bunt, wenn geplatzt; sonst grauer Umriss. */
function drawIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string | null,
): void {
  const rx = size * 0.3
  const ry = size * 0.36
  const cy = y - size * 0.06

  ctx.beginPath()
  ctx.ellipse(x, cy, rx, ry, 0, 0, TAU)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
    ctx.fill()
    ctx.strokeStyle = OUTLINE
    ctx.lineWidth = Math.max(1, size * 0.06)
    ctx.stroke()
  }

  ctx.strokeStyle = fill ?? OUTLINE
  ctx.lineWidth = Math.max(1, size * 0.05)
  ctx.beginPath()
  ctx.moveTo(x, cy + ry)
  ctx.lineTo(x, y + size * 0.46)
  ctx.stroke()
}

/** Großes, pulsierendes ▶ in der Bildmitte: Ein Tipp startet die nächste Runde. */
export function drawPlayHint(g: Renderer, clock: number): void {
  const ctx = g.context
  const x = g.width / 2
  const y = g.height / 2
  const base = Math.max(40, Math.min(g.width, g.height) * 0.14)
  const radius = base * (1 + 0.08 * Math.sin(clock * 4))

  ctx.save()
  // Schatten und grüner Rand heben den Knopf von hellen Wolken und Konfetti ab.
  ctx.shadowColor = 'rgba(30, 60, 90, 0.35)'
  ctx.shadowBlur = radius * 0.3
  ctx.shadowOffsetY = radius * 0.06
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()

  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = color(3)
  ctx.lineWidth = Math.max(3, radius * 0.1)
  ctx.stroke()

  ctx.fillStyle = color(3)
  ctx.beginPath()
  ctx.moveTo(x - radius * 0.3, y - radius * 0.45)
  ctx.lineTo(x + radius * 0.5, y)
  ctx.lineTo(x - radius * 0.3, y + radius * 0.45)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
