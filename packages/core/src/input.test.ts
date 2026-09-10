import { describe, expect, it } from 'vitest'
import { ActionTracker, keyToAction, swipeToAction } from './input'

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
})
