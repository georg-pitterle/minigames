import { BOX_SIZE, PLAYER_COUNT } from './layout'

export const STATIONS = ['steg', 'bach', 'ruderboot', 'abend', 'meer'] as const
export type StationId = (typeof STATIONS)[number]

export type PlayerSave = {
  /** Fänge je Station, zählt bis `BOX_SIZE` und bleibt dort. */
  catches: Record<StationId, number>
  last: StationId
}

/** Die Version steht im Schlüssel: Ein Schemawechsel bekommt einen neuen, keine Migration. */
export const SAVE_KEY = 'walker:v1:angeln'

export function emptySave(): PlayerSave {
  return { catches: { steg: 0, bach: 0, ruderboot: 0, abend: 0, meer: 0 }, last: 'steg' }
}

export function isDone(save: PlayerSave, station: StationId): boolean {
  return save.catches[station] >= BOX_SIZE
}

/** Der Steg ist immer offen, jede weitere Station, sobald die vorige geschafft ist. */
export function isOpen(save: PlayerSave, station: StationId): boolean {
  const previous = STATIONS[STATIONS.indexOf(station) - 1]
  return previous === undefined || isDone(save, previous)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= BOX_SIZE

function parsePlayer(value: unknown): PlayerSave {
  if (!isRecord(value) || !isRecord(value.catches)) return emptySave()
  const last = STATIONS.find((id) => id === value.last)
  if (last === undefined) return emptySave()
  const save: PlayerSave = { ...emptySave(), last }
  for (const id of STATIONS) {
    // Fehlt eine Station, stammt der Stand aus der Zeit vor ihr: Er bleibt gültig.
    const count = value.catches[id] ?? 0
    if (!isCount(count)) return emptySave()
    save.catches[id] = count
  }
  return isOpen(save, last) ? save : { ...save, last: 'steg' }
}

/**
 * Liest die Stände aller Spieler. Kaputte Einträge setzen nur den betroffenen Spieler zurück.
 * `storage` ist eine Funktion, weil schon der Zugriff auf `localStorage` werfen kann.
 */
export function readSaves(storage: () => Storage): PlayerSave[] {
  let parsed: unknown = null
  try {
    parsed = JSON.parse(storage().getItem(SAVE_KEY) ?? 'null')
  } catch {
    // Gesperrter Speicher oder kaputtes JSON: alle fangen von vorn an.
  }
  const list: unknown[] = Array.isArray(parsed) ? parsed : []
  return Array.from({ length: PLAYER_COUNT }, (_, i) => parsePlayer(list[i]))
}

export function writeSaves(storage: () => Storage, saves: readonly PlayerSave[]): void {
  try {
    storage().setItem(SAVE_KEY, JSON.stringify(saves))
  } catch {
    // Der Stand gilt dann nur, bis die Seite geschlossen wird.
  }
}
