import type { Point } from '@walker/core'
import { drawAngler } from './angler'
import { drawHeader, pill } from './draw-hud'
import { cord, LENGTHS, mix, type RoundArt, scatter, splash, type View } from './draw-tools'
import { drawFish, mouthOf } from './fish'
import {
  FISHES,
  type Geysir,
  LAUNCH_SECONDS,
  ORDERS,
  orderOf,
  PLATE_SECONDS,
  REST_SECONDS,
  TOLERANCE,
} from './geysir'
import { panel, text } from './hud'
import { isWide, type Size } from './layout'
import { type Ctx, createCanvas, drawLayer, ellipse, rings, smooth, vertical } from './paint'
import { springOf } from './scene-geysir'
import { degreesText, ORDER_TEXTS } from './texts'

let cloud: HTMLCanvasElement | null = null

/** Einmal gemalt, dann nur kopiert: Verläufe sind am Handy zu teuer für jede Wolke. */
function paintCloud(): HTMLCanvasElement {
  const { canvas, c } = createCanvas(128, 128)
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,250,244,1)')
  g.addColorStop(0.55, 'rgba(255,240,232,0.5)')
  g.addColorStop(1, 'rgba(255,236,230,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return canvas
}

/** Weiche Dampfwolke; `glow` taugt hier nicht, weil sie auf hellem Himmel verschwindet. */
function puff(c: Ctx, x: number, y: number, r: number, alpha: number): void {
  cloud ??= paintCloud()
  c.save()
  c.globalAlpha = Math.max(0, Math.min(1, alpha))
  c.drawImage(cloud, x - r, y - r, r * 2, r * 2)
  c.restore()
}

function steam({ c, frame, clock }: View, power: number): void {
  const { x, y, rx } = springOf(frame)
  for (let i = 0; i < 16; i += 1) {
    const t = (scatter(i) + clock * (0.1 + power * 0.12)) % 1
    const spread = (scatter(i, 0.377) - 0.5) * rx * 1.4
    puff(
      c,
      x + spread * (1 - t * 0.3) + t * t * 70 + Math.sin(clock + i * 2) * 7 * t,
      y - 6 - t * (150 + power * 120),
      20 + t * 52,
      (0.2 + power * 0.22) * Math.sin(Math.PI * t ** 0.6),
    )
  }
}

function idle(view: View): void {
  const { c, stage, frame, clock } = view
  drawLayer(c, stage.back)
  const { x, y, rx, ry } = springOf(frame)
  c.save()
  c.strokeStyle = 'rgba(214,250,255,0.6)'
  c.lineWidth = 1.1
  for (let i = 0; i < 9; i += 1) {
    const t = (scatter(i) + clock * 0.32) % 1
    const at = {
      x: x + (scatter(i, 0.377) - 0.5) * rx * 1.3,
      y: y + (scatter(i, 0.733) - 0.5) * ry * 1.1,
    }
    c.globalAlpha = 1 - t
    ellipse(c, at.x, at.y, 2 + t * 13, 1 + t * 3.6)
    c.stroke()
  }
  c.restore()
  if (!view.playing) steam(view, 0)
}

