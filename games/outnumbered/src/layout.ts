import type { Point } from '@walker/core'
import type { Size } from './projection'

export type Rect = { x: number; y: number; width: number; height: number }

/** Drei Karten untereinander, mittig — in flachen Fenstern nebeneinander. */
export function cardRects(size: Size, count: number): Rect[] {
  if (size.height < 520) {
    const gap = 12
    const width = Math.min(260, (size.width - gap * (count + 1)) / count)
    const height = Math.min(150, size.height - 130)
    const left = (size.width - count * width - (count - 1) * gap) / 2
    return Array.from({ length: count }, (_, i) => ({
      x: left + i * (width + gap),
      y: 100,
      width,
      height,
    }))
  }
  const gap = 14
  const width = Math.min(420, size.width - 40)
  const height = Math.min(116, (size.height * 0.56 - gap * (count - 1)) / count)
  const top = size.height * 0.28
  return Array.from({ length: count }, (_, i) => ({
    x: (size.width - width) / 2,
    y: top + i * (height + gap),
    width,
    height,
  }))
}

export function rectAt(rects: readonly Rect[], point: Point): number {
  return rects.findIndex(
    (r) =>
      point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height,
  )
}
