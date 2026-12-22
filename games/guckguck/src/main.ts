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
import { drawMeadow, drawScore, drawSpot } from './draw'
import { createGame, type GuckState, peekHeight, spotLayout, step } from './logic'

// Fehlen die privaten Fotos (frischer Klon), ist diese Zuordnung leer; der Build scheitert nicht.
const photoUrls = urlsByFileName(
  import.meta.glob<string>('/assets/personal_images/*.{jpg,jpeg,png,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)

const TONE_GAIN = 0.08

/** Kleinkinder tippen überall hin. Zurück zum Portal geht es nur mit bewusstem Halten. */
const HOME_HOLD_SECONDS = 1

type Note = { at: number; freq: number; durationMs: number }

/** Kuckucksruf, zwei fallende Töne, wenn ein Gesicht hervorschaut. */
const CUCKOO: readonly Note[] = [
  { at: 0, freq: 784, durationMs: 180 },
  { at: 0.25, freq: 659, durationMs: 260 },
]

/** Kurzer Jubel aufwärts, wenn ein Gesicht gefunden ist. */
const CHEER: readonly Note[] = [
  { at: 0, freq: 523, durationMs: 90 },
  { at: 0.08, freq: 659, durationMs: 90 },
  { at: 0.16, freq: 784, durationMs: 90 },
  { at: 0.24, freq: 1047, durationMs: 240 },
]

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Tipps und Math.random
 * in die reine Logik. logic.ts ruft nichts davon selbst.
 */
class GuckScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: GuckState = createGame()
  #clock = 0
  #audio = createAudio()
  #faces: HTMLCanvasElement[] = []
  #notes: Note[] = []

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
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

    if (before.peek === null && after.peek !== null) this.#queue(CUCKOO)
    if (after.found > before.found) this.#queue(CHEER)
    if (after.wiggles.some((wiggle) => wiggle.age === 0)) {
      this.#audio.play({ freq: 196, durationMs: 90, type: 'triangle', gain: TONE_GAIN })
    }
    this.#playDueNotes()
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
    const layout = spotLayout({ width: g.width, height: g.height })

    drawMeadow(g)
    layout.centers.forEach((center, spot) => {
      const peek = state.peek?.spot === spot ? state.peek : null
      const wiggle = state.wiggles.find((entry) => entry.spot === spot)
      const face = peek?.face == null ? null : (this.#faces[peek.face] ?? null)
      drawSpot(g.context, {
        center,
        size: layout.size,
        height: peekHeight(peek),
        face,
        foundTime: peek?.phase === 'found' ? peek.time : null,
        wiggleAge: wiggle?.age ?? null,
        clock: this.#clock,
      })
    })
    drawScore(g, state.found)
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new GuckScene(canvas) })
mountHomeButton({ href: import.meta.env.BASE_URL, holdSeconds: HOME_HOLD_SECONDS })
