import type { CatchKind } from './catches'
import { drawAbend } from './draw-abend'
import { drawBach } from './draw-bach'
import { drawBoot } from './draw-boot'
import { drawSteg } from './draw-steg'
import { drawAngler, drawCatch, drawEmptySlot } from './figures'
import { BOX_SIZE, type Layout } from './layout'
import { type GameState, PARTY_TIME, SPARKLE_TIME, showsHint } from './logic'
import { at, type Backdrops, box, CREAM, type Ctx, fill } from './paper'
import { clamp01, smooth } from './props'

const CONFETTI = ['#d9503f', '#f4b942', '#5fb3b6', '#5f9e5a', '#ef7f64']

export function drawStation(
  c: Ctx,
  l: Layout,
  state: GameState,
  clock: number,
  backdrops: Backdrops,
): void {
  const { station } = state
  if (!station) return
  // Der Fang ist noch in der Luft: Sein Platz in der Kiste füllt sich erst danach.
  const landed = station.state.phase === 'fang' ? state.box.slice(0, -1) : state.box
  const view = { c, l, player: state.player, landed, clock, hint: showsHint(state), backdrops }

  switch (station.id) {
    case 'steg':
    case 'meer':
      drawSteg(view, station.state)
      break
    case 'bach':
      drawBach(view, station.state)
      break
    case 'ruderboot':
      drawBoot(view, station.state)
      break
    case 'abend':
      drawAbend(view, station.state)
  }

  drawSlots(c, l, landed, state.sparkle, clock)
  if (state.mode === 'feier') drawParty(c, l, state)
}

function drawSlots(
  c: Ctx,
  l: Layout,
  kinds: readonly CatchKind[],
  sparkle: number,
  clock: number,
): void {
  const scale = l.slotGap / 104
  l.slots.forEach((slot, i) => {
    const kind = kinds[i]
    const jump = sparkle > 0 ? Math.abs(Math.sin(clock * 10 + i)) * 8 : 0
    at(c, { x: slot.x + 6 * scale, y: slot.y - jump }, { scale }, () =>
      kind ? drawCatch(c, kind) : drawEmptySlot(c),
    )
  })
  if (sparkle > 0) drawConfetti(c, l, 1 - sparkle / SPARKLE_TIME, 20)
}

function drawParty(c: Ctx, l: Layout, state: GameState): void {
  const { width, height } = l.field
  const t = state.time / PARTY_TIME
  const enter = smooth(clamp01(state.time / 0.4))
  c.save()
  c.globalAlpha = 0.45 * enter
  c.fillStyle = CREAM
  c.fillRect(0, 0, width, height)
  c.restore()

  const radius = Math.min(width, height) * 0.27 * enter
  const center = { x: width / 2, y: height * 0.54 }
  const size = Math.min(width, height) / 390
  state.box.slice(0, BOX_SIZE).forEach((kind, i) => {
    const angle = (i / BOX_SIZE) * Math.PI * 2 - Math.PI / 2 + t * 1.2
    const point = {
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
    }
    at(c, point, { scale: 1.05 * size * enter, rotate: Math.sin(state.time * 6 + i) * 0.2 }, () =>
      drawCatch(c, kind, Math.sin(state.time * 12 + i)),
    )
  })
  const hop = Math.abs(Math.sin(state.time * 6)) * 14 * size
  at(c, { x: center.x, y: center.y + 42 * size - hop }, { scale: 1.1 * size * enter }, () =>
    drawAngler(c, state.player, 'steht'),
  )
  drawConfetti(c, l, t, 46)
}

/** Papierschnipsel; Ort und Farbe folgen aus der Nummer, damit nichts gespeichert werden muss. */
function drawConfetti(c: Ctx, l: Layout, t: number, count: number): void {
  const { width, height } = l.field
  for (let i = 0; i < count; i++) {
    const start = ((i * 37) % 100) / 100
    const y = height * (t * (1 + start * 0.5) * 1.3 - start * 0.5)
    const x = width * (((i * 61) % 100) / 100) + Math.sin(t * 9 + i) * 14
    const color = CONFETTI[i % CONFETTI.length] ?? CREAM
    at(c, { x, y }, { scale: l.scale, rotate: i + t * 8 }, () =>
      fill(c, box(-5, -3, 10, 6, 1), color),
    )
  }
}
