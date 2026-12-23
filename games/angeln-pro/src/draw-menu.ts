import { drawFish } from './fish'
import { arrowButton, button, panel, paragraph, stars, text, wrap } from './hud'
import { buttonsOf, cardOf, HOME_SPACE, isWide, type Rect, type Size } from './layout'
import { LEVELS } from './levels'
import { type Catch, type GameState, PAGE_SIZE, PAGES } from './logic'
import { type Ctx, ellipse, glow, smooth, vertical } from './paint'
import { missingFor } from './save'
import { SPECIES } from './species'
import { FAIL_LINES, FISH_TEXTS, factsOf, LEVEL_TEXTS, OVER_TITLES, weightText } from './texts'

const boxOf = (state: GameState, size: Size, id: string): Rect | undefined =>
  buttonsOf(state, size).find((b) => b.id === id)

function veil(c: Ctx, size: Size, alpha: number): void {
  c.fillStyle = `rgba(5,11,18,${alpha})`
  c.fillRect(0, 0, size.width, size.height)
}

/** Ein Level füllt das ganze Bild, blättern mit den Pfeilen. */
export function drawMenu(c: Ctx, state: GameState, size: Size): void {
  const { width, height } = size
  const words = LEVEL_TEXTS[state.selected]
  const index = LEVELS.indexOf(state.selected)
  const missing = missingFor(state.save, state.selected)
  const open = missing === 0
  if (!open) veil(c, size, 0.55)
  c.fillStyle = vertical(c, 0, 120, [0, 'rgba(4,8,14,0.6)'], [1, 'rgba(4,8,14,0)'])
  c.fillRect(0, 0, width, 120)
  c.fillStyle = vertical(
    c,
    height - 340,
    height,
    [0, 'rgba(4,8,14,0)'],
    [0.55, 'rgba(4,8,14,0.62)'],
    [1, 'rgba(4,8,14,0.88)'],
  )
  c.fillRect(0, height - 340, width, 340)
  // Auf schmalen Handys ist zwischen Haus und Fangbuch kein Platz für den Titel.
  if (width >= 370) {
    text(c, 'ANGELN PRO', HOME_SPACE, 50, { size: 15, weight: 600, spacing: 2.4, shadow: true })
  }

  const x = width / 2
  const base = height - 78
  text(c, `LEVEL ${index + 1}`, x, base - 172, {
    size: 12,
    align: 'center',
    spacing: 3,
    alpha: 0.8,
  })
  text(c, words.name, x, base - 130, { size: 42, weight: 700, align: 'center', shadow: true })
  text(c, words.goal, x, base - 102, { size: 16, weight: 500, align: 'center', color: '#ffe0ae' })
  text(c, words.teaser, x, base - 78, { size: 14, align: 'center', alpha: 0.85 })
  if (open) stars(c, x, base - 48, 10, state.save.stars[state.selected])
  else {
    const more = missing === 1 ? 'noch ein Level' : `noch ${missing} Levels`
    text(c, `Davor ${more} schaffen`, x, base - 42, {
      size: 14,
      align: 'center',
      color: '#ffcf8f',
    })
  }
  for (const [i] of LEVELS.entries()) {
    c.fillStyle = `rgba(255,255,255,${i === index ? 1 : 0.35})`
    ellipse(
      c,
      x + (i - (LEVELS.length - 1) / 2) * 14,
      height - 10,
      i === index ? 4 : 3,
      i === index ? 4 : 3,
    )
    c.fill()
  }

  const go = boxOf(state, size, 'los')
  const back = boxOf(state, size, 'zurueck')
  const next = boxOf(state, size, 'vor')
  const book = boxOf(state, size, 'fangbuch')
  if (go) button(c, go, open ? 'Angeln' : 'Gesperrt', open)
  if (back) arrowButton(c, back, -1, index > 0)
  if (next) arrowButton(c, next, 1, index < LEVELS.length - 1)
  if (book) {
    panel(c, book, 0.55, 24, 'rgba(255,255,255,0.3)')
    text(c, 'Fangbuch', book.x + book.width / 2, book.y + 30, {
      size: 15,
      weight: 600,
      align: 'center',
    })
  }
}

