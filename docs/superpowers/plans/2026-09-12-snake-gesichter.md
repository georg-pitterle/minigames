# Snake-Gesichter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Snake zeichnet eine echte Schlange und verwendet als Futter Gesichter, die aus den lokalen Fotos in `assets/personal_images/` ausgeschnitten werden.

**Architecture:** Der Core-`Renderer` gibt zusätzlich seinen rohen Canvas2D-Kontext heraus. `games/snake/src/faces.ts` prüft die eingecheckte Ausschnitt-Liste `assets/faces.json` und schneidet jedes Gesicht einmal kreisrund in ein Offscreen-Canvas. `games/snake/src/draw.ts` zeichnet Schlange und Futter. `main.ts` verbindet beides, führt eine Szenen-Uhr und wählt Gesichter. `logic.ts` bleibt unverändert.

**Tech Stack:** TypeScript (strict), Canvas2D, Vite `import.meta.glob`, Vitest.

**Spec:** `docs/superpowers/specs/2026-09-12-snake-gesichter-design.md`

**Abweichung von der Spec:** `import.meta.glob` für die Foto-URLs steht in `main.ts` statt in `faces.ts`. `main.ts` ist die Kompositionswurzel; `faces.ts` bekommt die URLs als Parameter und bleibt ohne Vite-Sonderfunktionen testbar.

## Global Constraints

- Die Fotos in `assets/personal_images/` sind privat. Sie werden **nie** eingecheckt, verschoben, umbenannt, kopiert oder verändert. `.gitignore` enthält `assets/personal_images/`.
- `games/snake/src/logic.ts` bleibt unverändert.
- Keine neuen npm-Abhängigkeiten, weder im Root noch in einem Paket. `@walker/core` bleibt ohne Laufzeit-Abhängigkeiten.
- `Math.random` wird nur in `games/snake/src/main.ts` eingesetzt. Reine Funktionen bekommen Zufall als `rng: () => number`.
- Die Szenen-Uhr zählt `dt` aus `update` hoch. Kein `Date.now()`, kein `performance.now()`.
- Wer `g.context` benutzt, setzt `save()` und `restore()` paarweise.
- Benannte Exporte, keine Default-Exporte, außer Framework-Configdateien. `type` für Datenformen, `interface` nur für implementierbare Verträge.
- Vitest läuft in der Umgebung `node`. Getestet werden reine Funktionen; Laden von Bildern und Zeichnen werden im Browser geprüft.
- `npm run verify` muss vor jedem Commit grün sein, mit sauberer Ausgabe.
- Jede AGENTS.md bleibt unter 150 Zeilen.
- Conventional Commits.

## File Structure

| Datei                           | Verantwortung                                                              |
| ------------------------------- | -------------------------------------------------------------------------- |
| `packages/core/src/renderer.ts` | `Renderer.context` herausgeben                                             |
| `packages/core/AGENTS.md`       | Regel für `context`                                                        |
| `games/AGENTS.md`               | Hinweis auf `context` für Spieleautoren                                    |
| `games/snake/src/faces.ts`      | `parseFaces`, `cropSquare`, `nextFaceIndex`, `urlsByFileName`, `loadFaces` |
| `games/snake/src/faces.test.ts` | Tests der reinen Funktionen und der eingecheckten Liste                    |
| `assets/faces.json`             | Ausschnitt-Liste der sechs Gesichter                                       |
| `.gitignore`                    | nur `assets/personal_images/` ignorieren                                   |
| `AGENTS.md`                     | Regel zu privaten Fotos                                                    |
| `games/snake/src/draw.ts`       | `headAngle`, `bodyWidth`, `tongueOut`, `drawSnake`, `drawFood`             |
| `games/snake/src/draw.test.ts`  | Tests der reinen Hilfsfunktionen                                           |
| `games/snake/src/main.ts`       | Szenen-Uhr, Gesichtswahl, Aufruf von `draw.ts`                             |

---

### Task 1: `Renderer.context`

**Files:**

- Modify: `packages/core/src/renderer.ts`
- Modify: `packages/core/AGENTS.md`
- Modify: `games/AGENTS.md`

**Interfaces:**

- Consumes: nichts
- Produces: `Renderer` hat zusätzlich `readonly context: CanvasRenderingContext2D`, bereits auf CSS-Pixel skaliert.

Der Renderer ist Browser-Glue und hat keine Unit-Tests; das bleibt so. Verifiziert wird über `npm run typecheck`.

- [ ] **Step 1: Feld zum Typ hinzufügen**

In `packages/core/src/renderer.ts` den Typ `Renderer` so ändern:

```ts
export type Renderer = {
  readonly width: number
  readonly height: number
  /**
   * Roher Canvas2D-Kontext, bereits auf CSS-Pixel skaliert. Notausgang für alles, was
   * `rect`/`sprite`/`text` nicht abdecken. Nutzung immer mit `save()`/`restore()` klammern.
   */
  readonly context: CanvasRenderingContext2D
  clear(color?: string): void
  rect(x: number, y: number, w: number, h: number, color: string): void
  sprite(image: CanvasImageSource, x: number, y: number, w?: number, h?: number): void
  text(value: string, x: number, y: number, options?: TextOptions): void
}
```

