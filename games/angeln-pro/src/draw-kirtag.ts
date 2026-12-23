import type { Point } from '@walker/core'
import { drawHeader, pill } from './draw-hud'
import { cord, LENGTHS, type RoundArt, scatter, splash, type View } from './draw-tools'
import { drawFish, mouthOf } from './fish'
import { star } from './hud'
import {
  darkness,
  duckAt,
  type Kirtag,
  PRIZES,
  REVEAL_SECONDS,
  SHOW_SECONDS,
  TRIES,
} from './kirtag'
import { toScene } from './layout'
import { drawLayer, ellipse, glow, rings, shape, smooth, vertical } from './paint'
import { awningOf, basinOf } from './scene-kirtag'

const BULBS = ['255,214,130', '255,150,120', '150,225,255'] as const

function idle(view: View): void {
  const { c, stage } = view
  drawLayer(c, stage.back)
  if (view.playing) return
  drawOwner(view, null, 0)
  drawBulbs(view, 1)
  shimmer(view)
}

function drawBulbs({ c, frame, clock }: View, power: number): void {
  const y = awningOf(frame) + 16
  const span = Math.min(frame.W / 2 + 6, frame.half + 60)
  const count = Math.floor((span * 2) / 26)
  for (let i = 0; i <= count; i += 1) {
    const x = frame.cx - span + i * 26
    // Lauflicht, weich überblendet.
    const wave = 0.6 + 0.4 * Math.sin(clock * 2.6 - i * 1.1)
    const rgb = BULBS[i % BULBS.length] ?? BULBS[0]
    glow(c, x, y, 20, rgb, wave * power * 0.8)
    c.fillStyle = `rgba(${rgb},${0.35 + 0.65 * wave * power})`
    ellipse(c, x, y, 3.4, 4)
    c.fill()
  }
}

function shimmer({ c, frame, clock }: View): void {
  const { x, y, rx, ry } = basinOf(frame)
  c.save()
  c.strokeStyle = '#eafff8'
  c.lineWidth = 1.2
  for (let i = 0; i < 16; i += 1) {
    const a = scatter(i) * Math.PI * 2 + clock * 0.12
    const d = Math.sqrt(scatter(i, 0.377)) * 0.88
    c.globalAlpha = 0.16 + 0.16 * Math.sin(clock * 1.6 + i * 2)
    c.beginPath()
    c.ellipse(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 17, 3.4, 0, 0.3, 2.6)
    c.stroke()
  }
  c.restore()
}

