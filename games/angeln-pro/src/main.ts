import {
  createAudio,
  type InputState,
  mountHomeButton,
  type Renderer,
  runGame,
  type Scene,
} from '@walker/core'
import { drawHud } from './draw-hud'
import { drawBackdrop, drawLevel } from './draw-level'
import { drawBook, drawCatch, drawIntro, drawMenu, drawOver } from './draw-menu'
import { drawRound, drawRoundHud } from './draw-round'
import type { View } from './draw-tools'
import { frameOf, pressAt, pressByKey, type Size } from './layout'
import { createGame, type GameState, goBack, press, tick } from './logic'
import { readSave, writeSave } from './save'
import { type Note, soundsFor } from './sounds'
import { createStages } from './stage'

const storage = (): Storage => localStorage

class AnglerScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: GameState = createGame(readSave(storage))
  #stages = createStages()
  #audio = createAudio()
  #clock = 0
  #notes: Note[] = []
  #backPressed = false

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    // Level → Levelwahl → Portal.
    mountHomeButton({
      href: import.meta.env.BASE_URL,
      onPress: () => {
        if (goBack(this.#state) === null) return false
        this.#backPressed = true
        return true
      },
    })
  }

  update(dt: number, input: InputState): void {
    this.#clock += dt
    const size: Size = { width: this.#canvas.clientWidth, height: this.#canvas.clientHeight }
    if (this.#backPressed || input.wasPressed('pause')) {
      this.#backPressed = false
      this.#change(goBack(this.#state) ?? this.#state)
    }
    for (const point of input.taps) {
      const pressed = pressAt(this.#state, point, size)
      if (pressed) this.#change(press(this.#state, pressed, Math.random))
    }
    if (input.wasPressed('fire')) {
      this.#change(press(this.#state, pressByKey(this.#state, size), Math.random))
    }
    if (this.#state.mode === 'wahl' || this.#state.mode === 'fangbuch') {
      for (const [action, button] of [
        ['left', 'zurueck'],
        ['right', 'vor'],
      ] as const) {
        if (input.wasPressed(action))
          this.#change(press(this.#state, { button, at: null }, Math.random))
      }
    }
    this.#change(tick(this.#state, dt, Math.random))
    this.#playDueNotes()
  }

  #change(next: GameState): void {
    const before = this.#state
    this.#state = next
    if (next.save !== before.save) writeSave(storage, next.save)
    const notes = soundsFor(before, next)
    if (notes.length > 0) {
      this.#notes = [...this.#notes, ...notes.map((n) => ({ ...n, at: this.#clock + n.at }))]
    }
  }

  #playDueNotes(): void {
    const due = this.#notes.filter((n) => n.at <= this.#clock)
    if (due.length === 0) return
    this.#notes = this.#notes.filter((n) => n.at > this.#clock)
    for (const { freq, durationMs, type, gain } of due) {
      this.#audio.play({ freq, durationMs, type, gain })
    }
  }

  render(g: Renderer): void {
    const size: Size = { width: g.width, height: g.height }
    if (size.width <= 0 || size.height <= 0) return
    const { context: c } = g
    const state = this.#state
    const { level, mode, selected: id, caught } = state
    const frame = frameOf(size)
    // Mehr als zwei Gerätepixel je Punkt sieht man nicht, kosten aber Malzeit und Speicher.
    const px = Math.min(2, c.getTransform().a) * frame.scale
    const water = level?.kind === 'wasser' ? level.water : null
    const moon = water?.id === 'hafen' ? water.state.conditions.moon : 'voll'
    const view: View = {
      c,
      frame,
      id,
      clock: this.#clock,
      stage: this.#stages(id, moon, frame, px),
    }

    c.save()
    c.scale(frame.scale, frame.scale)
    if (level?.kind === 'runde') drawRound(view, level.round)
    else if (level) drawLevel(view, level)
    else drawBackdrop(view)
    c.restore()

    c.save()
    if (mode === 'wahl') drawMenu(c, state, size)
    else if (mode === 'fangbuch') drawBook(c, state, size)
    else if (mode === 'einweisung') drawIntro(c, state, size)
    else if (mode === 'karte' && caught) drawCatch(c, state, caught, size)
    else if (mode === 'aus') drawOver(c, state, size)
    else if (level?.kind === 'runde') drawRoundHud(view, level.round, size)
    else if (level) drawHud(view, level, size)
    c.restore()
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new AnglerScene(canvas) })
