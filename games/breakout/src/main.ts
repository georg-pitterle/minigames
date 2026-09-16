import { mountHomeButton, type Renderer, runGame, type Scene } from '@walker/core'

/** Vorläufig: leeres Spielfeld mit Haus-Knopf. Task 7 ersetzt diese Szene. */
class BreakoutScene implements Scene {
  #home = mountHomeButton()

  update(): void {
    this.#home.show()
  }

  render(g: Renderer): void {
    g.clear('#14213d')
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new BreakoutScene() })
