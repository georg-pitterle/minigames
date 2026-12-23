import type { Point } from '@walker/core'
import { drawAngler } from './angler'
import {
  type Baer,
  BEAR,
  HUNGER_WARNING,
  type Leap,
  leapAt,
  netSeconds,
  RAID_SECONDS,
  RUN_SECONDS,
  SALMON,
} from './baer'
import { drawBear } from './bear'
import { drawHeader, pill } from './draw-hud'
import { LENGTHS, mix, type RoundArt, scatter, splash, type View } from './draw-tools'
import { drawFish } from './fish'
import { bar, button, text } from './hud'
import { actionButton, type Frame, isWide, toScene } from './layout'
import { drawLayer, ellipse, smooth, vertical } from './paint'
import { fallOf } from './scene-baer'

const standOf = ({ cx, half, H }: Frame): Point => ({ x: cx - half * 0.76, y: H - 112 })
const basketOf = ({ cx, half, H }: Frame): Point => ({ x: cx - half * 0.36, y: H - 128 })
const bearScale = ({ half }: Frame) => Math.min(1, half / 187) * 0.9

function idle(view: View): void {
  const { c, stage, frame, clock } = view
  drawLayer(c, stage.back)
  const fall = fallOf(frame)
  const deep = fall.foot - fall.top
  c.save()
  c.lineCap = 'round'
  for (let i = 0; i < 90; i += 1) {
    const x = fall.x + (scatter(i) * 2 - 1) * fall.wide * 0.94
    const t = (scatter(i, 0.377) + clock * (0.7 + scatter(i, 0.27) * 0.4)) % 1
    const long = deep * (0.12 + scatter(i, 0.733) * 0.18)
    c.globalAlpha = 0.5 * Math.sin(Math.PI * t)
    c.strokeStyle = i % 4 ? '#ffffff' : '#4fb4b8'
    c.lineWidth = 1 + scatter(i, 0.53) * 1.8
    c.beginPath()
    c.moveTo(x, fall.top + t * t * (deep - long))
    c.lineTo(x, fall.top + t * t * (deep - long) + long)
    c.stroke()
  }
  // Gischt am Fuß.
  c.fillStyle = '#ffffff'
  for (let i = 0; i < 46; i += 1) {
    const t = (scatter(i) + clock * (0.5 + scatter(i, 0.27) * 0.5)) % 1
    const x = fall.x + (scatter(i, 0.377) * 2 - 1) * fall.wide
    const r = 4 + t * 13
    c.globalAlpha = 0.34 * (1 - t)
    ellipse(c, x + Math.sin(i) * t * 14, fall.foot + 4 - t * 26, r, r * 0.72)
    c.fill()
  }
  for (let i = 0; i < 36; i += 1) {
    const t = (scatter(i, 0.53) + clock * 0.09) % 1
    c.globalAlpha = 0.45 * Math.sin(Math.PI * t)
    const x = scatter(i) * frame.W + Math.sin(i + clock * 0.4) * 9
    ellipse(c, x, fall.foot + 14 + t * (frame.H - fall.foot) * 0.8, 5 + t * 13, 0.8 + t)
    c.fill()
  }
  c.restore()
}

function drawLeap({ c, frame }: View, leap: Leap): void {
  const at = toScene(frame, leapAt(leap))
  const soon = toScene(frame, leapAt({ ...leap, time: leap.time + 0.03 }))
  const t = leap.time / leap.seconds
  const sprite = leap.red ? 'laicher' : 'lachs'
  const size = LENGTHS[sprite] * (0.8 + leap.fish.weight * 0.025) * Math.min(1.1, frame.half / 187)
  if (t < 0.3) {
    const from = toScene(frame, leapAt({ ...leap, time: 0 }))
    splash(c, from, t / 0.3, 46, '255,255,255')
  }
  const dir = Math.sign(soon.x - at.x) || 1
  c.save()
  c.translate(at.x, at.y)
  // Erst hoch, dann über die Kante: Der Körper folgt der Bahn.
  c.scale(dir, 1)
  c.rotate(
    Math.atan2(soon.y - at.y, Math.abs(soon.x - at.x) + 0.6) + Math.sin(leap.time * 24) * 0.1,
  )
  c.globalAlpha = Math.min(1, t * 9, (1 - t) * 9)
  drawFish(c, sprite, size)
  c.restore()
}

