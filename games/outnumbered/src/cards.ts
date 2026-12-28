import type { Rng } from './field'

export const CARD_IDS = [
  'schnellfeuer',
  'granaten',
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

/** Was eine Karte pro Stück bringt. Gleiche Karten addieren sich, verschiedene multiplizieren sich. */
export const fireRate = (deck: Deck): number => 1 + 0.3 * deck.schnellfeuer
export const ramForce = (deck: Deck): number => 1 + deck.rammbock
export const plateBonus = (deck: Deck): number => 1 + deck.werbung
export const lossRate = (deck: Deck): number => 0.6 ** deck.sanitaeter
export const wirePace = (deck: Deck): number => 0.85 ** deck.stacheldraht
/** Rekruten, die vor jeder Welle von selbst dazukommen, gemessen in Fassfüllungen. */
export const supply = (deck: Deck): number => 0.3 * deck.verstaerkung
/** Schaden einer Granate in Sekunden Dauerfeuer des ganzen Trupps. */
export const grenadeForce = (deck: Deck): number => 0.05 * deck.granaten

/** Höchstens so oft je Lauf. Ohne Grenze stünde die Horde irgendwann im Draht still. */
const LIMITS: Partial<Deck> = { stacheldraht: 3, sanitaeter: 4, fassbinder: 4 }

export type CardText = {
  title: string
  effect: string
  joke: string
  /** Gesamtwirkung bei diesem Kartenstand, für „vorher → nachher“. */
  total: (deck: Deck) => string
}

const times = (value: number): string =>
  `×${value.toLocaleString('de-AT', { maximumFractionDigits: 2 })}`

export const CARD_TEXTS: Record<CardId, CardText> = {
  schnellfeuer: {
    title: 'Schnellfeuer',
    effect: 'Feuerrate',
    joke: 'Munition zahlt die nächste Generation.',
    total: (deck) => times(fireRate(deck)),
  },
  granaten: {
    title: 'Granaten',
    effect: 'Alle 4 s in die erste Reihe, Wucht',
    joke: 'Mitarbeitergespräch auf Distanz.',
    total: (deck) => String(deck.granaten),
  },
  werbung: {
    title: 'Werbetrommel',
    effect: 'Rekruten je Tafel',
    joke: '„Flache Hierarchien, tolles Team.“',
    total: (deck) => times(plateBonus(deck)),
  },
  rammbock: {
    title: 'Rammbock',
    effect: 'Schaden an Toren und Riesen',
    joke: 'Ziehen stand dran. Egal.',
    total: (deck) => times(ramForce(deck)),
  },
  verstaerkung: {
    title: 'Verstärkung',
    effect: 'Gratis-Fässer je Welle',
    joke: 'Lauter Praktikanten.',
    total: (deck) => supply(deck).toLocaleString('de-AT'),
  },
  sanitaeter: {
    title: 'Sanitäter',
    effect: 'Verluste',
    joke: 'Ibuprofen hilft gegen alles.',
    total: (deck) => times(lossRate(deck)),
  },
  stacheldraht: {
    title: 'Stacheldraht',
    effect: 'Gegnertempo in Schussweite',
    joke: 'Vom Baumarkt, war im Angebot.',
    total: (deck) => times(wirePace(deck)),
  },
  fassbinder: {
    title: 'Fassbinder',
    effect: 'Fässer hinter jedem Tor',
    joke: 'Wie passen 33 Leute da rein? Frag nicht.',
    total: (deck) => String(barrelCount(deck)),
  },
}

export const barrelCount = (deck: Deck): number => 3 + 2 * deck.fassbinder

export function emptyDeck(): Deck {
  return {
    schnellfeuer: 0,
    granaten: 0,
    werbung: 0,
    rammbock: 0,
    verstaerkung: 0,
    sanitaeter: 0,
    stacheldraht: 0,
    fassbinder: 0,
  }
}

/** Drei verschiedene Karten, ohne ausgereizte. */
export function drawCards(rng: Rng, deck: Deck): CardId[] {
  const pool = CARD_IDS.filter((id) => deck[id] < (LIMITS[id] ?? Number.POSITIVE_INFINITY))
  const hand: CardId[] = []
  while (hand.length < 3) {
    const at = Math.min(pool.length - 1, Math.floor(rng() * pool.length))
    hand.push(...pool.splice(at, 1))
  }
  return hand
}
