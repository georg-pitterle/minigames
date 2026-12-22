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
import { drawCard, drawHud, drawPlayHint, drawTable } from './draw'
import {
  type Card,
  CELEBRATION_LOCK,
  cardLayout,
  createGame,
  type MemoryState,
  step,
} from './logic'

// Fehlen die privaten Fotos (frischer Klon), ist diese Zuordnung leer; der Build scheitert nicht.
const photoUrls = urlsByFileName(
  import.meta.glob<string>('/assets/personal_images/*.{jpg,jpeg,png,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)

const TONE_GAIN = 0.08

type Note = { at: number; freq: number; durationMs: number }

/** Zwei Töne aufwärts: ein Paar gefunden. */
const MATCH: readonly Note[] = [
  { at: 0, freq: 659, durationMs: 90 },
  { at: 0.09, freq: 988, durationMs: 180 },
]

/** Zwei Töne abwärts, leise und kurz: kein Paar, kein Drama. */
const MISMATCH: readonly Note[] = [
  { at: 0, freq: 392, durationMs: 90 },
  { at: 0.1, freq: 330, durationMs: 140 },
]

/** C5, E5, G5, C6 — aufsteigend, der letzte Ton lang. */
const FANFARE: readonly Note[] = [
  { at: 0, freq: 523, durationMs: 140 },
  { at: 0.15, freq: 659, durationMs: 140 },
  { at: 0.3, freq: 784, durationMs: 140 },
  { at: 0.45, freq: 1047, durationMs: 420 },
]

const countUp = (cards: readonly Card[]) => cards.filter((card) => card.up).length
const countFound = (cards: readonly Card[]) => cards.filter((card) => card.found !== null).length

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Tipps und Math.random
 * in die reine Logik. logic.ts ruft nichts davon selbst.
 */
class MemoryScene implements Scene {
  #canvas: HTMLCanvasElement
  /** Ausgeteilt wird erst, wenn die Gesichter geladen sind: Die Karten legen ihre Bilder beim Austeilen fest. */
  #state: MemoryState | null = null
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
      this.#state = createGame(faces.length, Math.random)
    })
  }

  update(dt: number, input: InputState): void {
    this.#clock += dt
    const before = this.#state
    if (!before) return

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

    if (after.round === before.round) this.#sound(before, after)
    this.#playDueNotes()
  }

  #sound(before: MemoryState, after: MemoryState): void {
    if (before.phase === 'playing' && after.phase === 'celebrating') this.#queue(FANFARE, 0.25)
    if (countFound(after.cards) > countFound(before.cards)) this.#queue(MATCH, 0.15)
    else if (before.hideIn === null && after.hideIn !== null) this.#queue(MISMATCH, 0.15)

    if (countUp(after.cards) > countUp(before.cards)) {
      this.#audio.play({ freq: 880, durationMs: 40, type: 'triangle', gain: TONE_GAIN })
    }
  }

  /** Paar-Töne warten, bis die zweite Karte sich gedreht hat. */
  #queue(notes: readonly Note[], delay: number): void {
    const start = this.#clock + delay
    this.#notes = [...this.#notes, ...notes.map((note) => ({ ...note, at: start + note.at }))]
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
    drawTable(g)
    const state = this.#state
    if (!state) return

    const layout = cardLayout(state.cards.length, { width: g.width, height: g.height })
    state.cards.forEach((card, index) => {
      const rect = layout.cards[index]
      if (!rect) return
      const face = card.picture.kind === 'face' ? (this.#faces[card.picture.index] ?? null) : null
      drawCard(g.context, { rect, card, face, clock: this.#clock })
    })
    drawHud(g, state.round, state.cards.length / 2, countFound(state.cards) / 2)

    if (state.phase === 'celebrating') drawPlayHint(g, state.phaseTime, this.#clock)
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new MemoryScene(canvas) })
