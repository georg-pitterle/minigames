import type { Plugin } from 'vite'
import { readGames } from './games-manifest.ts'

const VIRTUAL_ID = 'virtual:walker-games'
const RESOLVED_ID = '\0virtual:walker-games'

/** Stellt die Spieleliste als Modul `virtual:walker-games` bereit. */
export function walkerGamesPlugin(root: string): Plugin {
  return {
    name: 'walker-games',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null
    },
    load(id) {
      if (id !== RESOLVED_ID) return null
      return `export const games = ${JSON.stringify(readGames(root))}`
    },
  }
}