/** Wo der Bär gerade ist und ob er läuft. Beim Plündern holt er sich den Korb persönlich. */
function bearAt(frame: Frame, raid: number | null): { at: Point; walking: boolean; back: boolean } {
  const home = toScene(frame, BEAR)
  const seat = { x: home.x + 6, y: home.y + 26 }
  if (raid === null) return { at: seat, walking: false, back: false }
  const t = raid / RAID_SECONDS
  const basket = basketOf(frame)
  const goal = { x: basket.x + 72, y: basket.y + 8 }
  const k = smooth(0, 0.36, t) - smooth(0.62, 1, t)
  return {
    at: {
      x: mix(seat.x, goal.x, k),
      y: mix(seat.y, goal.y, k) - Math.abs(Math.sin(t * 24)) * 5 * (t < 0.36 || t > 0.62 ? 1 : 0),
    },
    walking: true,
    back: t > 0.5,
  }
}

function drawBasket({ c, frame, clock }: View, scored: number): void {
  const at = basketOf(frame)
  const shown = Math.min(9, Math.ceil(scored / 2.3))
  for (let i = 0; i < shown; i += 1) {
    c.save()
    c.translate(at.x - 22 + ((i * 17) % 46), at.y - 31 - (i % 3) * 3)
    c.rotate(-1.25 + scatter(i, 0.377) * 0.8 + Math.sin(clock * 2 + i) * 0.02)
    drawFish(c, 'lachs', 54)
    c.restore()
  }
  c.fillStyle = vertical(c, at.y - 30, at.y + 10, [0, '#c99a5a'], [1, '#5a3a20'])
  c.beginPath()
  c.moveTo(at.x - 36, at.y - 30)
  c.lineTo(at.x + 36, at.y - 30)
  c.lineTo(at.x + 28, at.y + 10)
  c.quadraticCurveTo(at.x, at.y + 16, at.x - 28, at.y + 10)
  c.fill()
  c.save()
  c.clip()
  c.strokeStyle = 'rgba(60,32,14,0.5)'
  c.lineWidth = 1.6
  for (let row = 0; row < 5; row += 1) {
    for (let k = -5; k < 6; k += 1) {
      const x = at.x + k * 8 + (row % 2) * 4
      const y = at.y - 26 + row * 8.4
      c.beginPath()
      c.arc(x, y + 3, 4.4, Math.PI, 0)
      c.stroke()
    }
  }
  c.restore()
  c.strokeStyle = '#e4bd80'
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(at.x - 37, at.y - 30)
  c.lineTo(at.x + 37, at.y - 30)
  c.stroke()
  text(c, String(scored), at.x, at.y - 3, { size: 19, weight: 700, align: 'center', shadow: true })
}

