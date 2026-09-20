import type { Renderer } from '@walker/core'
import { MAX_LIVES, metrics, OVER_LOCK, type RunState, score } from './logic'

const SKY_TOP = '#8fd0ff'
const SKY_BOTTOM = '#dff0ff'
const GRASS = '#7bc267'
const GRASS_EDGE = '#5aa64a'

/** Himmel, Wolken und Hügel. Die Parallaxe kommt direkt aus progress — kein eigener Zustand. */
function drawBackdrop(g: Renderer, progress: number, groundY: number): void {
  const ctx = g.context
  ctx.save()

  const sky = ctx.createLinearGradient(0, 0, 0, groundY)
  sky.addColorStop(0, SKY_TOP)
  sky.addColorStop(1, SKY_BOTTOM)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, g.width, groundY)

  const span = g.width + 240
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.85
  for (let i = 0; i < 4; i += 1) {
    const slot = (((i * 0.31 + 0.1 - progress * 0.15) % 1) + 1) % 1
    const cx = slot * span - 120
    const cy = groundY * (0.12 + i * 0.07)
    const r = groundY * 0.05
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.arc(cx + r, cy + r * 0.2, r * 0.8, 0, Math.PI * 2)
    ctx.arc(cx - r, cy + r * 0.2, r * 0.7, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalAlpha = 1
  ctx.fillStyle = '#9fd48c'
  for (let i = 0; i < 3; i += 1) {
    const slot = (((i * 0.37 - progress * 0.3) % 1) + 1) % 1
    const cx = slot * span - 120
    const r = groundY * 0.22
    ctx.beginPath()
    ctx.arc(cx, groundY + r * 0.25, r, Math.PI, 0)
    ctx.fill()
  }

  ctx.restore()
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin: number,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(spin)
  ctx.fillStyle = '#f5c211'
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.45
    const angle = (i * Math.PI) / 5 - Math.PI / 2
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save()
  ctx.fillStyle = '#e5484d'
  ctx.beginPath()
  ctx.moveTo(x, y + r * 0.8)
  ctx.bezierCurveTo(x - r * 1.4, y - r * 0.4, x - r * 0.3, y - r * 1.1, x, y - r * 0.35)
  ctx.bezierCurveTo(x + r * 0.3, y - r * 1.1, x + r * 1.4, y - r * 0.4, x, y + r * 0.8)
  ctx.fill()
  ctx.restore()
}

function drawRunner(g: Renderer, state: RunState, face: CanvasImageSource | null): void {
  const m = metrics({ width: g.width, height: g.height })
  const ctx = g.context
  const feet = m.groundY - state.runner.y
  const head = m.runnerHeight * 0.34
  const bodyTop = feet - m.runnerHeight + head

  ctx.save()
  // Blinken während der Unverwundbarkeit: acht Wechsel je Sekunde.
  if (state.invuln > 0 && Math.floor(state.invuln * 8) % 2 === 0) ctx.globalAlpha = 0.35

  // Beine: in der Luft gestreckt, am Boden im Takt von phaseTime.
  const swing = state.runner.grounded ? Math.sin(state.phaseTime * 14) : 0.5
  ctx.strokeStyle = '#2f6fd0'
  ctx.lineWidth = m.runnerWidth * 0.18
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(m.runnerX, feet - m.runnerHeight * 0.3)
  ctx.lineTo(m.runnerX + m.runnerWidth * 0.32 * swing, feet)
  ctx.moveTo(m.runnerX, feet - m.runnerHeight * 0.3)
  ctx.lineTo(m.runnerX - m.runnerWidth * 0.32 * swing, feet)
  ctx.stroke()

  ctx.strokeStyle = '#3b82f6'
  ctx.lineWidth = m.runnerWidth * 0.5
  ctx.beginPath()
  ctx.moveTo(m.runnerX, bodyTop + head * 0.6)
  ctx.lineTo(m.runnerX, feet - m.runnerHeight * 0.3)
  ctx.stroke()

  const cy = bodyTop - head * 0.2
  if (face) {
    ctx.drawImage(face, m.runnerX - head, cy - head, head * 2, head * 2)
  } else {
    ctx.fillStyle = '#f2b8a0'
    ctx.strokeStyle = '#c98a71'
    ctx.lineWidth = head * 0.16
    ctx.beginPath()
    ctx.arc(m.runnerX, cy, head, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  ctx.restore()
}

export function drawWorld(g: Renderer, state: RunState, face: CanvasImageSource | null): void {
  const m = metrics({ width: g.width, height: g.height })
  const ctx = g.context

  drawBackdrop(g, state.progress, m.groundY)
  g.rect(0, m.groundY, g.width, g.height - m.groundY, GRASS)
  g.rect(0, m.groundY, g.width, Math.max(2, g.height * 0.006), GRASS_EDGE)

  for (const item of state.obstacles) {
    const top = m.groundY - item.height
    if (item.kind === 'stein') {
      ctx.save()
      ctx.fillStyle = '#8d97a3'
      ctx.beginPath()
      ctx.ellipse(item.x + item.width / 2, m.groundY, item.width / 2, item.height, 0, Math.PI, 0)
      ctx.fill()
      ctx.restore()
    } else {
      g.rect(item.x, top, item.width, item.height, '#9a6b3f')
      ctx.save()
      ctx.strokeStyle = '#7a5330'
      ctx.lineWidth = Math.max(1, item.width * 0.06)
      ctx.beginPath()
      ctx.ellipse(
        item.x + item.width / 2,
        top,
        item.width * 0.42,
        item.width * 0.16,
        0,
        0,
        Math.PI * 2,
      )
      ctx.stroke()
      ctx.restore()
    }
  }

  for (const item of state.pickups) {
    const y = m.groundY - item.y
    if (item.kind === 'stern') drawStar(ctx, item.x, y, item.radius, state.phaseTime * 2)
    else drawHeart(ctx, item.x, y, item.radius)
  }

  drawRunner(g, state, face)
}

export function drawHud(g: Renderer, state: RunState, best: number): void {
  const r = Math.max(8, g.height * 0.018)

  for (let i = 0; i < MAX_LIVES; i += 1) {
    const x = 20 + r + i * r * 2.6
    if (i < state.lives) {
      drawHeart(g.context, x, 20 + r, r)
    } else {
      g.context.save()
      g.context.globalAlpha = 0.25
      drawHeart(g.context, x, 20 + r, r)
      g.context.restore()
    }
  }

  g.text(`${score(state)}   Best ${best}`, g.width - 20, 20 + r, {
    color: '#35506b',
    size: Math.max(16, g.height * 0.028),
    align: 'right',
    baseline: 'middle',
  })
}

export function drawOverBoard(g: Renderer, state: RunState, best: number): void {
  const ctx = g.context
  ctx.save()
  ctx.fillStyle = 'rgba(12, 32, 52, 0.55)'
  ctx.fillRect(0, 0, g.width, g.height)
  ctx.restore()

  const mid = g.height / 2
  const size = Math.max(22, g.height * 0.045)

  g.text('Geschafft!', g.width / 2, mid - size * 1.6, {
    color: '#ffffff',
    size: size * 1.3,
    align: 'center',
    baseline: 'middle',
  })
  g.text(`${score(state)} Punkte   Best ${best}`, g.width / 2, mid, {
    color: '#ffffff',
    size,
    align: 'center',
    baseline: 'middle',
  })
  if (state.phaseTime >= OVER_LOCK) {
    g.text('Tippen für neu', g.width / 2, mid + size * 1.8, {
      color: '#ffe9a8',
      size,
      align: 'center',
      baseline: 'middle',
    })
  }
}
