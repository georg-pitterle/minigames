import { CARD_TEXTS } from './cards'
import { label } from './draw'
import { number } from './format'
import { cardRects } from './layout'
import { type GameState, LOCK } from './logic'
import type { Size } from './projection'
import { LAST_WAVE } from './waves'

type Context = CanvasRenderingContext2D

const FONT = 'system-ui, sans-serif'
const DARK = '#16130f'

/** Bricht Text an Leerzeichen um und verkleinert nie; die Zeilen stehen mittig um `x`. */
function lines(
  c: Context,
  text: string,
  x: number,
  y: number,
  width: number,
  size: number,
): number {
  c.font = `500 ${size}px ${FONT}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  let line = ''
  let at = y
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`
    if (line !== '' && c.measureText(longer).width > width) {
      c.fillText(line, x, at)
      at += size * 1.4
      line = word
    } else line = longer
  }
  c.fillText(line, x, at)
  return at + size * 1.4
}

function veil(c: Context, size: Size, alpha: number): void {
  c.fillStyle = `rgba(14, 10, 8, ${alpha})`
  c.fillRect(0, 0, size.width, size.height)
}

export function drawStatus(c: Context, state: GameState, best: number, size: Size): void {
  const wave = state.wave <= LAST_WAVE ? `${state.wave}/${LAST_WAVE}` : `${state.wave} ∞`
  c.fillStyle = 'rgba(14, 10, 8, 0.62)'
  c.beginPath()
  c.roundRect(size.width / 2 - 165, 10, 330, 44, 14)
  c.fill()
  c.textBaseline = 'middle'
  c.fillStyle = '#ffffff'
  c.font = `800 17px ${FONT}`
  c.textAlign = 'left'
  c.fillText(`Welle ${wave}`, size.width / 2 - 150, 32)
  c.textAlign = 'right'
  c.fillText(`${number(state.kills)} erledigt`, size.width / 2 + 150, 25)
  c.fillStyle = 'rgba(255, 255, 255, 0.65)'
  c.font = `500 11px ${FONT}`
  c.fillText(`Rekord ${number(Math.max(best, state.kills))}`, size.width / 2 + 150, 42)
}

export function drawStart(c: Context, size: Size): void {
  veil(c, size, 0.6)
  const x = size.width / 2
  // Flache Fenster bekommen kleinere Schrift, sonst fällt der Start-Hinweis unten hinaus.
  const flat = size.height < 520
  const width = Math.min(flat ? 620 : 400, size.width - 48)
  const px = flat ? 14 : 16
  const gap = flat ? 4 : 14
  let y = size.height * (flat ? 0.16 : 0.24)
  label(c, 'Übermacht', x, y, Math.min(flat ? 44 : 60, size.width * 0.14), '#ffffff', DARK)
  c.fillStyle = '#ffcf8a'
  y = lines(
    c,
    'Das Spiel aus der Werbung. Nur dass es existiert.',
    x,
    y + (flat ? 42 : 56),
    width,
    px,
  )
  c.fillStyle = '#ffffff'
  for (const text of [
    'Ziehen oder tippen: Der Trupp folgt. Geschossen wird von selbst.',
    'Links: Rekruten. Rote Tafeln freischießen oder ausweichen.',
    'Rechts: Tor zerlegen, Fässer kassieren.',
    'Mitte: die Flut aufhalten. Wer seitlich durchbricht, kostet doppelt.',
  ]) {
    y = lines(c, text, x, y + gap, width, px)
  }
  label(c, 'Antippen zum Starten', x, y + (flat ? 24 : 44), 24, '#9fd6ff', DARK)
}

