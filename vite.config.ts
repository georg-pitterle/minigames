import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { normalizeBase } from './tools/base-path.ts'
import { readGames } from './tools/games-manifest.ts'
import { offlineCachePlugin } from './tools/offline-cache.ts'
import { shrinkPhotosPlugin } from './tools/shrink-photos.ts'
import { walkerGamesPlugin } from './tools/walker-games-plugin.ts'
import { webAppPlugin } from './tools/web-app.ts'

const root = fileURLToPath(new URL('.', import.meta.url))

const gameInputs = Object.fromEntries(
  readGames(root).map((game) => [game.id, resolve(root, 'games', game.id, 'index.html')]),
)

// Eigener Server: `/`. GitHub Pages: BASE_PATH=/minigames/, siehe .github/workflows/pages.yml.
const base = normalizeBase(process.env.BASE_PATH)

export default defineConfig({
  root,
  base,
  plugins: [
    walkerGamesPlugin(root),
    shrinkPhotosPlugin(),
    webAppPlugin(root, base),
    offlineCachePlugin(base),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Der Service Worker liefert jedes Modul aus dem Cache. Chrome verwirft Preloads, die er
    // selbst beantwortet, und lädt doppelt. Ohne Preload kostet nur der allererste Besuch eine Runde.
    modulePreload: false,
    rollupOptions: {
      input: {
        hub: resolve(root, 'index.html'),
        ...gameInputs,
      },
    },
  },
})
