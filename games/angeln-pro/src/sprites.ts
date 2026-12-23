import { type Ctx, createCanvas } from './paint'

export type SpriteBox = { w: number; h: number }
/** Zeichnet mittig um den Nullpunkt. Mit `shadow` nur als Umriss in dieser Farbe. */
export type DrawSprite<K extends string> = (c: Ctx, key: K, scale: number, shadow?: string) => void

const DETAIL = 2

/** Aufwendige Figuren werden einmal gemalt und danach nur kopiert. */
export function createSprites<K extends string>(
  box: SpriteBox,
  paint: (c: Ctx, key: K) => void,
): DrawSprite<K> {
  const images = new Map<string, HTMLCanvasElement>()

  const spriteOf = (key: K): HTMLCanvasElement => {
    const known = images.get(key)
    if (known) return known
    const { canvas, c } = createCanvas(box.w * DETAIL, box.h * DETAIL)
    c.setTransform(DETAIL, 0, 0, DETAIL, (box.w * DETAIL) / 2, (box.h * DETAIL) / 2)
    paint(c, key)
    images.set(key, canvas)
    return canvas
  }

  const silhouetteOf = (key: K, color: string): HTMLCanvasElement => {
    const id = `${key}|${color}`
    const known = images.get(id)
    if (known) return known
    const sprite = spriteOf(key)
    const { canvas, c } = createCanvas(sprite.width, sprite.height)
    c.drawImage(sprite, 0, 0)
    c.globalCompositeOperation = 'source-in'
    c.fillStyle = color
    c.fillRect(0, 0, canvas.width, canvas.height)
    images.set(id, canvas)
    return canvas
  }

  return (c, key, scale, shadow) => {
    const image = shadow === undefined ? spriteOf(key) : silhouetteOf(key, shadow)
    const [w, h] = [box.w * scale, box.h * scale]
    c.drawImage(image, -w / 2, -h / 2, w, h)
  }
}
