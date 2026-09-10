const STORAGE_KEY = 'walker:v1:scores'

export type ScoreStore = {
  best(gameId: string): number
  submit(gameId: string, score: number): number
}

type ScoreTable = Record<string, number>

function read(storage: Storage): ScoreTable {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return {}

    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}

    const table: ScoreTable = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value)) table[key] = value
    }
    return table
  } catch {
    // Der Zugriff auf Storage kann ganz gesperrt sein (Sandbox, Privatsphäre-Einstellungen),
    // nicht nur der Inhalt beschädigt.
    return {}
  }
}

/**
 * Bestwerte pro Spiel. Der Schlüssel trägt eine Version im Namen —
 * ein Schemawechsel bekommt einen neuen Schlüssel statt einer Migration.
 */
export function createScoreStore(storage: Storage = localStorage): ScoreStore {
  return {
    best(gameId) {
      return read(storage)[gameId] ?? 0
    },
    submit(gameId, score) {
      const table = read(storage)
      const previous = table[gameId] ?? 0
      if (score <= previous) return previous

      table[gameId] = score
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(table))
      } catch {
        // In privaten Fenstern kann Schreiben fehlschlagen; der Wert gilt dann nur für diese Sitzung.
      }
      return score
    },
  }
}
