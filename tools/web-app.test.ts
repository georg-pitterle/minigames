import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import {
  headTags,
  ICON_SOURCE,
  MANIFEST_FILE,
  PNG_ICONS,
  renderIcons,
  renderManifest,
  SVG_ICON_FILE,
} from './web-app'

const root = fileURLToPath(new URL('..', import.meta.url))

describe('renderManifest', () => {
  const manifest = renderManifest()

  it('startet auf der Startseite und hält die Spiele im App-Fenster', () => {
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
  })

  it('verweist nur auf Symbole, die der Build erzeugt', () => {
    const built = new Set([...PNG_ICONS.map((icon) => `/${icon.fileName}`), `/${SVG_ICON_FILE}`])
    for (const icon of manifest.icons) expect(built).toContain(icon.src)
  })

  it('hat die Symbole, die Chrome zum Installieren verlangt', () => {
    const png = manifest.icons.filter((icon) => icon.type === 'image/png')
    expect(png.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
  })

  it('liegt mit Start, Bereich und Symbolen unter dem Basis-Pfad', () => {
    const pages = renderManifest('/minigames/')
    expect(pages.start_url).toBe('/minigames/')
    expect(pages.scope).toBe('/minigames/')
    for (const icon of pages.icons) expect(icon.src.startsWith('/minigames/icons/')).toBe(true)
  })
})

describe('renderIcons', () => {
  it('rendert jedes PNG quadratisch in seiner Größe', async () => {
    const icons = await renderIcons(readFileSync(resolve(root, ICON_SOURCE)))
    expect(icons.map((icon) => icon.fileName)).toEqual(PNG_ICONS.map((icon) => icon.fileName))
    for (const [index, icon] of icons.entries()) {
      const { format, width, height } = await sharp(icon.source).metadata()
      const size = PNG_ICONS[index]?.size
      expect({ format, width, height }).toEqual({ format: 'png', width: size, height: size })
    }
  })
})

describe('headTags', () => {
  it('verlinkt das Manifest', () => {
    expect(headTags()).toContainEqual(
      expect.objectContaining({
        tag: 'link',
        attrs: { rel: 'manifest', href: `/${MANIFEST_FILE}` },
      }),
    )
  })

  it('verlinkt unter dem Basis-Pfad', () => {
    for (const tag of headTags('/minigames/')) {
      const href = tag.attrs?.href
      if (typeof href === 'string') expect(href.startsWith('/minigames/')).toBe(true)
    }
  })

  it('erzeugt keinen Inline-Code', () => {
    for (const tag of headTags()) {
      expect(['link', 'meta']).toContain(tag.tag)
      expect(tag.children).toBeUndefined()
      expect(Object.keys(tag.attrs ?? {})).not.toContain('style')
    }
  })
})
