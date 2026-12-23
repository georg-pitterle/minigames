import type { Moon } from './hafen'
import type { Frame } from './layout'
import type { LevelId } from './levels'
import { type Art, type Layer, mist, paintLayer } from './paint'
import { paintBaer, paintBaerFront } from './scene-baer'
import { paintBergsee, paintBergseeFront } from './scene-bergsee'
import { paintAurora, paintEisloch, paintEislochFront } from './scene-eisloch'
import { paintGeysir } from './scene-geysir'
import { paintHafen, paintHafenFront } from './scene-hafen'
import { paintKanal, paintKanalFront } from './scene-kanal'
import { paintKirtag } from './scene-kirtag'
import { paintSchilfsee, paintSchilfseeFront } from './scene-schilfsee'
import { paintSturm, paintWave, WAVE_MARGIN, WAVES, waveTop } from './scene-sturm'
import { paintWildbach } from './scene-wildbach'

/** Fertig gemalte Ebenen eines Levels. Pro Bild werden sie nur noch kopiert und verschoben. */
export type Stage = {
  back: Layer
  front: Layer | null
  mist: Layer | null
  waves: readonly Layer[]
}

export type Stages = (id: LevelId, moon: Moon, frame: Frame, px: number) => Stage

/** Das Malen dauert spürbar, deshalb bleiben die letzten beiden Bühnen im Speicher. */
const LIMIT = 2

export function createStages(): Stages {
  let cache: { key: string; stage: Stage }[] = []
  return (id, moon, frame, px) => {
    const key = [id, id === 'hafen' ? moon : '', frame.W, frame.H, px].join('|')
    const hit = cache.find((entry) => entry.key === key)
    if (hit) return hit.stage
    const stage = paintStage(id, moon, frame, px)
    cache = [{ key, stage }, ...cache].slice(0, LIMIT)
    return stage
  }
}

function paintStage(id: LevelId, moon: Moon, frame: Frame, px: number): Stage {
  const { W, H, hz } = frame
  const full = { x: 0, y: 0, w: W, h: H }
  const layer = (seed: number, paint: (art: Art) => void, box = full) =>
    paintLayer(frame, px, seed, box, paint)
  const low = { x: 0, y: H - 230, w: W, h: 230 }
  const none = { front: null, mist: null, waves: [] }
  switch (id) {
    case 'bergsee':
      return {
        ...none,
        back: layer(3, paintBergsee),
        front: layer(8, paintBergseeFront, low),
        mist: layer(5, (art) => mist(art, hz - 34, 92, [255, 234, 208], 0.75, 31), {
          x: 0,
          y: hz - 34,
          w: W,
          h: 92,
        }),
      }
    case 'wildbach':
      return { ...none, back: layer(11, paintWildbach) }
    case 'schilfsee':
      return { ...none, back: layer(23, paintSchilfsee), front: layer(6, paintSchilfseeFront, low) }
    case 'hafen':
      return {
        ...none,
        back: layer(31, (art) => paintHafen(art, moon)),
        front: layer(9, paintHafenFront, low),
      }
    case 'eisloch':
      return {
        ...none,
        back: layer(71, paintEisloch),
        front: layer(73, paintEislochFront, low),
        // Breiter als das Bild, weil es seitlich zieht.
        mist: layer(72, (art) => paintAurora({ ...art, W: W + 40 }), {
          x: 0,
          y: 0,
          w: W + 40,
          h: hz,
        }),
      }
    case 'kanal':
      return { ...none, back: layer(81, paintKanal), front: layer(82, paintKanalFront, low) }
    case 'kirtag':
      return { ...none, back: layer(91, paintKirtag) }
    case 'baer':
      return { ...none, back: layer(101, paintBaer), front: layer(102, paintBaerFront, low) }
    case 'geysir':
      return { ...none, back: layer(111, paintGeysir) }
    case 'sturm':
      return {
        ...none,
        back: layer(47, paintSturm),
        waves: WAVES.map((wave, i) => {
          const y = waveTop(frame, wave) - wave.amp * 2.4
          // Nur so tief, wie die nächste Welle auch im Seegang nicht darüberliegt: spart viel Fläche.
          const next = WAVES[i + 1]
          const end = next ? waveTop(frame, next) + next.amp * 2 + 50 : H + 40
          const box = { x: -WAVE_MARGIN, y, w: W + 2 * WAVE_MARGIN, h: Math.min(H + 40, end) - y }
          return layer(60 + i, (art) => paintWave(art, wave), box)
        }),
      }
  }
}
