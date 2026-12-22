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
import {
  drawBackground,
  drawBar,
  drawGrid,
  drawMarble,
  drawMenu,
  drawPath,
  drawPiece,
  drawStart,
  drawTargets,
  drawWon,
} from './draw'
import { layout } from './layout'
import { cellKey, freePlay, levelById, type Piece, sequence } from './levels'
import {
  applySnapshot,
  CELEBRATION_LOCK,
  canRun,
  createGame,
  type MurmelState,
  nextLevelId,
  press,
  REST_LIMIT,
  RUN_LIMIT,
  tap,
  tick,
} from './logic'
import { buildWorld, disposeWorld, stepWorld, tracePath, type World } from './world'

// Fehlen die privaten Fotos (frischer Klon), ist diese Zuordnung leer; der Build scheitert nicht.
const photoUrls = urlsByFileName(
  import.meta.glob<string>('/assets/personal_images/*.{jpg,jpeg,png,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)

const STEP = 1 / 120
const MAX_STEPS = 8
const SCORE_KEY = 'murmelbahn'
const TONE_GAIN = 0.08
const IMPACT_THROTTLE = 0.06

type Note = { at: number; freq: number; durationMs: number; type: OscillatorType }

/** C5, E5, G5, C6 — die Fanfare beim Geschafft. */
const FANFARE: readonly Note[] = [
  { at: 0, freq: 523, durationMs: 140, type: 'triangle' },
  { at: 0.15, freq: 659, durationMs: 140, type: 'triangle' },
  { at: 0.3, freq: 784, durationMs: 140, type: 'triangle' },
  { at: 0.45, freq: 1047, durationMs: 420, type: 'triangle' },
]

/** Zweiklang aufwärts: ein Ziel eingesammelt. */
const COLLECT: readonly Note[] = [
  { at: 0, freq: 659, durationMs: 90, type: 'triangle' },
  { at: 0.08, freq: 988, durationMs: 180, type: 'triangle' },
]

const doneToMask = (done: readonly number[]): number =>
  done.reduce((mask, id) => mask | (1 << id), 0)
const maskToDone = (mask: number): number[] =>
  sequence.map((l) => l.id).filter((id) => (mask & (1 << id)) !== 0)

class MurmelScene implements Scene {
  #canvas: HTMLCanvasElement
  #store = createScoreStore()
  #state: MurmelState
  #world: World | null = null
  #accumulator = 0
  #clock = 0
  #audio = createAudio()
  // Im Level führt das Haus zur Levelübersicht, erst aus dem Startbild ins Portal.
  #home = mountHomeButton({
    href: import.meta.env.BASE_URL,
    onPress: () => this.#leaveLevel(),
  })
  #homePressed = false
  #faces: HTMLCanvasElement[] = []
  /** Gesicht-Index je Ziel des aktuellen Levels. */
  #targetFaces: number[] = []
  #facesFor = { levelId: -1, faceCount: -1 }
  #lastFace: number | null = null
  #notes: Note[] = []
  #lastImpactAt = -1
  /** Vorausberechnete Bahn zum Bauplan, den `#pathFor` festhält. */
  #path: { x: number; y: number }[] = []
  #pathFor: { levelId: number; pieces: readonly Piece[] | null } = { levelId: -1, pieces: null }

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    this.#state = createGame(maskToDone(this.#store.best(SCORE_KEY)))
    void loadFaces(faceList, photoUrls).then((faces) => {
      this.#faces = faces
    })
  }

  update(dt: number, input: InputState): void {
    this.#clock += dt
    const before = this.#state
    const l = layout({ width: this.#canvas.clientWidth, height: this.#canvas.clientHeight })

    let next = before
    for (const point of input.taps) next = tap(next, point, l)
    if (input.wasPressed('fire')) next = press(next, 'fire')
    if (input.wasPressed('pause')) next = press(next, 'pause')
    if (this.#homePressed) {
      this.#homePressed = false
      if (next.mode !== 'menue') next = press(next, 'pause')
    }

    next = tick(next, dt)

    // In den Lauf gewechselt: die Welt frisch aus Level und Bauplan bauen.
    if (next.mode === 'laeuft' && this.#world === null) {
      const level = levelById(next.levelId) ?? freePlay
      this.#world = buildWorld(level, next.pieces)
      this.#accumulator = 0
    }

    // Physik nur im Lauf, in festen Schritten von 1/120 s, höchstens acht je Frame.
    if (next.mode === 'laeuft' && this.#world) {
      this.#accumulator += dt
      let steps = 0
      let collected = next.hits.length
      let loudest = 0
      while (this.#accumulator >= STEP && steps < MAX_STEPS && next.mode === 'laeuft') {
        const snap = stepWorld(this.#world, STEP)
        next = applySnapshot(next, snap, STEP)
        this.#accumulator -= STEP
        steps += 1
        loudest = Math.max(loudest, ...snap.impacts, 0)
        collected = Math.max(collected, snap.hits.length)
      }
      this.#playImpact(loudest)
      if (collected > before.hits.length && next.mode === 'laeuft') this.#schedule(COLLECT, 0)
    }

    // Den Lauf verlassen: die Welt wegwerfen.
    if (next.mode !== 'laeuft' && this.#world) {
      disposeWorld(this.#world)
      this.#world = null
    }

    this.#assignFaces(next)
    this.#tracePath(next)
    this.#playSounds(before, next)
    this.#persist(before, next)

    // Der Haus-Knopf ist überall sichtbar außer im Lauf.
    if (next.mode === 'laeuft') this.#home.hide()
    else this.#home.show()

    this.#state = next
    this.#playDueNotes()
  }

  /** Haus-Knopf: im Level merken und im nächsten `update` ins Startbild; im Startbild ins Portal. */
  #leaveLevel(): boolean {
    if (this.#state.mode === 'menue') return false
    this.#homePressed = true
    return true
  }

  /** Weist beim Betreten eines Levels jedem Ziel ein Gesicht zu; lädt es später nach. */
  #assignFaces(state: MurmelState): void {
    const level = levelById(state.levelId) ?? freePlay
    const unchanged =
      this.#facesFor.levelId === state.levelId && this.#facesFor.faceCount === this.#faces.length
    if (unchanged) return
    this.#facesFor = { levelId: state.levelId, faceCount: this.#faces.length }
    this.#targetFaces = level.targets.map(() => {
      const pick = nextFaceIndex(this.#lastFace, this.#faces.length, Math.random)
      this.#lastFace = pick
      return pick ?? -1
    })
  }

  /** Rechnet die Bahn neu, sobald sich im Bauen Level oder Bauplan ändern. */
  #tracePath(state: MurmelState): void {
    if (state.mode !== 'bauen') return
    const same = this.#pathFor.levelId === state.levelId && this.#pathFor.pieces === state.pieces
    if (same) return
    this.#pathFor = { levelId: state.levelId, pieces: state.pieces }
    const level = levelById(state.levelId) ?? freePlay
    this.#path = tracePath(level, state.pieces, STEP, { seconds: RUN_LIMIT, rest: REST_LIMIT })
  }

  #playSounds(before: MurmelState, after: MurmelState): void {
    if (after.pieces.length > before.pieces.length && after.mode === 'bauen') {
      this.#beep({ freq: 440, durationMs: 40, type: 'square' })
    }
    if (after.pieces.length < before.pieces.length && after.mode === 'bauen') {
      this.#beep({ freq: 220, durationMs: 40, type: 'square' })
    }
    if (before.mode !== 'geschafft' && after.mode === 'geschafft') this.#schedule(FANFARE, 0.1)
  }

  #playImpact(wucht: number): void {
    if (wucht <= 0.2) return
    if (this.#clock - this.#lastImpactAt < IMPACT_THROTTLE) return
    this.#lastImpactAt = this.#clock
    const freq = Math.min(900, 300 + wucht * 120)
    this.#beep({ freq, durationMs: 50, type: 'sine' })
  }

  #beep(note: Omit<Note, 'at'>): void {
    this.#audio.play({ ...note, gain: TONE_GAIN })
  }

  #schedule(notes: readonly Note[], delay: number): void {
    const start = this.#clock + delay
    this.#notes = [...this.#notes, ...notes.map((note) => ({ ...note, at: start + note.at }))]
  }

  #playDueNotes(): void {
    const due = this.#notes.filter((note) => note.at <= this.#clock)
    if (due.length === 0) return
    this.#notes = this.#notes.filter((note) => note.at > this.#clock)
    for (const note of due) this.#beep(note)
  }

  #persist(before: MurmelState, after: MurmelState): void {
    if (after.done.length !== before.done.length) {
      this.#store.submit(SCORE_KEY, doneToMask(after.done))
    }
  }

  render(g: Renderer): void {
    drawBackground(g)
    const state = this.#state
    const l = layout({ width: g.width, height: g.height })
    const ctx = g.context

    if (state.mode === 'menue') {
      drawMenu(g, l, state.done)
      return
    }

    const level = levelById(state.levelId) ?? freePlay
    const spin = state.mode === 'bauen' ? 0 : state.elapsed
    const sprites = this.#targetFaces.map(
      (index) => (index >= 0 ? this.#faces[index] : null) ?? null,
    )

    drawGrid(ctx, l)
    const touched = (piece: Piece) => state.touched.includes(cellKey(piece.cell))
    for (const piece of level.fixed) drawPiece(ctx, l, piece, true, spin, touched(piece))
    for (const piece of state.pieces) drawPiece(ctx, l, piece, false, spin, touched(piece))
    drawTargets(ctx, l, level, state.hits, sprites)
    if (state.mode === 'bauen') {
      drawPath(ctx, l, this.#path)
      drawStart(ctx, l, level)
    }
    if (state.marble) drawMarble(ctx, l, state.marble)

    if (state.mode === 'geschafft') {
      const unlocked = state.phaseTime >= CELEBRATION_LOCK
      drawWon(g, l, level, sprites, unlocked, nextLevelId(state))
      return
    }

    drawBar(g, l, state, state.mode === 'laeuft', canRun(state))
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new MurmelScene(canvas) })
