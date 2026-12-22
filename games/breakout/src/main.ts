import {
  createAudio,
  type InputState,
  mountHomeButton,
  parseFaces,
  type Renderer,
  runGame,
  type Scene,
  urlsByFileName,
} from '@walker/core'
import faceList from '../../../assets/faces.json'
import {
  drawBackdrop,
  drawBall,
  drawBreaking,
  drawBricks,
  drawFallbackBackdrop,
  drawPaddle,
  drawPhoto,
  drawPlayButton,
  drawProgress,
  drawSadSmiley,
  drawSparkles,
  smileyAlpha,
  smileyCircle,
} from './draw'
import { layout, type Orientation, orientationOf, type Rect } from './layout'
import {
  type BreakoutState,
  brokenShare,
  CELEBRATION_LOCK,
  createGame,
  step,
  toneForRow,
} from './logic'
import { averageColors, coverCrop, faceFocus, type SourceCrop } from './photo'

// Fehlen die privaten Fotos (frischer Klon), ist diese Zuordnung leer; der Build scheitert nicht.
const photoUrls = urlsByFileName(
  import.meta.glob<string>('/assets/personal_images/*.{jpg,jpeg,png,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)

// Breakout schneidet keine Gesichter aus; es braucht die Liste nur, um Fotos darauf zu zentrieren.
const { faces } = parseFaces(faceList)

const BREAK_SOUNDS_PER_STEP = 3
const TONE_GAIN = 0.08
/** Pixel pro Stein im Offscreen-Canvas, über die averageColors mittelt. */
const MOSAIC_CELL = 8

type Note = { at: number; freq: number; durationMs: number; type: OscillatorType }

/** C5, E5, G5, C6 — aufsteigend, der letzte Ton lang. `at` relativ zum Beginn. */
const FANFARE: readonly Note[] = [
  { at: 0, freq: 523, durationMs: 140, type: 'triangle' },
  { at: 0.15, freq: 659, durationMs: 140, type: 'triangle' },
  { at: 0.3, freq: 784, durationMs: 140, type: 'triangle' },
  { at: 0.45, freq: 1047, durationMs: 420, type: 'triangle' },
]

const SAD: readonly Note[] = [
  { at: 0, freq: 392, durationMs: 160, type: 'sine' },
  { at: 0.18, freq: 262, durationMs: 280, type: 'sine' },
]

type Photo = { image: HTMLImageElement; file: string; orientation: Orientation }

type Mosaic = {
  key: string
  image: HTMLImageElement
  crop: SourceCrop
  colors: readonly string[] | null
}

/**
 * main.ts ist die Kompositionswurzel: hier kommen Feldgröße, Tipps, Tasten und Math.random
 * in die reine Logik, hier werden Fotos geladen und Töne gespielt.
 */
class BreakoutScene implements Scene {
  #canvas: HTMLCanvasElement
  #state: BreakoutState = createGame()
  #clock = 0
  #audio = createAudio()
  #photos: Photo[] = []
  #orientations: Orientation[] = []
  #mosaic: Mosaic | null = null
  #notes: Note[] = []
  #home = mountHomeButton({ href: import.meta.env.BASE_URL })

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas
    this.#home.hide()
    void loadPhotos(photoUrls).then((photos) => {
      this.#photos = photos
      this.#orientations = photos.map((photo) => photo.orientation)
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
        left: input.isDown('left'),
        right: input.isDown('right'),
        launch: input.wasPressed('fire'),
        field: { width: this.#canvas.clientWidth, height: this.#canvas.clientHeight },
        photos: this.#orientations,
      },
      Math.random,
    )
    this.#state = after

    // Der Haus-Knopf gehört zum Zwischenbildschirm und erscheint zusammen mit dem ▶.
    if (after.phase === 'celebrating' && after.phaseTime >= CELEBRATION_LOCK) this.#home.show()
    else this.#home.hide()

    this.#playSounds(before, after)
    this.#playDueNotes()
  }

  #playSounds(before: BreakoutState, after: BreakoutState): void {
    // Beim Rundenwechsel stehen alle Steine wieder; das ergibt keinen Ton.
    let played = 0
    for (let index = 0; index < before.bricks.length; index += 1) {
      if (played >= BREAK_SOUNDS_PER_STEP) break
      if (before.bricks[index] === true && after.bricks[index] === false) {
        const row = Math.floor(index / before.size)
        this.#beep({ freq: toneForRow(row, before.size), durationMs: 70, type: 'triangle' })
        played += 1
      }
    }

    if (after.paddleHits > before.paddleHits) {
      this.#beep({ freq: 220, durationMs: 60, type: 'sine' })
    }
    if (before.ballMode !== 'lost' && after.ballMode === 'lost') this.#schedule(SAD)
    if (before.phase === 'playing' && after.phase === 'celebrating') this.#schedule(FANFARE)
  }

  #beep(note: Omit<Note, 'at'>): void {
    this.#audio.play({ ...note, gain: TONE_GAIN })
  }

  /** createAudio spielt sofort; Tonfolgen werden deshalb über die Szenen-Uhr getaktet. */
  #schedule(notes: readonly Note[]): void {
    this.#notes = [...this.#notes, ...notes.map((note) => ({ ...note, at: this.#clock + note.at }))]
  }

  #playDueNotes(): void {
    const due = this.#notes.filter((note) => note.at <= this.#clock)
    if (due.length === 0) return
    this.#notes = this.#notes.filter((note) => note.at > this.#clock)
    for (const note of due) {
      this.#beep({ freq: note.freq, durationMs: note.durationMs, type: note.type })
    }
  }

  render(g: Renderer): void {
    const state = this.#state
    const field = { width: g.width, height: g.height }
    const l = layout(field, state.size)
    const ctx = g.context

    drawBackdrop(g)

    const mosaic = this.#mosaicFor(state, l.bricks)
    if (mosaic) drawPhoto(ctx, mosaic.image, mosaic.crop, l.bricks)
    else drawFallbackBackdrop(ctx, l.bricks)

    const colors = mosaic?.colors ?? null
    drawBricks(ctx, state.bricks, state.size, l, colors)
    drawBreaking(ctx, state.breaking, state.size, l, colors)

    if (state.phase === 'celebrating') drawSparkles(ctx, l.bricks, this.#clock)

    if (state.phase === 'celebrating' && state.phaseTime >= CELEBRATION_LOCK) {
      drawPlayButton(g, this.#clock)
      return
    }

    drawProgress(g, brokenShare(state.bricks))
    g.text(`Runde ${state.round}`, 12, 24, { color: '#cfd8ea', size: 14 })

    if (state.paddleX === null) return
    drawPaddle(ctx, state.paddleX, l)

    if (state.phase === 'celebrating') return
    if (state.ballMode === 'lost') {
      drawSadSmiley(ctx, smileyCircle(field, l), smileyAlpha(state.lostTime))
    } else {
      drawBall(ctx, state.ball, l.ballRadius)
    }
  }

  /** Foto-Ausschnitt und Steinfarben, neu gerechnet nur bei anderem Foto, Raster oder Steinfeld. */
  #mosaicFor(state: BreakoutState, area: Rect): Mosaic | null {
    const photo = state.photo === null ? undefined : this.#photos[state.photo]
    if (photo === undefined || area.width <= 0 || area.height <= 0) return null
    const key = `${state.photo}:${state.size}:${Math.round(area.width)}x${Math.round(area.height)}`
    if (this.#mosaic?.key !== key) this.#mosaic = buildMosaic(key, photo, state.size, area)
    return this.#mosaic
  }
}

function buildMosaic(key: string, photo: Photo, size: number, area: Rect): Mosaic {
  const { image } = photo
  const crop = coverCrop(
    { width: image.naturalWidth, height: image.naturalHeight },
    area,
    faceFocus(faces, photo.file),
  )
  const side = size * MOSAIC_CELL
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return { key, image, crop, colors: null }
  ctx.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, side, side)
  const { data } = ctx.getImageData(0, 0, side, side)
  return { key, image, crop, colors: averageColors(data, side, side, size, size) }
}

/** Lädt alle Fotos; ein kaputtes Foto fällt weg. Sortiert, damit Indizes stabil bleiben. */
async function loadPhotos(urls: Readonly<Record<string, string>>): Promise<Photo[]> {
  const entries = Object.entries(urls).sort(([a], [b]) => a.localeCompare(b))
  if (entries.length === 0) {
    console.warn('Breakout: keine Fotos in assets/personal_images/, die Steine bleiben bunt')
  }
  const photos = await Promise.all(
    entries.map(async ([file, url]): Promise<Photo | null> => {
      try {
        const image = await loadImage(url)
        const size = { width: image.naturalWidth, height: image.naturalHeight }
        return { image, file, orientation: orientationOf(size) }
      } catch {
        console.warn(`Breakout: Foto ${file} konnte nicht geladen werden`)
        return null
      }
    }),
  )
  return photos.filter((photo): photo is Photo => photo !== null)
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(url))
    image.src = url
  })
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('#game fehlt im Dokument')

runGame({ canvas, scene: new BreakoutScene(canvas) })
