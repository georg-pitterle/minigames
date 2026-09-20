import { type InputState, type Renderer, runGame, type Scene } from '@walker/core'
import { drawWorld } from './draw'
import { createRun, type RunState } from './logic'

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Eingaben und Math.random
 * in die reine Logik. logic.ts ruft nichts davon selbst.
 */
class RennerScene implements Scene {
  #state: RunState = createRun()

  update(_dt: number, _input: InputState): void {}

  render(g: Renderer): void {
    drawWorld(g, this.#state)
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new RennerScene() })
