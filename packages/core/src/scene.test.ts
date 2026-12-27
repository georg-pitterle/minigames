import { describe, expect, it } from 'vitest'
import type { Renderer, Scene } from './index'
import type { InputState } from './input'
import { stepScene } from './scene'

const noInput: InputState = {
  isDown: () => false,
  wasPressed: () => false,
  taps: [],
  drag: null,
}

function makeScene(next?: Scene): Scene & { updates: number } {
  return {
    updates: 0,
    update(_dt: number, _input: InputState) {
      this.updates += 1
      return next
    },
    render(_g: Renderer, _alpha: number) {},
  }
}

describe('stepScene', () => {
  it('behält die Szene, wenn update nichts zurückgibt', () => {
    const scene = makeScene()
    expect(stepScene(scene, 1 / 60, noInput)).toBe(scene)
  })

  it('wechselt zur zurückgegebenen Szene', () => {
    const target = makeScene()
    const scene = makeScene(target)
    expect(stepScene(scene, 1 / 60, noInput)).toBe(target)
  })

  it('ruft update genau einmal auf', () => {
    const scene = makeScene()
    stepScene(scene, 1 / 60, noInput)
    expect(scene.updates).toBe(1)
  })
})
