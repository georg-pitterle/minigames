import {
  createAudio,
  type InputState,
  loadFaces,
  mountHomeButton,
  type Renderer,
  runGame,
  type Scene,
  urlsByFileName,
} from '@walker/core'
import faceList from '../../../assets/faces.json'
import { drawBalloon, drawConfetti, drawPlayHint, drawPops, drawProgress, drawSky } from './draw'
import { type BalloonsState, CELEBRATION_LOCK, createGame, step } from './logic'

// Fehlen die privaten Fotos (frischer Klon), ist diese Zuordnung leer; der Build scheitert nicht.
const photoUrls = urlsByFileName(
  import.meta.glob<string>('/assets/personal_images/*.{jpg,jpeg,png,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)

const POP_SOUNDS_PER_STEP = 3
const TONE_GAIN = 0.08

type Note = { at: number; freq: number; durationMs: number }

/** C5, E5, G5, C6 — aufsteigend, der letzte Ton lang. `at` relativ zum Beginn der Feier. */
const FANFARE: readonly Note[] = [
  { at: 0, freq: 523, durationMs: 140 },
  { at: 0.15, freq: 659, durationMs: 140 },
  { at: 0.3, freq: 784, durationMs: 140 },
  { at: 0.45, freq: 1047, durationMs: 420 },
]

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Tipps und Math.random
 * in die reine Logik. logic.ts ruft nichts davon selbst.
 */
class BalloonsScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: BalloonsState = createGame()
  #clock = 0
  #audio = createAudio()
  #faces: HTMLCanvasElement[] = []
  #notes: Note[] = []
  #home = mountHomeButton({ href: import.meta.env.BASE_URL })

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    this.#home.hide()
    void loadFaces(faceList, photoUrls).then((faces) => {
      this.#faces = faces
    })
  }

  update(dt: number, input: InputState): void {
    this.#clock += dt

    const before = this.#state
    const after = step(
      before,
      {
        dt,
        taps: input.taps,
        field: { width: this.#canvas.clientWidth, height: this.#canvas.clientHeight },
        faceCount: this.#faces.length,
      },
      Math.random,
    )
    this.#state = after

    // Der Haus-Knopf erscheint zusammen mit dem ▶, also erst nach der Sperrzeit der Feier.
    if (after.phase === 'celebrating' && after.phaseTime >= CELEBRATION_LOCK) this.#home.show()
    else this.#home.hide()

    // Beim Rundenwechsel fällt popped auf 0; das ergibt keinen Ton.
    const newlyPopped = Math.min(Math.max(after.popped - before.popped, 0), POP_SOUNDS_PER_STEP)
    for (let i = 0; i < newlyPopped; i += 1) {
      this.#audio.play({
        freq: 520 + Math.random() * 360,
        durationMs: 70,
        type: 'triangle',
        gain: TONE_GAIN,
      })
    }

    if (before.phase === 'playing' && after.phase === 'celebrating') {
      this.#notes = FANFARE.map((note) => ({ ...note, at: this.#clock + note.at }))
    }
    this.#playDueNotes()
  }

  /** createAudio spielt sofort; die Fanfare wird deshalb über die Szenen-Uhr getaktet. */
  #playDueNotes(): void {
    const due = this.#notes.filter((note) => note.at <= this.#clock)
    if (due.length === 0) return
    this.#notes = this.#notes.filter((note) => note.at > this.#clock)
    for (const note of due) {
      this.#audio.play({
        freq: note.freq,
        durationMs: note.durationMs,
        type: 'triangle',
        gain: TONE_GAIN,
      })
    }
  }

  render(g: Renderer): void {
    const state = this.#state

    drawSky(g)
    for (const balloon of state.balloons) {
      const face = balloon.face === null ? null : (this.#faces[balloon.face] ?? null)
      drawBalloon(g.context, balloon, face, this.#clock)
    }
    drawPops(g.context, state.pops)
    drawConfetti(g.context, state.confetti, state.phaseTime)
    drawProgress(g, state.goal, state.popped)
    g.text(`Runde ${state.round}`, 16, 30, { color: '#35506b', size: 16 })

    if (state.phase === 'celebrating' && state.phaseTime >= CELEBRATION_LOCK) {
      drawPlayHint(g, this.#clock)
    }
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new BalloonsScene(canvas) })
