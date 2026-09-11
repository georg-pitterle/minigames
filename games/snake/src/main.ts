import {
  createAudio,
  createScoreStore,
  type InputState,
  type Renderer,
  runGame,
  type Scene,
} from '@walker/core'
import { createGame, type SnakeState, tick, turn } from './logic'

const GAME_ID = 'snake'
const COLS = 20
const ROWS = 20
const STEP_SECONDS = 0.12
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

/**
 * main.ts ist die Kompositionswurzel: hier darf Math.random in die
 * reine Logik hineingereicht werden. logic.ts ruft es nie selbst.
 */
class SnakeScene implements Scene {
  #state: SnakeState = createGame({ cols: COLS, rows: ROWS, rng: Math.random })
  #elapsed = 0
  #scores = createScoreStore()
  #audio = createAudio()
  #best = 0

  constructor() {
    this.#best = this.#scores.best(GAME_ID)
  }

  update(dt: number, input: InputState): void {
    for (const direction of DIRECTIONS) {
      if (input.wasPressed(direction)) this.#state = turn(this.#state, direction)
    }

    if (this.#state.over) {
      if (input.wasPressed('fire')) {
        this.#state = createGame({ cols: COLS, rows: ROWS, rng: Math.random })
        this.#elapsed = 0
      }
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
  }

  render(g: Renderer): void {
    const state = this.#state
    const cell = Math.floor(Math.min(g.width, g.height - 40) / Math.max(COLS, ROWS))
    const boardWidth = cell * COLS
    const boardHeight = cell * ROWS
    const offsetX = Math.floor((g.width - boardWidth) / 2)
    const offsetY = Math.floor((g.height - boardHeight) / 2) + 12

    g.clear('#0e1116')
    g.rect(offsetX, offsetY, boardWidth, boardHeight, '#151a21')
    g.rect(offsetX + state.food.x * cell, offsetY + state.food.y * cell, cell, cell, '#e5484d')

    state.body.forEach((segment, index) => {
      g.rect(
        offsetX + segment.x * cell + 1,
        offsetY + segment.y * cell + 1,
        cell - 2,
        cell - 2,
        index === 0 ? '#8ce99a' : '#40c057',
      )
    })

    g.text(`Score ${state.score}   Best ${this.#best}`, offsetX, offsetY - 12, {
      color: '#9aa4b2',
      size: 14,
    })

    if (state.over) {
      g.text('Game over — Leertaste für neu', g.width / 2, g.height / 2, {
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
