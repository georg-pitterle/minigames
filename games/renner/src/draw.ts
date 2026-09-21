import type { Renderer } from '@walker/core'
import { MAX_LIVES, metrics, OVER_LOCK, type RunState, score, unitOf } from './logic'

const SKY_TOP = '#8fd0ff'
const SKY_BOTTOM = '#dff0ff'
const GRASS = '#7bc267'
const GRASS_EDGE = '#5aa64a'
// Hindernisse: kräftig und dunkel umrandet, damit sie nie mit den Hügeln verschwimmen.
const STONE = '#6b7787'
const STONE_LIGHT = '#98a4b4'
const STONE_EDGE = '#2b3546'
const WOOD = '#a06437'
const WOOD_LIGHT = '#c98d55'
const WOOD_DARK = '#6d3f1f'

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
  // Blass gehalten: die Hügel sollen hinter den Hindernissen zurücktreten.
  ctx.fillStyle = '#c3e7b4'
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

const SHELL = '#e8eef7'
const SHELL_DARK = '#b9c6d8'
const VISOR = '#16243c'
const GLOW = '#5ee0ff'
const ACCENT = '#f5772f'
const JOINT = '#5d6b80'

/**
 * Raupenlaufwerk: Kapsel mit zwei Rollen. Die Stollen wandern mit der gefahrenen Strecke,
 * die Rollen drehen sich dazu passend — beides kommt aus `spin`, nicht aus einer eigenen Uhr.
 */
function drawTracks(
  ctx: CanvasRenderingContext2D,
  x: number,
  bottomY: number,
  width: number,
  height: number,
  spin: number,
): void {
  const r = height / 2
  const cy = bottomY - r
  const left = x - width / 2
  const top = cy - r

  ctx.save()
  ctx.fillStyle = VISOR
  ctx.beginPath()
  ctx.roundRect(left, top, width, height, r)
  ctx.fill()

  // Stollen: schräge Striche, im Takt der Strecke von rechts nach links.
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(left, top, width, height, r)
  ctx.clip()
  ctx.strokeStyle = SHELL_DARK
  ctx.lineWidth = height * 0.11
  const spacing = height * 0.46
  const offset = (((spin * r) % spacing) + spacing) % spacing
  for (let cx = left - spacing; cx < left + width + spacing; cx += spacing) {
    ctx.beginPath()
    ctx.moveTo(cx + offset + height * 0.16, top)
    ctx.lineTo(cx + offset - height * 0.16, top + height)
    ctx.stroke()
  }
  ctx.restore()

  for (const dir of [-1, 1]) {
    ctx.save()
    ctx.translate(x + dir * (width / 2 - r), cy)
    ctx.rotate(spin)
    ctx.fillStyle = SHELL_DARK
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = SHELL
    ctx.lineWidth = r * 0.14
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-r * 0.4, 0)
    ctx.lineTo(r * 0.4, 0)
    ctx.stroke()
    ctx.fillStyle = SHELL
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}

function drawRunner(g: Renderer, state: RunState): void {
  const m = metrics({ width: g.width, height: g.height })
  const ctx = g.context
  const rh = m.runnerHeight
  const rw = m.runnerWidth
  const x = m.runnerX
  const feet = m.groundY - state.runner.y

  const trackH = rh * 0.26
  const trackW = rw * 1.18
  const bodyH = rh * 0.38
  const bodyW = rw * 0.8
  const bodyTop = feet - trackH * 0.82 - bodyH
  const headH = rh * 0.3
  const headW = rw * 0.86
  const headTop = bodyTop - rh * 0.04 - headH

  // Raupen laufen mit der Strecke, nicht mit der Uhr: im Stillstand stünden sie still.
  const spin = state.progress * 34
  // Leichtes Rütteln am Boden, in der Luft ruhig.
  const swing = state.runner.grounded ? Math.sin(state.phaseTime * 8) : 0.4
  const bob = state.runner.grounded ? Math.abs(Math.sin(state.phaseTime * 16)) * rh * 0.012 : 0

  ctx.save()
  // Blinken während der Unverwundbarkeit: acht Wechsel je Sekunde.
  if (state.invuln > 0 && Math.floor(state.invuln * 8) % 2 === 0) ctx.globalAlpha = 0.35

  // Schatten am Boden, kleiner je höher der Sprung.
  const lift = Math.min(1, state.runner.y / (unitOf({ width: g.width, height: g.height }) * 0.25))
  ctx.save()
  ctx.globalAlpha *= 0.18 * (1 - lift * 0.7)
  ctx.fillStyle = '#1d3b1b'
  ctx.beginPath()
  ctx.ellipse(x, m.groundY + rh * 0.02, rw * 0.5 * (1 - lift * 0.4), rh * 0.05, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  drawTracks(ctx, x, feet, trackW, trackH, spin)

  ctx.translate(0, -bob)

  // Aufhängung zwischen Laufwerk und Rumpf.
  ctx.fillStyle = JOINT
  ctx.beginPath()
  ctx.roundRect(x - rw * 0.2, bodyTop + bodyH - rh * 0.01, rw * 0.4, rh * 0.06, rw * 0.08)
  ctx.fill()

  // Arme schwingen leicht mit dem Rütteln.
  ctx.strokeStyle = JOINT
  ctx.lineWidth = rw * 0.15
  ctx.beginPath()
  ctx.moveTo(x - bodyW * 0.42, bodyTop + bodyH * 0.3)
  ctx.lineTo(x - bodyW * 0.42 - rw * 0.26 * swing, bodyTop + bodyH * 0.85)
  ctx.moveTo(x + bodyW * 0.42, bodyTop + bodyH * 0.3)
  ctx.lineTo(x + bodyW * 0.42 + rw * 0.26 * swing, bodyTop + bodyH * 0.85)
  ctx.stroke()

  // Rumpf mit Farbstreifen und Brustlicht.
  ctx.fillStyle = SHELL
  ctx.beginPath()
  ctx.roundRect(x - bodyW / 2, bodyTop, bodyW, bodyH, rw * 0.22)
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x - bodyW / 2, bodyTop, bodyW, bodyH, rw * 0.22)
  ctx.clip()
  ctx.fillStyle = ACCENT
  ctx.fillRect(x - bodyW / 2, bodyTop + bodyH * 0.62, bodyW, bodyH * 0.16)
  ctx.fillStyle = SHELL_DARK
  ctx.fillRect(x - bodyW / 2, bodyTop + bodyH * 0.84, bodyW, bodyH * 0.16)
  ctx.restore()

  ctx.fillStyle = GLOW
  ctx.beginPath()
  ctx.arc(x, bodyTop + bodyH * 0.32, rw * 0.11, 0, Math.PI * 2)
  ctx.fill()

  // Antenne, wippt im Laufschritt.
  const tipX = x + rw * 0.18 + Math.sin(state.phaseTime * 9) * rw * 0.06
  ctx.strokeStyle = SHELL_DARK
  ctx.lineWidth = rw * 0.07
  ctx.beginPath()
  ctx.moveTo(x + rw * 0.16, headTop + headH * 0.1)
  ctx.lineTo(tipX, headTop - rh * 0.12)
  ctx.stroke()
  ctx.fillStyle = ACCENT
  ctx.beginPath()
  ctx.arc(tipX, headTop - rh * 0.12, rw * 0.09, 0, Math.PI * 2)
  ctx.fill()

  // Kopf mit Visier und zwei Augenlichtern.
  ctx.fillStyle = SHELL
  ctx.beginPath()
  ctx.roundRect(x - headW / 2, headTop, headW, headH, rw * 0.26)
  ctx.fill()

  ctx.fillStyle = VISOR
  ctx.beginPath()
  ctx.roundRect(x - headW * 0.36, headTop + headH * 0.26, headW * 0.78, headH * 0.42, rw * 0.13)
  ctx.fill()

  ctx.fillStyle = GLOW
  for (const dir of [-1, 1]) {
    ctx.beginPath()
    ctx.roundRect(
      x + dir * headW * 0.12 - headW * 0.09,
      headTop + headH * 0.38,
      headW * 0.18,
      headH * 0.18,
      rw * 0.05,
    )
    ctx.fill()
  }

  ctx.restore()
}

