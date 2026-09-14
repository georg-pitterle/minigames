import { describe, expect, it } from 'vitest'
import { ActionTracker, createInput, keyToAction, swipeToAction, toLocalPoint } from './input'

describe('keyToAction', () => {
  it('bildet Pfeiltasten und WASD auf dieselben Aktionen ab', () => {
    expect(keyToAction('ArrowUp')).toBe('up')
    expect(keyToAction('KeyW')).toBe('up')
    expect(keyToAction('Space')).toBe('fire')
  })

  it('liefert null für unbelegte Tasten', () => {
    expect(keyToAction('KeyZ')).toBeNull()
  })
})

describe('swipeToAction', () => {
  it('deutet kurze Berührungen als fire', () => {
    expect(swipeToAction(3, -2)).toBe('fire')
  })

  it('nimmt die dominante Achse', () => {
    expect(swipeToAction(80, 10)).toBe('right')
    expect(swipeToAction(-80, 10)).toBe('left')
    expect(swipeToAction(10, 80)).toBe('down')
    expect(swipeToAction(10, -80)).toBe('up')
  })
})

describe('toLocalPoint', () => {
  it('zieht die linke obere Ecke des Ziels ab', () => {
    expect(toLocalPoint(110, 220, { left: 10, top: 20 })).toEqual({ x: 100, y: 200 })
  })
})

describe('ActionTracker', () => {
  it('meldet gehaltene Tasten als isDown', () => {
    const tracker = new ActionTracker()
    tracker.press('up')
    expect(tracker.snapshot().isDown('up')).toBe(true)
  })

  it('meldet wasPressed nur im ersten Frame', () => {
    const tracker = new ActionTracker()
    tracker.press('up')
    expect(tracker.snapshot().wasPressed('up')).toBe(true)
    expect(tracker.snapshot().wasPressed('up')).toBe(false)
  })

  it('beendet isDown nach release', () => {
    const tracker = new ActionTracker()
    tracker.press('fire')
    tracker.snapshot()
    tracker.release('fire')
    expect(tracker.snapshot().isDown('fire')).toBe(false)
  })

  it('lässt einen tap genau einen Frame gelten', () => {
    const tracker = new ActionTracker()
    tracker.tap('left')
    const first = tracker.snapshot()
    expect(first.isDown('left')).toBe(true)
    expect(first.wasPressed('left')).toBe(true)
    expect(tracker.snapshot().isDown('left')).toBe(false)
  })

  it('gibt vorgemerkte Positionen genau einen Frame heraus', () => {
    const tracker = new ActionTracker()
    tracker.point({ x: 3, y: 4 })
    tracker.point({ x: 5, y: 6 })
    expect(tracker.snapshot().taps).toEqual([
      { x: 3, y: 4 },
      { x: 5, y: 6 },
    ])
    expect(tracker.snapshot().taps).toEqual([])
  })
})

function keyEvent(type: string, code: string): Event {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, { code })
  return event
}

function touchEvent(type: string, x: number, y: number): Event {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, { changedTouches: [{ clientX: x, clientY: y }] })
  return event
}

function pointerEvent(x: number, y: number): Event {
  const event = new Event('pointerdown', { cancelable: true })
  Object.assign(event, { clientX: x, clientY: y })
  return event
}

describe('createInput', () => {
  it('verliert keinen Tastendruck, der vor dem nächsten Frame endet', () => {
    const keyboard = new EventTarget()
    const input = createInput({ keyboard })

    keyboard.dispatchEvent(keyEvent('keydown', 'ArrowUp'))
    keyboard.dispatchEvent(keyEvent('keyup', 'ArrowUp'))

    const frame = input.snapshot()
    expect(frame.wasPressed('up')).toBe(true)
    expect(input.snapshot().isDown('up')).toBe(false)

    input.dispose()
  })

  it('meldet eine gehaltene Taste über mehrere Frames, ohne wasPressed zu wiederholen', () => {
    const keyboard = new EventTarget()
    const input = createInput({ keyboard })

    keyboard.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    expect(input.snapshot().wasPressed('right')).toBe(true)

    const second = input.snapshot()
    expect(second.isDown('right')).toBe(true)
    expect(second.wasPressed('right')).toBe(false)

    keyboard.dispatchEvent(keyEvent('keyup', 'ArrowRight'))
    expect(input.snapshot().isDown('right')).toBe(false)

    input.dispose()
  })

  it('hört nach dispose nicht mehr zu', () => {
    const keyboard = new EventTarget()
    const input = createInput({ keyboard })

    input.dispose()
    keyboard.dispatchEvent(keyEvent('keydown', 'ArrowUp'))

    expect(input.snapshot().isDown('up')).toBe(false)
  })

  it('macht aus einer Wischgeste eine Richtung', () => {
    const touch = new EventTarget()
    const input = createInput({ touch })

    touch.dispatchEvent(touchEvent('touchstart', 10, 10))
    touch.dispatchEvent(touchEvent('touchend', 90, 14))

    expect(input.snapshot().wasPressed('right')).toBe(true)

    input.dispose()
  })

  it('hält eine Wischrichtung nicht über den Frame hinaus', () => {
    const touch = new EventTarget()
    const input = createInput({ touch })

    touch.dispatchEvent(touchEvent('touchstart', 10, 10))
    touch.dispatchEvent(touchEvent('touchend', 10, 90))

    expect(input.snapshot().isDown('down')).toBe(true)
    expect(input.snapshot().isDown('down')).toBe(false)

    input.dispose()
  })

  it('meldet die Richtung schon während der Finger noch liegt', () => {
    const touch = new EventTarget()
    const input = createInput({ touch })

    touch.dispatchEvent(touchEvent('touchstart', 10, 10))
    touch.dispatchEvent(touchEvent('touchmove', 10, 50))

    expect(input.snapshot().wasPressed('down')).toBe(true)

    input.dispose()
  })

  it('erlaubt mehrere Richtungen in einer Berührung', () => {
    const touch = new EventTarget()
    const input = createInput({ touch })

    touch.dispatchEvent(touchEvent('touchstart', 10, 10))
    touch.dispatchEvent(touchEvent('touchmove', 10, 50))
    input.snapshot()
    touch.dispatchEvent(touchEvent('touchmove', 60, 52))

    expect(input.snapshot().wasPressed('right')).toBe(true)

    input.dispose()
  })

  it('macht aus dem Loslassen nach einer Wischgeste kein fire', () => {
    const touch = new EventTarget()
    const input = createInput({ touch })

    touch.dispatchEvent(touchEvent('touchstart', 10, 10))
    touch.dispatchEvent(touchEvent('touchmove', 10, 50))
    input.snapshot()
    touch.dispatchEvent(touchEvent('touchend', 12, 52))

    expect(input.snapshot().isDown('fire')).toBe(false)

    input.dispose()
  })

  it('meldet ein pointerdown als Position in taps, genau einen Frame lang', () => {
    const touch = new EventTarget()
    const input = createInput({ touch })

    touch.dispatchEvent(pointerEvent(30, 40))

    expect(input.snapshot().taps).toEqual([{ x: 30, y: 40 }])
    expect(input.snapshot().taps).toEqual([])

    input.dispose()
  })

  it('rechnet taps relativ zur linken oberen Ecke des Ziels', () => {
    const touch = Object.assign(new EventTarget(), {
      getBoundingClientRect: () => ({ left: 10, top: 20 }),
    })
    const input = createInput({ touch })

    touch.dispatchEvent(pointerEvent(30, 40))

    expect(input.snapshot().taps).toEqual([{ x: 20, y: 20 }])

    input.dispose()
  })
})
