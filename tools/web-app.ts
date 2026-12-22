import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'
import type { HtmlTagDescriptor, Plugin } from 'vite'

export const MANIFEST_FILE = 'manifest.webmanifest'
export const ICON_SOURCE = 'hub/app-icon.svg'
export const SVG_ICON_FILE = 'icons/app-icon.svg'
export const APPLE_TOUCH_ICON_FILE = 'icons/apple-touch-icon.png'

/** Farben aus `hub/src/style.css`: Himmel oben für die Leiste, Wiese unten für den Startbildschirm. */
export const THEME_COLOR = '#8fd0ff'
export const BACKGROUND_COLOR = '#7cc35a'

const APP_NAME = 'WalkerGames'

/** Jede PNG-Datei, die der Build aus dem Symbol rendert, mit Kantenlänge in Pixeln. */
export const PNG_ICONS = [
  { fileName: 'icons/icon-192.png', size: 192 },
  { fileName: 'icons/icon-512.png', size: 512 },
  { fileName: APPLE_TOUCH_ICON_FILE, size: 180 },
] as const

export type ManifestIcon = { src: string; sizes: string; type: string; purpose: string }

export type WebAppManifest = {
  name: string
  short_name: string
  lang: string
  start_url: string
  scope: string
  display: 'standalone'
  theme_color: string
  background_color: string
  icons: ManifestIcon[]
}

/**
 * Manifest der installierten App. `scope` ist die ganze Seite, damit die Spiele unter `/games/`
 * im App-Fenster bleiben. Keine `orientation`: Jedes Spiel kommt mit Hoch- und Querformat zurecht.
 * Das Symbol ist randlos und hält sein Motiv in der Maskable-Sicherheitszone, daher taugt dieselbe
 * Datei für `any` und `maskable`.
 */
export function renderManifest(base = '/'): WebAppManifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    lang: 'de',
    start_url: base,
    scope: base,
    display: 'standalone',
    theme_color: THEME_COLOR,
    background_color: BACKGROUND_COLOR,
    icons: [
      { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: `${base}icons/icon-512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      { src: `${base}${SVG_ICON_FILE}`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  }
}

/** Rendert das SVG-Symbol in jede Größe aus `PNG_ICONS`. */
export async function renderIcons(svg: Buffer): Promise<{ fileName: string; source: Buffer }[]> {
  return Promise.all(
    PNG_ICONS.map(async ({ fileName, size }) => ({
      fileName,
      source: await sharp(svg, { density: 72 * Math.ceil(size / 120) })
        .resize(size, size)
        .png()
        .toBuffer(),
    })),
  )
}

/** Tags für den Kopf jeder Seite. Nur Attribute, kein Inline-Code — die CSP des Servers ist strikt. */
export function headTags(base = '/'): HtmlTagDescriptor[] {
  const head = (tag: string, attrs: Record<string, string>): HtmlTagDescriptor => ({
    tag,
    attrs,
    injectTo: 'head',
  })
  return [
    head('link', { rel: 'manifest', href: `${base}${MANIFEST_FILE}` }),
    head('link', { rel: 'icon', type: 'image/svg+xml', href: `${base}${SVG_ICON_FILE}` }),
    head('link', { rel: 'apple-touch-icon', href: `${base}${APPLE_TOUCH_ICON_FILE}` }),
    head('meta', { name: 'theme-color', content: THEME_COLOR }),
    head('meta', { name: 'apple-mobile-web-app-title', content: APP_NAME }),
  ]
}

/**
 * Macht den Build installierbar: schreibt Manifest und App-Symbole und verlinkt sie in jeder
 * Seite. Muss in `vite.config.ts` vor `offlineCachePlugin` stehen, damit der Service Worker die
 * Dateien mit in den Cache nimmt. Nur im Build — wie der Service Worker, ohne den der Browser
 * ohnehin nicht installiert.
 */
export function webAppPlugin(root: string, base = '/'): Plugin {
  return {
    name: 'walker-web-app',
    apply: 'build',
    transformIndexHtml: () => headTags(base),
    async generateBundle() {
      const svg = await readFile(resolve(root, ICON_SOURCE))
      this.emitFile({ type: 'asset', fileName: SVG_ICON_FILE, source: svg })
      for (const icon of await renderIcons(svg)) {
        this.emitFile({ type: 'asset', fileName: icon.fileName, source: icon.source })
      }
      this.emitFile({
        type: 'asset',
        fileName: MANIFEST_FILE,
        source: `${JSON.stringify(renderManifest(base), null, 2)}\n`,
      })
    },
  }
}
