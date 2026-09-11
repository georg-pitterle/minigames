export type Action = 'up' | 'down' | 'left' | 'right' | 'fire' | 'pause'

export type InputState = {
  isDown(action: Action): boolean
  wasPressed(action: Action): boolean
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

export class ActionTracker {
  #held = new Set<Action>()
  #taps = new Set<Action>()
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

  /** Friert den Zustand für einen Update-Schritt ein. */
  snapshot(): InputState {
    const down: ReadonlySet<Action> = new Set([...this.#held, ...this.#taps])
    const previous = this.#previous
    this.#previous = down
    this.#taps.clear()

    return {
      isDown: (action) => down.has(action),
      wasPressed: (action) => down.has(action) && !previous.has(action),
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

    const onTouchStart = (event: Event) => {
      const point = (event as TouchEvent).changedTouches[0]
      if (!point) return
      startX = point.clientX
      startY = point.clientY
    }
    const onTouchEnd = (event: Event) => {
      const point = (event as TouchEvent).changedTouches[0]
      if (!point) return
      event.preventDefault()
      tracker.tap(swipeToAction(point.clientX - startX, point.clientY - startY))
    }

    touch.addEventListener('touchstart', onTouchStart, { passive: true })
    touch.addEventListener('touchend', onTouchEnd)
    cleanups.push(() => {
      touch.removeEventListener('touchstart', onTouchStart)
      touch.removeEventListener('touchend', onTouchEnd)
    })
  }

  return {
    snapshot: () => tracker.snapshot(),
    dispose: () => {
      for (const cleanup of cleanups) cleanup()
    },
  }
}
