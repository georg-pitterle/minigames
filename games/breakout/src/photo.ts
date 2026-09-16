import type { Face } from '@walker/core'

/**
 * Kürzere Fotoseite, ab der das Steinfeld ohne sichtbare Pixel bleibt. Bezug: Handy hochkant,
 * 390 × 844 CSS-Pixel bei Pixeldichte 3 — das Steinfeld ist dort rund 1100 × 1280 Gerätepixel
 * groß. `tools/shrink-photos.test.ts` prüft, dass der Build die Fotos nicht kleiner macht.
 */
export const PHOTO_MIN_SHORT_SIDE = 1080

export type Size = { readonly width: number; readonly height: number }

/** Relativ zu Bildbreite und -höhe, 0 bis 1. */
export type Focus = { readonly x: number; readonly y: number }

/** Ausschnitt in Bildpixeln, passend für die ersten vier Ziel-Argumente von drawImage. */
export type SourceCrop = {
  readonly sx: number
  readonly sy: number
  readonly sw: number
  readonly sh: number
}

/** Mittelpunkt aller Gesichter eines Fotos; ohne Eintrag die Bildmitte. */
export function faceFocus(faces: readonly Face[], file: string): Focus {
  const own = faces.filter((face) => face.file === file)
  if (own.length === 0) return { x: 0.5, y: 0.5 }
  const sum = own.reduce((acc, face) => ({ x: acc.x + face.x, y: acc.y + face.y }), { x: 0, y: 0 })
  return { x: sum.x / own.length, y: sum.y / own.length }
}

/**
 * Ausschnitt, mit dem das Bild die Fläche vollständig füllt (cover). Zentriert auf den Fokus und
 * auf das Bild geklemmt, damit nie außerhalb gelesen wird.
 */
export function coverCrop(image: Size, area: Size, focus: Focus): SourceCrop {
  if (area.width <= 0 || area.height <= 0 || image.width <= 0 || image.height <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(0, image.width), sh: Math.max(0, image.height) }
  }
  const scale = Math.max(area.width / image.width, area.height / image.height)
  const sw = Math.min(image.width, area.width / scale)
  const sh = Math.min(image.height, area.height / scale)
  return {
    sx: clampRange(focus.x * image.width - sw / 2, image.width - sw),
    sy: clampRange(focus.y * image.height - sh / 2, image.height - sh),
    sw,
    sh,
  }
}

/** Teilt RGBA-Pixel in cols × rows Blöcke und mittelt je Block Rot, Grün und Blau. */
export function averageColors(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  cols: number,
  rows: number,
): readonly string[] {
  const colors: string[] = []
  for (let row = 0; row < rows; row += 1) {
    const y0 = Math.floor((row * height) / rows)
    const y1 = Math.min(height, Math.max(y0 + 1, Math.floor(((row + 1) * height) / rows)))
    for (let col = 0; col < cols; col += 1) {
      const x0 = Math.floor((col * width) / cols)
      const x1 = Math.min(width, Math.max(x0 + 1, Math.floor(((col + 1) * width) / cols)))
      let red = 0
      let green = 0
      let blue = 0
      let count = 0
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const i = (y * width + x) * 4
          red += data[i] ?? 0
          green += data[i + 1] ?? 0
          blue += data[i + 2] ?? 0
          count += 1
        }
      }
      colors.push(count === 0 ? '#000000' : toHex(red / count, green / count, blue / count))
    }
  }
  return colors
}

function clampRange(value: number, max: number): number {
  return Math.min(Math.max(value, 0), Math.max(0, max))
}

function toHex(...channels: number[]): string {
  return `#${channels.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}