export function drawIntro(c: Ctx, state: GameState, size: Size): void {
  veil(c, size, 0.35)
  const card = cardOf(size)
  const wide = isWide(size)
  const words = LEVEL_TEXTS[state.selected]
  const width = wide ? card.width : Math.min(card.width, 400)
  const x = size.width / 2
  const inner = width - 48
  const lines = words.rules.reduce((n, rule) => n + wrap(c, rule, inner - 34, 16).length, 0)
  const height = 116 + lines * 22 + 36 + 74
  const y = card.y + card.height - height + 10
  panel(c, { x: x - width / 2 - 8, y, width: width + 16, height: height + 2 }, 0.72, 26)
  text(c, words.name, x, y + 46, { size: 28, weight: 700, align: 'center' })
  text(c, words.goal, x, y + 72, { size: 16, weight: 500, align: 'center', color: '#ffe0ae' })
  let at = y + 112
  for (const [i, rule] of words.rules.entries()) {
    c.fillStyle = 'rgba(255,224,174,0.18)'
    ellipse(c, x - inner / 2 + 11, at - 5, 12, 12)
    c.fill()
    text(c, String(i + 1), x - inner / 2 + 11, at, {
      size: 13,
      weight: 600,
      align: 'center',
      color: '#ffe0ae',
    })
    at = paragraph(c, rule, x - inner / 2 + 34, at, inner - 34, { size: 16 }) + 12
  }
  const go = boxOf(state, size, 'los')
  if (go) button(c, go, 'Los', true)
}

export function drawCatch(c: Ctx, state: GameState, caught: Catch, size: Size): void {
  const { fish, seconds, record } = caught
  const words = FISH_TEXTS[fish.species]
  const card = cardOf(size)
  const wide = isWide(size)
  const rise = smooth(0, 0.35, state.time)
  veil(c, size, 0.8 * rise)
  c.save()
  c.globalAlpha = rise

  const left = wide ? { x: card.x, width: card.width * 0.48 } : { x: card.x, width: card.width }
  const right = wide ? { x: card.x + card.width * 0.52, width: card.width * 0.48 } : left
  const mid = left.x + left.width / 2
  text(c, 'GEFANGEN', mid, card.y + 26, { size: 12, align: 'center', spacing: 4, alpha: 0.75 })
  text(c, words.name, mid, card.y + 64, { size: 30, weight: 700, align: 'center' })
  text(c, LEVEL_TEXTS[state.selected].name, mid, card.y + 90, {
    size: 15,
    align: 'center',
    alpha: 0.75,
  })

  const room = wide ? card.height - 110 : Math.min(260, card.height * 0.34)
  const fishY = card.y + 100 + room / 2
  glow(c, mid, fishY, Math.min(260, left.width * 0.6), '255,215,160', 0.34)
  c.save()
  c.translate(mid, fishY)
  c.rotate(-0.1 + Math.sin(state.time * 1.2) * 0.02)
  drawFish(c, fish.species, Math.min(left.width * 0.84, room * 1.9, 400))
  c.restore()

  // Von unten nach oben gesetzt, damit nichts unter den Knopf rutscht.
  const bottom = card.y + card.height - 54
  const x = right.x + right.width / 2
  const noteLines = wrap(c, words.note, right.width - 36, 15).length
  const note = {
    x: right.x,
    y: bottom - 16 - (noteLines * 21 + 24),
    width: right.width,
    height: noteLines * 21 + 24,
  }
  panel(c, note, 0.5, 18)
  paragraph(c, words.note, note.x + 18, note.y + 28, right.width - 36, { size: 15 })

  const line = caught.stars !== null ? 'Geschafft' : verdict(state, caught)
  text(c, record ? `${line} · Rekord` : line, x, note.y - 18, {
    size: 15,
    weight: 600,
    align: 'center',
    color: '#ffdca0',
  })
  if (caught.stars !== null) stars(c, x, note.y - 52, 13, caught.stars)

  const facts = factsOf(fish, seconds, caught.extra)
  const top = note.y - (caught.stars !== null ? 84 : 52) - 66
  const each = (right.width - 16) / 3
  for (const [i, [value, label]] of facts.entries()) {
    const box = { x: right.x + i * (each + 8), y: top, width: each, height: 62 }
    panel(c, box, 0.5, 16)
    text(c, value, box.x + each / 2, box.y + 30, { size: 19, weight: 600, align: 'center' })
    text(c, label, box.x + each / 2, box.y + 48, {
      size: 10,
      align: 'center',
      alpha: 0.7,
      spacing: 1,
    })
  }
  const next = boxOf(state, size, 'weiter')
  if (next) {
    const over = caught.stars !== null
    button(c, next, over ? 'Weiter' : castsLeft(state) > 0 ? 'Nächster Wurf' : 'Weiter', true)
  }
  c.restore()
}

