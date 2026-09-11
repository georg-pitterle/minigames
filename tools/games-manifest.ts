import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export type GameManifest = {
  id: string
  title: string
  description: string
  tags: string[]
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
      const manifest = JSON.parse(readFileSync(file, 'utf8')) as GameManifest
      if (manifest.id !== dir) {
        throw new Error(`game.json id "${manifest.id}" passt nicht zum Ordner "${dir}"`)
      }
      return manifest
    })
    .sort((a, b) => a.title.localeCompare(b.title))
}