export function drawCards(c: Context, state: GameState, focus: number, size: Size): void {
  veil(c, size, 0.66)
  const ready = Math.min(1, state.phaseTime / LOCK)
  const rects = cardRects(size, state.hand.length)
  const top = rects[0]?.y ?? 0
  const x = size.width / 2
  label(c, `Welle ${state.wave} überlebt`, x, top - 54, 28, '#ffffff', DARK)
  c.fillStyle = '#ffcf8a'
  lines(c, 'Such dir was aus. Umtausch ausgeschlossen.', x, top - 22, size.width - 40, 14)
  c.globalAlpha = 0.35 + 0.65 * ready
  rects.forEach((rect, i) => {
    const id = state.hand[i]
    if (!id) return
    const { title, effect, joke, total } = CARD_TEXTS[id]
    const next = { ...state.deck, [id]: state.deck[id] + 1 }
    const change = `${effect}: ${total(state.deck)} → ${total(next)}`
    const middle = rect.x + rect.width / 2
    const fill = c.createLinearGradient(0, rect.y, 0, rect.y + rect.height)
    fill.addColorStop(0, '#2f6fb8')
    fill.addColorStop(1, '#173a68')
    c.beginPath()
    c.roundRect(rect.x, rect.y, rect.width, rect.height, 16)
    c.fillStyle = fill
    c.fill()
    c.lineWidth = i === focus ? 4 : 1.5
    c.strokeStyle = i === focus ? '#ffcf5a' : 'rgba(190, 225, 255, 0.6)'
    c.stroke()
    const owned = state.deck[id] > 0 ? ` ×${state.deck[id] + 1}` : ''
    label(c, `${title}${owned}`, middle, rect.y + rect.height * 0.24, 21)
    c.fillStyle = '#ffffff'
    const after = lines(c, change, middle, rect.y + rect.height * 0.52, rect.width - 24, 16)
    c.fillStyle = 'rgba(210, 232, 255, 0.75)'
    lines(c, joke, middle, Math.max(after, rect.y + rect.height * 0.78), rect.width - 24, 13)
  })
  c.globalAlpha = 1
}

export function drawPause(c: Context, size: Size): void {
  veil(c, size, 0.6)
  const { width, height } = size
  label(c, 'Pause', width / 2, height * 0.4, 48, '#ffffff', DARK)
  c.fillStyle = '#ffffff'
  lines(
    c,
    'Tippen zum Weiterspielen. Nochmal aufs Haus: zurück zur Auswahl.',
    width / 2,
    height * 0.4 + 54,
    Math.min(360, width - 48),
    16,
  )
}

function epitaph(wave: number): string {
  if (wave <= 1) return 'Die Werbung hätte dich genau so gezeigt.'
  if (wave <= 3) return 'Solide. Für ein Tutorial.'
  if (wave <= 6) return 'Sie waren mehr. Das stand aber auch im Titel.'
  if (wave <= LAST_WAVE) return 'So knapp. Erzähl das deinen Praktikanten.'
  return 'Unendlich war dann doch zu lang.'
}

export function drawEnd(c: Context, state: GameState, best: number, size: Size): void {
  const won = state.phase === 'sieg'
  veil(c, size, 0.66 * Math.min(1, state.phaseTime / 0.4))
  const x = size.width / 2
  let y = size.height * (size.height < 520 ? 0.14 : 0.28)
  label(c, won ? 'Sieg!' : 'Überrannt', x, y, 48, won ? '#ffdf7a' : '#ff8d7c', DARK)
  const width = Math.min(380, size.width - 48)
  c.fillStyle = '#ffcf8a'
  const text = won ? 'Zehn Wellen. Kein einziger In-App-Kauf.' : epitaph(state.wave)
  y = lines(c, text, x, y + 46, width, 16)
  c.fillStyle = '#ffffff'
  const record = state.kills >= best ? 'Neuer Rekord!' : `Rekord: ${number(best)}`
  for (const row of [
    `Welle ${state.wave}`,
    `${number(state.kills)} erledigt`,
    `Größter Trupp: ${number(state.peak)}`,
    record,
  ]) {
    y = lines(c, row, x, y + (size.height < 520 ? 0 : 10), width, 19)
  }
  if (state.phaseTime < LOCK) return
  label(c, won ? 'Tippen: endlos weiter' : 'Tippen: nochmal', x, y + 40, 24, '#9fd6ff', DARK)
}