- [ ] **Step 2: Typecheck laufen lassen, Fehlschlag prüfen**

Run: `npm run typecheck`
Expected: FAIL — das Objekt `renderer` in `createRenderer` erfüllt den Typ nicht, weil `context` fehlt.

- [ ] **Step 3: Feld im Objekt setzen**

Im Objekt `renderer` in `createRenderer` direkt nach dem `height`-Getter einfügen:

```ts
    context: ctx,
```

- [ ] **Step 4: Typecheck laufen lassen, Erfolg prüfen**

Run: `npm run typecheck`
Expected: keine Ausgabe, Exit 0.

- [ ] **Step 5: Regel in `packages/core/AGENTS.md`**

Einen neuen Abschnitt direkt vor `## Zusagen der Input-API` einfügen:

```markdown
## Renderer.context

`g.context` ist der rohe Canvas2D-Kontext, bereits auf CSS-Pixel skaliert — für alles, was
`rect`, `sprite` und `text` nicht können. Bewusst ein Notausgang statt eines Renderers, der
Canvas2D Methode für Methode nachbaut. Wer ihn benutzt, klammert mit `save()`/`restore()`:
Transformationen und Stile dürfen nicht in den nächsten Zeichenaufruf durchsickern.
```

- [ ] **Step 6: Hinweis in `games/AGENTS.md`**

Im Abschnitt `## Regeln` als letzten Punkt anfügen:

```markdown
- Eigene Formen, Verläufe und Drehungen über `g.context`, immer mit `save()`/`restore()`
  paarweise. Beispiel: `snake/src/draw.ts`.
```

- [ ] **Step 7: Verify**

Run: `npm run verify`
Expected: Exit 0, 55 Tests grün, Biome ohne Warnungen.

- [ ] **Step 8: Commit**

```bash
git add packages/core/src/renderer.ts packages/core/AGENTS.md games/AGENTS.md
git commit -m "feat(core): expose the raw canvas context on the renderer"
```

---

### Task 2: Reine Gesichts-Funktionen

**Files:**

- Create: `games/snake/src/faces.ts`
- Create: `games/snake/src/faces.test.ts`

**Interfaces:**

- Consumes: nichts
- Produces:
  - `type Face = { file: string; x: number; y: number; size: number }`
  - `type ParsedFaces = { faces: Face[]; problems: string[] }`
  - `function parseFaces(value: unknown): ParsedFaces`
  - `type Crop = { sx: number; sy: number; side: number }`
  - `function cropSquare(face: Face, width: number, height: number): Crop`
  - `function nextFaceIndex(previous: number | null, count: number, rng: () => number): number | null`
  - `function urlsByFileName(modules: Readonly<Record<string, string>>): Record<string, string>`

- [ ] **Step 1: Fehlschlagende Tests schreiben**

