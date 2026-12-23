import type { Point } from '@walker/core'
import type { FishSprite } from './fish'
import type { Frame, Size } from './layout'
import type { LevelId } from './levels'
import { type Ctx, ellipse, glow, rings } from './paint'
import type { Stage } from './stage'

export type View = {
  c: Ctx
  frame: Frame
  stage: Stage
  id: LevelId
  clock: number /** Es läuft eine Runde; sonst dient das Bild nur als Hintergrund. */
  playing?: boolean
}

/** Sichtbare Größe im Wasser, unabhängig vom genauen Gewicht. */
export const LENGTHS: Record<FishSprite, number> = {
  forelle: 74,
  aesche: 62,
  hecht: 118,
  zander: 96,
  marlin: 190,
  stiefel: 58,
  saibling: 72,
  schrott: 120,
  ente: 58,
  lachs: 88,
  laicher: 88,
  cutthroat: 78,
}

/** Fische unter Wasser sind nur Schatten. */
export const SHADOW = '#0a1a22'

export const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function cord(c: Ctx, from: Point, to: Point, sag: number, alpha = 0.75): void {
  c.strokeStyle = `rgba(255,255,255,${alpha})`
  c.lineWidth = 0.9
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + sag, to.x, to.y)
  c.stroke()
}

/** Schwimmer; nachts leuchtet er. */
export function drawFloat(c: Ctx, at: Point, depth: number, night: boolean): void {
  const s = 1.1
  if (night) glow(c, at.x, at.y - 9, 34 * (1 - depth * 0.7), '120,255,170', 0.8)
  rings(c, at, [9, 18], '255,255,255', 0.7)
  const show = 16 * (1 - depth) * s
  if (show < 1) return
  c.save()
  c.beginPath()
  c.rect(at.x - 10, at.y - 40, 20, 40)
  c.clip()
  const top = at.y - show
  c.fillStyle = '#f4efe4'
  c.fillRect(at.x - 1.8, top + 8, 3.6, 12)
  c.fillStyle = night ? '#8dffb0' : '#ff5436'
  c.beginPath()
  c.roundRect(at.x - 2.6, top, 5.2, 10, 2.4)
  c.fill()
  c.restore()
}

/** Tropfen auf festen Bahnen: gleiche Stelle, gleiches Bild. */
export function splash(c: Ctx, at: Point, t: number, size: number, rgb: string): void {
  c.save()
  c.fillStyle = `rgb(${rgb})`
  const count = 14 + Math.floor(size / 3)
  for (let i = 0; i < count; i += 1) {
    const u = ((i * 0.618) % 1) * 2 - 1
    const v = 0.4 + ((i * 0.377) % 1) * 0.6
    const x = at.x + u * size * 0.45 * (0.3 + t)
    const y =
      at.y - (Math.sin(Math.min(1, t) * Math.PI) * v * (1 - Math.abs(u) * 0.55) * size) / 1.7
    c.globalAlpha = Math.max(0, 0.9 - t * 0.7)
    const r = 0.7 + ((i * 0.713) % 1) * (0.8 + size * 0.014)
    ellipse(c, x, y, r, r * 1.25)
    c.fill()
  }
  c.restore()
}

/** Bild einer eigenständigen Runde. `idle` läuft auch hinter der Levelwahl, `hud` in CSS-Pixeln. */
export type RoundArt<S> = {
  idle: (view: View) => void
  scene: (view: View, state: S) => void
  hud: (view: View, state: S, size: Size) => void
}

/** Feste, gut gestreute Zahl zwischen 0 und 1 für das i-te Teilchen. */
export const scatter = (i: number, k = 0.618) => (i * k) % 1
