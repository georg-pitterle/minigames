import { metersOf, powerOf } from './bergsee'
import { mendsLeft } from './draw-level'
import type { View } from './draw-tools'
import { GOOD_FROM, GOOD_TO, SLACK_AT, swell } from './drill'
import { DEPTHS, HAFEN_BAITS, type Hafen, type HafenBait } from './hafen'
import { bar, gauge, panel, paragraph, text, wrap } from './hud'
import { HOME_SPACE, hafenButtons, isWide, type Size } from './layout'
import { GOALS, type LevelState, type Phase } from './level'
import { LEVELS, type LevelId } from './levels'
import { type Ctx, ellipse, vertical } from './paint'
import type { Species } from './species'
import { BAIT_TEXTS, conditionsText, LEVEL_TEXTS, LOSS_TEXTS } from './texts'

/** Zeigerwert der Schnur: Ganz rechts reißt sie. */
const TENSION_MAX = 1.12
const LINE_KG: Partial<Record<Species, number>> = {
  forelle: 3,
  hecht: 11,
  zander: 7,
  marlin: 52,
}

/** Kopfzeile jedes Levels: Name, Ziel und rechts die Versuche als Punkte. */
export function drawHeader(
  c: Ctx,
  id: LevelId,
  score: string,
  tries: { left: number; total: number; label: readonly [one: string, many: string] } | null,
  size: Size,
  goal: string = LEVEL_TEXTS[id].goal,
): void {
  const words = LEVEL_TEXTS[id]
  c.fillStyle = vertical(c, 0, 130, [0, 'rgba(4,8,14,0.6)'], [1, 'rgba(4,8,14,0)'])
  c.fillRect(0, 0, size.width, 130)
  text(c, `${LEVELS.indexOf(id) + 1}  ${words.name.toUpperCase()}`, HOME_SPACE, 38, {
    size: 13,
    weight: 600,
    spacing: 1.6,
    shadow: true,
  })
  text(c, goal + score, HOME_SPACE, 59, { size: 14.5, alpha: 0.9, shadow: true })
  if (!tries) return
  // Auf schmalen Handys rücken viele Punkte enger zusammen.
  const step = Math.min(13, (size.width - HOME_SPACE - 160) / tries.total)
  for (let i = 0; i < tries.total; i += 1) {
    c.fillStyle = `rgba(255,255,255,${i < tries.left ? 0.95 : 0.26})`
    ellipse(c, size.width - 20 - i * step, 33, Math.min(4, step * 0.4), Math.min(4, step * 0.4))
    c.fill()
  }
  if (tries.total > 1) {
    text(c, tries.left === 1 ? tries.label[0] : tries.label[1], size.width - 15, 55, {
      size: 11,
      align: 'right',
      alpha: 0.75,
      shadow: true,
    })
  }
}

export function drawHud({ c, clock }: View, level: LevelState, size: Size): void {
  const { phase, water } = level
  const goal = GOALS[water.id]
  drawHeader(
    c,
    water.id,
    goal.count > 1 ? `  ${level.scored}/${goal.count}` : '',
    { left: level.casts, total: goal.casts, label: ['letzter Wurf', 'Würfe'] },
    size,
  )

  const right = size.width - 70
  if (water.id === 'bergsee' && (phase.name === 'zielen' || phase.name === 'flug')) {
    drawWind(c, size.width - 18, 92, water.state.wind)
    if (phase.name === 'zielen' && water.state.aim !== null) {
      const power = powerOf(water.state)
      gauge(
        c,
        right,
        size.height - 116,
        power,
        [[0, power, '#ffdc96']],
        'WURF',
        `${metersOf(power)} m`,
      )
    }
  }
  if (water.id === 'wildbach' && phase.name === 'wasser') {
    const left = mendsLeft(water.state)
    text(c, left > 0 ? `Noch ${left}× nachhelfen` : 'Jetzt treiben lassen', size.width - 18, 92, {
      size: 13,
      align: 'right',
      color: left > 0 ? '#ffffff' : '#ffcf8f',
      shadow: true,
    })
  }
  if (water.id === 'hafen' && phase.name === 'zielen') drawChoices(c, water.state, size)
  if (phase.name === 'drill') drawDrill(c, phase, size, clock)
  if (phase.name === 'pech') drawLoss(c, phase, size)
  const hint = hintOf(level)
  if (hint) drawHint(c, hint, size, water.id === 'hafen' && phase.name === 'zielen')
}

