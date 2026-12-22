/**
 * Pfad, unter dem der Build ausgeliefert wird: `/` auf dem eigenen Server, `/minigames/` auf
 * GitHub Pages. Kommt aus der Umgebungsvariable `BASE_PATH` und wird auf genau einen
 * Schrägstrich vorn und hinten gebracht, weil Vite, Manifest und Service Worker ihn so erwarten.
 */
export function normalizeBase(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/^\/+|\/+$/g, '')
  return trimmed === '' ? '/' : `/${trimmed}/`
}