`games/snake/src/faces.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { cropSquare, type Face, nextFaceIndex, parseFaces, urlsByFileName } from './faces'

function face(overrides: Partial<Face> = {}): Face {
  return { file: 'a.jpg', x: 0.5, y: 0.5, size: 0.5, ...overrides }
}

describe('parseFaces', () => {
  it('übernimmt gültige Einträge unverändert', () => {
    const result = parseFaces([face(), face({ file: 'b.jpg', size: 1 })])
    expect(result.problems).toEqual([])
    expect(result.faces).toEqual([face(), face({ file: 'b.jpg', size: 1 })])
  })

  it('meldet einen Wert, der keine Liste ist', () => {
    const result = parseFaces({ file: 'a.jpg' })
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual(['faces.json: erwartet eine Liste'])
  })

  it('verwirft Einträge, die keine Objekte sind', () => {
    const result = parseFaces(['a.jpg', null])
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual([
      'faces.json[0]: erwartet ein Objekt',
      'faces.json[1]: erwartet ein Objekt',
    ])
  })

  it('verwirft einen Eintrag ohne file und behält die übrigen', () => {
    const result = parseFaces([{ x: 0.5, y: 0.5, size: 0.5 }, face()])
    expect(result.faces).toEqual([face()])
    expect(result.problems).toEqual(['faces.json[0]: file fehlt oder ist kein nicht-leerer String'])
  })

  it('verwirft Koordinaten außerhalb von 0 bis 1', () => {
    const result = parseFaces([face({ x: 1.2 }), face({ y: -0.1 })])
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual([
      'faces.json[0]: x und y müssen Zahlen zwischen 0 und 1 sein',
      'faces.json[1]: x und y müssen Zahlen zwischen 0 und 1 sein',
    ])
  })

  it('verwirft size 0 und size über 1', () => {
    const result = parseFaces([face({ size: 0 }), face({ size: 1.01 })])
    expect(result.faces).toEqual([])
    expect(result.problems).toEqual([
      'faces.json[0]: size muss größer 0 und höchstens 1 sein',
      'faces.json[1]: size muss größer 0 und höchstens 1 sein',
    ])
  })
})

describe('cropSquare', () => {
  it('schneidet ein Quadrat um den Mittelpunkt', () => {
    expect(cropSquare(face(), 1000, 800)).toEqual({ sx: 300, sy: 200, side: 400 })
  })

  it('bemisst size an der kürzeren Bildseite', () => {
    expect(cropSquare(face({ size: 1 }), 1000, 800)).toEqual({ sx: 100, sy: 0, side: 800 })
  })

  it('schiebt das Quadrat an der linken oberen Ecke ins Bild', () => {
    expect(cropSquare(face({ x: 0, y: 0 }), 1000, 800)).toEqual({ sx: 0, sy: 0, side: 400 })
  })

  it('schiebt das Quadrat an der rechten unteren Ecke ins Bild', () => {
    const crop = cropSquare(face({ x: 1, y: 1 }), 1000, 800)
    expect(crop).toEqual({ sx: 600, sy: 400, side: 400 })
    expect(crop.sx + crop.side).toBeLessThanOrEqual(1000)
    expect(crop.sy + crop.side).toBeLessThanOrEqual(800)
  })
})

describe('nextFaceIndex', () => {
  it('liefert null ohne Gesichter', () => {
    expect(nextFaceIndex(null, 0, () => 0.5)).toBeNull()
  })

  it('liefert 0 bei genau einem Gesicht, auch wenn es eben dran war', () => {
    expect(nextFaceIndex(0, 1, () => 0.5)).toBe(0)
  })

  it('wählt ohne Vorgänger aus allen Gesichtern', () => {
    expect(nextFaceIndex(null, 6, () => 0)).toBe(0)
    expect(nextFaceIndex(null, 6, () => 0.999)).toBe(5)
  })

  it('wiederholt nie das vorige Gesicht', () => {
    for (const r of [0, 0.2, 0.5, 0.8, 0.999999, 1]) {
      const next = nextFaceIndex(3, 6, () => r)
      expect(next).not.toBe(3)
      expect(next).toBeGreaterThanOrEqual(0)
      expect(next).toBeLessThan(6)
    }
  })

  it('erreicht jedes andere Gesicht', () => {
    const seen = new Set([0, 1, 2].map((i) => nextFaceIndex(1, 4, () => (i + 0.5) / 3)))
    expect(seen).toEqual(new Set([0, 2, 3]))
  })

  it('behandelt einen ungültigen Vorgänger wie keinen', () => {
    expect(nextFaceIndex(9, 3, () => 0)).toBe(0)
  })
})

describe('urlsByFileName', () => {
  it('schlüsselt Vite-Pfade nach dem Dateinamen', () => {
    expect(
      urlsByFileName({
        '/assets/personal_images/georg_portrait.jpg': '/assets/georg_portrait-abc123.jpg',
        '/assets/personal_images/katja_grinsen.jpg': '/assets/katja_grinsen-def456.jpg',
      }),
    ).toEqual({
      'georg_portrait.jpg': '/assets/georg_portrait-abc123.jpg',
      'katja_grinsen.jpg': '/assets/katja_grinsen-def456.jpg',
    })
  })
})
```

- [ ] **Step 2: Tests laufen lassen, Fehlschlag prüfen**

Run: `npm test -- faces`
Expected: FAIL — `./faces` existiert nicht.

- [ ] **Step 3: `faces.ts` implementieren**

`games/snake/src/faces.ts`:

```ts
export type Face = {
  /** Dateiname in assets/personal_images/. */
  file: string
  /** Mittelpunkt des Gesichts, relativ zu Bildbreite bzw. -höhe, wie der Browser das Bild anzeigt. */
  x: number
  y: number
  /** Kantenlänge des Ausschnitts, relativ zur kürzeren Bildseite. */
  size: number
}

export type ParsedFaces = {
  faces: Face[]
  problems: string[]
}

const isUnit = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

/**
 * Prüft die handgeschriebene Ausschnitt-Liste. Ungültige Einträge werden mit Grund
 * aussortiert, gültige bleiben erhalten — ein Tippfehler kostet ein Gesicht, nicht das Spiel.
 */
export function parseFaces(value: unknown): ParsedFaces {
  if (!Array.isArray(value)) {
    return { faces: [], problems: ['faces.json: erwartet eine Liste'] }
  }

  const faces: Face[] = []
  const problems: string[] = []

  value.forEach((entry: unknown, index) => {
    const label = `faces.json[${index}]`

    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      problems.push(`${label}: erwartet ein Objekt`)
      return
    }

    const { file, x, y, size } = entry as Record<string, unknown>

    if (typeof file !== 'string' || file.length === 0) {
      problems.push(`${label}: file fehlt oder ist kein nicht-leerer String`)
      return
    }
    if (!isUnit(x) || !isUnit(y)) {
      problems.push(`${label}: x und y müssen Zahlen zwischen 0 und 1 sein`)
      return
    }
    if (!isUnit(size) || size === 0) {
      problems.push(`${label}: size muss größer 0 und höchstens 1 sein`)
      return
    }

    faces.push({ file, x, y, size })
  })

  return { faces, problems }
}

export type Crop = { sx: number; sy: number; side: number }

/** Rechnet einen relativen Ausschnitt in ein Pixel-Quadrat um, vollständig innerhalb des Bildes. */
export function cropSquare(face: Face, width: number, height: number): Crop {
  const side = Math.round(Math.min(width, height) * face.size)
  const sx = Math.round(Math.min(Math.max(face.x * width - side / 2, 0), width - side))
  const sy = Math.round(Math.min(Math.max(face.y * height - side / 2, 0), height - side))
  return { sx, sy, side }
}

/**
 * Wählt das nächste Gesicht, nie zweimal hintereinander dasselbe. Gezogen wird aus den
 * übrigen `count - 1` Gesichtern und am vorigen vorbeigezählt: gleich verteilt, ohne Schleife.
 */
export function nextFaceIndex(
  previous: number | null,
  count: number,
  rng: () => number,
): number | null {
  if (count <= 0) return null
  if (count === 1) return 0

  if (previous === null || previous < 0 || previous >= count) {
    return Math.min(count - 1, Math.floor(rng() * count))
  }

  const pick = Math.min(count - 2, Math.floor(rng() * (count - 1)))
  return pick >= previous ? pick + 1 : pick
}

/** Macht aus den Pfaden von import.meta.glob eine Zuordnung Dateiname → URL. */
export function urlsByFileName(modules: Readonly<Record<string, string>>): Record<string, string> {
  const byName: Record<string, string> = {}
  for (const [path, url] of Object.entries(modules)) {
    byName[path.slice(path.lastIndexOf('/') + 1)] = url
  }
  return byName
}
```

