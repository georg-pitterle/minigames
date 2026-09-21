import type { Renderer } from '@walker/core'
import { cellRect, type Layout, type Rect } from './layout'
import { type Level, PIECE_KINDS, type Piece, type PieceKind } from './levels'
import type { MurmelState, Tool } from './logic'
import { MARBLE_RADIUS, spinnerAngle } from './world'

const TAU = Math.PI * 2

const BG = '#0f1a2b'
const GRID_LINE = '#1b2b45'
const GRID_FILL = '#132038'
const PIECE = '#4c7cf0'
const PIECE_FIXED = '#33507f'
const TRAMPOLIN = '#2bb3a3'
/** Ein Teil, das die Murmel berührt hat. */
const TOUCHED = '#5fd37e'
const TOUCHED_FIXED = '#3f9a5a'
const MARBLE = '#f5c211'
const MARBLE_EDGE = '#e0920f'
const STAR = '#f5c211'
const BAR_BG = '#16233b'
const TEXT = '#cfd8ea'
const PATH = '#fff6cf'
const NEXT = '#8ce0a6'

const BAR_SELECTED = '#2f5fb0'
const BAR_BUTTON = '#20304f'
const BAR_DISABLED = '#182338'

/** Farbe eines Teils; berührte Teile leuchten grün. */
const colorFor = (kind: PieceKind, fixed: boolean, touched: boolean): string => {
  if (touched) return fixed ? TOUCHED_FIXED : TOUCHED
  if (fixed) return PIECE_FIXED
  return kind === 'trampolin' ? TRAMPOLIN : PIECE
}

export function drawBackground(g: Renderer): void {
  g.clear(BG)
}

/** Ein Balken in Zelleinheiten, gedreht um seinen Mittelpunkt plus Versatz. */
function beam(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  off: { x: number; y: number },
  halfLen: number,
  halfThick: number,
  angle: number,
  fill: string,
): void {
  ctx.save()
  ctx.translate(cx + off.x * s, cy + off.y * s)
  ctx.rotate(angle)
  ctx.fillStyle = fill
  const w = halfLen * 2 * s
  const h = Math.max(3, halfThick * 2 * s)
  const r = Math.min(h / 2, 6)
  ctx.beginPath()
  ctx.roundRect(-w / 2, -h / 2, w, h, r)
  ctx.fill()
  ctx.restore()
}

const ORIGIN = { x: 0, y: 0 }

/**
 * Zeichnet ein Teil in seine Zelle. `spin` treibt den Drehteller (Sekunden im Lauf), `touched`
 * färbt es, sobald die Murmel es berührt hat.
 */