const castsLeft = ({ level }: GameState) => (level?.kind === 'wasser' ? level.casts : 0)

function verdict(state: GameState, { fish }: Catch): string {
  if (fish.species === 'stiefel') return 'Zählt nicht. Leider'
  if (state.selected === 'bergsee' || state.selected === 'schilfsee')
    return 'Schön, aber zu leicht fürs Ziel'
  return `${state.level?.kind === 'wasser' ? state.level.scored : 0} geschafft`
}

export function drawOver(c: Ctx, state: GameState, size: Size): void {
  veil(c, size, 0.76)
  const card = cardOf(size)
  const wide = isWide(size)
  const again = boxOf(state, size, 'nochmal')
  const menu = boxOf(state, size, 'wahl')
  const x = wide ? card.x + card.width * 0.25 : size.width / 2
  const width = wide ? card.width * 0.44 : card.width - 24
  const y = wide ? card.y + card.height / 2 - 40 : card.y + card.height - 210
  text(c, OVER_TITLES[state.selected], x, y, { size: 26, weight: 700, align: 'center' })
  paragraph(c, FAIL_LINES[state.selected], x, y + 38, width, {
    size: 17,
    align: 'center',
    alpha: 0.9,
  })
  if (menu) button(c, menu, 'Levels', false)
  if (again) button(c, again, 'Nochmal', true)
}

export function drawBook(c: Ctx, state: GameState, size: Size): void {
  veil(c, size, 0.72)
  text(c, 'Fangbuch', HOME_SPACE, 52, { size: 24, weight: 700 })
  const back = boxOf(state, size, 'zurueck')
  const next = boxOf(state, size, 'vor')
  if (back) arrowButton(c, back, -1, state.page > 0)
  if (next) arrowButton(c, next, 1, state.page < PAGES - 1)
  const wide = isWide(size)
  const columns = wide ? 3 : 2
  const rows = PAGE_SIZE / columns
  const shown = SPECIES.slice(state.page * PAGE_SIZE, (state.page + 1) * PAGE_SIZE)
  const gap = 10
  const width = Math.min(size.width - 24, wide ? 960 : 640)
  const each = (width - gap * (columns - 1)) / columns
  const top = 88
  const tall = Math.min(260, (size.height - top - 14 - gap * (rows - 1)) / rows)
  for (const [i, species] of shown.entries()) {
    const box = {
      x: (size.width - width) / 2 + (i % columns) * (each + gap),
      y: top + Math.floor(i / columns) * (tall + gap),
      width: each,
      height: tall,
    }
    const entry = state.save.records[species]
    panel(c, box, 0.5, 16)
    const mid = box.x + each / 2
    c.save()
    c.translate(mid, box.y + (tall - 52) / 2 + 4)
    c.globalAlpha = entry ? 1 : 0.5
    drawFish(c, species, Math.min(each * 0.86, (tall - 60) * 1.7), entry ? undefined : '#7f94a3')
    c.restore()
    text(c, entry ? FISH_TEXTS[species].name : 'Noch nicht gefangen', mid, box.y + tall - 32, {
      size: 14,
      weight: 600,
      align: 'center',
      alpha: entry ? 1 : 0.6,
    })
    if (!entry) continue
    text(
      c,
      `${weightText({ species, weight: entry.weight })} · ${entry.count}×`,
      mid,
      box.y + tall - 12,
      {
        size: 13,
        align: 'center',
        alpha: 0.8,
      },
    )
  }
}