- [ ] **Step 4: Tests laufen lassen, Erfolg prüfen**

Run: `npm test -- faces`
Expected: PASS, 17 Tests.

- [ ] **Step 5: Verify**

Run: `npm run verify`
Expected: Exit 0, 72 Tests grün.

- [ ] **Step 6: Commit**

```bash
git add games/snake/src/faces.ts games/snake/src/faces.test.ts
git commit -m "feat(snake): add face list parsing, cropping and selection"
```

---

### Task 3: Ausschnitt-Liste, Laden der Gesichter, Git-Regel

**Files:**

- Modify: `.gitignore`
- Create: `assets/faces.json`
- Modify: `games/snake/src/faces.ts`
- Modify: `games/snake/src/faces.test.ts`
- Modify: `AGENTS.md`

**Interfaces:**

- Consumes: `parseFaces`, `cropSquare`, `Crop` aus Task 2
- Produces: `function loadFaces(list: unknown, urls: Readonly<Record<string, string>>): Promise<HTMLCanvasElement[]>` — löst nie mit einem Fehler auf; jedes Canvas ist 128 × 128 px mit kreisrund ausgeschnittenem Gesicht.

**Privat:** Die Dateien in `assets/personal_images/` nicht verschieben, umbenennen, kopieren, verändern oder einchecken.

- [ ] **Step 1: `.gitignore` eingrenzen**

In `.gitignore` die beiden letzten Zeilen

```
# Persönliche Dateien, nicht Teil des Projekts
assets/
```

ersetzen durch:

```
# Private Fotos: nur lokal, nie einchecken. Die Ausschnitt-Liste assets/faces.json wird eingecheckt.
assets/personal_images/
```

Run: `git status --short`
Expected: `assets/personal_images/` erscheint **nicht**. Erscheint sie, Schritt korrigieren, bevor irgendetwas hinzugefügt wird.

- [ ] **Step 2: Ausschnitt-Liste anlegen**

`assets/faces.json` — Startwerte, in Task 5 im Browser nachjustiert:

```json
[
  { "file": "georg_katja_malen.jpg", "x": 0.231, "y": 0.515, "size": 0.551 },
  { "file": "georg_katja_malen.jpg", "x": 0.636, "y": 0.565, "size": 0.604 },
  { "file": "georg_katja_strand.jpg", "x": 0.273, "y": 0.593, "size": 0.427 },
  { "file": "georg_katja_strand.jpg", "x": 0.588, "y": 0.373, "size": 0.573 },
  { "file": "georg_portrait.jpg", "x": 0.52, "y": 0.465, "size": 0.813 },
  { "file": "katja_grinsen.jpg", "x": 0.483, "y": 0.491, "size": 0.688 }
]
```

Reihenfolge: Georg (Malen), Katja (Malen), Katja (Strand), Georg (Strand), Georg (Portrait), Katja (Grinsen).

- [ ] **Step 3: Fehlschlagenden Test für die eingecheckte Liste schreiben**

An `games/snake/src/faces.test.ts` anhängen und oben den Import ergänzen:

```ts
import faceList from '../../../assets/faces.json'
```

```ts
describe('assets/faces.json', () => {
  it('ist vollständig gültig', () => {
    const { faces, problems } = parseFaces(faceList)
    expect(problems).toEqual([])
    expect(faces).toHaveLength(faceList.length)
  })
})
```

- [ ] **Step 4: Test laufen lassen**

Run: `npm test -- faces`
Expected: PASS, 18 Tests. Der Test läuft sofort grün, weil Liste und Prüfung schon existieren. Er schützt die Datei vor künftigen Tippfehlern.

Zur Kontrolle, dass er etwas prüft: in `assets/faces.json` beim ersten Eintrag `"size": 0.551` vorübergehend auf `"size": 0` setzen, `npm test -- faces` laufen lassen — der Test muss mit `size muss größer 0` fehlschlagen. Danach den Wert auf `0.551` zurücksetzen und erneut grün laufen lassen.

- [ ] **Step 5: `loadFaces` implementieren**

