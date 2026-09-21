export type Cell = { readonly col: number; readonly row: number }
export type PieceKind = 'rampe' | 'brett' | 'trampolin' | 'umlenker' | 'drehteller'
export type Turn = 0 | 1 | 2 | 3
export type Piece = { readonly cell: Cell; readonly kind: PieceKind; readonly turn: Turn }

export type Level = {
  readonly id: number
  readonly start: Cell
  readonly targets: readonly Cell[]
  readonly fixed: readonly Piece[]
  readonly stock: Readonly<Record<PieceKind, number>>
  readonly solution: readonly Piece[]
}

/** Das Raster ist unabhängig vom Gerät immer so groß. */
export const COLS = 8
export const ROWS = 10

export const PIECE_KINDS: readonly PieceKind[] = [
  'rampe',
  'brett',
  'trampolin',
  'umlenker',
  'drehteller',
]

const cell = (col: number, row: number): Cell => ({ col, row })
const piece = (kind: PieceKind, col: number, row: number, turn: Turn = 0): Piece => ({
  kind,
  cell: cell(col, row),
  turn,
})

/** Füllt fehlende Teilearten mit 0 auf. */
function stock(partial: Partial<Record<PieceKind, number>>): Record<PieceKind, number> {
  return {
    rampe: partial.rampe ?? 0,
    brett: partial.brett ?? 0,
    trampolin: partial.trampolin ?? 0,
    umlenker: partial.umlenker ?? 0,
    drehteller: partial.drehteller ?? 0,
  }
}

/**
 * Sechs Level, steigend. Jede `solution` ist im Test nachweislich lösbar: die Welt läuft mit ihr
 * und sammelt alle Ziele ein. Sie ist kein Spielinhalt, nur der Beweis, dass der Vorrat reicht.
 */
export const sequence: readonly Level[] = [
  {
    id: 1,
    start: cell(4, 0),
    targets: [cell(5, 5)],
    fixed: [],
    stock: stock({ rampe: 2 }),
    solution: [piece('rampe', 4, 4, 0)],
  },
  {
    id: 2,
    start: cell(4, 0),
    targets: [cell(2, 6)],
    fixed: [],
    stock: stock({ rampe: 2 }),
    solution: [piece('rampe', 4, 3, 1)],
  },
  {
    id: 3,
    start: cell(4, 0),
    targets: [cell(6, 8)],
    fixed: [],
    stock: stock({ rampe: 1, umlenker: 2 }),
    solution: [piece('rampe', 4, 3, 0), piece('umlenker', 6, 6, 0)],
  },
  {
    id: 4,
    start: cell(3, 0),
    targets: [cell(4, 4), cell(5, 6)],
    fixed: [],
    stock: stock({ rampe: 2, brett: 2 }),
    solution: [piece('rampe', 3, 3, 0)],
  },
  {
    id: 5,
    start: cell(3, 0),
    targets: [cell(3, 3), cell(4, 5), cell(5, 7)],
    fixed: [],
    stock: stock({ rampe: 2, brett: 2, trampolin: 1 }),
    solution: [piece('rampe', 3, 4, 0)],
  },
  {
    id: 6,
    start: cell(5, 0),
    targets: [cell(5, 3), cell(4, 5), cell(3, 7)],
    fixed: [piece('brett', 7, 3, 0), piece('brett', 0, 6, 0)],
    stock: stock({ rampe: 2, brett: 2, umlenker: 1, trampolin: 1 }),
    solution: [piece('rampe', 5, 4, 1)],
  },
]

/** Freies Bauen: id 0, keine Ziele, unbegrenzter Vorrat. Taucht nicht in der Folge auf. */
export const freePlay: Level = {
  id: 0,
  start: cell(4, 0),
  targets: [],
  fixed: [],
  stock: stock({
    rampe: Number.POSITIVE_INFINITY,
    brett: Number.POSITIVE_INFINITY,
    trampolin: Number.POSITIVE_INFINITY,
    umlenker: Number.POSITIVE_INFINITY,
    drehteller: Number.POSITIVE_INFINITY,
  }),
  solution: [],
}

export function levelById(id: number): Level | undefined {
  if (id === 0) return freePlay
  return sequence.find((level) => level.id === id)
}

/** Kacheln im Startbild: die sechs Level, danach das Freispiel. */
export const MENU_TILE_COUNT = sequence.length + 1

/** Level-`id` zur Kachel im Startbild: 0..5 → Level 1..6, die letzte → Freispiel (0). */
export function levelIdForTile(index: number): number | null {
  const level = sequence[index]
  if (level) return level.id
  if (index === sequence.length) return freePlay.id
  return null
}
