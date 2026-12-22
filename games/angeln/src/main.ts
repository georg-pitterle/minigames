import {
  createAudio,
  type InputState,
  mountHomeButton,
  type Renderer,
  runGame,
  type Scene,
} from '@walker/core'
import { drawChoice, drawMap } from './draw-map'
import { drawStation } from './draw-station'
import { layout } from './layout'
import { createGame, type GameState, goBack, tap, tick } from './logic'
import { createBackdrops } from './paper'
import { readSaves, writeSaves } from './save'
import { nibbleCount } from './steg'

const TONE_GAIN = 0.08
const HOLD_SECONDS = 1

type Note = { at: number; freq: number; durationMs: number; type: OscillatorType }

const note = (at: number, freq: number, durationMs: number, type: OscillatorType): Note => ({
  at,
  freq,
  durationMs,
  type,
})

const CHOOSE = [note(0, 523, 90, 'triangle'), note(0.09, 659, 120, 'triangle')]
/** Der Wurf saust abwärts und endet mit einem Plopp auf dem Wasser. */
const CAST = [
  note(0, 700, 70, 'sine'),
  note(0.08, 560, 70, 'sine'),
  note(0.16, 440, 90, 'sine'),
  note(0.58, 180, 130, 'sine'),
]
const NIBBLE = [note(0, 880, 40, 'sine')]
/** Blubb: tief und länger als alles andere, damit das Kind auch hinhört. */
const BITE = [
  note(0, 150, 160, 'triangle'),
  note(0.14, 230, 160, 'triangle'),
  note(0.3, 170, 220, 'triangle'),
]
const JUMP = [note(0, 330, 60, 'sine'), note(0.06, 494, 90, 'sine')]
const SWISH = [note(0, 260, 60, 'sine'), note(0.05, 200, 70, 'sine')]
const CATCH = [note(0, 659, 90, 'triangle'), note(0.08, 988, 180, 'triangle')]
const QUACK = [note(0, 740, 90, 'sawtooth'), note(0.12, 620, 130, 'sawtooth')]
/** Ruderschlag: zweimal leise platschen. */
const ROW = [note(0, 240, 70, 'sine'), note(0.18, 200, 90, 'sine')]
const LAMP = [note(0, 587, 140, 'triangle'), note(0.12, 880, 260, 'triangle')]
const SHIMMER = [note(0, 1175, 90, 'sine'), note(0.08, 1568, 140, 'sine')]
/** Kurbeln an der großen Angel. */
const REEL = [
  note(0, 220, 60, 'triangle'),
  note(0.08, 277, 60, 'triangle'),
  note(0.16, 330, 60, 'triangle'),
  note(0.24, 415, 110, 'triangle'),
]
/** Schmatzen, wenn ein Fisch am Köder knabbert. */
const MUNCH = [note(0, 300, 50, 'square'), note(0.12, 260, 50, 'square')]
/** Rülpser: Der Köder ist weggefuttert. */
const BURP = [note(0, 120, 180, 'sawtooth'), note(0.16, 90, 240, 'sawtooth')]
const FOG = [note(0, 196, 90, 'sine')]
const UNLOCK = [
  note(0.2, 392, 160, 'triangle'),
  note(0.4, 523, 160, 'triangle'),
  note(0.6, 784, 320, 'triangle'),
]
const FANFARE = [
  note(0, 523, 140, 'triangle'),
  note(0.15, 659, 140, 'triangle'),
  note(0.3, 784, 140, 'triangle'),
  note(0.45, 1047, 420, 'triangle'),
]

const storage = (): Storage => localStorage

class AngelScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: GameState = createGame(readSaves(storage))
  #backdrops = createBackdrops()
  #audio = createAudio()
  #clock = 0
  #notes: Note[] = []
  #backPressed = false

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    // Station → Karte → Spielerwahl → Portal. Der Knopf ist immer sichtbar.
    mountHomeButton({
      href: import.meta.env.BASE_URL,
      holdSeconds: HOLD_SECONDS,
      onPress: () => {
        if (goBack(this.#state) === null) return false
        this.#backPressed = true
        return true
      },
    })
  }

  update(dt: number, input: InputState): void {
    this.#clock += dt
    const l = layout({ width: this.#canvas.clientWidth, height: this.#canvas.clientHeight })

    if (this.#backPressed) {
      this.#backPressed = false
      this.#change(goBack(this.#state) ?? this.#state)
    }
    for (const point of input.taps) this.#change(tap(this.#state, point, l))
    this.#change(tick(this.#state, dt, Math.random, l))
    this.#playDueNotes()
  }

  #change(next: GameState): void {
    const before = this.#state
    this.#state = next
    if (next.saves !== before.saves) writeSaves(storage, next.saves)
    this.#playChanges(before, next)
  }

  #playChanges(before: GameState, after: GameState): void {
    if (before.mode === 'wahl' && after.mode === 'karte') this.#schedule(CHOOSE)
    if (after.mode === 'feier' && before.mode !== 'feier') this.#schedule(FANFARE)
    if (after.unlocking && !before.unlocking) this.#schedule(UNLOCK)
    if (after.wiggle?.time === 0 && after.wiggle !== before.wiggle) this.#schedule(FOG)
    if (after.sparkle > 0 && before.sparkle === 0) this.#schedule(FANFARE)

    const old = before.station
    const now = after.station
    if (!old || !now) return
    if (now.state.catches > old.state.catches) {
      this.#schedule(after.box.at(-1) === 'ente' ? QUACK : CATCH)
    }
    if ((old.id === 'steg' || old.id === 'meer') && (now.id === 'steg' || now.id === 'meer')) {
      if (now.state.tugs > old.state.tugs) this.#schedule(REEL)
      const entered = now.state.phase !== old.state.phase ? now.state.phase : null
      if (entered === 'wurf') this.#schedule(CAST)
      if (entered === 'biss') this.#schedule(BITE)
      if (nibbleCount(now.state) > nibbleCount(old.state)) this.#schedule(NIBBLE)
    }
    if (old.id === 'ruderboot' && now.id === 'ruderboot') {
      if (now.state.lure > old.state.lure) this.#schedule(ROW)
    }
    if (old.id === 'abend' && now.id === 'abend') {
      if (now.state.target !== old.state.target) this.#schedule(LAMP)
      if (now.state.sway > old.state.sway) this.#schedule(NIBBLE)
      if (now.state.bait && now.state.bait !== old.state.bait) this.#schedule(CHOOSE)
      const seen = (fish: typeof now.state.fish) => fish.filter((f) => f.seen).length
      if (seen(now.state.fish) > seen(old.state.fish)) this.#schedule(SHIMMER)
      if (now.state.biter !== null && old.state.biter === null) this.#schedule(MUNCH)
      if (old.state.bait && !now.state.bait && old.state.phase === 'locken') this.#schedule(BURP)
    }
    if (old.id === 'bach' && now.id === 'bach') {
      if (now.state.phase === 'sprung' && old.state.phase === 'pause') this.#schedule(JUMP)
      if (now.state.swing?.time === 0 && now.state.swing !== old.state.swing) this.#schedule(SWISH)
    }
  }

  #schedule(notes: readonly Note[]): void {
    this.#notes = [...this.#notes, ...notes.map((n) => ({ ...n, at: this.#clock + n.at }))]
  }

  #playDueNotes(): void {
    const due = this.#notes.filter((n) => n.at <= this.#clock)
    if (due.length === 0) return
    this.#notes = this.#notes.filter((n) => n.at > this.#clock)
    for (const { freq, durationMs, type } of due) {
      this.#audio.play({ freq, durationMs, type, gain: TONE_GAIN })
    }
  }

  render(g: Renderer): void {
    const state = this.#state
    const l = layout({ width: g.width, height: g.height })
    if (state.mode === 'wahl') drawChoice(g.context, l, state, this.#clock, this.#backdrops)
    else if (state.mode === 'karte') drawMap(g.context, l, state, this.#clock, this.#backdrops)
    else drawStation(g.context, l, state, this.#clock, this.#backdrops)
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new AngelScene(canvas) })
