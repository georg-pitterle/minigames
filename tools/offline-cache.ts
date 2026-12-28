import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

export const SERVICE_WORKER_FILE = 'sw.js'
export const CACHE_PREFIX = 'walkergames-'

/** So lange darf das Netz für eine Seite brauchen, bevor die gecachte Fassung kommt. */
export const PAGE_TIMEOUT_MS = 2000

export type BuiltFile = { fileName: string; content: string | Uint8Array }

/**
 * Jede Datei des Builds als absolute URL unter `base`, sortiert. Der Service Worker selbst fehlt
 * darin. `base` hat Schrägstriche vorn und hinten, siehe `tools/base-path.ts`.
 */
export function precacheUrls(files: readonly BuiltFile[], base = '/'): string[] {
  return files
    .map((file) => file.fileName.replaceAll('\\', '/'))
    .filter((fileName) => fileName !== SERVICE_WORKER_FILE)
    .map((fileName) => `${base}${fileName}`)
    .sort()
}

/**
 * Hash über Namen und Inhalt aller Dateien. Ändert sich eine Datei, ändert sich die Version,
 * damit sw.js, und der Browser tauscht den Cache aus. Gleicher Build, gleiche Version.
 */
export function cacheVersion(files: readonly BuiltFile[]): string {
  const hash = createHash('sha256')
  for (const file of [...files].sort((a, b) => (a.fileName < b.fileName ? -1 : 1))) {
    hash.update(file.fileName)
    hash.update('\0')
    hash.update(file.content)
    hash.update('\0')
  }
  return hash.digest('hex').slice(0, 12)
}

/**
 * Quelltext des Service Workers. Beim Installieren lädt er jede URL frisch am HTTP-Cache vorbei,
 * beim Aktivieren löscht er ältere WalkerGames-Caches.
 *
 * HTML-Seiten kommen zuerst aus dem Netz, damit ein Release beim ersten Aufruf erscheint. Ist das
 * Netz weg, langsamer als `PAGE_TIMEOUT_MS` oder antwortet es mit einem Fehler, kommt die Seite aus
 * dem Cache. Die übrigen gecachten Dateien kommen immer von dort: Skripte, Styles und Fotos tragen einen
 * Hash im Namen, eine neue Seite verlangt also neue Dateien, und die kennt der alte Cache nicht —
 * sie gehen wie alles Unbekannte ans Netz. `/games/snake/` steht für `/games/snake/index.html`.
 */
export function renderServiceWorker(version: string, urls: readonly string[]): string {
  return `const CACHE = ${JSON.stringify(CACHE_PREFIX + version)}
const URLS = new Set(${JSON.stringify(urls)})

const cached = (path) => caches.open(CACHE).then((cache) => cache.match(path))

// Am HTTP-Cache vorbei: GitHub Pages lässt Seiten sonst zehn Minuten alt werden.
// Umgeleitete Antworten lehnt der Browser bei Seitenaufrufen ab, deshalb zählen sie als Fehler.
const freshPage = (url) =>
  new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('timeout')), ${PAGE_TIMEOUT_MS})
    fetch(url, { cache: 'no-cache' }).then((response) => {
      if (response.ok && !response.redirected) resolve(response)
      else reject(new Error('status ' + response.status))
    }, reject)
  })

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([...URLS].map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(${JSON.stringify(CACHE_PREFIX)}) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  const path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname
  if (!URLS.has(path)) return
  event.respondWith(
    path.endsWith('.html')
      ? freshPage(request.url).catch(() => cached(path).then((page) => page || fetch(request)))
      : cached(path).then((file) => file || fetch(request)),
  )
})
`
}

/**
 * Macht den Build offline-fähig: hängt an jede HTML-Seite ein Skript, das `<base>sw.js` registriert,
 * und schreibt `sw.js` mit Liste und Version aller gebauten Dateien. Nur im Build — der
 * Dev-Server bleibt ohne Cache.
 */
export function offlineCachePlugin(base = '/'): Plugin {
  return {
    name: 'walker-offline-cache',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [
        {
          tag: 'script',
          attrs: { type: 'module', src: '/tools/register-service-worker.ts' },
          injectTo: 'body',
        },
      ],
    },
    generateBundle(_options, bundle) {
      const files: BuiltFile[] = Object.values(bundle).map((output) => ({
        fileName: output.fileName,
        content: output.type === 'chunk' ? output.code : output.source,
      }))
      if (!files.some((file) => file.fileName.endsWith('.html'))) {
        throw new Error('offline-cache: keine HTML-Seite im Bundle, sw.js wäre unvollständig')
      }
      this.emitFile({
        type: 'asset',
        fileName: SERVICE_WORKER_FILE,
        source: renderServiceWorker(cacheVersion(files), precacheUrls(files, base)),
      })
    },
  }
}