An `games/snake/src/faces.ts` anhängen:

```ts
const SPRITE_SIZE = 128

/**
 * Lädt alle Gesichter der Liste und schneidet jedes einmal kreisrund in ein eigenes Canvas.
 * Fehlt ein Foto oder lädt es nicht, fällt nur dieses Gesicht weg. Löst nie mit einem Fehler auf.
 */
export async function loadFaces(
  list: unknown,
  urls: Readonly<Record<string, string>>,
): Promise<HTMLCanvasElement[]> {
  const { faces, problems } = parseFaces(list)
  for (const problem of problems) console.warn(problem)

  const sprites = await Promise.all(
    faces.map(async (face) => {
      const url = urls[face.file]
      if (url === undefined) {
        console.warn(`faces.json: Foto ${face.file} fehlt in assets/personal_images/`)
        return null
      }
      try {
        const image = await loadImage(url)
        return cutCircle(image, cropSquare(face, image.naturalWidth, image.naturalHeight))
      } catch {
        console.warn(`faces.json: Foto ${face.file} konnte nicht verarbeitet werden`)
        return null
      }
    }),
  )

  return sprites.filter((sprite): sprite is HTMLCanvasElement => sprite !== null)
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(url))
    image.src = url
  })
}

// naturalWidth/naturalHeight und drawImage berücksichtigen die EXIF-Drehung,
// deshalb stimmen die Koordinaten aus faces.json mit dem angezeigten Bild überein.
function cutCircle(image: HTMLImageElement, crop: Crop): HTMLCanvasElement {
  const sprite = document.createElement('canvas')
  sprite.width = SPRITE_SIZE
  sprite.height = SPRITE_SIZE

  const ctx = sprite.getContext('2d')
  if (!ctx) throw new Error('Canvas2D-Kontext nicht verfügbar')

  ctx.beginPath()
  ctx.arc(SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE / 2, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(image, crop.sx, crop.sy, crop.side, crop.side, 0, 0, SPRITE_SIZE, SPRITE_SIZE)

  return sprite
}
```

- [ ] **Step 6: Regel in `AGENTS.md`**

Im Abschnitt `## Struktur` als letzten Punkt anfügen:

```markdown
- `assets/faces.json` — Gesichts-Ausschnitte aus den Fotos, eingecheckt.
```

Im Abschnitt `## Nicht anfassen` als ersten Punkt einfügen:

```markdown
- `assets/personal_images/` — private Fotos, nur lokal. Nie einchecken, verschieben,
  umbenennen oder verändern. Ohne sie läuft jedes Spiel weiter, nur ohne Gesichter.
```

- [ ] **Step 7: Verify**

Run: `npm run verify`
Expected: Exit 0, 73 Tests grün.

Run: `git status --short`
Expected: Nur `.gitignore`, `AGENTS.md`, `assets/faces.json`, `games/snake/src/faces.ts` und `games/snake/src/faces.test.ts` erscheinen. Kein Pfad unter `assets/personal_images/`.

- [ ] **Step 8: Commit**

```bash
git add .gitignore AGENTS.md assets/faces.json games/snake/src/faces.ts games/snake/src/faces.test.ts
git commit -m "feat(snake): load face crops from the local photos"
```

---

### Task 4: Schlange und Futter zeichnen

**Files:**

- Create: `games/snake/src/draw.ts`
- Create: `games/snake/src/draw.test.ts`

**Interfaces:**

- Consumes: `Renderer` aus `@walker/core` inklusive `context` (Task 1); `Direction`, `Vec` aus `./logic`
- Produces:
  - `type Board = { offsetX: number; offsetY: number; cell: number }`
  - `function headAngle(direction: Direction): number`
  - `function bodyWidth(index: number, count: number): number` — Anteil der Zelle
  - `function tongueOut(clock: number): boolean`
  - `function drawSnake(g: Renderer, board: Board, body: readonly Vec[], direction: Direction, clock: number): void`
  - `function drawFood(g: Renderer, board: Board, food: Vec, face: CanvasImageSource | null): void`

- [ ] **Step 1: Fehlschlagende Tests schreiben**

`games/snake/src/draw.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { bodyWidth, headAngle, tongueOut } from './draw'

describe('headAngle', () => {
  it('dreht den Kopf in Laufrichtung', () => {
    expect(headAngle('right')).toBe(0)
    expect(headAngle('down')).toBe(Math.PI / 2)
    expect(headAngle('left')).toBe(Math.PI)
    expect(headAngle('up')).toBe(-Math.PI / 2)
  })
})

describe('bodyWidth', () => {
  it('ist hinter dem Kopf breit und am Schwanz schmal', () => {
    expect(bodyWidth(0, 10)).toBeCloseTo(0.8)
    expect(bodyWidth(9, 10)).toBeCloseTo(0.45)
  })

  it('verjüngt sich gleichmäßig', () => {
    expect(bodyWidth(2, 5)).toBeCloseTo(0.625)
  })

  it('bleibt bei einem einzelnen Segment breit und außerhalb des Bereichs geklemmt', () => {
    expect(bodyWidth(0, 1)).toBeCloseTo(0.8)
    expect(bodyWidth(20, 10)).toBeCloseTo(0.45)
  })
})

describe('tongueOut', () => {
  it('zeigt die Zunge in den ersten 0,25 s jeder Periode', () => {
    expect(tongueOut(0)).toBe(true)
    expect(tongueOut(0.24)).toBe(true)
    expect(tongueOut(0.25)).toBe(false)
    expect(tongueOut(1.49)).toBe(false)
  })

  it('wiederholt sich alle 1,5 s, auch für negative Uhrzeiten', () => {
    expect(tongueOut(1.5)).toBe(true)
    expect(tongueOut(1.6)).toBe(true)
    expect(tongueOut(-0.1)).toBe(false)
    expect(tongueOut(-1.4)).toBe(true)
  })
})
```

