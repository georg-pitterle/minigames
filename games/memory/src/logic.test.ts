import { describe, expect, it } from 'vitest'
import {
  type Card,
  CELEBRATION_LOCK,
  cardAt,
  cardLayout,
  createGame,
  deal,
  type Field,
  HUD_HEIGHT,
  type MemoryState,
  MISMATCH_SECONDS,
  pairsFor,
  pickPictures,
  SHAPE_COUNT,
  samePicture,
  shuffle,
  step,
} from './logic'

const FIELD: Field = { width: 400, height: 800 }

/** Reproduzierbarer Zufall: ein einfacher linearer Kongruenzgenerator. */
function seeded(seed: number): () => number {
  let value = seed
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296
    return value / 4294967296
  }
}

function tapOn(state: MemoryState, index: number) {
  const rect = cardLayout(state.cards.length, FIELD).cards[index]
  if (!rect) throw new Error(`Karte ${index} fehlt`)
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

function tap(state: MemoryState, index: number, faceCount = 6): MemoryState {
  return step(state, { dt: 0.016, taps: [tapOn(state, index)], field: FIELD, faceCount }, seeded(1))
}

function wait(state: MemoryState, seconds: number): MemoryState {
  return step(state, { dt: seconds, taps: [], field: FIELD, faceCount: 6 }, seeded(1))
}

/** Index der zweiten Karte mit demselben Bild wie `index`. */
function partnerOf(cards: readonly Card[], index: number): number {
  const card = cards[index] as Card
  return cards.findIndex((other, i) => i !== index && samePicture(other.picture, card.picture))
}

function strangerOf(cards: readonly Card[], index: number): number {
  const card = cards[index] as Card
  return cards.findIndex((other) => !samePicture(other.picture, card.picture))
}

describe('pairsFor', () => {
  it('steigert die Paare je Runde und bleibt bei zehn', () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(pairsFor)).toEqual([3, 4, 6, 8, 10, 10, 10])
  })
})

