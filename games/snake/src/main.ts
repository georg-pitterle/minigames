import {
  createAudio,
  createScoreStore,
  type InputState,
  loadFaces,
  mountHomeButton,
  nextFaceIndex,
  type Renderer,
  runGame,
  type Scene,
  urlsByFileName,
} from '@walker/core'
import faceList from '../../../assets/faces.json'
import { drawFood, drawSnake } from './draw'
import { createGame, type SnakeState, tick, turn } from './logic'

const GAME_ID = 'snake'
const COLS = 20
const ROWS = 20
const STEP_SECONDS = 0.12
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

// Fehlen die privaten Fotos (frischer Klon), ist diese Zuordnung leer; der Build scheitert nicht.
const photoUrls = urlsByFileName(
  import.meta.glob<string>('/assets/personal_images/*.{jpg,jpeg,png,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)

/**
 * main.ts ist die Kompositionswurzel: hier darf Math.random in die
 * reine Logik hineingereicht werden. logic.ts ruft es nie selbst.
 */
class SnakeScene implements Scene {
  #state: SnakeState = createGame({ cols: COLS, rows: ROWS, rng: Math.random })
  /** Die Schlange steht, bis jemand wischt oder eine Taste drückt — sonst ist sie tot, bevor das Handy richtig liegt. */
  #waiting = true
  #elapsed = 0
  #clock = 0
  #scores = createScoreStore()
  #audio = createAudio()
  #best = 0
  #faces: HTMLCanvasElement[] = []
  #faceIndex: number | null = null
  #foodKey = ''
  #home = mountHomeButton()

  constructor() {
    this.#home.hide()
    this.#best = this.#scores.best(GAME_ID)
    void loadFaces(faceList, photoUrls).then((faces) => {
      this.#faces = faces
      this.#faceIndex = nextFaceIndex(null, faces.length, Math.random)
    })
  }

  update(dt: number, input: InputState): void {
    this.#clock += dt

    for (const direction of DIRECTIONS) {
      if (!input.wasPressed(direction)) continue
      this.#state = turn(this.#state, direction)
      this.#waiting = false
    }

    if (this.#state.over) {
      if (input.wasPressed('fire')) {
        this.#state = createGame({ cols: COLS, rows: ROWS, rng: Math.random })
        this.#elapsed = 0
        this.#waiting = true
      }
      this.#syncHome()
      this.#syncFood()
      return
    }

    if (this.#waiting) {
      if (input.wasPressed('fire')) this.#waiting = false
      this.#syncHome()
      this.#syncFood()
      return
    }

    this.#elapsed += dt
    while (this.#elapsed >= STEP_SECONDS) {
      this.#elapsed -= STEP_SECONDS
      const scoreBefore = this.#state.score
      this.#state = tick(this.#state, Math.random)

      if (this.#state.score > scoreBefore) {
        this.#audio.play({ freq: 660, durationMs: 60 })
      }
      if (this.#state.over) {
        this.#audio.play({ freq: 110, durationMs: 260, type: 'sawtooth' })
        this.#best = this.#scores.submit(GAME_ID, this.#state.score)
      }
    }

    this.#syncHome()
    this.#syncFood()
  }

  /** Der Weg zurück zum Portal erscheint erst nach dem Spielende. */
  #syncHome(): void {
    if (this.#state.over) this.#home.show()
    else this.#home.hide()
  }

  /** Neues Futter an neuer Stelle bekommt ein neues Gesicht. */
  #syncFood(): void {
    const key = `${this.#state.food.x},${this.#state.food.y}`
    if (key === this.#foodKey) return
    this.#foodKey = key
    this.#faceIndex = nextFaceIndex(this.#faceIndex, this.#faces.length, Math.random)
  }

  render(g: Renderer): void {
    const state = this.#state
    // Mindestens 1: Ein Canvas unter 40 px Höhe ergäbe sonst eine negative Zelle,
    // und ctx.arc wirft bei negativem Radius.
    const cell = Math.max(1, Math.floor(Math.min(g.width, g.height - 40) / Math.max(COLS, ROWS)))
    const boardWidth = cell * COLS
    const boardHeight = cell * ROWS
    const board = {
      offsetX: Math.floor((g.width - boardWidth) / 2),
      offsetY: Math.floor((g.height - boardHeight) / 2) + 12,
      cell,
    }

    g.clear('#0e1116')
    g.rect(board.offsetX, board.offsetY, boardWidth, boardHeight, '#151a21')

    const face = this.#faceIndex === null ? null : (this.#faces[this.#faceIndex] ?? null)
    drawFood(g, board, state.food, face)
    drawSnake(g, board, state.body, state.direction, this.#clock)

    g.text(`Score ${state.score}   Best ${this.#best}`, board.offsetX, board.offsetY - 12, {
      color: '#9aa4b2',
      size: 14,
    })

    const message = state.over
      ? 'Game over — tippen oder Leertaste'
      : this.#waiting
        ? 'Wischen oder Pfeiltaste'
        : null
    if (message) {
      g.text(message, g.width / 2, g.height / 2, {
        color: '#e6e9ee',
        size: 20,
        align: 'center',
        baseline: 'middle',
      })
    }
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new SnakeScene() })