/** Der Budenbesitzer: sehr freundlich, sehr gestreiftes Hemd. Sein Blick folgt `look`. */
function drawOwner({ c, frame, clock }: View, look: Point | null, nerves: number): void {
  const basin = basinOf(frame)
  const x = frame.cx + Math.sin(clock * 0.7) * 4
  const base = basin.y - basin.ry - 8
  const y = base - 104 + Math.sin(clock * 1.9) * 1.4
  c.save()
  const body = shape((p) => {
    p.moveTo(x - 46, base + 10)
    p.bezierCurveTo(x - 52, y + 60, x - 44, y + 38, x - 14, y + 32)
    p.lineTo(x + 14, y + 32)
    p.bezierCurveTo(x + 44, y + 38, x + 52, y + 60, x + 46, base + 10)
    p.closePath()
  })
  c.fillStyle = '#f5ecdc'
  c.fill(body)
  c.save()
  c.clip(body)
  c.fillStyle = '#c8322f'
  for (let i = -5; i <= 5; i += 1) c.fillRect(x + i * 11 - 2.6, y + 28, 5.2, 110)
  c.fillStyle = vertical(c, y + 30, base + 10, [0, 'rgba(60,10,30,0)'], [1, 'rgba(60,10,30,0.55)'])
  c.fillRect(x - 60, y + 28, 120, 110)
  c.restore()
  // Hände am Beckenrand; wird er nervös, trommeln die Finger.
  for (const side of [-1, 1]) {
    c.strokeStyle = '#f5ecdc'
    c.lineWidth = 17
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(x + side * 40, y + 52)
    c.quadraticCurveTo(x + side * 64, y + 78, x + side * 58, base + 2)
    c.stroke()
    c.fillStyle = '#d99a72'
    const tap = nerves * Math.abs(Math.sin(clock * 9 + side)) * 4
    ellipse(c, x + side * 57, base + 7 - tap, 11, 8)
    c.fill()
  }
  // Kopf.
  c.fillStyle = '#c98660'
  c.fillRect(x - 8, y + 18, 16, 18)
  c.fillStyle = vertical(c, y - 28, y + 28, [0, '#eab48a'], [1, '#c98660'])
  ellipse(c, x, y, 23, 27)
  c.fill()
  for (const side of [-1, 1]) {
    ellipse(c, x + side * 23, y + 2, 5, 7)
    c.fill()
  }
  const gaze = look
    ? { x: Math.max(-1, Math.min(1, (look.x - x) / 120)), y: 0.75 }
    : { x: Math.sin(clock * 0.5) * 0.7, y: 0.3 }
  const blink = clock % 3.7 < 0.12
  for (const side of [-1, 1]) {
    c.fillStyle = '#ffffff'
    ellipse(c, x + side * 9, y - 4, 5.4, blink ? 0.8 : 4.8)
    c.fill()
    if (!blink) {
      c.fillStyle = '#2a1712'
      ellipse(c, x + side * 9 + gaze.x * 2.4, y - 4 + gaze.y * 1.8, 2.4, 2.6)
      c.fill()
    }
    c.strokeStyle = '#2f1b14'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(x + side * 4, y - 12 - nerves * 2)
    c.quadraticCurveTo(x + side * 10, y - 16 - nerves * 4, x + side * 16, y - 11)
    c.stroke()
  }
  c.fillStyle = '#d98a66'
  ellipse(c, x, y + 4, 5, 5.6)
  c.fill()
  // Schnurrbart mit Schwung.
  c.fillStyle = '#2f1b14'
  c.beginPath()
  c.moveTo(x, y + 9)
  for (const side of [1, -1]) {
    c.bezierCurveTo(x + side * 8, y + 6, x + side * 17, y + 14, x + side * 25, y + 5)
    c.bezierCurveTo(x + side * 20, y + 19, x + side * 7, y + 19, x, y + 13)
  }
  c.fill()
  if (nerves > 0.6) {
    c.fillStyle = 'rgba(190,235,255,0.9)'
    const drop = (clock * 0.7) % 1
    ellipse(c, x + 19, y - 14 + drop * 20, 2, 3.2)
    c.fill()
  }
  // Strohhut.
  c.fillStyle = vertical(c, y - 48, y - 14, [0, '#f6dfa0'], [1, '#c99e4e'])
  c.beginPath()
  c.roundRect(x - 20, y - 46, 40, 26, [6, 6, 0, 0])
  c.fill()
  ellipse(c, x, y - 20, 35, 6.4)
  c.fill()
  c.fillStyle = '#c8322f'
  c.fillRect(x - 20, y - 31, 40, 7)
  c.restore()
}

/** Höhe, in der eine Ente gerade an der Angel hängt. */
function liftOf({ step }: Kirtag, duck: number, chosen: boolean): number {
  if (step.name === 'zeigen' && chosen)
    return smooth(0.2, 0.55, step.time) * (1 - smooth(SHOW_SECONDS - 0.5, SHOW_SECONDS, step.time))
  if (step.name !== 'heben') return 0
  const t = step.time / REVEAL_SECONDS
  if (duck === step.duck) return smooth(0, 0.35, t) * (1 - smooth(0.88, 1, t))
  // Danebengegriffen: Die richtige hebt sich zum Beweis selbst.
  return chosen ? smooth(0.5, 0.68, t) * (1 - smooth(0.88, 1, t)) * 0.7 : 0
}

