const ICON_PATH = /^\/games\/([^/]+)\/icon\.svg$/

/** Macht aus den Schlüsseln von `import.meta.glob('/games/*\/icon.svg')` eine Zuordnung Spiel-ID → URL. */
export function iconUrlsById(modules: Record<string, string>): Map<string, string> {
  const icons = new Map<string, string>()
  for (const [path, url] of Object.entries(modules)) {
    const id = ICON_PATH.exec(path)?.[1]
    if (id) icons.set(id, url)
  }
  return icons
}