- [ ] **Step 2: Tests laufen lassen, Fehlschlag prüfen**

Run: `npm test -- draw`
Expected: FAIL — `./draw` existiert nicht.

- [ ] **Step 3: `draw.ts` implementieren**

`games/snake/src/draw.ts`:

```ts
import type { Renderer } from '@walker/core'
import type { Direction, Vec } from './logic'

export type Board = { offsetX: number; offsetY: number; cell: number }

type Point = { x: number; y: number }

const HEAD_ANGLE: Record<Direction, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
}

const BODY_WIDEST = 0.8
const BODY_NARROWEST = 0.45
const TONGUE_PERIOD = 1.5
const TONGUE_DURATION = 0.25

const SKIN_DARK = '#1f5f2c'
const SKIN = '#3f9e4f'
const SKIN_LIGHT = '#6cc36f'

export function headAngle(direction: Direction): number {
  return HEAD_ANGLE[direction]
}

/** Körperbreite als Anteil der Zelle: breit hinter dem Kopf, schmal am Schwanzende. */
export function bodyWidth(index: number, count: number): number {
  if (count <= 1) return BODY_WIDEST
  const t = Math.min(Math.max(index / (count - 1), 0), 1)
  return BODY_WIDEST - (BODY_WIDEST - BODY_NARROWEST) * t
}

/** Zunge draußen während der ersten 0,25 s jeder 1,5-s-Periode der Szenen-Uhr. */
export function tongueOut(clock: number): boolean {
  const phase = ((clock % TONGUE_PERIOD) + TONGUE_PERIOD) % TONGUE_PERIOD
  return phase < TONGUE_DURATION
}

function cellCenter(board: Board, cell: Vec): Point {
  return {
    x: board.offsetX + (cell.x + 0.5) * board.cell,
    y: board.offsetY + (cell.y + 0.5) * board.cell,
  }
}

function stroke(ctx: CanvasRenderingContext2D, from: Point, to: Point): void {
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

export function drawSnake(
  g: Renderer,
  board: Board,
  body: readonly Vec[],
  direction: Direction,
  clock: number,
): void {
  const head = body[0]
  if (!head) return

  const ctx = g.context
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Von hinten nach vorn, damit vordere Segmente über den hinteren liegen.
  for (let i = body.length - 1; i >= 1; i -= 1) {
    const segment = body[i]
    const ahead = body[i - 1]
    if (!segment || !ahead) continue

    const from = cellCenter(board, segment)
    const to = cellCenter(board, ahead)
    const width = bodyWidth(i, body.length) * board.cell

    // Dunkler Rand, Grundfarbe, heller Rücken: drei Striche ergeben einen runden Schlauch.
    ctx.strokeStyle = SKIN_DARK
    ctx.lineWidth = width
    stroke(ctx, from, to)
    ctx.strokeStyle = SKIN
    ctx.lineWidth = width * 0.72
    stroke(ctx, from, to)
    ctx.strokeStyle = SKIN_LIGHT
    ctx.lineWidth = width * 0.28
    stroke(ctx, from, to)

    if (i % 2 === 0) drawScale(ctx, from, to, width)
  }

  drawHead(ctx, cellCenter(board, head), headAngle(direction), board.cell, tongueOut(clock))
  ctx.restore()
}

function drawScale(ctx: CanvasRenderingContext2D, from: Point, to: Point, width: number): void {
  const length = width * 0.32
  const half = width * 0.16

  ctx.save()
  ctx.translate((from.x + to.x) / 2, (from.y + to.y) / 2)
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x))
  ctx.fillStyle = SKIN_DARK
  ctx.beginPath()
  ctx.moveTo(-length, 0)
  ctx.lineTo(0, -half)
  ctx.lineTo(length, 0)
  ctx.lineTo(0, half)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Kopf in lokalen Koordinaten, Schnauze zeigt nach +x. */
function drawHead(
  ctx: CanvasRenderingContext2D,
  center: Point,
  angle: number,
  s: number,
  tongue: boolean,
): void {
  ctx.save()
  ctx.translate(center.x, center.y)
  ctx.rotate(angle)

  if (tongue) {
    ctx.strokeStyle = '#d6336c'
    ctx.lineWidth = Math.max(1, s * 0.06)
    ctx.beginPath()
    ctx.moveTo(s * 0.42, 0)
    ctx.lineTo(s * 0.72, 0)
    ctx.lineTo(s * 0.85, -s * 0.1)
    ctx.moveTo(s * 0.72, 0)
    ctx.lineTo(s * 0.85, s * 0.1)
    ctx.stroke()
  }

  // Keilform: breiter Hinterkopf, abgerundete Schnauze.
  ctx.fillStyle = '#2f8a3f'
  ctx.strokeStyle = SKIN_DARK
  ctx.lineWidth = Math.max(1, s * 0.05)
  ctx.beginPath()
  ctx.moveTo(-s * 0.45, -s * 0.34)
  ctx.quadraticCurveTo(s * 0.15, -s * 0.5, s * 0.45, -s * 0.12)
  ctx.quadraticCurveTo(s * 0.55, 0, s * 0.45, s * 0.12)
  ctx.quadraticCurveTo(s * 0.15, s * 0.5, -s * 0.45, s * 0.34)
  ctx.quadraticCurveTo(-s * 0.58, 0, -s * 0.45, -s * 0.34)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Heller Stirnstreifen, passend zum Rücken.
  ctx.fillStyle = SKIN_LIGHT
  ctx.beginPath()
  ctx.ellipse(-s * 0.05, 0, s * 0.28, s * 0.07, 0, 0, Math.PI * 2)
  ctx.fill()

  for (const side of [-1, 1]) {
    // Gelbes Auge mit Schlitzpupille.
    ctx.fillStyle = '#f2c230'
    ctx.beginPath()
    ctx.arc(s * 0.12, side * s * 0.24, s * 0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#111111'
    ctx.beginPath()
    ctx.ellipse(s * 0.12, side * s * 0.24, s * 0.08, s * 0.025, 0, 0, Math.PI * 2)
    ctx.fill()

    // Nasenloch an der Schnauze.
    ctx.beginPath()
    ctx.arc(s * 0.4, side * s * 0.06, Math.max(0.8, s * 0.02), 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

export function drawFood(
  g: Renderer,
  board: Board,
  food: Vec,
  face: CanvasImageSource | null,
): void {
  const ctx = g.context
  const { x, y } = cellCenter(board, food)

  ctx.save()
  if (face) {
    // 1,3 Zellen Durchmesser, damit das Gesicht erkennbar bleibt; weißer Rand.
    const radius = board.cell * 0.65
    const inner = radius - Math.max(1.5, board.cell * 0.06)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.drawImage(face, x - inner, y - inner, inner * 2, inner * 2)
  } else {
    drawApple(ctx, x, y, board.cell)
  }
  ctx.restore()
}

function drawApple(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number): void {
  const r = cell * 0.38

  ctx.fillStyle = '#e5484d'
  ctx.beginPath()
  ctx.arc(x, y + cell * 0.04, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#6b4226'
  ctx.lineWidth = Math.max(1, cell * 0.06)
  ctx.beginPath()
  ctx.moveTo(x, y - r * 0.7)
  ctx.lineTo(x + cell * 0.05, y - r * 1.25)
  ctx.stroke()

  ctx.fillStyle = '#40c057'
  ctx.beginPath()
  ctx.ellipse(x + cell * 0.14, y - r * 1.1, cell * 0.1, cell * 0.05, -0.5, 0, Math.PI * 2)
  ctx.fill()
}
```

