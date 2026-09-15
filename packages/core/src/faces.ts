export type Face = {
  /** Dateiname in assets/personal_images/. */
  file: string
  /** Mittelpunkt des Gesichts, relativ zu Bildbreite bzw. -höhe, wie der Browser das Bild anzeigt. */
  x: number
  y: number
  /** Kantenlänge des Ausschnitts, relativ zur kürzeren Bildseite. */
  size: number
}

export type ParsedFaces = {
  faces: Face[]
  problems: string[]
}

const isUnit = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

/**
 * Prüft die handgeschriebene Ausschnitt-Liste. Ungültige Einträge werden mit Grund
 * aussortiert, gültige bleiben erhalten — ein Tippfehler kostet ein Gesicht, nicht das Spiel.
 */
export function parseFaces(value: unknown): ParsedFaces {
  if (!Array.isArray(value)) {
    return { faces: [], problems: ['faces.json: erwartet eine Liste'] }
  }

  const faces: Face[] = []
  const problems: string[] = []

  value.forEach((entry: unknown, index) => {
    const label = `faces.json[${index}]`

    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      problems.push(`${label}: erwartet ein Objekt`)
      return
    }

    const { file, x, y, size } = entry as Record<string, unknown>

    if (typeof file !== 'string' || file.length === 0) {
      problems.push(`${label}: file fehlt oder ist kein nicht-leerer String`)
      return
    }
    if (!isUnit(x) || !isUnit(y)) {
      problems.push(`${label}: x und y müssen Zahlen zwischen 0 und 1 sein`)
      return
    }
    if (!isUnit(size) || size === 0) {
      problems.push(`${label}: size muss größer 0 und höchstens 1 sein`)
      return
    }

    faces.push({ file, x, y, size })
  })

  return { faces, problems }
}

export type Crop = { sx: number; sy: number; side: number }

/** Rechnet einen relativen Ausschnitt in ein Pixel-Quadrat um, vollständig innerhalb des Bildes. */
export function cropSquare(face: Face, width: number, height: number): Crop {
  const side = Math.round(Math.min(width, height) * face.size)
  const sx = Math.round(Math.min(Math.max(face.x * width - side / 2, 0), width - side))
  const sy = Math.round(Math.min(Math.max(face.y * height - side / 2, 0), height - side))
  return { sx, sy, side }
}

/**
 * Wählt das nächste Gesicht, nie zweimal hintereinander dasselbe. Gezogen wird aus den
 * übrigen `count - 1` Gesichtern und am vorigen vorbeigezählt: gleich verteilt, ohne Schleife.
 */
export function nextFaceIndex(
  previous: number | null,
  count: number,
  rng: () => number,
): number | null {
  if (count <= 0) return null
  if (count === 1) return 0

  if (previous === null || previous < 0 || previous >= count) {
    return Math.min(count - 1, Math.floor(rng() * count))
  }

  const pick = Math.min(count - 2, Math.floor(rng() * (count - 1)))
  return pick >= previous ? pick + 1 : pick
}

/** Macht aus den Pfaden von import.meta.glob eine Zuordnung Dateiname → URL. */
export function urlsByFileName(modules: Readonly<Record<string, string>>): Record<string, string> {
  const byName: Record<string, string> = {}
  for (const [path, url] of Object.entries(modules)) {
    byName[path.slice(path.lastIndexOf('/') + 1)] = url
  }
  return byName
}

/** Kantenlänge eines Gesichts in Pixeln. Der Build verkleinert die Fotos nie darunter, siehe tools/shrink-photos.ts. */
export const SPRITE_SIZE = 128

/**
 * Lädt alle Gesichter der Liste und schneidet jedes einmal kreisrund in ein eigenes Canvas.
 * Fehlt ein Foto oder lädt es nicht, fällt nur dieses Gesicht weg. Löst nie mit einem Fehler auf.
 */
export async function loadFaces(
  list: unknown,
  urls: Readonly<Record<string, string>>,
): Promise<HTMLCanvasElement[]> {
  const { faces, problems } = parseFaces(list)
  for (const problem of problems) console.warn(problem)

  const sprites = await Promise.all(
    faces.map(async (face) => {
      const url = urls[face.file]
      if (url === undefined) {
        console.warn(`faces.json: Foto ${face.file} fehlt in assets/personal_images/`)
        return null
      }
      try {
        const image = await loadImage(url)
        return cutCircle(image, cropSquare(face, image.naturalWidth, image.naturalHeight))
      } catch {
        console.warn(`faces.json: Foto ${face.file} konnte nicht verarbeitet werden`)
        return null
      }
    }),
  )

  return sprites.filter((sprite): sprite is HTMLCanvasElement => sprite !== null)
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(url))
    image.src = url
  })
}

// naturalWidth/naturalHeight und drawImage berücksichtigen die EXIF-Drehung,
// deshalb stimmen die Koordinaten aus faces.json mit dem angezeigten Bild überein.
function cutCircle(image: HTMLImageElement, crop: Crop): HTMLCanvasElement {
  const sprite = document.createElement('canvas')
  sprite.width = SPRITE_SIZE
  sprite.height = SPRITE_SIZE

  const ctx = sprite.getContext('2d')
  if (!ctx) throw new Error('Canvas2D-Kontext nicht verfügbar')

  ctx.beginPath()
  ctx.arc(SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE / 2, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(image, crop.sx, crop.sy, crop.side, crop.side, 0, 0, SPRITE_SIZE, SPRITE_SIZE)

  return sprite
}