describe('shuffle', () => {
  it('behält alle Elemente und verändert das Original nicht', () => {
    const items = [1, 2, 3, 4, 5, 6]
    const shuffled = shuffle(items, seeded(7))
    expect([...shuffled].sort()).toEqual(items)
    expect(items).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('bleibt heil, wenn der Zufall 1 liefert', () => {
    expect([...shuffle([1, 2, 3], () => 0.9999999999)].sort()).toEqual([1, 2, 3])
  })
})

describe('pickPictures', () => {
  it('nimmt nur Gesichter, wenn genug da sind', () => {
    const pictures = pickPictures(4, 6, seeded(3))
    expect(pictures).toHaveLength(4)
    expect(pictures.every((picture) => picture.kind === 'face')).toBe(true)
    expect(new Set(pictures.map((picture) => picture.index)).size).toBe(4)
  })

  it('füllt fehlende Gesichter mit verschiedenen Formen auf', () => {
    const pictures = pickPictures(10, 6, seeded(3))
    expect(pictures.filter((picture) => picture.kind === 'face')).toHaveLength(6)
    const shapes = pictures.filter((picture) => picture.kind === 'shape')
    expect(new Set(shapes.map((picture) => picture.index)).size).toBe(4)
  })

  it('kommt ohne Fotos mit Formen allein aus', () => {
    const pictures = pickPictures(SHAPE_COUNT, 0, seeded(3))
    expect(pictures.every((picture) => picture.kind === 'shape')).toBe(true)
    expect(new Set(pictures.map((picture) => picture.index)).size).toBe(SHAPE_COUNT)
  })
})

describe('deal', () => {
  it('legt jedes Bild genau zweimal verdeckt hin', () => {
    const cards = deal(6, 6, seeded(11))
    expect(cards).toHaveLength(12)
    expect(cards.every((card) => !card.up && card.found === null)).toBe(true)
    for (const card of cards) {
      expect(cards.filter((other) => samePicture(other.picture, card.picture))).toHaveLength(2)
    }
  })
})

describe('cardLayout', () => {
  it('stellt hochkant mehr Zeilen als Spalten', () => {
    const layout = cardLayout(12, FIELD)
    const columns = new Set(layout.cards.map((rect) => Math.round(rect.x))).size
    expect(columns).toBe(3)
  })

  it('stellt quer mehr Spalten als Zeilen', () => {
    const layout = cardLayout(12, { width: 800, height: 400 })
    const columns = new Set(layout.cards.map((rect) => Math.round(rect.x))).size
    expect(columns).toBe(6)
  })

  it('bleibt unter der Kopfzeile und im Feld', () => {
    for (const rect of cardLayout(20, FIELD).cards) {
      expect(rect.y).toBeGreaterThanOrEqual(HUD_HEIGHT)
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.x + rect.width).toBeLessThanOrEqual(FIELD.width)
      expect(rect.y + rect.height).toBeLessThanOrEqual(FIELD.height)
    }
  })

  it('liefert ohne Platz keine Karten', () => {
    expect(cardLayout(6, { width: 0, height: 0 })).toEqual({ cards: [], size: 0 })
  })
})

describe('cardAt', () => {
  it('findet die Karte unter dem Tipp und nichts in der Lücke', () => {
    const layout = cardLayout(6, FIELD)
    const rect = layout.cards[4]
    if (!rect) throw new Error('Karte 4 fehlt')
    expect(cardAt(layout, { x: rect.x + 1, y: rect.y + 1 })).toBe(4)
    expect(cardAt(layout, { x: 1, y: 1 })).toBeNull()
  })
})

describe('step', () => {
  it('deckt eine getippte Karte auf', () => {
    const game = tap(createGame(6, seeded(5)), 0)
    expect(game.cards[0]?.up).toBe(true)
    expect(game.open).toEqual([0])
  })

  it('lässt ein gefundenes Paar offen liegen', () => {
    const start = createGame(6, seeded(5))
    const partner = partnerOf(start.cards, 0)
    const game = tap(tap(start, 0), partner)
    expect(game.cards[0]?.found).not.toBeNull()
    expect(game.cards[partner]?.found).not.toBeNull()
    expect(game.open).toEqual([])
    expect(game.tries).toBe(1)
  })

  it('dreht ein falsches Paar nach der Wartezeit wieder um', () => {
    const start = createGame(6, seeded(5))
    const stranger = strangerOf(start.cards, 0)
    const wrong = tap(tap(start, 0), stranger)
    expect(wrong.hideIn).toBe(MISMATCH_SECONDS)
    expect(wrong.tries).toBe(1)

    const covered = wait(wrong, MISMATCH_SECONDS)
    expect(covered.cards[0]?.up).toBe(false)
    expect(covered.cards[stranger]?.up).toBe(false)
    expect(covered.open).toEqual([])
    expect(covered.hideIn).toBeNull()
  })

  it('deckt ein falsches Paar sofort zu, wenn eine dritte Karte getippt wird', () => {
    const start = createGame(6, seeded(5))
    const stranger = strangerOf(start.cards, 0)
    const third = start.cards.findIndex((_, i) => i !== 0 && i !== stranger)
    const game = tap(tap(tap(start, 0), stranger), third)
    expect(game.cards[0]?.up).toBe(false)
    expect(game.cards[stranger]?.up).toBe(false)
    expect(game.cards[third]?.up).toBe(true)
    expect(game.open).toEqual([third])
    expect(game.hideIn).toBeNull()
  })

  it('deckt ein falsches Paar nur zu, wenn eine seiner Karten getippt wird', () => {
    const start = createGame(6, seeded(5))
    const stranger = strangerOf(start.cards, 0)
    const game = tap(tap(tap(start, 0), stranger), 0)
    expect(game.cards[0]?.up).toBe(false)
    expect(game.open).toEqual([])
  })

  it('ignoriert eine offene Karte und gefundene Paare', () => {
    const start = createGame(6, seeded(5))
    const once = tap(start, 0)
    expect(tap(once, 0)).toMatchObject({ open: [0], tries: 0 })

    const partner = partnerOf(start.cards, 0)
    const found = tap(once, partner)
    expect(tap(found, 0)).toMatchObject({ open: [], tries: 1 })
  })

  it('feiert, wenn alle Paare gefunden sind, und startet nach der Sperrzeit die nächste Runde', () => {
    let game = createGame(6, seeded(5))
    for (let i = 0; i < game.cards.length; i += 1) {
      if (game.cards[i]?.found !== null) continue
      game = tap(tap(game, i), partnerOf(game.cards, i))
    }
    expect(game.phase).toBe('celebrating')
    expect(game.tries).toBe(3)

    const tooEarly = tap(game, 0)
    expect(tooEarly.phase).toBe('celebrating')

    const next = tap(wait(game, CELEBRATION_LOCK), 0)
    expect(next.phase).toBe('playing')
    expect(next.round).toBe(2)
    expect(next.cards).toHaveLength(8)
    expect(next.tries).toBe(0)
  })
})