function scene(view: View, state: Kirtag): void {
  const { c, frame, clock } = view
  const { step, slots } = state
  const wanted = toScene(frame, duckAt(state, state.star))
  drawOwner(view, step.name === 'waehlen' ? wanted : null, state.scored / 2)
  drawBulbs(view, 1 - darkness(state))
  shimmer(view)

  const size = (frame.half / 187) ** 0.6 * LENGTHS.ente
  const ducks = [...slots.keys()]
    .map((duck) => ({ duck, at: toScene(frame, duckAt(state, duck)) }))
    .sort((a, b) => a.at.y - b.at.y)
  let hooked: Point | null = null
  for (const { duck, at } of ducks) {
    const right = duck === state.star
    const lift = liftOf(state, duck, right)
    const bob = Math.sin(clock * 2.4 + duck * 1.9) * 1.6 * (1 - lift)
    const y = at.y - lift * 62 + bob
    rings(c, { x: at.x, y: at.y + size * 0.2 }, [size * 0.5, size * 0.66], '235,255,250', 0.6)
    if (lift > 0 && lift < 0.7)
      splash(c, { x: at.x, y: at.y + 8 }, lift * 1.4, size * 0.8, '225,255,250')
    c.save()
    c.translate(at.x, y)
    c.rotate(lift > 0 ? Math.sin(clock * 9) * 0.06 * lift : Math.sin(clock * 1.7 + duck) * 0.05)
    if (lift === 0) {
      // Der Bauch steckt im Wasser.
      c.beginPath()
      c.rect(-size, -size, size * 2, size * 1.2)
      c.clip()
    }
    drawFish(c, 'ente', size)
    c.restore()
    if (lift > 0.25) drawBadge(view, { x: at.x, y: y + size * 0.36 }, right, lift)
    if (step.name === 'heben' && duck === step.duck) {
      const eye = mouthOf('ente', size)
      hooked = { x: at.x + eye.x, y: y + eye.y }
    }
  }
  drawRod(view, state, hooked)
  const dark = darkness(state)
  if (dark > 0) {
    c.fillStyle = `rgba(5,3,14,${dark * 0.94})`
    c.fillRect(0, 0, frame.W, frame.H)
  }
}

/** Unterseite: Stern oder eben nicht. */
function drawBadge({ c }: View, at: Point, right: boolean, lift: number): void {
  c.save()
  c.globalAlpha = smooth(0.25, 0.7, lift)
  if (right) glow(c, at.x, at.y, 62, '255,214,110', 0.9)
  c.fillStyle = right ? '#fff6dc' : '#d9d2c6'
  ellipse(c, at.x, at.y, 14, 14)
  c.fill()
  if (right) {
    c.translate(at.x, at.y)
    star(c, 0, 0.5, 11, true)
  } else {
    c.strokeStyle = '#7c6f66'
    c.lineWidth = 3
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(at.x - 5, at.y - 5)
    c.lineTo(at.x + 5, at.y + 5)
    c.moveTo(at.x + 5, at.y - 5)
    c.lineTo(at.x - 5, at.y + 5)
    c.stroke()
  }
  c.restore()
}

/** Die eigene Angel ragt von unten rechts ins Bild. */
function drawRod({ c, frame, clock }: View, { step }: Kirtag, hooked: Point | null): void {
  const { cx, half, H } = frame
  const from = { x: cx + half * 0.94, y: H + 20 }
  const rest = { x: cx + half * 0.84 + Math.sin(clock * 0.8) * 4, y: H * 0.8 }
  const pull = step.name === 'heben' ? smooth(0, 0.2, step.time / REVEAL_SECONDS) : 0
  const tip = hooked
    ? {
        x: rest.x + (hooked.x + 26 - rest.x) * pull,
        y: rest.y + (hooked.y - 58 - rest.y) * pull,
      }
    : rest
  c.save()
  c.lineCap = 'round'
  for (const [color, width] of [
    ['#3a2114', 8],
    ['#c98a4a', 5],
  ] as const) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(from.x, from.y)
    c.quadraticCurveTo(from.x + 12, (from.y + tip.y) / 2, tip.x, tip.y)
    c.stroke()
  }
  c.restore()
  const end = hooked && pull > 0.6 ? hooked : { x: tip.x - 4, y: tip.y + 34 }
  cord(c, tip, end, 3, 0.9)
  if (end !== hooked) {
    c.strokeStyle = '#e9eef0'
    c.lineWidth = 2
    c.beginPath()
    c.arc(end.x - 3, end.y + 1, 4, 0, Math.PI)
    c.stroke()
  }
}

export const kirtagArt: RoundArt<Kirtag> = {
  idle,
  scene,
  hud({ c }, state, size) {
    drawHeader(
      c,
      'kirtag',
      `  ${state.scored}/${PRIZES}`,
      { left: state.left, total: TRIES, label: ['letzter Versuch', 'Versuche'] },
      size,
    )
    if (state.news) return
    const { step } = state
    if (step.name === 'zeigen') pill(c, 'Diese hier. Gut merken', size.height - 48, size)
    if (step.name === 'waehlen') pill(c, 'Welche war es?', size.height - 48, size)
  },
}
