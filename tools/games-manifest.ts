import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export type GameManifest = {
  id: string
  title: string
  description: string
  tags: string[]
}

/**
 * Prüft eine geparste `game.json` vollständig, statt sie nur zu casten. Manifeste werden von
 * Hand geschrieben — ein Tippfehler soll beim Build eine lesbare Meldung ergeben und nicht
 * als "undefined" auf der Startseite landen.
 */
function toManifest(value: unknown, file: string, dir: string): GameManifest {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${file}: erwartet ein JSON-Objekt`)
  }

  const { id, title, description, tags } = value as Record<string, unknown>

  if (id !== dir) {
    throw new Error(`${file}: id "${String(id)}" passt nicht zum Ordner "${dir}"`)
  }
  if (typeof title !== 'string' || title.length === 0) {
    throw new Error(`${file}: title fehlt oder ist kein nicht-leerer String`)
  }
  if (typeof description !== 'string') {
    throw new Error(`${file}: description fehlt oder ist kein String`)
  }
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    throw new Error(`${file}: tags muss eine Liste von Strings sein`)
  }

  return { id: dir, title, description, tags: tags as string[] }
}

/**
 * Einzige Registrierungsstelle für Spiele: der Ordner selbst.
 * Kein zentrales Register, das man zu pflegen vergessen kann.
 */
export function readGames(root: string): GameManifest[] {
  const gamesDir = resolve(root, 'games')
  if (!existsSync(gamesDir)) return []

  return readdirSync(gamesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ dir: entry.name, file: join(gamesDir, entry.name, 'game.json') }))
    .filter((candidate) => existsSync(candidate.file))
    .map(({ dir, file }) => {
      const manifest = toManifest(JSON.parse(readFileSync(file, 'utf8')), file, dir)
      // Erst nach dem Manifest prüfen: Ein kaputtes game.json soll seinen eigenen Fehler melden.
      if (!existsSync(join(gamesDir, dir, 'icon.svg'))) {
        throw new Error(`${join(gamesDir, dir)}: icon.svg fehlt`)
      }
      return manifest
    })
    .sort((a, b) => a.title.localeCompare(b.title))
}
