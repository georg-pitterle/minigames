import { baerArt } from './draw-baer'
import { eislochArt } from './draw-eisloch'
import { geysirArt } from './draw-geysir'
import { pill } from './draw-hud'
import { kanalArt } from './draw-kanal'
import { kirtagArt } from './draw-kirtag'
import type { View } from './draw-tools'
import type { Size } from './layout'
import { NEWS_SECONDS } from './round'
import type { RoundId, RoundPlay } from './rounds'
import { NEWS } from './texts'

/** Bühne samt allem, was sich auch ohne Spieler bewegt. */
export function drawRoundIdle(view: View, id: RoundId): void {
  const art = {
    eisloch: eislochArt,
    kanal: kanalArt,
    kirtag: kirtagArt,
    baer: baerArt,
    geysir: geysirArt,
  }
  art[id].idle(view)
}

export function drawRound(view: View, round: RoundPlay): void {
  drawRoundIdle({ ...view, playing: true }, round.id)
  switch (round.id) {
    case 'eisloch':
      eislochArt.scene(view, round.state)
      break
    case 'kanal':
      kanalArt.scene(view, round.state)
      break
    case 'kirtag':
      kirtagArt.scene(view, round.state)
      break
    case 'baer':
      baerArt.scene(view, round.state)
      break
    case 'geysir':
      geysirArt.scene(view, round.state)
      break
  }
}

export function drawRoundHud(view: View, round: RoundPlay, size: Size): void {
  switch (round.id) {
    case 'eisloch':
      eislochArt.hud(view, round.state, size)
      break
    case 'kanal':
      kanalArt.hud(view, round.state, size)
      break
    case 'kirtag':
      kirtagArt.hud(view, round.state, size)
      break
    case 'baer':
      baerArt.hud(view, round.state, size)
      break
    case 'geysir':
      geysirArt.hud(view, round.state, size)
      break
  }
  const { news } = round.state
  if (!news) return
  const { c } = view
  c.save()
  c.globalAlpha = Math.max(0, Math.min(1, news.time * 6, (NEWS_SECONDS - news.time) * 3))
  // Über dem Knopf am unteren Rand.
  pill(c, NEWS[news.key], size.height - 112, size, '#ffdca0')
  c.restore()
}