export function drawWorld(g: Renderer, state: RunState): void {
  const m = metrics({ width: g.width, height: g.height })
  const ctx = g.context

  drawBackdrop(g, state.progress, m.groundY)
  g.rect(0, m.groundY, g.width, g.height - m.groundY, GRASS)
  g.rect(
    0,
    m.groundY,
    g.width,
    Math.max(2, unitOf({ width: g.width, height: g.height }) * 0.008),
    GRASS_EDGE,
  )

  for (const item of state.obstacles) {
    const top = m.groundY - item.height
    const cx = item.x + item.width / 2
    const outline = Math.max(2, item.width * 0.07)

    // Kontaktschatten: hebt das Hindernis vom Hügel dahinter ab.
    ctx.save()
    ctx.globalAlpha = 0.22
    ctx.fillStyle = '#1d3b1b'
    ctx.beginPath()
    ctx.ellipse(
      cx,
      m.groundY + item.height * 0.03,
      item.width * 0.62,
      item.height * 0.12,
      0,
      0,
      Math.PI * 2,
    )
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineWidth = outline
    ctx.strokeStyle = STONE_EDGE

    if (item.kind === 'stein') {
      ctx.fillStyle = STONE
      ctx.beginPath()
      ctx.ellipse(cx, m.groundY, item.width / 2, item.height, 0, Math.PI, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Glanzkante oben links, damit der Stein Volumen bekommt.
      ctx.fillStyle = STONE_LIGHT
      ctx.beginPath()
      ctx.ellipse(
        cx - item.width * 0.16,
        m.groundY - item.height * 0.42,
        item.width * 0.2,
        item.height * 0.3,
        -0.5,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    } else {
      ctx.fillStyle = WOOD
      ctx.beginPath()
      ctx.roundRect(item.x, top, item.width, item.height, item.width * 0.16)
      ctx.fill()
      ctx.stroke()

      // Schnittfläche oben plus zwei Jahresringe.
      ctx.fillStyle = WOOD_LIGHT
      ctx.beginPath()
      ctx.ellipse(cx, top, item.width * 0.44, item.width * 0.17, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = WOOD_DARK
      ctx.lineWidth = Math.max(1, item.width * 0.05)
      ctx.beginPath()
      ctx.ellipse(cx, top, item.width * 0.22, item.width * 0.085, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    ctx.restore()
  }

  for (const item of state.pickups) {
    const y = m.groundY - item.y
    if (item.kind === 'stern') drawStar(ctx, item.x, y, item.radius, state.phaseTime * 2)
    else drawHeart(ctx, item.x, y, item.radius)
  }

  drawRunner(g, state)
}

export function drawHud(g: Renderer, state: RunState, best: number): void {
  const unit = unitOf({ width: g.width, height: g.height })
  const r = Math.max(8, unit * 0.022)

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
    size: Math.max(16, unit * 0.034),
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
  const size = Math.max(22, unitOf({ width: g.width, height: g.height }) * 0.052)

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