function hintOf({ phase, water, used }: LevelState): string | null {
  switch (phase.name) {
    case 'zielen':
      switch (water.id) {
        case 'bergsee':
          return water.state.aim === null ? 'Richtung antippen' : 'Tippen, wenn die Kraft passt'
        case 'wildbach':
          return water.state.tooLow > 0
            ? 'Weiter oben, über der Linie'
            : 'Oberhalb der Linie einwerfen'
        case 'schilfsee':
          return 'Dorthin werfen, wo es blubbert'
        case 'hafen':
          return conditionsText(water.state.conditions)
        case 'sturm':
          return 'Aufs Wasser tippen'
      }
      break
    case 'wasser':
      return water.id === 'sturm' ? 'Etwas Großes folgt dem Köder' : null
    case 'biss':
      if (water.id === 'wildbach')
        return phase.bite.time >= phase.bite.at
          ? 'Jetzt tippen!'
          : 'Eine Äsche kommt. Gleich tippen'
      // Nur beim ersten Mal erklären, danach reicht der Schwimmer.
      return used > 1
        ? null
        : phase.bite.time >= phase.bite.at
          ? 'Jetzt!'
          : 'Warten, bis er untergeht'
    default:
      return null
  }
}

function drawHint(c: Ctx, value: string, size: Size, hafen: boolean): void {
  // Im Hafen liegen unten die Köder: Die Bedingungen stehen darüber, quer oben neben dem Mond.
  const y = !hafen ? size.height - 48 : isWide(size) ? 20 : size.height - 122
  pill(c, value, y, size)
}

/** Kurzer Satz in einem runden Feld, waagrecht in der Mitte. */
export function pill(c: Ctx, value: string, y: number, size: Size, color = '#ffffff'): void {
  c.save()
  c.font = '500 14px system-ui, sans-serif'
  const width = Math.min(size.width - 24, c.measureText(value).width + 44)
  c.restore()
  panel(c, { x: (size.width - width) / 2, y, width, height: 34 }, 0.6, 17)
  text(c, value, size.width / 2, y + 22, { size: 14, weight: 500, align: 'center', color })
}

function drawWind(c: Ctx, x: number, y: number, wind: number): void {
  text(c, `Wind ${Math.abs(wind)} m/s`, x - 52, y, { size: 13, align: 'right', shadow: true })
  const side = Math.sign(wind)
  const length = 12 + Math.abs(wind) * 7
  const mid = x - 22
  c.save()
  c.strokeStyle = '#ffdc96'
  c.lineWidth = 2.4
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(mid - (side * length) / 2, y - 4)
  c.lineTo(mid + (side * length) / 2, y - 4)
  c.moveTo(mid + side * (length / 2 - 6), y - 9)
  c.lineTo(mid + (side * length) / 2, y - 4)
  c.lineTo(mid + side * (length / 2 - 6), y + 1)
  c.stroke()
  c.restore()
}

function drawDrill(
  c: Ctx,
  phase: Extract<Phase, { name: 'drill' }>,
  size: Size,
  clock: number,
): void {
  const { drill, hooked } = phase
  const { tension, tuning } = drill
  const at = (value: number) => value / TENSION_MAX
  const danger = tension > 0.9 || drill.slack > 0.6
  gauge(
    c,
    size.width - 72,
    142,
    at(tension),
    [
      [0, at(SLACK_AT), 'rgba(140,175,220,0.75)'],
      [at(GOOD_FROM), at(GOOD_TO), '#74d39a'],
      [at(GOOD_TO), at(1), '#f2b84b'],
      [at(1), 1, '#ef5b4c'],
    ],
    'SCHNUR',
    `${(tension * (LINE_KG[hooked.fish.species] ?? 3)).toFixed(hooked.fish.species === 'marlin' ? 0 : 1).replace('.', ',')} kg`,
  )
  if (danger) {
    c.save()
    c.strokeStyle = tension > 0.9 ? '#ef5b4c' : '#8cafdc'
    c.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 16)
    c.lineWidth = 3
    c.beginPath()
    c.arc(size.width - 72, 142, 57, 0, Math.PI * 2)
    c.stroke()
    c.restore()
  }

  const wave = swell(drill)
  const [status, color] =
    drill.slack > 0.6
      ? ['Schnur zu schlaff!', '#b9d2f2']
      : tension > 0.9
        ? ['Gleich reißt sie!', '#ff9a8c']
        : tuning.reeds && drill.running && drill.reeds > 0.45
          ? ['Er zieht ins Schilf!', '#ffcf8f']
          : drill.running
            ? ['Er flieht: nachgeben', '#ffcf8f']
            : tuning.waves && wave > 0.45
              ? ['Wellenkamm: sachte', '#ffcf8f']
              : ['Kurbeln!', '#9be8b8']
  const width = Math.min(210, size.width - 156)
  const box = { x: 16, y: 92, width, height: tuning.reeds ? 104 : 84 }
  panel(c, box, 0.55, 14)
  text(c, status ?? '', 30, 117, { size: 15, weight: 600, color })
  const row = (label: string, y: number, value: number, tone: string) => {
    text(c, label, 30, y, { size: 12, alpha: 0.8 })
    bar(c, { x: 98, y: y - 7, width: width - 98, height: 7 }, value, tone)
  }
  row('Ausdauer', 139, drill.stamina, '#ffb45f')
  row(`${Math.ceil(drill.distance)} m`, 159, Math.min(1, drill.distance / tuning.max), '#d5e3ea')
  if (tuning.reeds) row('Schilf', 179, drill.reeds, drill.reeds > 0.6 ? '#ef5b4c' : '#a9b97a')
}

