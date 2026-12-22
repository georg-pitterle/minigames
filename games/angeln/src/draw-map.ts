import type { Point } from '@walker/core'
import type { FishKind } from './catches'
import { drawAngler, drawCatch, drawFish, drawHint } from './figures'
import { type Layout, type Rect, roadCurve, roadPoint } from './layout'
import { currentSave, type GameState, showsHint, UNLOCK_TIME, WIGGLE_TIME } from './logic'
import {
  at,
  type Backdrops,
  box,
  CREAM,
  type Ctx,
  cloud,
  cut,
  fill,
  oval,
  polygon,
  shape,
  sheet,
  stroke,
  tree,
  WOOD,
  WOOD_DARK,
} from './paper'
import { tapping } from './props'
import { isDone, isOpen, type PlayerSave, STATIONS } from './save'

/** Ein Fisch je geschaffter Station, passend zu ihr. */
const TROPHIES: readonly FishKind[] = ['gelb', 'koralle', 'mint', 'leucht', 'thun']
const HILLS = ['#d9dcae', '#c0d09b', '#a4c08b', '#84ab7a', '#699a72']
const TREES: readonly [x: number, y: number, size: number, color: string][] = [
  [0.88, 0.86, 1.2, '#3f7a5f'],
  [0.78, 0.9, 0.9, '#4f8a6c'],
  [0.09, 0.68, 1.1, '#4a8264'],
  [0.54, 0.93, 0.8, '#4f8a6c'],
  [0.93, 0.58, 1, '#5b9474'],
  [0.08, 0.42, 0.8, '#6c9b7e'],
]

function paintHills(c: Ctx, l: Layout, withRoad: boolean): void {
  const { width, height } = l.field
  const sky = c.createLinearGradient(0, 0, 0, height * 0.3)
  sky.addColorStop(0, '#f9d9a8')
  sky.addColorStop(1, '#fbeedb')
  c.fillStyle = sky
  c.fillRect(0, 0, width, height)
  cut(c, oval(width * 0.84, height * 0.1, 32 * l.scale), '#f2a65a', 8)
  HILLS.forEach((color, i) => {
    const wave = { height: 20 * l.scale, length: (56 + (i % 3) * 5) * l.scale, phase: i * 1.6 }
    cut(c, sheet(width, height, height * (0.15 + i * 0.15), wave), color, 10)
  })
  if (withRoad) paintRoad(c, l)
  for (const [x, y, size, color] of TREES) {
    const point = { x: x * width, y: y * height }
    const blocked = l.stops.some(
      (s) => Math.hypot(s.x - point.x, s.y - point.y) < l.stopRadius + 24 * l.scale,
    )
    if (!withRoad || !blocked) at(c, point, { scale: size * l.scale }, () => tree(c, color))
  }
}

function paintRoad(c: Ctx, l: Layout): void {
  const first = l.stops[0]
  if (!first) return
  const road = shape((p) => {
    p.moveTo(first.x - 30 * l.scale, l.field.height + 20)
    p.lineTo(first.x, first.y)
    for (let i = 0; i < l.stops.length - 1; i++) {
      const curve = roadCurve(l, i)
      if (!curve) continue
      const [, a, b, end] = curve
      p.bezierCurveTo(a.x, a.y, b.x, b.y, end.x, end.y)
    }
  })
  stroke(c, road, 'rgba(60, 50, 40, 0.18)', 30 * l.scale)
  stroke(c, road, '#f6e2bd', 22 * l.scale)
  c.save()
  c.setLineDash([1, 15 * l.scale])
  stroke(c, road, '#cfa671', 5 * l.scale)
  c.restore()
}

export function drawChoice(c: Ctx, l: Layout, state: GameState, clock: number, b: Backdrops): void {
  b.draw(c, 'wahl', (target) => {
    paintHills(target, l, false)
    for (const card of l.cards) {
      cut(target, box(card.x, card.y, card.width, card.height, 22), CREAM, 9)
    }
  })
  l.cards.forEach((card, i) => {
    const save = state.saves[i]
    if (save) drawCard(c, card, i, save, clock)
  })
  const first = l.cards[0]
  if (first && showsHint(state)) {
    const point = { x: first.x + first.width / 2, y: first.y + first.height * 0.55 }
    at(c, point, { scale: l.scale }, () => drawHint(c, tapping(clock)))
  }
}

function drawCard(c: Ctx, card: Rect, player: number, save: PlayerSave, clock: number): void {
  const scale = Math.min(card.width / 100, card.height / 170)
  const centerX = card.x + card.width / 2
  const bob = Math.sin(clock * 2 + player * 1.4) * 2
  const feet = { x: centerX, y: card.y + card.height * 0.68 + bob * scale }
  at(c, feet, { scale }, () => drawAngler(c, player, 'steht'))

  // Trophäen: ein Fisch je geschaffter Station.
  const trophies = STATIONS.filter((id) => isDone(save, id)).length
  const gap = Math.min(42, 92 / Math.max(1, trophies)) * scale
  for (let i = 0; i < trophies; i++) {
    const x = centerX + (i - (trophies - 1) / 2) * gap
    const kind = TROPHIES[i] ?? 'gelb'
    at(c, { x, y: card.y + card.height * 0.89 }, { scale: gap / 93 }, () => drawFish(c, kind))
  }
}

