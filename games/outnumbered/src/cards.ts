import type { Rng } from './field'

export const CARD_IDS = [
  'schnellfeuer',
  'werbung',
  'rammbock',
  'verstaerkung',
  'sanitaeter',
  'stacheldraht',
  'fassbinder',
] as const
export type CardId = (typeof CARD_IDS)[number]

/** Wie oft jede Karte in diesem Lauf gezogen wurde. */
export type Deck = Record<CardId, number>

export type CardText = { title: string; effect: string; joke: string }

export const CARD_TEXTS: Record<CardId, CardText> = {
  schnellfeuer: {
    title: 'Schnellfeuer',
    effect: '+25 % Feuerrate',
    joke: 'Munition zahlt die nächste Generation.',
  },
  werbung: {
    title: 'Werbetrommel',
    effect: 'Jede Tafel bringt +1 mehr',
    joke: '„Flache Hierarchien, tolles Team.“',
  },
  rammbock: {
    title: 'Rammbock',
    effect: '+60 % Schaden an Toren',
    joke: 'Ziehen stand dran. Egal.',
  },
  verstaerkung: {
    title: 'Verstärkung',
    effect: 'Sofort +35 % Soldaten',
    joke: 'Lauter Praktikanten.',
  },
  sanitaeter: {
    title: 'Sanitäter',
    effect: '−20 % Verluste',
    joke: 'Ibuprofen hilft gegen alles.',
  },
  stacheldraht: {
    title: 'Stacheldraht',
    effect: 'Gegner vor dem Tor 20 % langsamer',
    joke: 'Vom Baumarkt, war im Angebot.',
  },
  fassbinder: {
    title: 'Fassbinder',
    effect: '+1 Fass hinter jedem Tor',
    joke: 'Wie passen 33 Leute da rein? Frag nicht.',
  },
}

export function emptyDeck(): Deck {
  return {
    schnellfeuer: 0,
    werbung: 0,
    rammbock: 0,
    verstaerkung: 0,
    sanitaeter: 0,
    stacheldraht: 0,
    fassbinder: 0,
  }
}

/** Drei verschiedene Karten. */
export function drawCards(rng: Rng): CardId[] {
  const pool: CardId[] = [...CARD_IDS]
  const hand: CardId[] = []
  while (hand.length < 3) {
    const at = Math.min(pool.length - 1, Math.floor(rng() * pool.length))
    hand.push(...pool.splice(at, 1))
  }
  return hand
}
