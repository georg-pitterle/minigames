import { LEVELS, type LevelId } from './levels'
import { SPECIES, type Species } from './species'

export type Save = {
  /** Beste Sterne je Level, 0 heißt noch nicht geschafft. */
  stars: Record<LevelId, number>
  /** Schwerster Fang und Anzahl je Art. */
  records: Partial<Record<Species, { weight: number; count: number }>>
}

/** Die Version steht im Schlüssel: Ein Schemawechsel bekommt einen neuen, keine Migration. */
export const SAVE_KEY = 'walker:v1:angeln-pro'

export function emptySave(): Save {
  return {
    stars: {
      bergsee: 0,
      wildbach: 0,
      schilfsee: 0,
      hafen: 0,
      sturm: 0,
      eisloch: 0,
      kanal: 0,
      kirtag: 0,
      baer: 0,
      geysir: 0,
    },
    records: {},
  }
}

/** So viele Level fehlen noch, bis dieses aufgeht. Eines davor darf man auslassen. */
export function missingFor(save: Save, level: LevelId): number {
  const before = LEVELS.slice(0, LEVELS.indexOf(level)).filter((id) => save.stars[id] === 0)
  return save.stars[level] > 0 ? 0 : Math.max(0, before.length - 1)
}

export function isOpen(save: Save, level: LevelId): boolean {
  return missingFor(save, level) === 0
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function parse(value: unknown): Save {
  const save = emptySave()
  if (!isRecord(value)) return save
  const stars = isRecord(value.stars) ? value.stars : {}
  for (const id of LEVELS) {
    const count = stars[id]
    if (count === 1 || count === 2 || count === 3) save.stars[id] = count
  }
  const records = isRecord(value.records) ? value.records : {}
  for (const species of SPECIES) {
    const entry = records[species]
    if (!isRecord(entry)) continue
    const { weight, count } = entry
    if (typeof weight !== 'number' || !(weight > 0) || !Number.isFinite(weight)) continue
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) continue
    save.records[species] = { weight, count }
  }
  return save
}

/** `storage` ist eine Funktion, weil schon der Zugriff auf `localStorage` werfen kann. */
export function readSave(storage: () => Storage): Save {
  try {
    return parse(JSON.parse(storage().getItem(SAVE_KEY) ?? 'null'))
  } catch {
    return emptySave()
  }
}

export function writeSave(storage: () => Storage, save: Save): void {
  try {
    storage().setItem(SAVE_KEY, JSON.stringify(save))
  } catch {
    // Der Stand gilt dann nur, bis die Seite geschlossen wird.
  }
}
