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

/** Der Vorrat eines Levels: genau die Teile seiner `solution`. Gelöst ist erst, wenn alle liegen. */
function stockOf(solution: readonly Piece[]): Record<PieceKind, number> {
  const counts: Partial<Record<PieceKind, number>> = {}
  for (const p of solution) counts[p.kind] = (counts[p.kind] ?? 0) + 1
  return stock(counts)
}

/**
 * Sechzehn Level, steigend. Der Vorrat ist genau die `solution`. Jede `solution` ist im Test
 * nachweislich lösbar: die Welt läuft mit ihr, sammelt alle Ziele ein und berührt jedes Teil.
 * Ab Level 7 ist zudem jedes Teil nötig; ohne eines davon fällt mindestens ein Ziel nicht.
 */
export const sequence: readonly Level[] = (
  [
    {
      id: 1,
      start: cell(4, 0),
      targets: [cell(5, 5)],
      fixed: [],
      solution: [piece('rampe', 4, 4, 0)],
    },
    {
      id: 2,
      start: cell(4, 0),
      targets: [cell(2, 6)],
      fixed: [],
      solution: [piece('rampe', 4, 3, 1)],
    },
    {
      id: 3,
      start: cell(4, 0),
      targets: [cell(6, 8)],
      fixed: [],
      solution: [piece('rampe', 4, 3, 0), piece('umlenker', 6, 6, 0)],
    },
    {
      id: 4,
      start: cell(3, 0),
      targets: [cell(4, 4), cell(5, 6)],
      fixed: [],
      solution: [piece('rampe', 3, 3, 0)],
    },
    {
      id: 5,
      start: cell(3, 0),
      targets: [cell(3, 3), cell(4, 5), cell(5, 7)],
      fixed: [],
      solution: [piece('rampe', 3, 4, 0)],
    },
    {
      id: 6,
      start: cell(5, 0),
      targets: [cell(5, 3), cell(4, 5), cell(3, 7)],
      fixed: [piece('brett', 7, 3, 0), piece('brett', 0, 6, 0)],
      solution: [piece('rampe', 5, 4, 1)],
    },
    {
      id: 7,
      start: cell(4, 0),
      targets: [cell(2, 5), cell(1, 6)],
      fixed: [],
      solution: [piece('rampe', 4, 1, 1), piece('brett', 2, 6, 0)],
    },
    {
      id: 8,
      start: cell(2, 0),
      targets: [cell(5, 2), cell(7, 8)],
      fixed: [],
      solution: [piece('rampe', 2, 1, 0), piece('trampolin', 3, 3, 2)],
    },
    {
      id: 9,
      start: cell(1, 0),
      targets: [cell(2, 2), cell(1, 7)],
      fixed: [piece('rampe', 1, 8, 0)],
      solution: [piece('umlenker', 1, 1, 3), piece('rampe', 3, 5, 1)],
    },
    {
      id: 10,
      start: cell(6, 0),
      targets: [cell(5, 3), cell(4, 6)],
      fixed: [],
      solution: [piece('drehteller', 6, 1, 3), piece('rampe', 5, 6, 2)],
    },
    {
      id: 11,
      start: cell(2, 0),
      targets: [cell(4, 3), cell(7, 6), cell(7, 8)],
      fixed: [piece('rampe', 3, 1, 0)],
      solution: [piece('rampe', 2, 1, 0), piece('rampe', 3, 3, 3), piece('rampe', 5, 4, 0)],
    },
    {
      id: 12,
      start: cell(5, 0),
      targets: [cell(5, 2), cell(7, 6), cell(4, 8)],
      fixed: [piece('trampolin', 7, 7, 2)],
      solution: [piece('rampe', 5, 3, 0), piece('rampe', 7, 4, 0), piece('trampolin', 5, 7, 2)],
    },
    {
      id: 13,
      start: cell(5, 0),
      targets: [cell(7, 5), cell(6, 6), cell(5, 7)],
      fixed: [piece('umlenker', 6, 2, 0), piece('umlenker', 7, 6, 1)],
      solution: [
        piece('drehteller', 5, 2, 2),
        piece('umlenker', 6, 5, 3),
        piece('umlenker', 6, 7, 1),
      ],
    },
    {
      id: 14,
      start: cell(5, 0),
      targets: [cell(4, 4), cell(5, 6), cell(6, 8)],
      fixed: [piece('trampolin', 5, 7, 1)],
      solution: [
        piece('umlenker', 5, 1, 3),
        piece('trampolin', 6, 1, 1),
        piece('umlenker', 6, 2, 1),
        piece('rampe', 4, 5, 0),
      ],
    },
    {
      id: 15,
      start: cell(5, 0),
      targets: [cell(4, 4), cell(4, 5), cell(2, 7), cell(2, 8)],
      fixed: [piece('brett', 5, 3, 2), piece('trampolin', 4, 7, 0)],
      solution: [
        piece('drehteller', 5, 2, 0),
        piece('trampolin', 6, 2, 2),
        piece('umlenker', 6, 3, 3),
        piece('brett', 5, 4, 0),
      ],
    },
    {
      id: 16,
      start: cell(6, 0),
      targets: [cell(6, 2), cell(4, 4), cell(2, 6), cell(1, 6)],
      fixed: [piece('rampe', 4, 3, 3), piece('rampe', 1, 8, 0)],
      solution: [
        piece('umlenker', 6, 3, 1),
        piece('drehteller', 5, 3, 1),
        piece('drehteller', 4, 5, 3),
        piece('drehteller', 3, 5, 1),
        piece('trampolin', 2, 7, 0),
      ],
    },
  ] satisfies Omit<Level, 'stock'>[]
).map((level) => ({ ...level, stock: stockOf(level.solution) }))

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

/** Schlüssel einer Zelle, eindeutig im Raster: `"col,row"`. */
export const cellKey = (c: Cell): string => `${c.col},${c.row}`

/**
 * Gelöst, wenn alle Ziele getroffen sind und die Murmel jedes gelegte Teil berührt hat. Das
 * Freispiel hat keine Ziele und ist nie gelöst.
 */
export function isSolved(
  level: Level,
  pieces: readonly Piece[],
  hits: readonly number[],
  touched: readonly string[],
): boolean {
  if (level.targets.length === 0 || hits.length < level.targets.length) return false
  return pieces.every((p) => touched.includes(cellKey(p.cell)))
}

export function levelById(id: number): Level | undefined {
  if (id === 0) return freePlay
  return sequence.find((level) => level.id === id)
}

/** Kacheln im Startbild: alle Level, danach das Freispiel. */
export const MENU_TILE_COUNT = sequence.length + 1

/** Level-`id` zur Kachel im Startbild: 0..15 → Level 1..16, die letzte → Freispiel (0). */
export function levelIdForTile(index: number): number | null {
  const level = sequence[index]
  if (level) return level.id
  if (index === sequence.length) return freePlay.id
  return null
}
