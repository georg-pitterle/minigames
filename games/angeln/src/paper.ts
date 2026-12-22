import type { Point } from '@walker/core'

export type Ctx = CanvasRenderingContext2D

const TAU = Math.PI * 2

export const INK = '#24304a'
export const CREAM = '#fffaf0'
export const WOOD = '#b67a4d'
export const WOOD_DARK = '#8a5a3c'

export function shape(build: (path: Path2D) => void): Path2D {
  const path = new Path2D()
  build(path)
  return path
}

export const oval = (x: number, y: number, rx: number, ry = rx): Path2D =>
  shape((p) => p.ellipse(x, y, rx, ry, 0, 0, TAU))

export const box = (x: number, y: number, w: number, h: number, r = 4): Path2D =>
  shape((p) => p.roundRect(x, y, w, h, r))

export const polygon = (...points: [number, number][]): Path2D =>
  shape((p) => {
    for (const [x, y] of points) p.lineTo(x, y)
    p.closePath()
  })

/** Ein Blatt Papier mit gewelltem oberen Rand, das bis zum unteren Rand reicht. */
export function sheet(
  width: number,
  bottom: number,
  y: number,
  wave: { height: number; length: number; phase: number },
): Path2D {
  return shape((p) => {
    p.moveTo(-30, bottom + 30)
    for (let x = -30; x <= width + 30; x += 5) {
      p.lineTo(x, y + Math.sin(x / wave.length + wave.phase) * wave.height)
    }
    p.lineTo(width + 30, bottom + 30)
    p.closePath()
  })
}

/** Ausgeschnittenes Papier: Fläche mit weichem Schatten. `lift` ist der Abstand zur Unterlage. */
export function cut(c: Ctx, path: Path2D, color: string, lift = 4): void {
  // Canvas-Schatten ignorieren die Transformation, deshalb rechnet der Maßstab hier mit.
  const { a, b } = c.getTransform()
  const scale = Math.hypot(a, b)
  c.save()
  c.shadowColor = 'rgba(38, 44, 60, 0.34)'
  c.shadowBlur = lift * scale
  c.shadowOffsetY = lift * scale * 0.45
  c.fillStyle = color
  c.fill(path)
  c.restore()
}

export function fill(c: Ctx, path: Path2D, color: string): void {
  c.fillStyle = color
  c.fill(path)
}

export function stroke(c: Ctx, path: Path2D, color: string, width: number): void {
  c.save()
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.stroke(path)
  c.restore()
}

export function at(
  c: Ctx,
  point: Point,
  options: { scale?: number; rotate?: number; flip?: boolean },
  draw: () => void,
): void {
  const { scale = 1, rotate = 0, flip = false } = options
  c.save()
  c.translate(point.x, point.y)
  c.rotate(rotate)
  c.scale(flip ? -scale : scale, scale)
  draw()
  c.restore()
}

export function cloud(c: Ctx, color = CREAM): void {
  cut(
    c,
    shape((p) => {
      for (const [x, y, r] of [
        [-34, 4, 17],
        [-12, -8, 25],
        [18, -4, 21],
        [40, 6, 14],
      ] as const) {
        p.moveTo(x + r, y)
        p.arc(x, y, r, 0, TAU)
      }
      p.roundRect(-46, 2, 96, 19, 9)
    }),
    color,
    6,
  )
}

export function tree(c: Ctx, color: string): void {
  cut(c, box(-3, -10, 6, 22, 2), WOOD_DARK, 3)
  cut(c, polygon([-19, 0], [0, -34], [19, 0]), color, 3)
  cut(c, polygon([-15, -18], [0, -50], [15, -18]), color, 3)
}

export type Backdrops = {
  /** Malt ein unbewegtes Bild einmal vor und danach nur noch die Kopie. */
  draw(c: Ctx, key: string, paint: (c: Ctx) => void): void
}

/**
 * Zwischenspeicher für die Papierschichten: Schatten in Bildschirmgröße sind zu teuer für
 * 60 Bilder pro Sekunde. Er hält nur, was zuletzt gebraucht wurde, damit am Handy kein
 * Speicher liegen bleibt.
 */
export function createBackdrops(limit = 2): Backdrops {
  const cache = new Map<string, HTMLCanvasElement>()

  return {
    draw(c, key, paint) {
      const { width, height } = c.canvas
      if (width === 0 || height === 0) return
      const fullKey = `${key}:${width}x${height}`

      let image = cache.get(fullKey)
      if (!image) {
        image = document.createElement('canvas')
        image.width = width
        image.height = height
        const target = image.getContext('2d')
        if (!target) throw new Error('Canvas2D-Kontext nicht verfügbar')
        target.setTransform(c.getTransform())
        paint(target)
      }
      // Neu einreihen: Das am längsten nicht benutzte Bild steht vorn und fliegt zuerst.
      cache.delete(fullKey)
      cache.set(fullKey, image)
      for (const old of cache.keys()) {
        if (cache.size <= limit) break
        cache.delete(old)
      }

      c.save()
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.drawImage(image, 0, 0)
      c.restore()
    },
  }
}