- [ ] **Step 4: Tests laufen lassen, Erfolg prüfen**

Run: `npm test -- draw`
Expected: PASS, 6 Tests.

- [ ] **Step 5: Verify**

Run: `npm run verify`
Expected: Exit 0, 79 Tests grün. `draw.ts` wird noch nirgends benutzt; das ist in diesem Task erwartet.

- [ ] **Step 6: Commit**

```bash
git add games/snake/src/draw.ts games/snake/src/draw.test.ts
git commit -m "feat(snake): draw a realistic snake and face food"
```

---

### Task 5: Einbau in die Szene und Prüfung im Browser

**Files:**

- Modify: `games/snake/src/main.ts`
- Modify: `assets/faces.json` (nur Nachjustieren der Werte)

**Interfaces:**

- Consumes: `loadFaces`, `nextFaceIndex`, `urlsByFileName` (Tasks 2–3); `drawSnake`, `drawFood`, `Board` (Task 4)
- Produces: nichts, worauf anderer Code zugreift

**Privat:** Die Dateien in `assets/personal_images/` nicht verschieben, umbenennen, kopieren, verändern oder einchecken — auch nicht, um den Fallback zu prüfen. Screenshots mit Gesichtern nicht committen.

- [ ] **Step 1: `main.ts` ersetzen**

`games/snake/src/main.ts` vollständig ersetzen durch:

```ts
import {
  createAudio,
  createScoreStore,
  type InputState,
  type Renderer,
  runGame,
  type Scene,
} from '@walker/core'
import faceList from '../../../assets/faces.json'
import { drawFood, drawSnake } from './draw'
import { loadFaces, nextFaceIndex, urlsByFileName } from './faces'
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
  #elapsed = 0
  #clock = 0
  #scores = createScoreStore()
  #audio = createAudio()
  #best = 0
  #faces: HTMLCanvasElement[] = []
  #faceIndex: number | null = null
  #foodKey = ''

  constructor() {
    this.#best = this.#scores.best(GAME_ID)
    void loadFaces(faceList, photoUrls).then((faces) => {
      this.#faces = faces
      this.#faceIndex = nextFaceIndex(null, faces.length, Math.random)
    })
  }

  update(dt: number, input: InputState): void {
    this.#clock += dt

    for (const direction of DIRECTIONS) {
      if (input.wasPressed(direction)) this.#state = turn(this.#state, direction)
    }

    if (this.#state.over) {
      if (input.wasPressed('fire')) {
        this.#state = createGame({ cols: COLS, rows: ROWS, rng: Math.random })
        this.#elapsed = 0
      }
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

    this.#syncFood()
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
```

