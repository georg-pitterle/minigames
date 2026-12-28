import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
import {
  type BuiltFile,
  CACHE_PREFIX,
  cacheVersion,
  PAGE_TIMEOUT_MS,
  precacheUrls,
  renderServiceWorker,
} from './offline-cache'

const files: BuiltFile[] = [
  { fileName: 'index.html', content: '<html>' },
  { fileName: 'games/snake/index.html', content: '<html>' },
  { fileName: 'assets/snake-abc.js', content: 'run()' },
  { fileName: 'assets/foto-def.jpg', content: new Uint8Array([1, 2, 3]) },
  { fileName: 'sw.js', content: 'alt' },
]

describe('precacheUrls', () => {
  it('liefert jede Datei außer sw.js als absolute URL, sortiert', () => {
    expect(precacheUrls(files)).toEqual([
      '/assets/foto-def.jpg',
      '/assets/snake-abc.js',
      '/games/snake/index.html',
      '/index.html',
    ])
  })

  it('setzt den Basis-Pfad vor jede URL', () => {
    expect(precacheUrls(files, '/minigames/')).toContain('/minigames/games/snake/index.html')
    expect(precacheUrls(files, '/minigames/')).not.toContain('/minigames/sw.js')
  })
})

describe('cacheVersion', () => {
  it('ist für denselben Build gleich, unabhängig von der Reihenfolge', () => {
    expect(cacheVersion([...files].reverse())).toBe(cacheVersion(files))
  })

  it('ändert sich mit dem Inhalt einer Datei', () => {
    const changed = files.map((file) =>
      file.fileName === 'index.html' ? { ...file, content: '<html lang="de">' } : file,
    )
    expect(cacheVersion(changed)).not.toBe(cacheVersion(files))
  })

  it('ändert sich mit einem Dateinamen', () => {
    const renamed = files.map((file) =>
      file.fileName === 'assets/snake-abc.js' ? { ...file, fileName: 'assets/snake-xyz.js' } : file,
    )
    expect(cacheVersion(renamed)).not.toBe(cacheVersion(files))
  })
})

type Listener = (event: FakeEvent) => void
type FakeEvent = {
  request?: { method: string; url: string }
  waitUntil: (promise: Promise<unknown>) => void
  respondWith: (promise: Promise<unknown>) => void
}

/** Führt sw.js mit nachgebauten Browser-Objekten aus und gibt Zugriff auf Caches und Listener. */
function startWorker(
  version: string,
  urls: string[],
  oldCaches: string[] = [],
  net: (url: string) => Promise<unknown> = () => Promise.reject(new Error('offline')),
) {
  const listeners = new Map<string, Listener>()
  const stores = new Map<string, Map<string, string>>(oldCaches.map((name) => [name, new Map()]))
  const fetched: { url: string }[] = []

  const open = (name: string) => {
    const store = stores.get(name) ?? new Map<string, string>()
    stores.set(name, store)
    return Promise.resolve({
      addAll: (requests: { url: string }[]) => {
        for (const request of requests) {
          fetched.push(request)
          store.set(request.url, `cache:${request.url}`)
        }
        return Promise.resolve()
      },
      match: (url: string) => Promise.resolve(store.get(url)),
    })
  }

  const self = {
    location: { origin: 'https://games.example' },
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
  }

  runInNewContext(renderServiceWorker(version, urls), {
    self,
    URL,
    Set,
    Promise,
    Request: class {
      constructor(
        readonly url: string,
        readonly init: { cache?: string },
      ) {}
    },
    caches: {
      open,
      keys: () => Promise.resolve([...stores.keys()]),
      delete: (name: string) => Promise.resolve(stores.delete(name)),
    },
    fetch: (request: string | { url: string }) =>
      net(typeof request === 'string' ? request : request.url),
    Error,
    setTimeout,
  })

  async function dispatch(type: string, request?: FakeEvent['request']) {
    let waited: Promise<unknown> | undefined
    let response: Promise<unknown> | undefined
    listeners.get(type)?.({
      request,
      waitUntil: (promise) => {
        waited = promise
      },
      respondWith: (promise) => {
        response = promise
      },
    })
    await waited
    return response === undefined ? undefined : await response
  }

  return { stores, fetched, dispatch }
}

