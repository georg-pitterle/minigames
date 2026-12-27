import {
  createAudio,
  createScoreStore,
  type InputState,
  mountHomeButton,
  type Renderer,
  runGame,
  type Scene,
} from '@walker/core'
import { createBackdrop } from './backdrop'
import { drawField, type View } from './draw'
import { advanceEffects, type Effect } from './effects'
import { drawCards, drawEnd, drawPause, drawStart, drawStatus } from './hud'
import { cardRects, rectAt } from './layout'
import { chooseCard, createGame, type GameEvent, type GameState, proceed, step } from './logic'
import { type Size, unproject } from './projection'
import { SOUNDS } from './sounds'
import { createSprites } from './sprites'

const GAME_ID = 'outnumbered'

class BattleScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: GameState = createGame(Math.random)
  #effects: Effect[] = []
  #sprites = createSprites()
  #backdrop: { key: string; image: HTMLCanvasElement } | null = null
  #audio = createAudio()
  #played = new Map<GameEvent['kind'], number>()
  #scores = createScoreStore()
  #best = this.#scores.best(GAME_ID)
  #clock = 0
  #paused = false
  /** Nur ein in der Schlacht begonnener Zug lenkt, nicht der Finger, der noch auf einer Karte liegt. */
  #dragging = false
  #focus = 1

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    // Mitten in der Schlacht erst Pause, dann Portal: Ein Fehltipp soll den Lauf nicht kosten.
    mountHomeButton({
      href: import.meta.env.BASE_URL,
      onPress: () => {
        if (this.#paused || this.#state.phase !== 'schlacht') {
          this.#submit()
          return false
        }
        this.#paused = true
        return true
      },
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.#state.phase === 'schlacht') this.#paused = true
    })
  }

  update(dt: number, input: InputState): void {
    const size: Size = { width: this.#canvas.clientWidth, height: this.#canvas.clientHeight }
    const tap = input.taps.at(-1)
    const fire = input.wasPressed('fire')

    if (!input.drag || this.#paused || this.#state.phase !== 'schlacht') this.#dragging = false

    if (this.#paused) {
      if (tap || fire || input.wasPressed('pause')) this.#paused = false
      return
    }
    if (input.wasPressed('pause') && this.#state.phase === 'schlacht') {
      this.#paused = true
      return
    }

    this.#clock += dt
    let target: number | null = null
    if (this.#state.phase === 'schlacht') {
      if (tap && input.drag) this.#dragging = true
      const point = this.#dragging ? input.drag : tap
      if (point) target = unproject(point, size).x
    } else if (this.#state.phase === 'karten') {
      this.#pickCard(input, size)
    } else if (tap || fire) {
      const before = this.#state
      this.#state = proceed(before, Math.random)
      if (before.phase === 'aus' && this.#state !== before) this.#effects = []
    }

    const steer = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0)
    const before = this.#state.phase
    this.#state = step(this.#state, { dt, steer: steer as -1 | 0 | 1, target }, Math.random)
    if (before === 'schlacht' && this.#state.phase !== before) {
      this.#focus = 1
      this.#submit()
    }
    this.#effects = advanceEffects(this.#effects, this.#state.events, dt, Math.random)
    for (const event of this.#state.events) this.#play(event.kind)
  }

  #pickCard(input: InputState, size: Size): void {
    const count = this.#state.hand.length
    const back = input.wasPressed('left') || input.wasPressed('up')
    const forth = input.wasPressed('right') || input.wasPressed('down')
    this.#focus = (this.#focus + (forth ? 1 : 0) + (back ? count - 1 : 0)) % count
    const tapped = input.taps
      .map((point) => rectAt(cardRects(size, count), point))
      .find((index) => index >= 0)
    const index = tapped ?? (input.wasPressed('fire') ? this.#focus : -1)
    if (index >= 0) this.#state = chooseCard(this.#state, index, Math.random)
  }

  #submit(): void {
    this.#best = this.#scores.submit(GAME_ID, this.#state.kills)
  }

  #play(kind: GameEvent['kind']): void {
    const { every, ...beep } = SOUNDS[kind]
    if (this.#clock - (this.#played.get(kind) ?? Number.NEGATIVE_INFINITY) < every) return
    this.#played.set(kind, this.#clock)
    this.#audio.play(beep)
  }

  #ground(size: Size, pixelRatio: number): HTMLCanvasElement {
    const key = `${size.width}x${size.height}@${pixelRatio}`
    if (this.#backdrop?.key !== key) {
      this.#backdrop = { key, image: createBackdrop(size, pixelRatio) }
    }
    return this.#backdrop.image
  }

  render(g: Renderer): void {
    const size: Size = { width: g.width, height: g.height }
    if (size.width <= 0 || size.height <= 0) return
    const { context: c } = g
    const state = this.#state
    // Mehr als zwei Gerätepixel je Punkt sieht man nicht, kosten aber Speicher.
    const ground = this.#ground(size, Math.min(2, c.getTransform().a))
    g.sprite(ground, 0, 0, size.width, size.height)

    const view: View = { c, size, clock: this.#clock, sprites: this.#sprites }
    drawField(view, state, this.#effects)
    c.save()
    if (state.phase === 'start') drawStart(c, size)
    else drawStatus(c, state, this.#best, size)
    if (state.phase === 'karten') drawCards(c, state, this.#focus, size)
    if (state.phase === 'sieg' || state.phase === 'aus') drawEnd(c, state, this.#best, size)
    if (this.#paused) drawPause(c, size)
    c.restore()
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new BattleScene(canvas) })
