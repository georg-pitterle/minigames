import { type InputState, type Renderer, runGame, type Scene } from '@walker/core'
import { drawWorld } from './draw'
import { createRun, type RunState, step } from './logic'

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Eingaben und Math.random
 * in die reine Logik. logic.ts ruft nichts davon selbst.
 */
class RennerScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: RunState = createRun()

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
  }

  update(dt: number, input: InputState): void {
    // Ein Tipp irgendwo zählt wie die Sprungtaste — am Handy gibt es nur Tipps.
    const jump = input.wasPressed('fire') || input.wasPressed('up') || input.taps.length > 0

    this.#state = step(
      this.#state,
      {
        dt,
        jump,
        field: { width: this.#canvas.clientWidth, height: this.#canvas.clientHeight },
        faceCount: 0,
      },
      Math.random,
    )
  }

  render(g: Renderer): void {
    drawWorld(g, this.#state)
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new RennerScene(canvas) })
