import { readFile } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import sharp from 'sharp'
import type { Plugin } from 'vite'

/**
 * Kürzere Bildseite nach dem Build. Das kleinste Gesicht in faces.json nimmt gut 40 Prozent
 * der kürzeren Seite ein; bei 512 Pixeln bleiben dafür über 200 Pixel für ein 128er-Sprite.
 * `shrink-photos.test.ts` prüft das gegen die echte Liste.
 */
export const PHOTO_SHORT_SIDE = 512

const PHOTO_PATH = /\/assets\/personal_images\/[^/]+\.(?:jpe?g|png|webp)$/i

/** Erkennt den `?url`-Import eines privaten Fotos, wie ihn `import.meta.glob` in den Spielen erzeugt. */
export function isPhotoUrlImport(id: string): boolean {
  const [path = '', query] = id.split('?')
  if (query === undefined) return false
  return PHOTO_PATH.test(path.replaceAll('\\', '/')) && new URLSearchParams(query).has('url')
}

/**
 * Dreht das Foto nach seiner EXIF-Ausrichtung, verkleinert die kürzere Seite auf
 * `PHOTO_SHORT_SIDE` und speichert als JPEG ohne Metadaten. faces.json misst am angezeigten,
 * also gedrehten Bild; relative Koordinaten bleiben damit gültig. Kleinere Fotos wachsen nicht.
 */
export async function shrinkPhoto(source: Buffer): Promise<Buffer> {
  return sharp(source)
    .rotate()
    .resize(PHOTO_SHORT_SIDE, PHOTO_SHORT_SIDE, { fit: 'outside', withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()
}

/**
 * Ersetzt beim Build jedes private Foto durch eine verkleinerte Fassung. Der Dateiname bekommt
 * den Hash der kleinen Fassung, der Dev-Server liefert weiter die Originale.
 */
export function shrinkPhotosPlugin(): Plugin {
  return {
    name: 'walker-shrink-photos',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      if (!isPhotoUrlImport(id)) return null
      const [path = ''] = id.split('?')
      const reference = this.emitFile({
        type: 'asset',
        name: `${basename(path, extname(path))}.jpg`,
        source: await shrinkPhoto(await readFile(path)),
      })
      return `export default import.meta.ROLLUP_FILE_URL_${reference}`
    },
  }
}
