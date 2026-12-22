import {
  createAudio,
  type InputState,
  mountHomeButton,
  type Renderer,
  runGame,
  type Scene,
} from '@walker/core'
import { drawBackground, drawHud, drawPlayHint, drawStream, drawTube, tubeOrigin } from './draw'
import {
  buttonLayout,
  CELEBRATION_LOCK,
  createGame,
  type FarbenState,
  isComplete,
  step,
  tubeLayout,
} from './logic'

const TONE_GAIN = 0.08

type Note = { at: number; freq: number; durationMs: number }

/** C5, E5, G5, C6 — aufsteigend, der letzte Ton lang. */
const FANFARE: readonly Note[] = [
  { at: 0, freq: 523, durationMs: 140 },
  { at: 0.15, freq: 659, durationMs: 140 },
  { at: 0.3, freq: 784, durationMs: 140 },
  { at: 0.45, freq: 1047, durationMs: 420 },
]

/** Gluckern beim Umfüllen: kurze Töne, je Einheit einer, aufwärts. */
function glug(amount: number, filled: number): Note[] {
  return Array.from({ length: amount }, (_, i) => ({
    at: i * 0.08,
    freq: 330 * 1.12 ** (filled - amount + i),
    durationMs: 60,
  }))
}

/** Ein fertiges Glas bekommt zwei helle Töne. */
const COMPLETE: readonly Note[] = [
  { at: 0.3, freq: 880, durationMs: 90 },
  { at: 0.4, freq: 1175, durationMs: 160 },
]

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Tipps und Math.random
 * in die reine Logik. logic.ts ruft nichts davon selbst.
 */
class FarbenScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: FarbenState = createGame(Math.random)
  #clock = 0
  #audio = createAudio()
  #notes: Note[] = []
  #home = mountHomeButton({ href: import.meta.env.BASE_URL })

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    this.#home.hide()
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
      },
      Math.random,
    )
    this.#state = after

    // Der Haus-Knopf erscheint zusammen mit dem ▶, also erst nach der Sperrzeit der Feier.
    if (after.phase === 'celebrating' && after.phaseTime >= CELEBRATION_LOCK) this.#home.show()
    else this.#home.hide()

    if (after.round === before.round) this.#sound(before, after)
    this.#playDueNotes()
  }

  #sound(before: FarbenState, after: FarbenState): void {
    const poured = after.pour !== null && after.pour.age === 0
    if (poured && after.pour) {
      const filled = after.tubes[after.pour.to]?.length ?? 0
      this.#queue(glug(after.pour.amount, filled))
    }
    const completeBefore = before.tubes.filter(isComplete).length
    const completeAfter = after.tubes.filter(isComplete).length
    if (poured && completeAfter > completeBefore) this.#queue(COMPLETE)
    if (before.phase === 'playing' && after.phase === 'celebrating') {
      this.#queue(FANFARE.map((note) => ({ ...note, at: note.at + 0.5 })))
    }

    if (after.selected !== null && after.selected !== before.selected) {
      this.#audio.play({ freq: 660, durationMs: 50, type: 'triangle', gain: TONE_GAIN })
    }
    if (after.shake && after.shake.age === 0) {
      this.#audio.play({ freq: 180, durationMs: 120, type: 'triangle', gain: TONE_GAIN })
    }
    if (!poured && after.history.length < before.history.length) {
      this.#audio.play({ freq: 440, durationMs: 80, type: 'triangle', gain: TONE_GAIN })
    }
  }

  #queue(notes: readonly Note[]): void {
    this.#notes = [...this.#notes, ...notes.map((note) => ({ ...note, at: this.#clock + note.at }))]
  }

  /** createAudio spielt sofort; Tonfolgen werden deshalb über die Szenen-Uhr getaktet. */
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
    const field = { width: g.width, height: g.height }
    const layout = tubeLayout(state.tubes.length, field)

    drawBackground(g)
    drawHud(g, state.round, buttonLayout(field), state.history.length > 0)

    state.tubes.forEach((tube, index) => {
      const rect = layout.tubes[index]
      if (!rect) return
      drawTube(g.context, {
        rect,
        tube,
        index,
        selected: state.selected === index,
        pour: state.pour,
        shake: state.shake,
      })
    })

    const { pour } = state
    const from = pour ? layout.tubes[pour.from] : undefined
    const to = pour ? layout.tubes[pour.to] : undefined
    if (pour && from && to) {
      const source = tubeOrigin({ rect: from, index: pour.from, selected: false, shake: null })
      drawStream(
        g.context,
        { x: source.x + from.width / 2, y: source.y },
        { x: to.x + to.width / 2, y: to.y + to.width * 0.3, width: to.width },
        pour,
      )
    }

    if (state.phase === 'celebrating') drawPlayHint(g, state.phaseTime, this.#clock)
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new FarbenScene(canvas) })
