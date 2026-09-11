import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { readGames } from './tools/games-manifest'
import { walkerGamesPlugin } from './tools/walker-games-plugin'

const root = fileURLToPath(new URL('.', import.meta.url))

const gameInputs = Object.fromEntries(
  readGames(root).map((game) => [game.id, resolve(root, 'games', game.id, 'index.html')]),
)

export default defineConfig({
  root,
  plugins: [walkerGamesPlugin(root)],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        hub: resolve(root, 'index.html'),
        ...gameInputs,
      },
    },
  },
})