/** Wassersäule des Ausbruchs, `t` von 0 bis 1. */
function column({ c, frame, clock }: View, t: number): void {
  const { x, y, rx } = springOf(frame)
  const power = smooth(0, 0.16, t) * (1 - smooth(0.7, 1, t))
  const high = (y + 40) * power
  if (high < 4) return
  c.save()
  c.fillStyle = vertical(
    c,
    y - high,
    y,
    [0, 'rgba(255,255,255,0.1)'],
    [0.25, 'rgba(240,252,255,0.75)'],
    [1, 'rgba(150,222,238,0.95)'],
  )
  c.beginPath()
  const foot = rx * 0.34
  c.moveTo(x - foot, y + 3)
  for (let k = 0; k <= 1; k += 0.08)
    c.lineTo(x - foot * (1 + k * k * 1.2) + Math.sin(k * 21 - clock * 24) * 5 * k, y - high * k)
  for (let k = 1; k >= 0; k -= 0.08)
    c.lineTo(x + foot * (1 + k * k * 1.2) + Math.sin(k * 19 - clock * 27) * 5 * k, y - high * k)
  c.lineTo(x + foot, y + 3)
  c.fill()
  c.strokeStyle = '#ffffff'
  c.lineCap = 'round'
  for (let i = 0; i < 22; i += 1) {
    const k = (scatter(i) + clock * 1.9) % 1
    const px = x + (scatter(i, 0.377) - 0.5) * foot * (1.8 + k * 1.8)
    c.globalAlpha = 0.75 * (1 - k)
    c.lineWidth = 1.4 + scatter(i, 0.53) * 2.4
    c.beginPath()
    c.moveTo(px, y - high * k)
    c.lineTo(px, y - high * k - 26)
    c.stroke()
  }
  c.fillStyle = '#ffffff'
  for (let i = 0; i < 40; i += 1) {
    const k = (scatter(i, 0.733) + clock * 0.9) % 1
    const side = (scatter(i) - 0.5) * 2
    c.globalAlpha = 0.8 * (1 - k) * power
    ellipse(c, x + side * (foot + k * 90), y - high * (0.85 - k * k * 0.75), 2.4, 3.4)
    c.fill()
  }
  c.restore()
  for (let i = 0; i < 6; i += 1)
    puff(c, x + (scatter(i) - 0.5) * 80, y + 2 - scatter(i, 0.377) * 14, 32, 0.9 * power)
  for (let i = 0; i < 7; i += 1)
    puff(
      c,
      x + (scatter(i) - 0.5) * 120,
      y - high * (0.5 + scatter(i, 0.377) * 0.5),
      70,
      0.5 * power,
    )
}

function scene(view: View, state: Geysir): void {
  const { c, frame, clock } = view
  const { step, vent } = state
  const { x, y, stand, table } = springOf(frame)
  const rumble = vent.name === 'warnung' ? 1 : 0
  if (rumble) {
    // Es brodelt: Blasen und ein zitterndes Becken.
    c.fillStyle = 'rgba(236,252,255,0.85)'
    for (let i = 0; i < 26; i += 1) {
      const t = (scatter(i) + clock * 2.4) % 1
      ellipse(
        c,
        x + (scatter(i, 0.377) - 0.5) * 104,
        y + (scatter(i, 0.733) - 0.5) * 20 - t * 14,
        5 * Math.sin(Math.PI * t),
        4 * Math.sin(Math.PI * t),
      )
      c.fill()
    }
    rings(c, { x, y }, [84 + ((clock * 60) % 40), 100 + ((clock * 60) % 40)], '255,255,255', 1.3)
  }
  steam(view, vent.name === 'ruhig' ? 0 : 1)
  drawTable(view, table)
  if (vent.name === 'ausbruch') column(view, 1 - vent.left / vent.full)

  const dipped = step.name === 'garen' && step.dipped
  const shake = rumble * Math.sin(clock * 46) * 1.4
  const tip = drawAngler(c, 'geysir', { x: stand.x + shake, y: stand.y }, 0.86, {
    lean: dipped ? 0.1 : -0.02,
    // Draußen hält er den Fisch neben die Fontäne.
    rod: dipped ? -0.55 : -1.42,
    bend: step.name === 'flug' ? 0.05 : 0.2,
    pull: { x, y },
    reel: 0,
    breath: Math.sin(clock * 1.7) * 0.6,
  })
  const length = LENGTHS.cutthroat
  const jaw = mouthOf('cutthroat', length)
  const hang = { x: tip.x, y: tip.y + 34 }
  // Der Fisch hängt senkrecht am Maul.
  const drawHung = (at: Point, turn: number) => {
    c.save()
    c.translate(at.x, at.y)
    c.rotate(turn)
    c.translate(-jaw.x, -jaw.y)
    drawFish(c, 'cutthroat', length)
    c.restore()
  }
  if (step.name === 'garen' && dipped) {
    const at = { x: x + Math.sin(clock * 2) * 3, y: y - 26 + Math.sin(clock * 3) * 2 }
    cord(c, tip, at, 0, 0.95)
    c.save()
    c.beginPath()
    c.rect(at.x - 90, at.y - 60, 180, y + 4 - at.y + 60)
    c.clip()
    drawHung(at, -Math.PI / 2)
    c.restore()
    // Unter Wasser nur noch ein Schatten.
    c.save()
    c.beginPath()
    c.rect(at.x - 90, y + 4, 180, 26)
    c.clip()
    c.globalAlpha = 0.3
    drawHung(at, -Math.PI / 2)
    c.restore()
    rings(c, { x: at.x, y: y + 4 }, [14, 22 + ((clock * 16) % 14)], '236,252,255', 1)
  } else if (step.name === 'garen' || step.name === 'bereit') {
    cord(c, tip, hang, 0, 0.95)
    drawHung(hang, -Math.PI / 2 + Math.sin(clock * 2.2) * 0.07)
    if (step.name === 'garen') {
      for (let i = 0; i < 5; i += 1) {
        const t = (scatter(i) + clock * 0.7) % 1
        puff(c, hang.x + Math.sin(i * 3) * 12, hang.y + 40 - t * 60, 10 + t * 14, 0.4 * (1 - t))
      }
      drawRest(c, { x: hang.x, y: hang.y + length * 0.5 }, length * 0.72, step.out / REST_SECONDS)
    }
  } else if (step.name === 'teller') {
    const t = step.time / PLATE_SECONDS
    const k = smooth(0, 0.3, t)
    cord(c, tip, hang, 0, 0.8)
    c.save()
    c.translate(
      mix(hang.x, table.x, k),
      mix(hang.y + 40, table.y - 12, k) - Math.sin(Math.PI * k) * 40,
    )
    c.rotate(mix(-Math.PI / 2, 0, k))
    drawFish(c, 'cutthroat', length * 0.9)
    c.restore()
    if (t > 0.3) {
      text(c, `${Math.round(state.core)} °C`, table.x, table.y - 46, {
        size: 24,
        weight: 700,
        align: 'center',
        color: step.good ? '#fff0b8' : '#ffb09f',
        shadow: true,
      })
    }
  } else if (step.name === 'flug') {
    const t = step.time / LAUNCH_SECONDS
    // Mit der Fontäne hinauf und irgendwo anders wieder herunter.
    const up = t < 0.5
    const at = up
      ? { x: x + Math.sin(t * 9) * 12, y: mix(y, -90, smooth(0, 0.42, t)) }
      : { x: x + 70 + t * 40, y: mix(-90, frame.hz + 4, ((t - 0.5) * 2) ** 2) }
    c.save()
    c.translate(at.x, at.y)
    c.rotate(clock * (up ? 14 : 8))
    if (!up) c.scale(0.45, 0.45)
    drawFish(c, 'cutthroat', length)
    c.restore()
    if (t > 0.94) splash(c, { x: at.x, y: frame.hz + 6 }, (t - 0.94) * 16, 22, '255,240,220')
  }
}

