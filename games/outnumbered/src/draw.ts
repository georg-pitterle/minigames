import type { Effect } from './effects'
import { FAR, GATE_Z, LEFT_X, RIGHT_X, SQUAD_Z } from './field'
import { number, signed } from './format'
import { type Enemy, type GameState, halfWidth } from './logic'
import { project, type Size } from './projection'
import type { Sprites } from './sprites'

type Context = CanvasRenderingContext2D
export type View = { c: Context; size: Size; clock: number; sprites: Sprites }

const FONT = 'system-ui, sans-serif'
const MAX_FIGURES = 90
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

/** Weiße Schrift mit dunklem Rand, lesbar auf jedem Untergrund. */
export function label(
  c: Context,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#ffffff',
  edge = '#10233f',
): void {
  c.font = `italic 900 ${size}px ${FONT}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = size * 0.2
  c.strokeStyle = edge
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}

export function drawField(view: View, state: GameState, effects: readonly Effect[]): void {
  view.c.save()
  drawPlates(view, state)
  drawBarrels(view, state, true)
  drawGate(view, state)
  drawBarrels(view, state, false)
  drawHorde(view, state.enemies)
  drawSquad(view, state)
  drawBullets(view, state)
  drawEffects(view, effects)
  view.c.restore()
}

function drawPlates({ c, size }: View, state: GameState): void {
  for (const plate of [...state.plates].reverse()) {
    if (plate.z > FAR + 1) continue
    const { x, y, unit } = project(LEFT_X, plate.z, size)
    const value = Math.trunc(plate.value)
    const good = value > 0
    const w = unit * 2.1
    const h = unit * 0.78
    const fill = c.createLinearGradient(0, y - h, 0, y)
    fill.addColorStop(0, good ? 'rgba(50, 130, 255, 0.95)' : 'rgba(235, 60, 50, 0.95)')
    fill.addColorStop(1, good ? 'rgba(110, 190, 255, 0.7)' : 'rgba(140, 15, 20, 0.8)')
    c.fillStyle = fill
    c.fillRect(x - w / 2, y - h, w, h)
    c.fillStyle = good ? '#bfe3ff' : '#ffb3a6'
    c.fillRect(x - w / 2, y - h, w, Math.max(1, unit * 0.05))
    c.fillStyle = '#1a2026'
    for (const side of [-1, 1]) {
      c.fillRect(x + (side * w) / 2 - unit * 0.04, y - h * 1.12, unit * 0.08, h * 1.12)
    }
    const text = signed(value)
    label(c, text, x, y - h * 0.48, unit * Math.min(0.62, 2.9 / text.length))
  }
}

/** Hinter dem Tor zuerst, damit es sie verdeckt; was schon durch ist, kommt danach. */
function drawBarrels({ c, size, clock, sprites }: View, state: GameState, behind: boolean): void {
  const rolling = state.gate.hp <= 0
  for (const barrel of [...state.barrels].reverse()) {
    if (barrel.z > FAR + 2 || barrel.z > GATE_Z !== behind) continue
    const { x, y, unit } = project(RIGHT_X, barrel.z, size)
    const w = unit * 2.3
    const h = (w * 200) / 300
    const bob = rolling ? Math.sin(clock * 16 + barrel.z) * unit * 0.05 : 0
    c.drawImage(sprites.barrel, x - w / 2, y - h * 0.86 + bob, w, h)
    const text = signed(barrel.value)
    label(c, text, x, y - h * 0.38 + bob, unit * Math.min(0.66, 3 / text.length))
  }
}

function drawGate({ c, size }: View, state: GameState): void {
  const { hp, maxHp } = state.gate
  if (hp <= 0) return
  const { x, y, unit } = project(RIGHT_X, GATE_Z, size)
  const w = unit * 2.5
  const h = unit * 1.05
  const left = x - w / 2
  const planks = 7
  c.lineWidth = Math.max(1, unit * 0.035)
  c.strokeStyle = '#2b150a'
  for (let i = 0; i < planks; i++) {
    const px = left + (w * i) / planks
    c.fillStyle = i % 3 === 1 ? '#a9682f' : '#874c26'
    c.fillRect(px, y - h, w / planks, h)
    c.strokeRect(px, y - h, w / planks, h)
    c.fillStyle = '#aab2ba'
    c.beginPath()
    c.moveTo(px + (w / planks) * 0.2, y - h)
    c.lineTo(px + (w / planks) * 0.5, y - h - unit * 0.24)
    c.lineTo(px + (w / planks) * 0.8, y - h)
    c.closePath()
    c.fill()
    c.stroke()
  }
  c.fillStyle = '#6c7784'
  c.fillRect(left, y - h * 0.9, w, h * 0.1)
  c.fillRect(left, y - h * 0.16, w, h * 0.1)
  // Restliche Standfestigkeit als Balken unter dem Tor.
  c.fillStyle = 'rgba(0, 0, 0, 0.6)'
  c.fillRect(left, y + unit * 0.06, w, unit * 0.13)
  c.fillStyle = '#ffb52e'
  c.fillRect(left, y + unit * 0.06, (w * hp) / maxHp, unit * 0.13)
  const text = number(hp)
  label(c, text, x, y - h * 0.5, unit * Math.min(0.85, 3.4 / text.length), '#ffffff', '#1d0e06')
}

function drawHorde({ c, size, clock, sprites }: View, enemies: readonly Enemy[]): void {
  const visible = enemies.filter((enemy) => enemy.z < FAR + 1.5).sort((a, b) => b.z - a.z)
  for (const enemy of visible) {
    const { x, y, unit } = project(enemy.x, enemy.z, size)
    const frame = Math.floor(clock * 5 + enemy.id * 0.37) % 2
    if (enemy.kind === 'riese') {
      const image = sprites.giant[frame]
      const h = unit * 3.1
      const w = (h * 260) / 300
      if (image) c.drawImage(image, x - w / 2, y - h * 0.92, w, h)
      const bar = unit * 1.7
      c.fillStyle = 'rgba(0, 0, 0, 0.65)'
      c.fillRect(x - bar / 2, y - h * 0.98, bar, unit * 0.16)
      c.fillStyle = '#ff5140'
      c.fillRect(x - bar / 2, y - h * 0.98, (bar * enemy.hp) / enemy.maxHp, unit * 0.16)
      continue
    }
    const image = sprites.red[frame]
    // Oben ist die Spur breiter als im Modell: Dort etwas größer, sonst klaffen Lücken.
    const h = unit * (0.86 + 0.5 * Math.max(0, (enemy.z - GATE_Z) / (FAR - GATE_Z)))
    const w = (h * 72) / 88
    if (image) c.drawImage(image, x - w / 2, y - h * 0.9, w, h)
  }
}

function drawSquad({ c, size, clock, sprites }: View, state: GameState): void {
  const { count, x, target } = state.squad
  if (count <= 0) return
  if (Math.abs(target - x) > 0.15) {
    const goal = project(target, SQUAD_Z, size)
    c.strokeStyle = 'rgba(160, 215, 255, 0.7)'
    c.lineWidth = 2
    c.beginPath()
    c.ellipse(goal.x, goal.y, goal.unit * 0.5, goal.unit * 0.25, 0, 0, Math.PI * 2)
    c.stroke()
  }
  const shown = Math.min(MAX_FIGURES, count)
  const half = halfWidth(count)
  // Sonnenblumen-Muster: füllt die Ellipse gleichmäßig, egal wie viele es sind.
  const figures = Array.from({ length: shown }, (_, i) => {
    const r = shown === 1 ? 0 : Math.sqrt((i + 0.5) / shown)
    return { i, dx: Math.cos(i * GOLDEN) * r * half, dz: Math.sin(i * GOLDEN) * r * half * 0.9 }
  }).sort((a, b) => b.dz - a.dz)
  for (const { i, dx, dz } of figures) {
    const spot = project(x + dx, SQUAD_Z + dz, size)
    const image = sprites.blue[Math.floor(clock * 6 + i * 0.37) % 2]
    const h = spot.unit * 0.86
    const w = (h * 72) / 88
    if (image) c.drawImage(image, spot.x - w / 2, spot.y - h * 0.9, w, h)
  }
  const foot = project(x, SQUAD_Z - half * 0.9, size)
  label(c, number(count), foot.x, foot.y + foot.unit * 0.55, foot.unit * 0.62, '#bfe4ff')
}

function drawBullets({ c, size }: View, state: GameState): void {
  c.lineCap = 'round'
  for (const [color, wide] of [
    ['rgba(255, 170, 40, 0.45)', 0.16],
    ['#fff3b8', 0.07],
  ] as const) {
    c.strokeStyle = color
    c.beginPath()
    for (const bullet of state.bullets) {
      const head = project(bullet.x, bullet.z + 0.45, size)
      const tail = project(bullet.x, bullet.z, size)
      c.moveTo(tail.x, tail.y - tail.unit * 0.4)
      c.lineTo(head.x, head.y - head.unit * 0.4)
    }
    c.lineWidth = wide * project(0, SQUAD_Z, size).unit
    c.stroke()
  }
}

function drawEffects({ c, size }: View, effects: readonly Effect[]): void {
  for (const effect of effects) {
    const { x, y, unit } = project(effect.x, effect.z, size)
    const t = effect.age / effect.life
    c.globalAlpha = 1 - t * t
    if (effect.kind === 'staub') {
      c.fillStyle = '#ff7a5c'
      c.beginPath()
      c.arc(x + effect.drift * unit * t, y - unit * 0.4, unit * (0.12 + 0.3 * t), 0, Math.PI * 2)
      c.globalAlpha *= 0.6
      c.fill()
    } else if (effect.kind === 'knall') {
      const r = unit * 1.3 * Math.sqrt(t)
      c.fillStyle = '#ffb52e'
      c.globalAlpha *= 0.55
      c.beginPath()
      c.ellipse(x, y - unit * 0.3, r, r * 0.7, 0, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#fff3b8'
      c.lineWidth = unit * 0.12 * (1 - t)
      c.stroke()
    } else if (effect.kind === 'splitter') {
      const fall = unit * (3.2 * t - 4.2 * t * t)
      c.fillStyle = effect.drift > 0 ? '#c98a45' : '#7d3a1c'
      const edge = unit * 0.22
      c.fillRect(x + effect.drift * unit * 2 * t, y - unit * 0.6 - fall, edge, edge)
    } else {
      const color = effect.good ? '#8dffb0' : '#ff8d7c'
      const px = x + effect.drift * unit
      label(c, effect.text, px, y - unit * (1.6 + 1.3 * t), unit * 0.6, color, '#16130f')
    }
  }
  c.globalAlpha = 1
}