describe('renderServiceWorker', () => {
  const urls = ['/assets/snake-abc.js', '/games/snake/index.html', '/index.html']

  it('lädt beim Installieren jede URL am HTTP-Cache vorbei in den versionierten Cache', async () => {
    const worker = startWorker('v2', urls)
    await worker.dispatch('install')
    expect(worker.fetched).toEqual(urls.map((url) => ({ url, init: { cache: 'reload' } })))
    expect([...(worker.stores.get(`${CACHE_PREFIX}v2`)?.keys() ?? [])]).toEqual(urls)
  })

  it('löscht beim Aktivieren alte WalkerGames-Caches, fremde bleiben', async () => {
    const worker = startWorker('v2', urls, [`${CACHE_PREFIX}v1`, 'fremd'])
    await worker.dispatch('install')
    await worker.dispatch('activate')
    expect([...worker.stores.keys()].sort()).toEqual(['fremd', `${CACHE_PREFIX}v2`])
  })

  const page = { method: 'GET', url: 'https://games.example/games/snake/' }

  it('holt Seiten zuerst aus dem Netz, damit ein Release sofort erscheint', async () => {
    const fresh = { ok: true, redirected: false }
    const worker = startWorker('v2', urls, [], () => Promise.resolve(fresh))
    await worker.dispatch('install')
    expect(await worker.dispatch('fetch', page)).toBe(fresh)
  })

  it('nimmt die gecachte Seite bei Serverfehler und Umleitung', async () => {
    for (const bad of [
      { ok: false, redirected: false, status: 503 },
      { ok: true, redirected: true, status: 200 },
    ]) {
      const worker = startWorker('v2', urls, [], () => Promise.resolve(bad))
      await worker.dispatch('install')
      expect(await worker.dispatch('fetch', page)).toBe('cache:/games/snake/index.html')
    }
  })

  it('wartet nicht endlos auf ein lahmes Netz', async () => {
    vi.useFakeTimers()
    try {
      const worker = startWorker('v2', urls, [], () => new Promise(() => {}))
      await worker.dispatch('install')
      const response = worker.dispatch('fetch', page)
      await vi.advanceTimersByTimeAsync(PAGE_TIMEOUT_MS)
      expect(await response).toBe('cache:/games/snake/index.html')
    } finally {
      vi.useRealTimers()
    }
  })

  it('beantwortet ohne Netz alles aus dem Cache, auch ohne index.html', async () => {
    const worker = startWorker('v2', urls)
    await worker.dispatch('install')
    const get = (url: string) => worker.dispatch('fetch', { method: 'GET', url })
    expect(await get('https://games.example/games/snake/')).toBe('cache:/games/snake/index.html')
    expect(await get('https://games.example/')).toBe('cache:/index.html')
    expect(await get('https://games.example/assets/snake-abc.js?v=1')).toBe(
      'cache:/assets/snake-abc.js',
    )
  })

  it('lässt unbekannte, fremde und schreibende Anfragen ans Netz', async () => {
    const worker = startWorker('v2', urls)
    await worker.dispatch('install')
    expect(
      await worker.dispatch('fetch', { method: 'GET', url: 'https://games.example/sw.js' }),
    ).toBeUndefined()
    expect(
      await worker.dispatch('fetch', { method: 'GET', url: 'https://cdn.example/index.html' }),
    ).toBeUndefined()
    expect(
      await worker.dispatch('fetch', { method: 'POST', url: 'https://games.example/index.html' }),
    ).toBeUndefined()
  })
})