/** Ring um den Fisch: Ist er voll, geht der Fisch an den Tisch. */
function drawRest(c: Ctx, at: Point, r: number, t: number): void {
  c.save()
  c.lineWidth = 5
  c.lineCap = 'round'
  c.strokeStyle = 'rgba(40,16,30,0.35)'
  ellipse(c, at.x, at.y, r, r)
  c.stroke()
  c.strokeStyle = '#fff3cf'
  c.beginPath()
  c.arc(at.x, at.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t))
  c.stroke()
  c.restore()
}

function drawTable({ c }: View, at: Point): void {
  c.fillStyle = 'rgba(60,24,44,0.35)'
  ellipse(c, at.x, at.y + 62, 74, 10)
  c.fill()
  // Tischtuch in Falten.
  c.fillStyle = vertical(c, at.y, at.y + 62, [0, '#ffffff'], [1, '#b7a2ae'])
  c.beginPath()
  c.moveTo(at.x - 72, at.y)
  c.lineTo(at.x - 68, at.y + 58)
  for (let i = 0; i < 8; i += 1)
    c.quadraticCurveTo(at.x - 59.5 + i * 17, at.y + 67, at.x - 51 + i * 17, at.y + 58)
  c.lineTo(at.x + 72, at.y)
  c.fill()
  c.fillStyle = '#fffdf8'
  ellipse(c, at.x, at.y, 72, 17)
  c.fill()
  c.fillStyle = '#d9ccd0'
  ellipse(c, at.x, at.y + 1.5, 47, 10.5)
  c.fill()
  c.fillStyle = '#ffffff'
  ellipse(c, at.x, at.y, 46, 10)
  c.fill()
  // Weinglas.
  c.strokeStyle = 'rgba(255,255,255,0.95)'
  c.lineWidth = 1.6
  c.beginPath()
  c.moveTo(at.x + 57, at.y + 1)
  c.lineTo(at.x + 57, at.y - 14)
  c.stroke()
  c.fillStyle = 'rgba(255,240,170,0.9)'
  c.beginPath()
  c.moveTo(at.x + 50, at.y - 26)
  c.quadraticCurveTo(at.x + 50, at.y - 13, at.x + 57, at.y - 13)
  c.quadraticCurveTo(at.x + 64, at.y - 13, at.x + 64, at.y - 26)
  c.fill()
  c.beginPath()
  c.moveTo(at.x + 49, at.y - 34)
  c.quadraticCurveTo(at.x + 48, at.y - 13, at.x + 57, at.y - 13)
  c.quadraticCurveTo(at.x + 66, at.y - 13, at.x + 65, at.y - 34)
  c.stroke()
}