export function drawPiece(
  ctx: CanvasRenderingContext2D,
  l: Layout,
  piece: Piece,
  fixed: boolean,
  spin: number,
  touched: boolean,
): void {
  const rect = cellRect(l, piece.cell)
  const s = rect.width
  const cx = rect.x + s / 2
  const cy = rect.y + s / 2
  const fill = colorFor(piece.kind, fixed, touched)
  const { kind, turn } = piece

  if (kind === 'rampe') {
    const offsets = [
      { x: -0.22, y: -0.22 },
      { x: 0.22, y: -0.22 },
      { x: 0.22, y: 0.22 },
      { x: -0.22, y: 0.22 },
    ]
    beam(
      ctx,
      cx,
      cy,
      s,
      offsets[turn] ?? ORIGIN,
      0.65,
      0.06,
      Math.PI / 4 + turn * (Math.PI / 2),
      fill,
    )
    return
  }

  if (kind === 'brett' || kind === 'trampolin') {
    beam(ctx, cx, cy, s, ORIGIN, 0.5, 0.06, (turn % 2) * (Math.PI / 2), fill)
    if (kind === 'trampolin') {
      // Eine angedeutete Wölbung als Sprungtuch.
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate((turn % 2) * (Math.PI / 2))
      ctx.strokeStyle = '#7fe9db'
      ctx.lineWidth = Math.max(2, s * 0.05)
      ctx.beginPath()
      ctx.arc(0, s * 0.12, s * 0.5, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
      ctx.restore()
    }
    return
  }

  if (kind === 'umlenker') {
    const phi = turn * (Math.PI / 2)
    const rot = (x: number, y: number) => ({
      x: x * Math.cos(phi) - y * Math.sin(phi),
      y: x * Math.sin(phi) + y * Math.cos(phi),
    })
    const beams: [{ x: number; y: number }, { x: number; y: number }][] = [
      [rot(-0.5, -0.45), rot(-0.25, 0.35)],
      [rot(0.5, -0.45), rot(0.25, 0.35)],
    ]
    for (const [p, q] of beams) {
      const dx = q.x - p.x
      const dy = q.y - p.y
      const half = Math.hypot(dx, dy) / 2
      beam(
        ctx,
        cx,
        cy,
        s,
        { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
        half,
        0.05,
        Math.atan2(dy, dx),
        fill,
      )
    }
    return
  }

  // drehteller: Kreuz, gedreht mit der Zeit.
  const angle = spinnerAngle(turn, spin)
  beam(ctx, cx, cy, s, ORIGIN, 0.6, 0.06, angle, fill)
  beam(ctx, cx, cy, s, ORIGIN, 0.6, 0.06, angle + Math.PI / 2, fill)
  ctx.save()
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(cx, cy, s * 0.1, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawGrid(ctx: CanvasRenderingContext2D, l: Layout): void {
  ctx.save()
  ctx.fillStyle = GRID_FILL
  ctx.fillRect(l.grid.x, l.grid.y, l.grid.width, l.grid.height)
  ctx.strokeStyle = GRID_LINE
  ctx.lineWidth = 1
  for (let c = 0; c <= 8; c += 1) {
    const x = l.grid.x + c * l.cell
    ctx.beginPath()
    ctx.moveTo(x, l.grid.y)
    ctx.lineTo(x, l.grid.y + l.grid.height)
    ctx.stroke()
  }
  for (let r = 0; r <= 10; r += 1) {
    const y = l.grid.y + r * l.cell
    ctx.beginPath()
    ctx.moveTo(l.grid.x, y)
    ctx.lineTo(l.grid.x + l.grid.width, y)
    ctx.stroke()
  }
  ctx.restore()
}

/** Ein fünfzackiger Stern als Ersatz für ein Gesicht. */
function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.save()
  ctx.fillStyle = STAR
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.45
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const x = cx + r * Math.cos(a)
    const y = cy + r * Math.sin(a)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawTargetFace(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  face: HTMLCanvasElement | null,
): void {
  if (!face) {
    star(ctx, cx, cy, radius)
    return
  }
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, TAU)
  ctx.closePath()
  ctx.clip()
  ctx.drawImage(face, cx - radius, cy - radius, radius * 2, radius * 2)
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = Math.max(2, radius * 0.08)
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

/** Zeichnet die noch nicht eingesammelten Ziele. */
export function drawTargets(
  ctx: CanvasRenderingContext2D,
  l: Layout,
  level: Level,
  hits: readonly number[],
  faces: readonly (HTMLCanvasElement | null)[],
): void {
  level.targets.forEach((cell, index) => {
    if (hits.includes(index)) return
    const rect = cellRect(l, cell)
    const cx = rect.x + rect.width / 2
    const cy = rect.y + rect.height / 2
    drawTargetFace(ctx, cx, cy, rect.width * 0.36, faces[index] ?? null)
  })
}

export function drawMarble(
  ctx: CanvasRenderingContext2D,
  l: Layout,
  marble: { x: number; y: number; angle: number },
): void {
  const cx = l.grid.x + marble.x * l.cell
  const cy = l.grid.y + marble.y * l.cell
  const radius = MARBLE_RADIUS * l.cell
  ctx.save()
  const gradient = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.3,
    radius * 0.1,
    cx,
    cy,
    radius,
  )
  gradient.addColorStop(0, '#fff6cf')
  gradient.addColorStop(1, MARBLE)
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = MARBLE_EDGE
  ctx.lineWidth = Math.max(1, radius * 0.15)
  ctx.stroke()
  ctx.restore()
}

/** Kleines Symbol eines Teils auf seinem Leisten-Knopf. */
function drawToolIcon(ctx: CanvasRenderingContext2D, rect: Rect, tool: Tool): void {
  const s = Math.min(rect.width, rect.height) * 0.8
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  ctx.save()
  ctx.translate(cx, cy)
  ctx.fillStyle = TEXT
  ctx.strokeStyle = TEXT
  ctx.lineWidth = Math.max(2, s * 0.12)
  ctx.lineCap = 'round'
  if (tool === 'rampe') {
    ctx.beginPath()
    ctx.moveTo(-s * 0.35, s * 0.3)
    ctx.lineTo(s * 0.35, -s * 0.3)
    ctx.stroke()
  } else if (tool === 'brett') {
    ctx.beginPath()
    ctx.moveTo(-s * 0.4, 0)
    ctx.lineTo(s * 0.4, 0)
    ctx.stroke()
  } else if (tool === 'trampolin') {
    ctx.beginPath()
    ctx.arc(0, s * 0.15, s * 0.4, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
  } else if (tool === 'umlenker') {
    ctx.beginPath()
    ctx.moveTo(-s * 0.35, -s * 0.3)
    ctx.lineTo(-s * 0.12, s * 0.3)
    ctx.moveTo(s * 0.35, -s * 0.3)
    ctx.lineTo(s * 0.12, s * 0.3)
    ctx.stroke()
  } else if (tool === 'drehteller') {
    ctx.beginPath()
    ctx.moveTo(-s * 0.35, 0)
    ctx.lineTo(s * 0.35, 0)
    ctx.moveTo(0, -s * 0.35)
    ctx.lineTo(0, s * 0.35)
    ctx.stroke()
  } else {
    // Papierkorb.
    ctx.strokeRect(-s * 0.25, -s * 0.25, s * 0.5, s * 0.55)
    ctx.beginPath()
    ctx.moveTo(-s * 0.35, -s * 0.25)
    ctx.lineTo(s * 0.35, -s * 0.25)
    ctx.stroke()
  }
  ctx.restore()
}

/** Das ▶ (oder ⏹ im Lauf) auf dem letzten Leisten-Knopf. Blass, solange es gesperrt ist. */
function drawRunButton(ctx: CanvasRenderingContext2D, rect: Rect, running: boolean): void {
  const s = Math.min(rect.width, rect.height) * 0.5
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  ctx.save()
  ctx.fillStyle = '#8ce0a6'
  if (running) {
    ctx.fillStyle = '#f0a0a0'
    ctx.fillRect(cx - s / 2, cy - s / 2, s, s)
  } else {
    ctx.beginPath()
    ctx.moveTo(cx - s * 0.4, cy - s * 0.55)
    ctx.lineTo(cx + s * 0.6, cy)
    ctx.lineTo(cx - s * 0.4, cy + s * 0.55)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Die Teile-Leiste mit sieben Knöpfen. `dim` dämpft sie im Lauf, `runnable` sagt, ob das ▶ frei
 * ist; gesperrt ist es blass wie ein leerer Vorrat.
 */
export function drawBar(
  g: Renderer,
  l: Layout,
  state: MurmelState,
  dim: boolean,
  runnable: boolean,
): void {
  const ctx = g.context
  ctx.save()
  ctx.globalAlpha = dim ? 0.5 : 1
  ctx.fillStyle = BAR_BG
  ctx.fillRect(l.bar.x, l.bar.y, l.bar.width, l.bar.height)

  l.buttons.forEach((rect, index) => {
    const tool: Tool | 'run' =
      index < PIECE_KINDS.length ? (PIECE_KINDS[index] as PieceKind) : index === 5 ? 'muell' : 'run'
    const isTool = tool !== 'run'
    const kindStock = isTool && tool !== 'muell' ? state.stock[tool] : Number.POSITIVE_INFINITY
    const empty = isTool ? tool !== 'muell' && kindStock <= 0 : !runnable
    const selected = isTool && state.tool === tool

    ctx.fillStyle = selected ? BAR_SELECTED : empty ? BAR_DISABLED : BAR_BUTTON
    const pad = Math.min(rect.width, rect.height) * 0.08
    ctx.fillRect(rect.x + pad, rect.y + pad, rect.width - 2 * pad, rect.height - 2 * pad)

    ctx.globalAlpha = (dim ? 0.5 : 1) * (empty ? 0.4 : 1)
    if (tool === 'run') drawRunButton(ctx, rect, state.mode === 'laeuft')
    else drawToolIcon(ctx, rect, tool)
    ctx.globalAlpha = dim ? 0.5 : 1

    // Vorrat als Zahl, außer im Freispiel (unbegrenzt).
    if (isTool && tool !== 'muell' && Number.isFinite(kindStock)) {
      g.text(String(kindStock), rect.x + rect.width - 6, rect.y + rect.height - 6, {
        color: TEXT,
        size: Math.max(12, rect.height * 0.2),
        align: 'right',
        baseline: 'alphabetic',
      })
    }
  })
  ctx.restore()
}

/** Das Startbild: Level-Kacheln und die Freispiel-Kachel. */
export function drawMenu(g: Renderer, l: Layout, done: readonly number[]): void {
  const ctx = g.context
  l.tiles.forEach((rect, index) => {
    const isFree = index === l.tiles.length - 1
    ctx.save()
    ctx.fillStyle = isFree ? '#2a4a3a' : '#22375c'
    ctx.beginPath()
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, Math.min(rect.width, rect.height) * 0.12)
    ctx.fill()
    ctx.restore()

    const cx = rect.x + rect.width / 2
    const cy = rect.y + rect.height / 2
    if (isFree) {
      g.text('Frei', cx, cy, {
        color: TEXT,
        size: rect.height * 0.22,
        align: 'center',
        baseline: 'middle',
      })
    } else {
      g.text(String(index + 1), cx, cy, {
        color: TEXT,
        size: rect.height * 0.4,
        align: 'center',
        baseline: 'middle',
      })
      if (done.includes(index + 1)) {
        ctx.save()
        ctx.strokeStyle = '#8ce0a6'
        ctx.lineWidth = Math.max(3, rect.width * 0.05)
        ctx.lineCap = 'round'
        const hx = rect.x + rect.width * 0.72
        const hy = rect.y + rect.height * 0.24
        ctx.beginPath()
        ctx.moveTo(hx - rect.width * 0.08, hy)
        ctx.lineTo(hx - rect.width * 0.02, hy + rect.height * 0.07)
        ctx.lineTo(hx + rect.width * 0.1, hy - rect.height * 0.08)
        ctx.stroke()
        ctx.restore()
      }
    }
  })
}

/**
 * Die vorausberechnete Bahn als Punktspur: ein Punkt je Viertelzelle Weg. Zeigt beim Bauen,
 * wo die Murmel fallen wird.
 */
export function drawPath(
  ctx: CanvasRenderingContext2D,
  l: Layout,
  path: readonly { x: number; y: number }[],
): void {
  if (path.length === 0) return
  const spacing = 0.25
  const radius = Math.max(1.5, l.cell * 0.045)
  ctx.save()
  ctx.beginPath()
  ctx.rect(l.grid.x, l.grid.y, l.grid.width, l.grid.height)
  ctx.clip()
  ctx.fillStyle = PATH
  ctx.globalAlpha = 0.6
  let travelled = spacing
  let prev = path[0] as { x: number; y: number }
  for (const point of path) {
    travelled += Math.hypot(point.x - prev.x, point.y - prev.y)
    prev = point
    if (travelled < spacing) continue
    travelled = 0
    ctx.beginPath()
    ctx.arc(l.grid.x + point.x * l.cell, l.grid.y + point.y * l.cell, radius, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/** Die Murmel blass an ihrem Startplatz, solange gebaut wird. */
export function drawStart(ctx: CanvasRenderingContext2D, l: Layout, level: Level): void {
  ctx.save()
  ctx.globalAlpha = 0.7
  drawMarble(ctx, l, { x: level.start.col + 0.5, y: level.start.row + 0.5, angle: 0 })
  ctx.restore()
}

/**
 * Geschafft-Bild: das Spielfeld abgedunkelt, die eingesammelten Gesichter groß oben, unten der
 * Weiter-Knopf. Er zeigt das nächste Level oder, nach dem letzten, den Weg zum Startbild; bis
 * `unlocked` ist er blass.
 */
export function drawWon(
  g: Renderer,
  l: Layout,
  level: Level,
  faces: readonly (HTMLCanvasElement | null)[],
  unlocked: boolean,
  nextId: number | null,
): void {
  const ctx = g.context
  ctx.save()
  ctx.globalAlpha = 0.55
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, l.width, l.height)
  ctx.restore()

  const count = level.targets.length
  // Links und rechts 84 px frei, damit kein Gesicht unter dem Haus-Knopf liegt.
  const span = Math.max(0, l.width - 2 * 84)
  const radius = Math.min(span / ((count - 1) * 2.4 + 2), l.height * 0.08)
  const gap = radius * 2.4
  const totalWidth = (count - 1) * gap
  const startX = l.width / 2 - totalWidth / 2
  const y = Math.max(radius + 12, l.height * 0.12)
  for (let i = 0; i < count; i += 1) {
    drawTargetFace(ctx, startX + i * gap, y, radius, faces[i] ?? null)
  }

  const r = l.next
  ctx.save()
  ctx.globalAlpha = unlocked ? 1 : 0.35
  ctx.fillStyle = NEXT
  ctx.beginPath()
  ctx.roundRect(r.x, r.y, r.width, r.height, r.height * 0.3)
  ctx.fill()

  const s = r.height * 0.42
  const tx = r.x + r.height * 0.55
  const cy = r.y + r.height / 2
  ctx.fillStyle = BG
  ctx.beginPath()
  ctx.moveTo(tx - s * 0.4, cy - s * 0.55)
  ctx.lineTo(tx + s * 0.6, cy)
  ctx.lineTo(tx - s * 0.4, cy + s * 0.55)
  ctx.closePath()
  ctx.fill()

  const label = nextId === null ? 'Zum Start' : `Level ${nextId}`
  g.text(label, r.x + r.width / 2 + r.height * 0.3, cy, {
    color: BG,
    size: r.height * 0.4,
    align: 'center',
    baseline: 'middle',
  })
  ctx.restore()
}
