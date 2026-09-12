export type TextOptions = {
  color?: string
  size?: number
  align?: CanvasTextAlign
  baseline?: CanvasTextBaseline
  font?: string
}

export type Renderer = {
  readonly width: number
  readonly height: number
  /**
   * Roher Canvas2D-Kontext, bereits auf CSS-Pixel skaliert. Notausgang für alles, was
   * `rect`/`sprite`/`text` nicht abdecken. Nutzung immer mit `save()`/`restore()` klammern.
   */
  readonly context: CanvasRenderingContext2D
  clear(color?: string): void
  rect(x: number, y: number, w: number, h: number, color: string): void
  sprite(image: CanvasImageSource, x: number, y: number, w?: number, h?: number): void
  text(value: string, x: number, y: number, options?: TextOptions): void
}

export type CreatedRenderer = {
  renderer: Renderer
  dispose(): void
}

/**
 * Dünne Canvas2D-Hülle. Alle Koordinaten sind CSS-Pixel;
 * die Skalierung auf die Geräteauflösung passiert intern.
 */
export function createRenderer(canvas: HTMLCanvasElement): CreatedRenderer {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas2D-Kontext nicht verfügbar')

  const resize = () => {
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(canvas.clientWidth * dpr)
    canvas.height = Math.round(canvas.clientHeight * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // ResizeObserver statt window-resize: feuert auch beim ersten Layout und bei Größenänderungen,
  // die das Fenster nicht betreffen. Ohne das bleibt ein noch nicht ausgelegtes Canvas 0×0.
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  const renderer: Renderer = {
    get width() {
      return canvas.clientWidth
    },
    get height() {
      return canvas.clientHeight
    },
    context: ctx,
    clear(color = '#000') {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    },
    rect(x, y, w, h, color) {
      ctx.fillStyle = color
      ctx.fillRect(x, y, w, h)
    },
    sprite(image, x, y, w, h) {
      if (w === undefined || h === undefined) ctx.drawImage(image, x, y)
      else ctx.drawImage(image, x, y, w, h)
    },
    text(value, x, y, options = {}) {
      const {
        color = '#fff',
        size = 16,
        align = 'left',
        baseline = 'alphabetic',
        font = 'system-ui, sans-serif',
      } = options
      ctx.fillStyle = color
      ctx.font = `${size}px ${font}`
      ctx.textAlign = align
      ctx.textBaseline = baseline
      ctx.fillText(value, x, y)
    },
  }

  return {
    renderer,
    dispose() {
      observer.disconnect()
    },
  }
}
