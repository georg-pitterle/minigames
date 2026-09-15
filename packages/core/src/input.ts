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
    // Eine Berührung auf dem Spielfeld darf die Seite nie bewegen: kein Scrollen, kein Gummiband,
    // kein Zoomen, kein Pull-to-Refresh. touch-action: none allein reicht nicht in jedem Browser.
    // Pointer-Ereignisse kommen trotzdem an, preventDefault unterdrückt nur Maus-Nachbildung und Gesten.
    const blockGesture = (event: Event) => {
      if (event.cancelable) event.preventDefault()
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

    touch.addEventListener('touchstart', blockGesture, { passive: false })
    touch.addEventListener('touchmove', blockGesture, { passive: false })
    touch.addEventListener('pointerdown', onPointerDown)
    cleanups.push(() => {
      touch.removeEventListener('touchstart', blockGesture)
      touch.removeEventListener('touchmove', blockGesture)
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
