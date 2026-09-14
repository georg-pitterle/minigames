export type Action = 'up' | 'down' | 'left' | 'right' | 'fire' | 'pause'

export type Point = { x: number; y: number }

export type InputState = {
  isDown(action: Action): boolean
  wasPressed(action: Action): boolean
  /**
   * Berührungen und Klicks seit dem letzten Schritt, in CSS-Pixeln relativ zum `touch`-Ziel.
   * Gilt genau einen Frame.
   */
  readonly taps: readonly Point[]
}

const KEY_MAP: Record<string, Action> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'fire',
  Enter: 'fire',
  Escape: 'pause',
  KeyP: 'pause',
}

export function keyToAction(code: string): Action | null {
  return KEY_MAP[code] ?? null
}

/** Kurze Berührung ist ein Tap (fire), längere Bewegung eine Richtung. */
export function swipeToAction(dx: number, dy: number, threshold = 24): Action {
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return 'fire'
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'down' : 'up'
}

/** Rechnet Client-Koordinaten in Koordinaten relativ zur linken oberen Ecke des Ziels um. */
export function toLocalPoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number },
): Point {
  return { x: clientX - rect.left, y: clientY - rect.top }
}

export class ActionTracker {
  #held = new Set<Action>()
  #taps = new Set<Action>()
  #points: Point[] = []
  #previous: ReadonlySet<Action> = new Set()

  press(action: Action): void {
    this.#held.add(action)
  }

  release(action: Action): void {
    this.#held.delete(action)
  }

  /** Einmaliger Druck, der genau einen Frame lang gilt. */
  tap(action: Action): void {
    this.#taps.add(action)
  }

  /** Position eines Tipps, gilt genau einen Frame. */
  point(position: Point): void {
    this.#points.push({ x: position.x, y: position.y })
  }

  /** Friert den Zustand für einen Update-Schritt ein. */
  snapshot(): InputState {
    const down: ReadonlySet<Action> = new Set([...this.#held, ...this.#taps])
    const previous = this.#previous
    const taps: readonly Point[] = this.#points
    this.#previous = down
    this.#taps.clear()
    this.#points = []

    return {
      isDown: (action) => down.has(action),
      wasPressed: (action) => down.has(action) && !previous.has(action),
      taps,
    }
  }
}

export type InputSource = {
  snapshot(): InputState
  dispose(): void
}

export function createInput(
  options: { keyboard?: EventTarget; touch?: EventTarget } = {},
): InputSource {
  const tracker = new ActionTracker()
  const cleanups: Array<() => void> = []
  const { keyboard, touch } = options

  if (keyboard) {
    const onKeyDown = (event: Event) => {
      const action = keyToAction((event as KeyboardEvent).code)
      if (!action) return
      event.preventDefault()
      tracker.press(action)
      // Auch als Tap vormerken: Wird die Taste noch vor dem nächsten snapshot() losgelassen,
      // wäre sie sonst aus #held verschwunden, bevor sie je jemand gesehen hat.
      tracker.tap(action)
    }
    const onKeyUp = (event: Event) => {
      const action = keyToAction((event as KeyboardEvent).code)
      if (!action) return
      tracker.release(action)
    }

    keyboard.addEventListener('keydown', onKeyDown)
    keyboard.addEventListener('keyup', onKeyUp)
    cleanups.push(() => {
      keyboard.removeEventListener('keydown', onKeyDown)
      keyboard.removeEventListener('keyup', onKeyUp)
    })
  }

  if (touch) {
    let startX = 0
    let startY = 0
    let swiped = false

    const onTouchStart = (event: Event) => {
      const point = (event as TouchEvent).changedTouches[0]
      if (!point) return
      startX = point.clientX
      startY = point.clientY
      swiped = false
    }
    // Die Richtung zählt, sobald der Finger weit genug gewandert ist — nicht erst beim Loslassen.
    // Danach wandert der Ursprung mit, damit eine Berührung mehrere Kurven fahren kann.
    const onTouchMove = (event: Event) => {
      const point = (event as TouchEvent).changedTouches[0]
      if (!point) return
      const action = swipeToAction(point.clientX - startX, point.clientY - startY)
      if (action === 'fire') return
      tracker.tap(action)
      startX = point.clientX
      startY = point.clientY
      swiped = true
    }
    const onTouchEnd = (event: Event) => {
      const point = (event as TouchEvent).changedTouches[0]
      if (!point) return
      event.preventDefault()
      const action = swipeToAction(point.clientX - startX, point.clientY - startY)
      // Das Ende einer Wischgeste ist kein Tipp.
      if (swiped && action === 'fire') return
      tracker.tap(action)
    }

    // Im Browser ist das Ziel das Canvas. Ein reines EventTarget, etwa in Tests, hat kein Rechteck.
    const origin = (): { left: number; top: number } => {
      const target = touch as { getBoundingClientRect?: () => { left: number; top: number } }
      return typeof target.getBoundingClientRect === 'function'
        ? target.getBoundingClientRect()
        : { left: 0, top: 0 }
    }
    // pointerdown statt touchend: Der Tipp zählt sofort bei Berührung, jeder Finger einzeln,
    // und ein Mausklick erzeugt dasselbe Ereignis.
    const onPointerDown = (event: Event) => {
      const { clientX, clientY } = event as PointerEvent
      tracker.point(toLocalPoint(clientX, clientY, origin()))
    }

    touch.addEventListener('touchstart', onTouchStart, { passive: true })
    touch.addEventListener('touchmove', onTouchMove, { passive: true })
    touch.addEventListener('touchend', onTouchEnd)
    touch.addEventListener('pointerdown', onPointerDown)
    cleanups.push(() => {
      touch.removeEventListener('touchstart', onTouchStart)
      touch.removeEventListener('touchmove', onTouchMove)
      touch.removeEventListener('touchend', onTouchEnd)
      touch.removeEventListener('pointerdown', onPointerDown)
    })
  }

  return {
    snapshot: () => tracker.snapshot(),
    dispose: () => {
      for (const cleanup of cleanups) cleanup()
    },
  }
}
