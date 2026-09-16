import { describe, expect, it } from 'vitest'
import {
  buttonLayout,
  CAPACITY,
  CELEBRATION_LOCK,
  COLORS_BY_ROUND,
  colorsFor,
  createGame,
  deal,
  EMPTY_TUBES,
  type FarbenState,
  type Field,
  HUD_HEIGHT,
  isComplete,
  isSolvable,
  isSolved,
  pour,
  pourAmount,
  randomTubes,
  step,
  type Tube,
  topRun,
  tubeAt,
  tubeLayout,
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

function playing(tubes: Tube[]): FarbenState {
  return {
    round: 1,
    phase: 'playing',
    phaseTime: 0,
    tubes,
    start: tubes,
    history: [],
    selected: null,
    pour: null,
    shake: null,
  }
}

function center(state: FarbenState, index: number) {
  const rect = tubeLayout(state.tubes.length, FIELD).tubes[index]
  if (!rect) throw new Error(`Glas ${index} fehlt`)
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

function tapTube(state: FarbenState, index: number): FarbenState {
  return step(state, { dt: 0.016, taps: [center(state, index)], field: FIELD }, seeded(1))
}

function tapPoint(state: FarbenState, point: { x: number; y: number }): FarbenState {
  return step(state, { dt: 0.016, taps: [point], field: FIELD }, seeded(1))
}

describe('colorsFor', () => {
  it('steigert die Farben je Runde und bleibt bei der letzten Stufe', () => {
    expect([1, 2, 3, 4, 5, 6, 30].map(colorsFor)).toEqual([3, 4, 5, 6, 7, 7, 7])
    expect(COLORS_BY_ROUND.at(-1)).toBe(7)
  })
})

describe('Gläser', () => {
  it('zählt die oberste gleichfarbige Schicht', () => {
    expect(topRun([0, 1, 1])).toBe(2)
    expect(topRun([])).toBe(0)
  })

  it('ist fertig, wenn es voll und einfarbig ist', () => {
    expect(isComplete([2, 2, 2, 2])).toBe(true)
    expect(isComplete([2, 2, 2])).toBe(false)
    expect(isComplete([2, 2, 1, 2])).toBe(false)
    expect(isSolved([[1, 1, 1, 1], [], [0, 0, 0, 0]])).toBe(true)
    expect(isSolved([[1, 1, 1], [1]])).toBe(false)
  })
})

describe('pour', () => {
  it('gießt die ganze oberste Schicht in ein leeres Glas', () => {
    const tubes = [[0, 1, 1], []]
    expect(pourAmount(tubes, 0, 1)).toBe(2)
    expect(pour(tubes, 0, 1)).toEqual([[0], [1, 1]])
  })

  it('gießt nur so viel, wie ins Ziel passt', () => {
    const tubes = [
      [1, 1, 1],
      [0, 1, 1],
    ]
    expect(pourAmount(tubes, 0, 1)).toBe(1)
    expect(pour(tubes, 0, 1)).toEqual([
      [1, 1],
      [0, 1, 1, 1],
    ])
  })

  it('gießt nicht auf eine andere Farbe, nicht aus einem leeren Glas und nicht in sich selbst', () => {
    expect(pourAmount([[0], [1]], 0, 1)).toBe(0)
    expect(pourAmount([[], [1]], 0, 1)).toBe(0)
    expect(pourAmount([[1], []], 0, 0)).toBe(0)
    expect(pour([[0], [1]], 0, 1)).toEqual([[0], [1]])
  })
})

describe('isSolvable', () => {
  it('erkennt eine lösbare Verteilung', () => {
    expect(isSolvable([[0, 1, 0, 1], [1, 0, 1, 0], [], []])).toBe(true)
  })

  it('erkennt eine Verteilung ohne jeden Zug als unlösbar', () => {
    expect(
      isSolvable([
        [0, 1, 0, 1],
        [1, 0, 1, 0],
      ]),
    ).toBe(false)
  })
})

describe('deal', () => {
  it('verteilt jede Farbe genau viermal auf volle Gläser plus leere', () => {
    const tubes = randomTubes(5, seeded(9))
    expect(tubes).toHaveLength(5 + EMPTY_TUBES)
    expect(tubes.slice(0, 5).every((tube) => tube.length === CAPACITY)).toBe(true)
    for (let color = 0; color < 5; color += 1) {
      expect(tubes.flat().filter((unit) => unit === color)).toHaveLength(CAPACITY)
    }
  })

  it('liefert für jede Stufe lösbare Runden ohne fertiges Glas', () => {
    for (const colors of COLORS_BY_ROUND) {
      for (let seed = 1; seed <= 5; seed += 1) {
        const tubes = deal(colors, seeded(seed * 31 + colors))
        expect(tubes.some(isComplete)).toBe(false)
        expect(isSolvable(tubes)).toBe(true)
      }
    }
  })
})

describe('tubeLayout', () => {
  it('stellt hochkant bis fünf Gläser in eine Reihe, darüber in zwei', () => {
    const rows = (count: number) =>
      new Set(tubeLayout(count, FIELD).tubes.map((rect) => Math.round(rect.y))).size
    expect(rows(5)).toBe(1)
    expect(rows(9)).toBe(2)
  })

  it('stellt quer neun Gläser in eine Reihe', () => {
    const layout = tubeLayout(9, { width: 900, height: 400 })
    expect(new Set(layout.tubes.map((rect) => Math.round(rect.y))).size).toBe(1)
  })

  it('lässt über jedem Glas Platz zum Anheben und bleibt im Feld', () => {
    for (const rect of tubeLayout(9, FIELD).tubes) {
      expect(rect.y - rect.width * 0.45).toBeGreaterThanOrEqual(HUD_HEIGHT)
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.x + rect.width).toBeLessThanOrEqual(FIELD.width)
      expect(rect.y + rect.height).toBeLessThanOrEqual(FIELD.height)
    }
  })

  it('trifft ein Glas auch neben seinem Rand', () => {
    const layout = tubeLayout(5, FIELD)
    const rect = layout.tubes[2]
    if (!rect) throw new Error('Glas 2 fehlt')
    expect(tubeAt(layout, { x: rect.x - 5, y: rect.y - 10 })).toBe(2)
    expect(tubeAt(layout, { x: 200, y: 10 })).toBeNull()
  })
})

describe('step', () => {
  it('hebt ein Glas an und setzt es beim zweiten Tipp wieder ab', () => {
    const game = tapTube(playing([[0, 1], [1], []]), 0)
    expect(game.selected).toBe(0)
    expect(tapTube(game, 0).selected).toBeNull()
  })

  it('gießt beim Tipp aufs Ziel und merkt sich den Zug', () => {
    const game = tapTube(tapTube(playing([[0, 1], [1], []]), 0), 1)
    expect(game.tubes).toEqual([[0], [1, 1], []])
    expect(game.selected).toBeNull()
    expect(game.history).toEqual([[[0, 1], [1], []]])
    expect(game.pour).toMatchObject({ from: 0, to: 1, color: 1, amount: 1 })
  })

  it('wechselt die Auswahl, wenn die Farbe nicht passt', () => {
    const game = tapTube(tapTube(playing([[0, 1], [0], []]), 0), 1)
    expect(game.tubes).toEqual([[0, 1], [0], []])
    expect(game.selected).toBe(1)
  })

  it('schüttelt ein leeres oder fertiges Glas, statt es anzuheben', () => {
    const game = tapTube(playing([[0, 1], [1, 1, 1, 1], []]), 2)
    expect(game.selected).toBeNull()
    expect(game.shake).toEqual({ tube: 2, age: 0 })
  })

  it('schüttelt ein volles Ziel und setzt die Auswahl ab', () => {
    const game = tapTube(tapTube(playing([[0, 1], [1, 1, 1, 1], []]), 0), 1)
    expect(game.selected).toBeNull()
    expect(game.shake).toEqual({ tube: 1, age: 0 })
  })

  it('nimmt Züge zurück und stellt die Runde neu auf', () => {
    const start = playing([[0, 1, 0, 1], [1, 0, 1, 0], [], []])
    const buttons = buttonLayout(FIELD)
    const twice = tapTube(tapTube(tapTube(tapTube(start, 0), 2), 1), 3)
    expect(twice.history).toHaveLength(2)

    const undone = tapPoint(twice, buttons.undo)
    expect(undone.tubes).toEqual(twice.history[1])
    expect(undone.history).toHaveLength(1)

    const restarted = tapPoint(twice, buttons.restart)
    expect(restarted.tubes).toEqual(start.tubes)
    expect(restarted.history).toEqual([])
  })

  it('feiert nach dem letzten Zug und startet nach der Sperrzeit die nächste Runde', () => {
    const almost = playing([[0, 0, 0], [1, 1, 1, 1], [0]])
    const solved = tapTube(tapTube(almost, 2), 0)
    expect(solved.phase).toBe('celebrating')

    expect(tapTube(solved, 0).phase).toBe('celebrating')

    const waited = step(solved, { dt: CELEBRATION_LOCK, taps: [], field: FIELD }, seeded(1))
    const next = tapPoint(waited, { x: 200, y: 400 })
    expect(next.phase).toBe('playing')
    expect(next.round).toBe(2)
    expect(next.tubes).toHaveLength(colorsFor(2) + EMPTY_TUBES)
  })

  it('beginnt mit Runde 1 und drei Farben', () => {
    const game = createGame(seeded(4))
    expect(game.round).toBe(1)
    expect(game.tubes).toHaveLength(3 + EMPTY_TUBES)
  })
})