function drawLoss(c: Ctx, phase: Extract<Phase, { name: 'pech' }>, size: Size): void {
  const [title, hint] = LOSS_TEXTS[phase.reason]
  const width = Math.min(340, size.width - 32)
  const lines = wrap(c, hint, width - 40, 14.5).length
  const box = { x: (size.width - width) / 2, y: size.height * 0.3, width, height: 58 + lines * 20 }
  c.save()
  c.globalAlpha = Math.min(1, phase.time * 5)
  panel(c, box, 0.78, 18)
  text(c, title, size.width / 2, box.y + 32, {
    size: 19,
    weight: 600,
    align: 'center',
    color: '#ffcf8f',
  })
  paragraph(c, hint, size.width / 2, box.y + 57, width - 40, { size: 14.5, align: 'center' })
  c.restore()
}

/* Hafen */

function drawChoices(c: Ctx, state: Hafen, size: Size): void {
  const all = hafenButtons(size)
  for (const bait of HAFEN_BAITS) {
    const box = all.find((b) => b.id === `koeder-${bait}`)
    if (!box) continue
    const on = state.bait === bait
    panel(c, box, on ? 0.82 : 0.55, 15, on ? '#8fe0b4' : 'rgba(255,255,255,0.2)')
    c.save()
    c.translate(box.x + box.width / 2, box.y + 24)
    drawBait(c, bait)
    c.restore()
    text(c, BAIT_TEXTS[bait], box.x + box.width / 2, box.y + 56, {
      size: 12.5,
      align: 'center',
      weight: on ? 600 : 400,
    })
  }
  const depths = DEPTHS.map((_, i) => all.find((b) => b.id === `tiefe-${i}`))
  const [first, last] = [depths[0], depths.at(-1)]
  if (!first || !last) return
  panel(
    c,
    { x: first.x, y: first.y - 4, width: first.width, height: last.y + last.height - first.y + 8 },
    0.55,
    17,
  )
  const x = first.x + 17
  c.strokeStyle = 'rgba(255,255,255,0.35)'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(x, first.y + first.height / 2)
  c.lineTo(x, last.y + last.height / 2)
  c.stroke()
  for (const [i, box] of depths.entries()) {
    if (!box) continue
    const on = state.depth === i
    const y = box.y + box.height / 2
    c.fillStyle = on ? '#8fe0b4' : 'rgba(255,255,255,0.6)'
    ellipse(c, x, y, on ? 8 : 3, on ? 8 : 3)
    c.fill()
    text(c, `${DEPTHS[i]} m`, box.x + box.width - 9, y + 5, {
      size: 14,
      align: 'right',
      weight: on ? 600 : 400,
      alpha: on ? 1 : 0.8,
    })
  }
}

function drawBait(c: Ctx, bait: HafenBait): void {
  if (bait === 'tauwurm') {
    c.lineCap = 'round'
    for (const [color, width, dy] of [
      ['#7d4238', 6.5, 0.8],
      ['#d08a7a', 4.6, 0],
    ] as const) {
      c.strokeStyle = color
      c.lineWidth = width
      c.beginPath()
      c.moveTo(-22, 5 + dy)
      c.bezierCurveTo(-11, -14, -2, 15, 8, dy)
      c.quadraticCurveTo(14, -10, 22, dy)
      c.stroke()
    }
    return
  }
  if (bait === 'gummifisch') {
    c.fillStyle = vertical(c, -9, 10, [0, '#2f8f86'], [0.5, '#8fd8a8'], [1, '#f3f7c9'])
    c.beginPath()
    c.moveTo(25, 0)
    c.bezierCurveTo(12, -11, -8, -8, -15, 0)
    c.lineTo(-26, -8)
    c.lineTo(-24, 9)
    c.lineTo(-15, 2)
    c.bezierCurveTo(-7, 10, 13, 9, 25, 0)
    c.fill()
    c.fillStyle = '#10181c'
    ellipse(c, 16, -1.6, 1.9, 1.9)
    c.fill()
    return
  }
  // Leberkäse, eine ordentliche Scheibe mit Kruste.
  c.fillStyle = '#7a3f22'
  c.beginPath()
  c.roundRect(-22, -13, 44, 25, 5)
  c.fill()
  c.fillStyle = vertical(c, -9, 11, [0, '#eeb39b'], [1, '#d98f76'])
  c.beginPath()
  c.roundRect(-19.5, -8.5, 39, 19, 3)
  c.fill()
  c.fillStyle = 'rgba(255,240,225,0.6)'
  for (let i = 0; i < 14; i += 1) {
    ellipse(c, -16 + ((i * 0.618) % 1) * 32, -5 + ((i * 0.377) % 1) * 12, 1 + (i % 3) * 0.4, 0.9)
    c.fill()
  }
}