function drawThermometer({ c }: View, state: Geysir, size: Size): void {
  const wide = isWide(size)
  const high = wide ? size.height * 0.46 : Math.min(230, size.height * 0.3)
  const x = size.width - 46
  const top = wide ? 100 : 182
  const at = (degrees: number) => top + high * (1 - Math.min(100, degrees) / 100)
  const { degrees } = orderOf(state)
  const { step, core, skin } = state
  panel(c, { x: x - 36, y: top - 34, width: 68, height: high + 48 }, 0.6, 18)
  text(c, `${Math.round(core)}°`, x - 2, top - 11, { size: 19, weight: 700, align: 'center' })
  c.fillStyle = 'rgba(255,255,255,0.2)'
  c.beginPath()
  c.roundRect(x - 5, top, 12, high, 6)
  c.fill()
  c.fillStyle = '#ef5b4c'
  c.beginPath()
  c.roundRect(x - 5, at(core), 12, top + high - at(core), 6)
  c.fill()
  c.fillStyle = 'rgba(116,230,154,0.9)'
  const band = at(degrees + TOLERANCE)
  c.fillRect(x - 12, band, 26, at(degrees - TOLERANCE) - band)
  // Kern im Zielbereich sichtbar lassen.
  c.fillStyle = '#ffffff'
  c.fillRect(x - 12, at(core) - 1, 26, 2.4)
  if (step.name !== 'garen') return
  const y = at(skin)
  c.fillStyle = '#ffcf7a'
  c.beginPath()
  c.moveTo(x - 10, y)
  c.lineTo(x - 19, y - 5)
  c.lineTo(x - 19, y + 5)
  c.fill()
  text(c, 'außen', x - 42, y + 4, { size: 11, align: 'right', color: '#ffe2ae', shadow: true })
}

export const geysirArt: RoundArt<Geysir> = {
  idle,
  scene,
  hud(view, state, size) {
    const { c, clock } = view
    const { step, vent } = state
    drawHeader(
      c,
      'geysir',
      `  ${state.scored}/${ORDERS.length}`,
      { left: state.left, total: FISHES, label: ['letzter Fisch', 'Fische'] },
      size,
    )
    drawThermometer(view, state, size)
    const order = orderOf(state)
    const [title, note] = ORDER_TEXTS[order.id]
    const width = Math.min(262, size.width - 32)
    const x = isWide(size) ? (size.width - width) / 2 : 16
    const y = isWide(size) ? 16 : 84
    panel(c, { x, y, width, height: 66 }, 0.62, 14)
    text(c, title, x + 14, y + 25, { size: 15.5, weight: 700, color: '#ffdca0' })
    text(c, degreesText(order), x + width - 14, y + 25, { size: 13, weight: 600, align: 'right' })
    text(c, note, x + 14, y + 48, { size: 13, alpha: 0.85 })

    const low = size.height - 48
    if (step.name === 'bereit' && !state.news) pill(c, 'Tippen: Fisch eintauchen', low, size)
    if (step.name !== 'garen') return
    if (vent.name === 'warnung' && step.dipped) {
      c.save()
      c.globalAlpha = 0.75 + 0.25 * Math.sin(clock * 20)
      pill(c, 'Es grollt!', low, size, '#ffab9d')
      c.restore()
    } else if (state.left === FISHES - 1)
      pill(
        c,
        step.dipped ? 'Tippen: herausziehen' : 'Er gart nach. Tippen: wieder hinein',
        low,
        size,
      )
  },
}