function scene(view: View, state: Baer): void {
  const { c, frame, stage, clock } = view
  const { net, raid } = state
  const sated = state.news?.key === 'baer satt'
  const bear = bearAt(frame, raid)
  const paintBear = () => {
    c.save()
    c.translate(bear.at.x, bear.at.y)
    if (bear.back && raid !== null && raid / RAID_SECONDS > 0.62) c.scale(-1, 1)
    drawBear(c, bearScale(frame), { hunger: state.hunger, clock, walking: bear.walking, sated })
    if (bear.back) {
      c.translate(-46 * bearScale(frame), -98 * bearScale(frame))
      c.rotate(0.25)
      drawFish(c, 'lachs', 74)
    }
    c.restore()
  }
  if (raid === null) paintBear()
  for (const leap of state.leaps) drawLeap(view, leap)

  if (stage.front) drawLayer(c, stage.front)
  const stand = standOf(frame)
  const rest = { x: stand.x + 78, y: stand.y - 172 }
  const t = net ? net.time / netSeconds(net) : 1
  const hit = net ? toScene(frame, net.at) : rest
  // Schnell hinaus, gemächlich zurück.
  const k = net ? smooth(0, 0.22, t) - smooth(0.5, 1, t) : 0
  const ring = {
    x: mix(rest.x, hit.x, k),
    y: mix(rest.y + Math.sin(clock * 1.8) * 3, hit.y, k),
  }
  if (net?.caught && t < 0.9) {
    c.save()
    c.translate(ring.x, ring.y + 10)
    c.rotate(-0.7 + Math.sin(clock * 30) * 0.16)
    drawFish(c, net.caught.red ? 'laicher' : 'lachs', 66)
    c.restore()
  }
  drawBasket(view, state.scored)
  drawAngler(c, 'baer', stand, 0.8, {
    lean: 0.02 + k * 0.16,
    rod: -0.9,
    bend: 0,
    pull: ring,
    reel: 0,
    breath: Math.sin(clock * 1.8) * 0.6,
    net: ring,
  })
  if (raid !== null) paintBear()
  if (net?.caught && t < 0.9) {
    const red = net.caught.red
    text(c, red ? '−2' : '+1', hit.x, hit.y - 30 - t * 24, {
      size: 21,
      weight: 700,
      align: 'center',
      color: red ? '#ff9a8a' : '#fff0b8',
      shadow: true,
    })
  }
  if (net && !net.caught && t < 0.5) splash(c, hit, t * 2, 34, '255,255,255')
}

export const baerArt: RoundArt<Baer> = {
  idle(view) {
    idle(view)
    // Hinter der Levelwahl sitzt er schon da und wartet.
    const { c, frame, clock } = view
    if (view.playing) return
    const { at } = bearAt(frame, null)
    c.save()
    c.translate(at.x, at.y)
    drawBear(c, bearScale(frame), { hunger: 0.3, clock, walking: false, sated: false })
    c.restore()
  },
  scene,
  hud({ c, clock, frame }, state, size) {
    drawHeader(c, 'baer', `  ${state.scored}/${SALMON}`, null, size)
    const left = Math.max(0, Math.ceil(RUN_SECONDS - state.time))
    text(c, `${left} s`, size.width - 18, 46, {
      size: 24,
      weight: 700,
      align: 'right',
      color: left <= 10 ? '#ffb09f' : '#ffffff',
      shadow: true,
    })
    // Hungerbalken über dem Kopf des Bären.
    if (state.raid === null) {
      const seat = toScene(frame, BEAR)
      const width = 76
      const x = Math.min(size.width - width - 12, (seat.x - 16) * frame.scale - width / 2)
      const y = (seat.y - 142 * bearScale(frame)) * frame.scale
      const hot = state.hunger >= HUNGER_WARNING
      text(c, 'HUNGER', x + width / 2, y - 6, {
        size: 10,
        weight: 700,
        align: 'center',
        spacing: 1,
        shadow: true,
        color: hot ? '#ffd0c4' : '#ffffff',
      })
      c.save()
      if (hot) c.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 11)
      bar(c, { x, y, width, height: 8 }, state.hunger, hot ? '#ef5b4c' : '#ffcf7a')
      c.restore()
      button(c, actionButton(size, 'fuettern'), 'Lachs abgeben', hot && state.scored > 0)
    }
    if (state.time < 4 && !state.news)
      pill(
        c,
        'Springende Lachse antippen, rote schonen',
        size.height - (isWide(size) ? 104 : 112),
        size,
      )
  },
}
