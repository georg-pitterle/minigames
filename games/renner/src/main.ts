import {
  createAudio,
  createScoreStore,
  type InputState,
  loadFaces,
  mountHomeButton,
  type Renderer,
  runGame,
  type Scene,
  urlsByFileName,
} from '@walker/core'
import faceList from '../../../assets/faces.json'
import { drawHud, drawOverBoard, drawWorld } from './draw'
import { createRun, OVER_LOCK, type RunState, score, step } from './logic'

// Fehlen die privaten Fotos (frischer Klon), ist diese Zuordnung leer; der Build scheitert nicht.
const photoUrls = urlsByFileName(
  import.meta.glob<string>('/assets/personal_images/*.{jpg,jpeg,png,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)

const GAME_ID = 'renner'
const TONE_GAIN = 0.07

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Eingaben und Math.random
 * in die reine Logik. logic.ts ruft nichts davon selbst.
 */
class RennerScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: RunState = createRun()
  #audio = createAudio()
  #scores = createScoreStore()
  #best = 0
  #faces: HTMLCanvasElement[] = []
  #home = mountHomeButton()

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    this.#home.hide()
    this.#best = this.#scores.best(GAME_ID)
    void loadFaces(faceList, photoUrls).then((faces) => {
      this.#faces = faces
    })
  }

  update(dt: number, input: InputState): void {
    // Ein Tipp irgendwo zählt wie die Sprungtaste — am Handy gibt es nur Tipps.
    const jump = input.wasPressed('fire') || input.wasPressed('up') || input.taps.length > 0

    const before = this.#state
    const after = step(
      before,
      {
        dt,
        jump,
        field: { width: this.#canvas.clientWidth, height: this.#canvas.clientHeight },
        faceCount: this.#faces.length,
      },
      Math.random,
    )
    this.#state = after

    // Der Haus-Knopf erscheint mit dem Hinweis auf der Tafel, nicht während des Laufs.
    if (after.phase === 'over' && after.phaseTime >= OVER_LOCK) this.#home.show()
    else this.#home.hide()

    this.#playSounds(before, after)

    // Der Punktestand des Laufs steht im Zustand vor dem Übergang; danach ist er zurückgesetzt.
    if (before.phase === 'running' && after.phase === 'over') {
      this.#best = this.#scores.submit(GAME_ID, score(before))
    }
  }

  #playSounds(before: RunState, after: RunState): void {
    if (before.runner.grounded && !after.runner.grounded) {
      this.#audio.play({ freq: 620, durationMs: 90, type: 'triangle', gain: TONE_GAIN })
    }
    if (after.stars > before.stars) {
      this.#audio.play({ freq: 1047, durationMs: 110, type: 'triangle', gain: TONE_GAIN })
    }
    if (after.lives < before.lives) {
      this.#audio.play({ freq: 180, durationMs: 200, type: 'square', gain: TONE_GAIN })
    }
    if (before.phase === 'running' && after.phase === 'over') {
      this.#audio.play({ freq: 120, durationMs: 420, type: 'sawtooth', gain: TONE_GAIN })
    }
  }

  render(g: Renderer): void {
    const state = this.#state
    const face = state.face === null ? null : (this.#faces[state.face] ?? null)

    drawWorld(g, state, face)
    drawHud(g, state, this.#best)
    if (state.phase === 'over') drawOverBoard(g, state, this.#best)
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new RennerScene(canvas) })
