import type { InputState } from './input'
import { createInput } from './input'
import type { LoopHandle } from './loop'
import { runLoop } from './loop'
import type { Renderer } from './renderer'
import { createRenderer } from './renderer'

export interface Scene {
  /** Gibt eine Szene zurück, um zu wechseln — sonst nichts. */
  // biome-ignore lint/suspicious/noConfusingVoidType: contract specifies `Scene | void`, not `| undefined`
  update(dt: number, input: InputState): Scene | void
  render(g: Renderer, alpha: number): void
}

export function stepScene(current: Scene, dt: number, input: InputState): Scene {
  return current.update(dt, input) ?? current
}

export type GameOptions = {
  canvas: HTMLCanvasElement
  scene: Scene
  tickRate?: number
}

export function runGame(options: GameOptions): LoopHandle {
  const { canvas, scene, tickRate = 60 } = options
  const { renderer, dispose: disposeRenderer } = createRenderer(canvas)
  const input = createInput({ keyboard: window, touch: canvas })

  let current = scene

  const loop = runLoop({
    tickRate,
    update: (dt) => {
      current = stepScene(current, dt, input.snapshot())
    },
    render: (alpha) => current.render(renderer, alpha),
  })

  return {
    stop() {
      loop.stop()
      input.dispose()
      disposeRenderer()
    },
  }
}
