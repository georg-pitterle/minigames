// Läuft im Browser. Der Build hängt dieses Skript an jede Seite, siehe tools/offline-cache.ts.
// Ohne Service Worker (alter Browser, kein HTTPS) lädt die Seite wie bisher übers Netz.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error: unknown) => {
      console.warn('Service Worker nicht registriert', error)
    })
  })
}