export function drawMap(c: Ctx, l: Layout, state: GameState, clock: number, b: Backdrops): void {
  const save = currentSave(state)
  const open = STATIONS.filter((id) => isOpen(save, id)).length
  // Stationen im Nebel fehlen im Bild ganz, sonst blitzten sie zwischen den Wolken hervor.
  b.draw(c, `karte-${open}`, (target) => {
    paintHills(target, l, true)
    l.stops.slice(0, open).forEach((stop, i) => {
      at(target, stop, { scale: l.stopRadius / 44 }, () => paintBadge(target, i))
    })
  })

  l.stops.forEach((stop, i) => {
    const id = STATIONS[i]
    const open = id !== undefined && isOpen(save, id)
    if (open && id !== state.unlocking) {
      if (!isDone(save, id)) drawGlow(c, stop, l, clock)
      return
    }
    // Beim Öffnen zieht der Nebel nach beiden Seiten ab.
    const gone = open ? Math.min(1, state.time / UNLOCK_TIME) : 0
    const wiggle = state.wiggle?.stop === i ? state.wiggle.time / WIGGLE_TIME : 0
    const shake = Math.sin(wiggle * Math.PI * 6) * (1 - wiggle) * 8
    drawFog(c, stop, l, gone, shake + Math.sin(clock * 0.8 + i) * 2)
  })

  drawWalker(c, l, state, save)

  if (showsHint(state)) {
    const target = [...STATIONS].reverse().findIndex((id) => isOpen(save, id))
    const stop = l.stops[STATIONS.length - 1 - target]
    if (stop) at(c, stop, { scale: l.scale }, () => drawHint(c, tapping(clock)))
  }
}

function drawGlow(c: Ctx, stop: Point, l: Layout, clock: number): void {
  c.save()
  c.globalAlpha = 0.55 + Math.sin(clock * 3) * 0.3
  stroke(c, oval(stop.x, stop.y, l.stopRadius + 5 * l.scale), '#ffd97a', 6 * l.scale)
  c.restore()
}

function drawFog(c: Ctx, stop: Point, l: Layout, gone: number, sway: number): void {
  const scale = (l.stopRadius / 44) * 1.2
  c.save()
  c.globalAlpha = 1 - gone
  for (const [x, y, size, color] of [
    [-20, 8, 1.05, '#eef0ea'],
    [22, -10, 0.95, '#fbfaf4'],
    [2, 24, 0.9, '#f4f3ec'],
  ] as const) {
    const drift = Math.sign(x) * gone * 80
    at(
      c,
      { x: stop.x + (x + drift + sway) * scale, y: stop.y + y * scale },
      { scale: size * scale },
      () => cloud(c, color),
    )
  }
  c.restore()
}

function drawWalker(c: Ctx, l: Layout, state: GameState, save: PlayerSave): void {
  const { walk } = state
  const t = walk ? Math.min(1, walk.time / walk.duration) : 0
  const from = STATIONS.indexOf(save.last)
  const position = walk ? walk.from + (walk.to - walk.from) * t : from
  const moving = walk !== null && walk.from !== walk.to
  const point = roadPoint(l, position)
  // Im Stand wartet er links neben der Station, unterwegs läuft er mitten auf dem Weg.
  const aside = moving ? Math.abs(Math.cos(t * Math.PI)) : 1
  const place = {
    x: point.x - (l.stopRadius + 20 * l.scale) * aside,
    y: point.y + 12 * l.scale - (walk ? Math.abs(Math.sin(t * Math.PI * 4)) * 6 * l.scale : 0),
  }
  at(c, place, { scale: 0.85 * l.scale }, () =>
    drawAngler(c, state.player, 'steht', moving ? t * 25 : 0),
  )
}

function paintBadge(c: Ctx, index: number): void {
  cut(c, oval(0, 0, 44), CREAM, 9)
  c.save()
  c.clip(oval(0, 0, 36))
  const night = STATIONS[index] === 'abend'
  c.fillStyle = night ? '#4a4a78' : '#fbe0b5'
  c.fillRect(-40, -40, 80, 80)
  const water = (y: number, phase: number, color: string) =>
    cut(
      c,
      shape((p) => {
        p.moveTo(-60, 60)
        for (let x = -60; x <= 60; x += 3) p.lineTo(x, y + Math.sin(x / 9 + phase) * 3)
        p.lineTo(60, 60)
        p.closePath()
      }),
      color,
      4,
    )

  switch (STATIONS[index]) {
    case 'steg':
      water(4, 0, '#5fb3b6')
      water(18, 2, '#3f93a3')
      cut(c, box(-40, -4, 46, 8, 2), WOOD, 3)
      cut(c, box(-4, 0, 6, 40, 2), WOOD_DARK, 3)
      break
    case 'bach':
      water(4, 0, '#5fb3b6')
      at(c, { x: 2, y: -10 }, { scale: 0.5, rotate: -0.5 }, () => drawCatch(c, 'koralle'))
      water(18, 2, '#3f93a3')
      cut(c, oval(-18, 17, 13, 8), '#b9a28a', 3)
      cut(c, oval(18, 23, 14, 9), '#cdb79c', 3)
      break
    case 'ruderboot':
      water(4, 0, '#5fb3b6')
      stroke(c, polygon([-6, -14], [16, 16]), WOOD_DARK, 3)
      cut(c, polygon([-26, -6], [26, -6], [16, 11], [-17, 11]), WOOD, 4)
      water(12, 2, '#3f93a3')
      break
    case 'abend':
      cut(c, oval(16, -20, 7), '#fbeec2', 3)
      water(-2, 0, '#34406e')
      fill(c, oval(-2, 14, 19), 'rgba(255, 217, 122, 0.45)')
      cut(c, box(-8, 6, 14, 17, 4), '#ffd97a', 3)
      cut(c, box(-10, 2, 18, 5, 2), WOOD_DARK, 2)
      break
    case 'meer':
      water(-10, 0, '#3a8fb0')
      at(c, { x: 4, y: 8 }, { scale: 0.75 }, () => drawFish(c, 'thun'))
      water(24, 2, '#1f5a84')
  }
  c.restore()
}