- [ ] **Step 2: Verify**

Run: `npm run verify`
Expected: Exit 0, 79 Tests grün, Biome ohne Warnungen.

- [ ] **Step 3: Build prüfen**

Run: `npm run build`
Expected: Exit 0. `dist/games/snake/index.html` entsteht. `dist/` ist ignoriert und wird nicht committet.

- [ ] **Step 4: Gesichts-Ausschnitte im Browser prüfen und nachjustieren**

Dev-Server im Hintergrund starten (`npm run dev`), den ausgegebenen Port verwenden. Mit den Playwright-Tools:

1. `browser_navigate` auf `http://localhost:<port>/games/snake/`.
2. `browser_evaluate` mit dieser Funktion — sie zeichnet alle Ausschnitte nebeneinander in ein Overlay:

   ```js
   async () => {
     const { loadFaces } = await import('/games/snake/src/faces.ts')
     const list = await (await fetch('/assets/faces.json')).json()
     const urls = Object.fromEntries(list.map((f) => [f.file, `/assets/personal_images/${f.file}`]))
     const sprites = await loadFaces(list, urls)
     document.getElementById('face-sheet')?.remove()
     const sheet = document.createElement('canvas')
     sheet.id = 'face-sheet'
     sheet.width = sprites.length * 140
     sheet.height = 140
     Object.assign(sheet.style, { position: 'fixed', top: '0', left: '0', background: '#fff', zIndex: '9' })
     const ctx = sheet.getContext('2d')
     sprites.forEach((s, i) => ctx.drawImage(s, i * 140 + 6, 6, 128, 128))
     document.body.append(sheet)
     return sprites.length
   }
   ```

   Expected: Rückgabe `6`.
3. `browser_take_screenshot`.
4. Jeden der sechs Kreise beurteilen: **genau ein Kopf, vollständig sichtbar (Haaransatz bis Kinn), mittig, und keine zweite Person nennenswert im Bild.**
5. Stimmt ein Ausschnitt nicht, in `assets/faces.json` nur `x`, `y` oder `size` des betreffenden Eintrags ändern — `x`/`y` verschieben den Mittelpunkt, `size` zoomt. Seite neu laden, Schritte 2–4 wiederholen, bis alle sechs passen.

Die Werte in der Datei bleiben relativ und mit höchstens drei Nachkommastellen.

- [ ] **Step 5: Fallback ohne Fotos prüfen — ohne Dateien anzufassen**

`browser_evaluate` mit:

```js
;async () => {
  const { loadFaces } = await import('/games/snake/src/faces.ts')
  const list = await (await fetch('/assets/faces.json')).json()
  return (await loadFaces(list, {})).length
}
```

Expected: Rückgabe `0`, in der Konsole sechs Warnungen `faces.json: Foto … fehlt in assets/personal_images/`. Das belegt, dass fehlende Fotos kein Fehler sind.

- [ ] **Step 6: Spiel im Browser prüfen**

Seite neu laden (entfernt das Overlay). Dann:

1. `browser_console_messages` — keine Fehler außer dem bekannten `favicon.ico`-404, keine Warnungen aus `faces.json`.
2. `browser_take_screenshot` — erkennbar: Schlangenkopf mit Augen in Laufrichtung, Körper als Schlauch, Futter als Gesicht mit weißem Rand.
3. Taste `ArrowDown` gedrückt halten (`browser_press_key` ist zu kurz für einen Frame; einen gehaltenen Tastendruck verwenden), kurz warten, erneut Screenshot — der Kopf zeigt nach unten.
4. Mehrfach Screenshots im Abstand von etwa 0,5 s — auf mindestens einem ist die gespaltene Zunge zu sehen.

Server beenden. Screenshots nicht ins Repo legen.

- [ ] **Step 7: Verify**

Run: `npm run verify`
Expected: Exit 0, 79 Tests grün — der Test für `assets/faces.json` muss auch mit den nachjustierten Werten grün sein.

Run: `git status --short`
Expected: nur `games/snake/src/main.ts` und gegebenenfalls `assets/faces.json`. Kein Pfad unter `assets/personal_images/`, keine Screenshots.

- [ ] **Step 8: Commit**

```bash
git add games/snake/src/main.ts assets/faces.json
git commit -m "feat(snake): play with a realistic snake and faces as food"
```

---

## Fertig, wenn

- `npm run verify` grün ist, 79 Tests.
- `npm run build` durchläuft.
- Snake zeigt eine Schlange mit Kopf, Augen, Zunge und verjüngtem Schuppenkörper.
- Das Futter zeigt nacheinander die sechs Gesichter, nie zweimal dasselbe hintereinander.
- Ohne Fotos läuft Snake mit Apfel-Futter weiter.
- Kein Foto aus `assets/personal_images/` ist in einem Commit.
