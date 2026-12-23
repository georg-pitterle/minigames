import type { Rect } from './layout'
import type { Ctx } from './paint'

const FONT = '"Inter", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif'

export type TextStyle = {
  size: number
  color?: string
  weight?: number
  align?: CanvasTextAlign
  alpha?: number
  spacing?: number
  shadow?: boolean
}

export function text(c: Ctx, value: string, x: number, y: number, style: TextStyle): void {
  const { size, color = '#ffffff', weight = 400, align = 'left', alpha = 1, spacing = 0 } = style
  c.save()
  c.font = `${weight} ${size}px ${FONT}`
  c.textAlign = align
  // Ältere Safari-Versionen kennen letterSpacing nicht und ignorieren die Zuweisung.
  c.letterSpacing = `${spacing}px`
  if (style.shadow) {
    c.globalAlpha = alpha * 0.45
    c.fillStyle = '#000000'
    c.fillText(value, x, y + 1.2)
  }
  c.globalAlpha = alpha
  c.fillStyle = color
  c.fillText(value, x, y)
  c.restore()
}

export function wrap(c: Ctx, value: string, width: number, size: number, weight = 400): string[] {
  c.save()
  c.font = `${weight} ${size}px ${FONT}`
  const lines: string[] = []
  let line = ''
  for (const word of value.split(' ')) {
    const longer = line ? `${line} ${word}` : word
    if (line && c.measureText(longer).width > width) {
      lines.push(line)
      line = word
    } else line = longer
  }
  c.restore()
  return line ? [...lines, line] : lines
}

/** Schreibt umbrochenen Text und gibt die Grundlinie der nächsten Zeile zurück. */
export function paragraph(
  c: Ctx,
  value: string,
  x: number,
  y: number,
  width: number,
  style: TextStyle,
): number {
  let at = y
  for (const line of wrap(c, value, width, style.size, style.weight)) {
    text(c, line, x, at, style)
    at += style.size * 1.38
  }
  return at
}

export function panel(
  c: Ctx,
  box: Rect,
  alpha = 0.45,
  radius = 16,
  edge = 'rgba(255,255,255,0.16)',
): void {
  c.save()
  c.fillStyle = `rgba(8,14,22,${alpha})`
  c.strokeStyle = edge
  c.lineWidth = 1
  c.beginPath()
  c.roundRect(box.x, box.y, box.width, box.height, radius)
  c.fill()
  c.stroke()
  c.restore()
}

export function button(c: Ctx, box: Rect, label: string, primary: boolean): void {
  if (!primary) panel(c, box, 0.6, box.height / 2, 'rgba(255,255,255,0.35)')
  else {
    c.save()
    c.fillStyle = '#f3e4c6'
    c.beginPath()
    c.roundRect(box.x, box.y, box.width, box.height, box.height / 2)
    c.fill()
    c.restore()
  }
  text(c, label, box.x + box.width / 2, box.y + box.height / 2 + 6, {
    size: 17,
    weight: 600,
    align: 'center',
    color: primary ? '#16202a' : '#ffffff',
  })
}

/** Pfeil nach links (-1) oder rechts (1) in einem runden Feld. */
export function arrowButton(c: Ctx, box: Rect, direction: number, enabled: boolean): void {
  c.save()
  c.globalAlpha = enabled ? 1 : 0.3
  panel(c, box, 0.55, box.height / 2, 'rgba(255,255,255,0.35)')
  const x = box.x + box.width / 2 - direction * 4
  const y = box.y + box.height / 2
  c.strokeStyle = '#ffffff'
  c.lineWidth = 2.6
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(x, y - 9)
  c.lineTo(x + direction * 9, y)
  c.lineTo(x, y + 9)
  c.stroke()
  c.restore()
}

const FROM = Math.PI * 0.8
const SWEEP = Math.PI * 1.4

export type Zone = readonly [from: number, to: number, color: string]

/** Rundinstrument mit farbigen Bereichen, `value` von 0 bis 1. */
export function gauge(
  c: Ctx,
  x: number,
  y: number,
  value: number,
  zones: readonly Zone[],
  label: string,
  reading: string,
): void {
  const r = 42
  const arc = (from: number, to: number, color: string) => {
    c.strokeStyle = color
    c.lineWidth = 8
    c.beginPath()
    c.arc(x, y, r, FROM + SWEEP * from, FROM + SWEEP * to)
    c.stroke()
  }
  c.save()
  c.fillStyle = 'rgba(8,14,22,0.6)'
  c.beginPath()
  c.arc(x, y, r + 12, 0, Math.PI * 2)
  c.fill()
  arc(0, 1, 'rgba(255,255,255,0.16)')
  for (const zone of zones) arc(...zone)
  c.translate(x, y)
  c.rotate(FROM + SWEEP * Math.min(1, Math.max(0, value)))
  c.fillStyle = '#ffffff'
  c.strokeStyle = 'rgba(0,0,0,0.55)'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(r + 8, 0)
  c.lineTo(r - 11, -5)
  c.lineTo(r - 11, 5)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
  text(c, reading, x, y + 7, { size: 19, weight: 600, align: 'center' })
  text(c, label, x, y + 25, { size: 10, align: 'center', alpha: 0.75, spacing: 0.8 })
}

export function star(c: Ctx, x: number, y: number, r: number, on: boolean): void {
  c.save()
  c.fillStyle = on ? '#ffcf7a' : 'rgba(255,255,255,0.22)'
  c.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const d = i % 2 ? r * 0.44 : r
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  c.closePath()
  c.fill()
  c.restore()
}

export function stars(c: Ctx, x: number, y: number, r: number, count: number): void {
  for (const i of [0, 1, 2]) star(c, x + (i - 1) * r * 2.5, y, r, i < count)
}

export function bar(c: Ctx, box: Rect, value: number, color: string): void {
  c.save()
  c.fillStyle = 'rgba(255,255,255,0.2)'
  c.beginPath()
  c.roundRect(box.x, box.y, box.width, box.height, box.height / 2)
  c.fill()
  c.fillStyle = color
  c.beginPath()
  c.roundRect(box.x, box.y, Math.max(box.height, box.width * value), box.height, box.height / 2)
  c.fill()
  c.restore()
}
