# WalkerGames Gerüst Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein lauffähiges npm-Monorepo mit geteiltem Canvas2D-Core, Snake als Referenzspiel, einer Hub-Startseite und drei AGENTS.md-Dateien.

**Architecture:** Ein Vite-Multi-Page-Build über den Repo-Root. `@walker/core` liefert Game-Loop, Input, Renderer, Szenen, Audio und Highscore-Speicher; Spiele liegen als eigenständige Workspace-Pakete unter `games/<id>/` und teilen ausschließlich über `@walker/core`. Ein Vite-Plugin liest `games/*/game.json` zur Buildzeit und speist daraus sowohl die Entry-Points des Builds als auch die Spieleliste des Hubs.

**Tech Stack:** TypeScript (strict), Vite, Vitest, Biome, npm workspaces, Canvas2D, WebAudio.

**Spec:** `docs/superpowers/specs/2026-09-10-walkergames-monorepo-design.md`

## Global Constraints

- TypeScript `strict: true` und `noUncheckedIndexedAccess: true` für das ganze Repo.
- `@walker/core` hat **keine** Laufzeit-Abhängigkeiten.
- Spiele importieren nie andere Spiele; geteilt wird nur über `@walker/core`.
- Spiellogik ist rein: `logic.ts` nimmt Zustand und `rng: () => number` und gibt neuen Zustand zurück. Kein `Date.now()`, kein `Math.random()`, kein Canvas-Zugriff. `dt` und `InputState` kommen erst in `Scene.update` an, also in `main.ts` — diese Schicht ist ausdrücklich nicht rein.
- Benannte Exporte, keine Default-Exporte. Ausnahme: Framework-Configdateien (`vite.config.ts`, `vitest.config.ts`), die vom Werkzeug per Default-Export geladen werden. `type` für Datenformen, `interface` nur für implementierbare Verträge.
- Kein E2E-Testing, kein Screenshot-Testing.
- `npm run verify` (typecheck + check + test) muss vor jedem Commit grün sein.
- Jede AGENTS.md bleibt unter 150 Zeilen.
- Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).

## Abweichungen von der Spec

Bewusst getroffen; bei Widerspruch gilt dieser Plan.

1. **Hub-HTML liegt als `index.html` im Repo-Root**, nicht unter `hub/`. Vite leitet Output-Pfade aus den Input-Pfaden relativ zum Root ab; `hub/index.html` landete sonst als `dist/hub/index.html` statt `dist/index.html`. `hub/src/` bleibt wie in der Spec.
2. **Ein einziges `tsconfig.json`** statt `tsconfig.base.json` plus Ableitungen. Ein Paket-Set, ein `tsc --noEmit`, weniger Config-Fläche.
3. **Versionen werden bei der Installation aufgelöst** (`npm i -D <paket>` ohne Pin) statt im Plan festgeschrieben. Ein Plan mit gepinnten Versionen veraltet zwischen Schreiben und Ausführen.

## File Structure

| Datei | Verantwortung |
|---|---|
| `package.json` | Root: Workspace-Globs, Scripts, devDeps. Privat, kein Publish |
| `tsconfig.json` | Compileroptionen für das ganze Repo |
| `biome.json` | Lint + Format |
| `vitest.config.ts` | Testlauf, getrennt von `vite.config.ts` |
| `vite.config.ts` | Multi-Page-Inputs, Manifest-Plugin |
| `.gitignore`, `.gitattributes` | Ignorierte Pfade, LF-Zeilenenden |
| `tools/games-manifest.ts` | `game.json` einlesen, Typ `GameManifest` |
| `tools/walker-games-plugin.ts` | Vite-Plugin, liefert `virtual:walker-games` |
| `packages/core/src/loop.ts` | Fixer Timestep: `advance`, `runLoop` |
| `packages/core/src/input.ts` | `Action`, `ActionTracker`, Tastatur, Touch |
| `packages/core/src/renderer.ts` | Canvas2D-Hülle |
| `packages/core/src/scene.ts` | `Scene`, `stepScene`, `runGame` |
| `packages/core/src/storage.ts` | Highscores, versioniertes Schema |
| `packages/core/src/audio.ts` | WebAudio-Beeps |
| `packages/core/src/index.ts` | Öffentliche API des Cores |
| `games/snake/src/logic.ts` | Reiner Snake-Zustand |
| `games/snake/src/main.ts` | `SnakeScene`, Start |
| `games/snake/game.json` | Manifest für Hub und Build |
| `index.html`, `hub/src/main.ts` | Startseite mit Spieleliste |
| `AGENTS.md` ×3 | Agenten-Regeln: Wurzel, `packages/core`, `games` |

---

### Task 1: Workspace-Gerüst und Toolchain

**Files:**
- Create: `package.json`, `tsconfig.json`, `biome.json`, `vitest.config.ts`, `.gitignore`, `.gitattributes`

**Interfaces:**
- Consumes: nichts
- Produces: die Scripts `dev`, `build`, `preview`, `test`, `test:watch`, `typecheck`, `check`, `check:fix`, `verify`. Alle folgenden Tasks rufen `npm run verify` auf.

- [ ] **Step 1: Root-`package.json` anlegen**

```json
{
  "name": "walkergames",
  "private": true,
  "type": "module",
  "workspaces": ["packages/*", "games/*"],
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run --passWithNoTests",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "check": "biome check .",
    "check:fix": "biome check --write .",
    "verify": "npm run typecheck && npm run check && npm test"
  }
}
```

`--passWithNoTests` ist nötig, weil `vitest run` ohne Testdateien mit Exit-Code 1 abbricht und dieser Task noch keine Tests hat.

Das `workspaces`-Feld ersetzt eine eigene Workspace-Datei; npm liest die Globs direkt aus `package.json`.

- [ ] **Step 2: Git-Dateien anlegen**

`.gitignore`:

```
node_modules/
dist/
.vite/
*.local
.DS_Store
```

`.gitattributes`:

```
* text=auto eol=lf
```

- [ ] **Step 3: Werkzeuge installieren**

Run: `npm i -D typescript vite vitest @biomejs/biome @types/node`
Expected: `node_modules/` und `package-lock.json` entstehen, die fünf Pakete stehen in `devDependencies`.

- [ ] **Step 4: `tsconfig.json` anlegen**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vite/client", "node"]
  },
  "include": ["*.ts", "tools/**/*.ts", "packages/**/*.ts", "games/**/*.ts", "hub/**/*.ts"]
}
```

- [ ] **Step 5: `biome.json` anlegen**

```json
{
  "$schema": "https://biomejs.dev/schemas/2.2.0/schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": { "ignoreUnknown": true },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 100
  },
  "linter": { "enabled": true, "rules": { "recommended": true } },
  "javascript": {
    "formatter": { "quoteStyle": "single", "semicolons": "asNeeded" }
  }
}
```

- [ ] **Step 6: Config gegen die installierte Biome-Version abgleichen**

Die installierte Version kann ein neueres Schema erwarten als die eingetragene URL.

Run: `npx biome migrate --write`
Expected: entweder "No migration needed" oder eine angepasste `biome.json`. Beides ist in Ordnung — danach passt die Config zur installierten Version.

- [ ] **Step 7: `vitest.config.ts` anlegen**

Getrennt von `vite.config.ts`, damit der Testlauf nicht das Multi-Page-Setup und das Manifest-Plugin lädt.

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['{packages,games,tools}/**/*.test.ts'],
  },
})
```

- [ ] **Step 8: Verify laufen lassen**

Run: `npm run verify`
Expected: `tsc` gibt nichts aus, `biome check` meldet keine Fehler, Vitest meldet "No test files found, exiting with code 0". Gesamt-Exit 0.

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json tsconfig.json biome.json vitest.config.ts .gitignore .gitattributes
git commit -m "chore: set up npm workspaces with vite, vitest and biome"
```

---

### Task 2: Core-Paket und Game-Loop

**Files:**
- Create: `packages/core/package.json`, `packages/core/src/loop.ts`, `packages/core/src/loop.test.ts`, `packages/core/src/index.ts`

**Interfaces:**
- Consumes: die Scripts aus Task 1
- Produces:
  - Paket `@walker/core`, Einstieg `./src/index.ts`
  - `type StepResult = { steps: number; remainder: number }`
  - `function advance(accumulator: number, frameTime: number, stepMs: number, maxSteps: number): StepResult`
  - `type Scheduler = { requestFrame(cb: (timeMs: number) => void): number; cancelFrame(id: number): void }`
  - `type LoopHandle = { stop(): void }`
  - `function runLoop(options: { tickRate: number; update: (dt: number) => void; render: (alpha: number) => void; scheduler?: Scheduler; maxStepsPerFrame?: number }): LoopHandle`

- [ ] **Step 1: Paket-Manifest anlegen**

`packages/core/package.json`:

```json
{
  "name": "@walker/core",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" }
}
```

- [ ] **Step 2: Fehlschlagenden Test für `advance` schreiben**

`packages/core/src/loop.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { advance } from './loop'

const STEP = 1000 / 60

describe('advance', () => {
  it('führt keinen Schritt aus, solange der Akkumulator unter der Schrittweite bleibt', () => {
    const result = advance(0, 10, STEP, 5)
    expect(result.steps).toBe(0)
    expect(result.remainder).toBeCloseTo(10)
  })

  it('führt genau einen Schritt bei einem 60-Hz-Frame aus', () => {
    const result = advance(0, STEP, STEP, 5)
    expect(result.steps).toBe(1)
    expect(result.remainder).toBeCloseTo(0)
  })

  it('führt zwei Schritte bei einem doppelt so langen Frame aus', () => {
    expect(advance(0, STEP * 2, STEP, 5).steps).toBe(2)
  })

  it('behält den Rest über Frames hinweg', () => {
    const first = advance(0, 10, STEP, 5)
    const second = advance(first.remainder, 10, STEP, 5)
    expect(second.steps).toBe(1)
    expect(second.remainder).toBeCloseTo(20 - STEP)
  })

  it('deckelt die Schritte und verwirft den Rückstand nach einem langen Aussetzer', () => {
    const result = advance(0, 5000, STEP, 5)
    expect(result.steps).toBe(5)
    expect(result.remainder).toBe(0)
  })

  it('behält die Zeit, wenn keine Schritte erlaubt sind', () => {
    const result = advance(0, STEP * 10, STEP, 0)
    expect(result.steps).toBe(0)
    expect(result.remainder).toBeCloseTo(STEP * 10)
  })
})
```

- [ ] **Step 3: Test laufen lassen, Fehlschlag prüfen**

Run: `npm test -- loop`
Expected: FAIL — `Failed to resolve import "./loop"`.

- [ ] **Step 4: `advance` implementieren**

`packages/core/src/loop.ts`:

```ts
export type StepResult = { steps: number; remainder: number }

/**
 * Zerlegt die vergangene Frame-Zeit in feste Update-Schritte.
 * Deckelt die Schrittzahl, damit ein langer Aussetzer (Tab im Hintergrund)
 * nicht hunderte Updates in einem Frame nachholt.
 */
export function advance(
  accumulator: number,
  frameTime: number,
  stepMs: number,
  maxSteps: number,
): StepResult {
  let remainder = accumulator + frameTime
  let steps = 0

  while (remainder >= stepMs && steps < maxSteps) {
    remainder -= stepMs
    steps += 1
  }

  // maxSteps === 0 hieße sonst: verstrichene Zeit verwerfen, ohne je zu updaten.
  if (maxSteps > 0 && steps === maxSteps && remainder >= stepMs) {
    remainder = 0
  }

  return { steps, remainder }
}
```

- [ ] **Step 5: Test laufen lassen, Erfolg prüfen**

Run: `npm test -- loop`
Expected: PASS, 6 Tests.

- [ ] **Step 6: Fehlschlagenden Test für `runLoop` schreiben**

An `packages/core/src/loop.test.ts` anhängen (den bestehenden Import um `runLoop` und `type Scheduler` erweitern):

```ts
function createFakeScheduler() {
  let next: ((timeMs: number) => void) | null = null
  const scheduler: Scheduler = {
    requestFrame(cb) {
      next = cb
      return 1
    },
    cancelFrame() {
      next = null
    },
  }
  return {
    scheduler,
    frame(timeMs: number) {
      const cb = next
      next = null
      cb?.(timeMs)
    },
    get pending() {
      return next !== null
    },
  }
}

describe('runLoop', () => {
  it('updated einmal pro 60-Hz-Frame und rendert jeden Frame', () => {
    const fake = createFakeScheduler()
    const updates: number[] = []
    let renders = 0

    runLoop({
      tickRate: 60,
      update: (dt) => updates.push(dt),
      render: () => {
        renders += 1
      },
      scheduler: fake.scheduler,
    })

    fake.frame(0)
    fake.frame(STEP)

    expect(updates).toHaveLength(1)
    expect(updates[0]).toBeCloseTo(1 / 60)
    expect(renders).toBe(2)
  })

  it('holt zwei Updates in einem langen Frame nach', () => {
    const fake = createFakeScheduler()
    let updates = 0

    runLoop({
      tickRate: 60,
      update: () => {
        updates += 1
      },
      render: () => {},
      scheduler: fake.scheduler,
    })

    fake.frame(0)
    fake.frame(STEP * 2)

    expect(updates).toBe(2)
  })

  it('fordert nach stop keinen weiteren Frame an', () => {
    const fake = createFakeScheduler()
    const loop = runLoop({
      tickRate: 60,
      update: () => {},
      render: () => {},
      scheduler: fake.scheduler,
    })

    loop.stop()
    expect(fake.pending).toBe(false)
  })

  it('bricht den laufenden Frame ab, wenn update stop aufruft', () => {
    const fake = createFakeScheduler()
    let updates = 0
    let renders = 0

    const loop = runLoop({
      tickRate: 60,
      update: () => {
        updates += 1
        loop.stop()
      },
      render: () => {
        renders += 1
      },
      scheduler: fake.scheduler,
    })

    fake.frame(0)
    fake.frame(STEP * 2)

    expect(updates).toBe(1)
    expect(renders).toBe(1)
    expect(fake.pending).toBe(false)
  })
})
```

Der erste Frame liefert `frameTime` 0, weil noch kein Vorgänger-Zeitstempel existiert — deshalb löst erst der zweite Frame ein Update aus.

- [ ] **Step 7: Test laufen lassen, Fehlschlag prüfen**

Run: `npm test -- loop`
Expected: FAIL — "runLoop is not a function".

- [ ] **Step 8: `runLoop` implementieren**

An `packages/core/src/loop.ts` anhängen:

```ts
export interface Scheduler {
  requestFrame(cb: (timeMs: number) => void): number
  cancelFrame(id: number): void
}

export const rafScheduler: Scheduler = {
  requestFrame: (cb) => requestAnimationFrame(cb),
  cancelFrame: (id) => cancelAnimationFrame(id),
}

export type LoopOptions = {
  tickRate: number
  update: (dt: number) => void
  render: (alpha: number) => void
  scheduler?: Scheduler
  maxStepsPerFrame?: number
}

export type LoopHandle = { stop(): void }

export function runLoop(options: LoopOptions): LoopHandle {
  const { tickRate, update, render, scheduler = rafScheduler, maxStepsPerFrame = 5 } = options
  const stepMs = 1000 / tickRate
  const dt = 1 / tickRate

  let accumulator = 0
  let previous: number | null = null
  let frameId = 0
  let running = true

  const frame = (timeMs: number) => {
    if (!running) return

    const frameTime = previous === null ? 0 : timeMs - previous
    previous = timeMs

    const { steps, remainder } = advance(accumulator, frameTime, stepMs, maxStepsPerFrame)
    accumulator = remainder

    // stop() darf mitten im Frame greifen: keine weiteren Updates, kein Render, kein Nachlegen.
    for (let i = 0; i < steps && running; i += 1) update(dt)
    if (!running) return
    render(accumulator / stepMs)

    frameId = scheduler.requestFrame(frame)
  }

  frameId = scheduler.requestFrame(frame)

  return {
    stop() {
      running = false
      scheduler.cancelFrame(frameId)
    },
  }
}
```

- [ ] **Step 9: Test laufen lassen, Erfolg prüfen**

Run: `npm test -- loop`
Expected: PASS, 10 Tests.

- [ ] **Step 10: Öffentliche API anlegen**

`packages/core/src/index.ts`:

```ts
export { advance, rafScheduler, runLoop } from './loop'
export type { LoopHandle, LoopOptions, Scheduler, StepResult } from './loop'
```

- [ ] **Step 11: Verlinken und verifizieren**

Run: `npm install && npm run verify`
Expected: `@walker/core` wird als Workspace-Paket verlinkt, Gesamt-Exit 0.

- [ ] **Step 12: Commit**

```bash
git add packages/core package-lock.json
git commit -m "feat(core): add fixed-timestep game loop"
```

---

### Task 3: Input

**Files:**
- Create: `packages/core/src/input.ts`, `packages/core/src/input.test.ts`
- Modify: `packages/core/src/index.ts`

**Interfaces:**
- Consumes: nichts aus Task 2
- Produces:
  - `type Action = 'up' | 'down' | 'left' | 'right' | 'fire' | 'pause'`
  - `type InputState = { isDown(action: Action): boolean; wasPressed(action: Action): boolean }`
  - `class ActionTracker` mit `press(a)`, `release(a)`, `tap(a)`, `snapshot(): InputState`
  - `function keyToAction(code: string): Action | null`
  - `function swipeToAction(dx: number, dy: number, threshold?: number): Action`
  - `type InputSource = { snapshot(): InputState; dispose(): void }`
  - `function createInput(options?: { keyboard?: EventTarget; touch?: EventTarget }): InputSource`

- [ ] **Step 1: Fehlschlagende Tests schreiben**

`packages/core/src/input.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { ActionTracker, createInput, keyToAction, swipeToAction } from './input'

function keyEvent(type: string, code: string): Event {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, { code })
  return event
}

describe('keyToAction', () => {
  it('bildet Pfeiltasten und WASD auf dieselben Aktionen ab', () => {
    expect(keyToAction('ArrowUp')).toBe('up')
    expect(keyToAction('KeyW')).toBe('up')
    expect(keyToAction('Space')).toBe('fire')
  })

  it('liefert null für unbelegte Tasten', () => {
    expect(keyToAction('KeyZ')).toBeNull()
  })
})

describe('swipeToAction', () => {
  it('deutet kurze Berührungen als fire', () => {
    expect(swipeToAction(3, -2)).toBe('fire')
  })

  it('nimmt die dominante Achse', () => {
    expect(swipeToAction(80, 10)).toBe('right')
    expect(swipeToAction(-80, 10)).toBe('left')
    expect(swipeToAction(10, 80)).toBe('down')
    expect(swipeToAction(10, -80)).toBe('up')
  })
})

describe('ActionTracker', () => {
  it('meldet gehaltene Tasten als isDown', () => {
    const tracker = new ActionTracker()
    tracker.press('up')
    expect(tracker.snapshot().isDown('up')).toBe(true)
  })

  it('meldet wasPressed nur im ersten Frame', () => {
    const tracker = new ActionTracker()
    tracker.press('up')
    expect(tracker.snapshot().wasPressed('up')).toBe(true)
    expect(tracker.snapshot().wasPressed('up')).toBe(false)
  })

  it('beendet isDown nach release', () => {
    const tracker = new ActionTracker()
    tracker.press('fire')
    tracker.snapshot()
    tracker.release('fire')
    expect(tracker.snapshot().isDown('fire')).toBe(false)
  })

  it('lässt einen tap genau einen Frame gelten', () => {
    const tracker = new ActionTracker()
    tracker.tap('left')
    const first = tracker.snapshot()
    expect(first.isDown('left')).toBe(true)
    expect(first.wasPressed('left')).toBe(true)
    expect(tracker.snapshot().isDown('left')).toBe(false)
  })
})

// Node stellt EventTarget und Event als Globals bereit, deshalb ist auch die
// Tastatur-Anbindung ohne Browser prüfbar.
describe('createInput', () => {
  it('verliert keinen Tastendruck, der vor dem nächsten Frame endet', () => {
    const keyboard = new EventTarget()
    const input = createInput({ keyboard })

    keyboard.dispatchEvent(keyEvent('keydown', 'ArrowUp'))
    keyboard.dispatchEvent(keyEvent('keyup', 'ArrowUp'))

    const frame = input.snapshot()
    expect(frame.wasPressed('up')).toBe(true)
    expect(input.snapshot().isDown('up')).toBe(false)

    input.dispose()
  })

  it('meldet eine gehaltene Taste über mehrere Frames, ohne wasPressed zu wiederholen', () => {
    const keyboard = new EventTarget()
    const input = createInput({ keyboard })

    keyboard.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    expect(input.snapshot().wasPressed('right')).toBe(true)

    const second = input.snapshot()
    expect(second.isDown('right')).toBe(true)
    expect(second.wasPressed('right')).toBe(false)

    keyboard.dispatchEvent(keyEvent('keyup', 'ArrowRight'))
    expect(input.snapshot().isDown('right')).toBe(false)

    input.dispose()
  })

  it('hört nach dispose nicht mehr zu', () => {
    const keyboard = new EventTarget()
    const input = createInput({ keyboard })

    input.dispose()
    keyboard.dispatchEvent(keyEvent('keydown', 'ArrowUp'))

    expect(input.snapshot().isDown('up')).toBe(false)
  })
})
```

- [ ] **Step 2: Tests laufen lassen, Fehlschlag prüfen**

Run: `npm test -- input`
Expected: FAIL — `Failed to resolve import "./input"`.

- [ ] **Step 3: `input.ts` implementieren**

`packages/core/src/input.ts`:

```ts
export type Action = 'up' | 'down' | 'left' | 'right' | 'fire' | 'pause'

export type InputState = {
  isDown(action: Action): boolean
  wasPressed(action: Action): boolean
}

const KEY_MAP: Record<string, Action> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'fire',
  Enter: 'fire',
  Escape: 'pause',
  KeyP: 'pause',
}

export function keyToAction(code: string): Action | null {
  return KEY_MAP[code] ?? null
}

/** Kurze Berührung ist ein Tap (fire), längere Bewegung eine Richtung. */
export function swipeToAction(dx: number, dy: number, threshold = 24): Action {
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return 'fire'
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'down' : 'up'
}

export class ActionTracker {
  #held = new Set<Action>()
  #taps = new Set<Action>()
  #previous: ReadonlySet<Action> = new Set()

  press(action: Action): void {
    this.#held.add(action)
  }

  release(action: Action): void {
    this.#held.delete(action)
  }

  /** Einmaliger Druck, der genau einen Frame lang gilt. */
  tap(action: Action): void {
    this.#taps.add(action)
  }

  /** Friert den Zustand für einen Update-Schritt ein. */
  snapshot(): InputState {
    const down: ReadonlySet<Action> = new Set([...this.#held, ...this.#taps])
    const previous = this.#previous
    this.#previous = down
    this.#taps.clear()

    return {
      isDown: (action) => down.has(action),
      wasPressed: (action) => down.has(action) && !previous.has(action),
    }
  }
}

export type InputSource = {
  snapshot(): InputState
  dispose(): void
}

export function createInput(options: { keyboard?: EventTarget; touch?: EventTarget } = {}): InputSource {
  const tracker = new ActionTracker()
  const cleanups: Array<() => void> = []
  const { keyboard, touch } = options

  if (keyboard) {
    const onKeyDown = (event: Event) => {
      const action = keyToAction((event as KeyboardEvent).code)
      if (!action) return
      event.preventDefault()
      tracker.press(action)
      // Auch als Tap vormerken: Wird die Taste noch vor dem nächsten snapshot() losgelassen,
      // wäre sie sonst aus #held verschwunden, bevor sie je jemand gesehen hat.
      tracker.tap(action)
    }
    const onKeyUp = (event: Event) => {
      const action = keyToAction((event as KeyboardEvent).code)
      if (!action) return
      tracker.release(action)
    }

    keyboard.addEventListener('keydown', onKeyDown)
    keyboard.addEventListener('keyup', onKeyUp)
    cleanups.push(() => {
      keyboard.removeEventListener('keydown', onKeyDown)
      keyboard.removeEventListener('keyup', onKeyUp)
    })
  }

  if (touch) {
    let startX = 0
    let startY = 0

    const onTouchStart = (event: Event) => {
      const point = (event as TouchEvent).changedTouches[0]
      if (!point) return
      startX = point.clientX
      startY = point.clientY
    }
    const onTouchEnd = (event: Event) => {
      const point = (event as TouchEvent).changedTouches[0]
      if (!point) return
      event.preventDefault()
      tracker.tap(swipeToAction(point.clientX - startX, point.clientY - startY))
    }

    touch.addEventListener('touchstart', onTouchStart, { passive: true })
    touch.addEventListener('touchend', onTouchEnd)
    cleanups.push(() => {
      touch.removeEventListener('touchstart', onTouchStart)
      touch.removeEventListener('touchend', onTouchEnd)
    })
  }

  return {
    snapshot: () => tracker.snapshot(),
    dispose: () => {
      for (const cleanup of cleanups) cleanup()
    },
  }
}
```

- [ ] **Step 4: Tests laufen lassen, Erfolg prüfen**

Run: `npm test -- input`
Expected: PASS, 11 Tests.

- [ ] **Step 5: Exporte ergänzen**

An `packages/core/src/index.ts` anhängen:

```ts
export { ActionTracker, createInput, keyToAction, swipeToAction } from './input'
export type { Action, InputSource, InputState } from './input'
```

- [ ] **Step 6: Verify**

Run: `npm run verify`
Expected: Exit 0.

- [ ] **Step 7: Commit**

```bash
git add packages/core
git commit -m "feat(core): add keyboard and touch input with per-frame snapshots"
```

---

### Task 4: Renderer, Szenen und `runGame`

**Files:**
- Create: `packages/core/src/renderer.ts`, `packages/core/src/scene.ts`, `packages/core/src/scene.test.ts`
- Modify: `packages/core/src/index.ts`

**Interfaces:**
- Consumes: `runLoop`, `LoopHandle` (Task 2); `createInput`, `InputState` (Task 3)
- Produces:
  - `type TextOptions = { color?: string; size?: number; align?: CanvasTextAlign; baseline?: CanvasTextBaseline; font?: string }`
  - `type Renderer = { readonly width: number; readonly height: number; clear(color?: string): void; rect(x, y, w, h, color: string): void; sprite(image: CanvasImageSource, x, y, w?, h?): void; text(value: string, x, y, options?: TextOptions): void }`
  - `type CreatedRenderer = { renderer: Renderer; dispose(): void }`
  - `function createRenderer(canvas: HTMLCanvasElement): CreatedRenderer`
  - `interface Scene { update(dt: number, input: InputState): Scene | void; render(g: Renderer, alpha: number): void }`
  - `function stepScene(current: Scene, dt: number, input: InputState): Scene`
  - `function runGame(options: { canvas: HTMLCanvasElement; scene: Scene; tickRate?: number }): LoopHandle`

Der Renderer ist Browser-Glue und wird nicht unit-getestet. Getestet wird `stepScene`.

- [ ] **Step 1: `renderer.ts` implementieren**

```ts
export type TextOptions = {
  color?: string
  size?: number
  align?: CanvasTextAlign
  baseline?: CanvasTextBaseline
  font?: string
}

export type Renderer = {
  readonly width: number
  readonly height: number
  clear(color?: string): void
  rect(x: number, y: number, w: number, h: number, color: string): void
  sprite(image: CanvasImageSource, x: number, y: number, w?: number, h?: number): void
  text(value: string, x: number, y: number, options?: TextOptions): void
}

export type CreatedRenderer = {
  renderer: Renderer
  dispose(): void
}

/**
 * Dünne Canvas2D-Hülle. Alle Koordinaten sind CSS-Pixel;
 * die Skalierung auf die Geräteauflösung passiert intern.
 */
export function createRenderer(canvas: HTMLCanvasElement): CreatedRenderer {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas2D-Kontext nicht verfügbar')

  const resize = () => {
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(canvas.clientWidth * dpr)
    canvas.height = Math.round(canvas.clientHeight * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // ResizeObserver statt window-resize: feuert auch beim ersten Layout und bei Größenänderungen,
  // die das Fenster nicht betreffen. Ohne das bleibt ein noch nicht ausgelegtes Canvas 0×0.
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  const renderer: Renderer = {
    get width() {
      return canvas.clientWidth
    },
    get height() {
      return canvas.clientHeight
    },
    clear(color = '#000') {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    },
    rect(x, y, w, h, color) {
      ctx.fillStyle = color
      ctx.fillRect(x, y, w, h)
    },
    sprite(image, x, y, w, h) {
      if (w === undefined || h === undefined) ctx.drawImage(image, x, y)
      else ctx.drawImage(image, x, y, w, h)
    },
    text(value, x, y, options = {}) {
      const {
        color = '#fff',
        size = 16,
        align = 'left',
        baseline = 'alphabetic',
        font = 'system-ui, sans-serif',
      } = options
      ctx.fillStyle = color
      ctx.font = `${size}px ${font}`
      ctx.textAlign = align
      ctx.textBaseline = baseline
      ctx.fillText(value, x, y)
    },
  }

  return {
    renderer,
    dispose() {
      observer.disconnect()
    },
  }
}
```

- [ ] **Step 2: Fehlschlagenden Test für `stepScene` schreiben**

`packages/core/src/scene.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { InputState } from './input'
import type { Renderer, Scene } from './index'
import { stepScene } from './scene'

const noInput: InputState = {
  isDown: () => false,
  wasPressed: () => false,
}

function makeScene(next?: Scene): Scene & { updates: number } {
  return {
    updates: 0,
    update(_dt: number, _input: InputState) {
      this.updates += 1
      return next
    },
    render(_g: Renderer, _alpha: number) {},
  }
}

describe('stepScene', () => {
  it('behält die Szene, wenn update nichts zurückgibt', () => {
    const scene = makeScene()
    expect(stepScene(scene, 1 / 60, noInput)).toBe(scene)
  })

  it('wechselt zur zurückgegebenen Szene', () => {
    const target = makeScene()
    const scene = makeScene(target)
    expect(stepScene(scene, 1 / 60, noInput)).toBe(target)
  })

  it('ruft update genau einmal auf', () => {
    const scene = makeScene()
    stepScene(scene, 1 / 60, noInput)
    expect(scene.updates).toBe(1)
  })
})
```

- [ ] **Step 3: Test laufen lassen, Fehlschlag prüfen**

Run: `npm test -- scene`
Expected: FAIL — `Failed to resolve import "./scene"`.

- [ ] **Step 4: `scene.ts` implementieren**

```ts
import type { InputState } from './input'
import { createInput } from './input'
import type { LoopHandle } from './loop'
import { runLoop } from './loop'
import type { Renderer } from './renderer'
import { createRenderer } from './renderer'

export interface Scene {
  /** Gibt eine Szene zurück, um zu wechseln — sonst nichts. */
  update(dt: number, input: InputState): Scene | void
  render(g: Renderer, alpha: number): void
}

export function stepScene(current: Scene, dt: number, input: InputState): Scene {
  return current.update(dt, input) ?? current
}

export type GameOptions = {
  canvas: HTMLCanvasElement
  scene: Scene
  tickRate?: number
}

export function runGame(options: GameOptions): LoopHandle {
  const { canvas, scene, tickRate = 60 } = options
  const { renderer, dispose: disposeRenderer } = createRenderer(canvas)
  const input = createInput({ keyboard: window, touch: canvas })

  let current = scene

  const loop = runLoop({
    tickRate,
    update: (dt) => {
      current = stepScene(current, dt, input.snapshot())
    },
    render: (alpha) => current.render(renderer, alpha),
  })

  return {
    stop() {
      loop.stop()
      input.dispose()
      disposeRenderer()
    },
  }
}
```

- [ ] **Step 5: Exporte ergänzen**

An `packages/core/src/index.ts` anhängen:

```ts
export { createRenderer } from './renderer'
export type { CreatedRenderer, Renderer, TextOptions } from './renderer'
export { runGame, stepScene } from './scene'
export type { GameOptions, Scene } from './scene'
```

- [ ] **Step 6: Test laufen lassen, Erfolg prüfen**

Run: `npm test -- scene`
Expected: PASS, 3 Tests.

- [ ] **Step 7: Verify**

Run: `npm run verify`
Expected: Exit 0.

- [ ] **Step 8: Commit**

```bash
git add packages/core
git commit -m "feat(core): add canvas renderer, scene contract and runGame"
```

---

### Task 5: Highscore-Speicher

**Files:**
- Create: `packages/core/src/storage.ts`, `packages/core/src/storage.test.ts`
- Modify: `packages/core/src/index.ts`

**Interfaces:**
- Consumes: nichts
- Produces:
  - `type ScoreStore = { best(gameId: string): number; submit(gameId: string, score: number): number }`
  - `function createScoreStore(storage?: Storage): ScoreStore`
  - Speicherschlüssel `walker:v1:scores`

- [ ] **Step 1: Fehlschlagende Tests schreiben**

`packages/core/src/storage.test.ts`:

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { createScoreStore } from './storage'

const KEY = 'walker:v1:scores'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key)
    },
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

describe('createScoreStore', () => {
  let storage: Storage

  beforeEach(() => {
    storage = createMemoryStorage()
  })

  it('liefert 0 für ein unbekanntes Spiel', () => {
    expect(createScoreStore(storage).best('snake')).toBe(0)
  })

  it('übernimmt einen höheren Punktestand', () => {
    const store = createScoreStore(storage)
    expect(store.submit('snake', 12)).toBe(12)
    expect(store.best('snake')).toBe(12)
  })

  it('behält den bisherigen Bestwert bei einem niedrigeren Ergebnis', () => {
    const store = createScoreStore(storage)
    store.submit('snake', 12)
    expect(store.submit('snake', 5)).toBe(12)
    expect(store.best('snake')).toBe(12)
  })

  it('hält Spiele auseinander', () => {
    const store = createScoreStore(storage)
    store.submit('snake', 12)
    expect(store.best('pong')).toBe(0)
  })

  it('erholt sich von beschädigten Daten', () => {
    storage.setItem(KEY, 'kein json')
    const store = createScoreStore(storage)
    expect(store.best('snake')).toBe(0)
    expect(store.submit('snake', 3)).toBe(3)
  })

  it('ignoriert Einträge, die keine Zahlen sind', () => {
    storage.setItem(KEY, JSON.stringify({ snake: 'viele' }))
    expect(createScoreStore(storage).best('snake')).toBe(0)
  })

  it('übernimmt keine Werte aus einem gespeicherten Array', () => {
    storage.setItem(KEY, JSON.stringify([1, 2, 3]))
    const store = createScoreStore(storage)

    // Ohne die Array-Prüfung in read() lieferte Object.entries die Indizes als Schlüssel,
    // '0' bekäme also den Wert 1. Genau darauf zielt die Abfrage.
    expect(store.best('0')).toBe(0)
    expect(store.best('snake')).toBe(0)
  })

  it('wirft nicht bei einem gespeicherten Skalar', () => {
    storage.setItem(KEY, JSON.stringify(42))

    // Über best() ist der Skalar-Zweig des Guards nicht beobachtbar: Object.entries(42)
    // ist ohnehin leer. Der Test hält nur fest, dass der Lesepfad hier nicht wirft.
    expect(createScoreStore(storage).best('snake')).toBe(0)
  })

  it('liefert 0, wenn schon der Lesezugriff wirft', () => {
    const blocked: Storage = {
      ...createMemoryStorage(),
      getItem: () => {
        throw new Error('Storage gesperrt')
      },
    }

    expect(createScoreStore(blocked).best('snake')).toBe(0)
  })

  it('zählt den Punktestand, auch wenn das Schreiben wirft', () => {
    const readOnly: Storage = {
      ...createMemoryStorage(),
      setItem: () => {
        throw new Error('Speicher voll')
      },
    }
    const store = createScoreStore(readOnly)

    expect(store.submit('snake', 9)).toBe(9)
    expect(store.best('snake')).toBe(0)
  })
})
```

- [ ] **Step 2: Tests laufen lassen, Fehlschlag prüfen**

Run: `npm test -- storage`
Expected: FAIL — `Failed to resolve import "./storage"`.

- [ ] **Step 3: `storage.ts` implementieren**

```ts
const STORAGE_KEY = 'walker:v1:scores'

export type ScoreStore = {
  best(gameId: string): number
  submit(gameId: string, score: number): number
}

type ScoreTable = Record<string, number>

function read(storage: Storage): ScoreTable {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return {}

    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}

    const table: ScoreTable = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value)) table[key] = value
    }
    return table
  } catch {
    // Der Zugriff auf Storage kann ganz gesperrt sein (Sandbox, Privatsphäre-Einstellungen),
    // nicht nur der Inhalt beschädigt. Deshalb liegt auch getItem im try.
    return {}
  }
}

/**
 * Bestwerte pro Spiel. Der Schlüssel trägt eine Version im Namen —
 * ein Schemawechsel bekommt einen neuen Schlüssel statt einer Migration.
 */
export function createScoreStore(storage: Storage = localStorage): ScoreStore {
  return {
    best(gameId) {
      return read(storage)[gameId] ?? 0
    },
    submit(gameId, score) {
      const table = read(storage)
      const previous = table[gameId] ?? 0
      if (score <= previous) return previous

      table[gameId] = score
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(table))
      } catch {
        // In privaten Fenstern kann Schreiben fehlschlagen; der Wert gilt dann nur für diese Sitzung.
      }
      return score
    },
  }
}
```

- [ ] **Step 4: Tests laufen lassen, Erfolg prüfen**

Run: `npm test -- storage`
Expected: PASS, 10 Tests.

- [ ] **Step 5: Exporte ergänzen**

An `packages/core/src/index.ts` anhängen:

```ts
export { createScoreStore } from './storage'
export type { ScoreStore } from './storage'
```

- [ ] **Step 6: Verify**

Run: `npm run verify`
Expected: Exit 0.

- [ ] **Step 7: Commit**

```bash
git add packages/core
git commit -m "feat(core): add versioned high score store"
```

---

### Task 6: Audio

**Files:**
- Create: `packages/core/src/audio.ts`
- Modify: `packages/core/src/index.ts`

**Interfaces:**
- Consumes: nichts
- Produces:
  - `type Beep = { freq: number; durationMs: number; type?: OscillatorType; gain?: number }`
  - `type Audio = { play(beep: Beep): void; dispose(): void }`
  - `function createAudio(): Audio`

Reines WebAudio-Glue ohne eigene Logik — deshalb kein Unit-Test. Verifiziert wird hörbar in Task 9. Sobald hier Logik entsteht (Sound-Pooling, Lautstärkekurven), gehört sie in eine reine Funktion mit Test.

- [ ] **Step 1: `audio.ts` implementieren**

```ts
export type Beep = {
  freq: number
  durationMs: number
  type?: OscillatorType
  gain?: number
}

export type Audio = {
  play(beep: Beep): void
  dispose(): void
}

/**
 * Kurze Töne ohne Asset-Dateien. Der AudioContext entsteht erst beim
 * ersten play() — das folgt einer Nutzereingabe und umgeht damit die
 * Autoplay-Sperre der Browser.
 */
export function createAudio(): Audio {
  let ctx: AudioContext | null = null

  const ensureContext = (): AudioContext => {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  }

  return {
    play({ freq, durationMs, type = 'square', gain = 0.05 }) {
      const context = ensureContext()
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const now = context.currentTime
      // exponentialRampToValueAtTime verlangt einen positiven Startwert. `gain: 0` wäre ein
      // laut Typ erlaubter Parameter, würde aber werfen — deshalb hier abklemmen.
      const level = Math.max(gain, 0.0001)
      const end = now + Math.max(durationMs, 0) / 1000

      oscillator.type = type
      oscillator.frequency.value = freq
      envelope.gain.setValueAtTime(level, now)
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)

      oscillator.connect(envelope)
      envelope.connect(context.destination)
      oscillator.start(now)
      oscillator.stop(end)
    },
    /** Schließt den AudioContext. Ein späteres `play()` legt einen neuen an. */
    dispose() {
      void ctx?.close()
      ctx = null
    },
  }
}
```

- [ ] **Step 2: Exporte ergänzen**

An `packages/core/src/index.ts` anhängen:

```ts
export { createAudio } from './audio'
export type { Audio, Beep } from './audio'
```

- [ ] **Step 3: Verify**

Run: `npm run verify`
Expected: Exit 0.

- [ ] **Step 4: Commit**

```bash
git add packages/core
git commit -m "feat(core): add lazy WebAudio beeps"
```

---

### Task 7: Snake-Logik

**Files:**
- Create: `games/snake/package.json`, `games/snake/src/logic.ts`, `games/snake/src/logic.test.ts`

**Interfaces:**
- Consumes: nichts aus `@walker/core` — dieses Modul ist reiner Zustand
- Produces:
  - `type Vec = { x: number; y: number }`
  - `type Direction = 'up' | 'down' | 'left' | 'right'`
  - `type Rng = () => number`
  - `type SnakeState = { readonly cols: number; readonly rows: number; readonly body: readonly Vec[]; readonly direction: Direction; readonly pending: Direction; readonly food: Vec; readonly score: number; readonly over: boolean }`
  - `function createGame(options: { cols: number; rows: number; rng: Rng }): SnakeState`
  - `function turn(state: SnakeState, direction: Direction): SnakeState`
  - `function tick(state: SnakeState, rng: Rng): SnakeState`
  - `function placeFood(body: readonly Vec[], cols: number, rows: number, rng: Rng): Vec`

- [ ] **Step 1: Paket-Manifest anlegen**

`games/snake/package.json`:

```json
{
  "name": "@walker/game-snake",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "dependencies": {
    "@walker/core": "*"
  }
}
```

- [ ] **Step 2: Fehlschlagende Tests schreiben**

`games/snake/src/logic.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { createGame, placeFood, type SnakeState, tick, turn } from './logic'

/** Deterministischer Zufall: wählt immer die erste freie Zelle. */
const first: () => number = () => 0

describe('createGame', () => {
  it('startet mit zwei Segmenten in der Mitte, nach rechts gerichtet', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(state.body).toEqual([
      { x: 5, y: 5 },
      { x: 4, y: 5 },
    ])
    expect(state.direction).toBe('right')
    expect(state.score).toBe(0)
    expect(state.over).toBe(false)
  })

  it('legt das Futter nicht auf die Schlange', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(state.body).not.toContainEqual(state.food)
  })
})

describe('placeFood', () => {
  it('überspringt belegte Zellen', () => {
    expect(placeFood([{ x: 0, y: 0 }], 2, 1, first)).toEqual({ x: 1, y: 0 })
  })
})

describe('turn', () => {
  it('nimmt eine Richtung quer zur aktuellen an', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(turn(state, 'up').pending).toBe('up')
  })

  it('ignoriert die Gegenrichtung', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(turn(state, 'left').pending).toBe('right')
  })
})

describe('tick', () => {
  it('bewegt den Kopf in die anstehende Richtung', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(tick(state, first).body[0]).toEqual({ x: 6, y: 5 })
  })

  it('lässt die Länge ohne Futter gleich', () => {
    const state = createGame({ cols: 10, rows: 10, rng: first })
    expect(tick(state, first).body).toHaveLength(2)
  })

  it('wächst und zählt beim Fressen und legt neues Futter', () => {
    const before: SnakeState = {
      cols: 5,
      rows: 5,
      body: [
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      direction: 'right',
      pending: 'right',
      food: { x: 2, y: 1 },
      score: 0,
      over: false,
    }

    const after = tick(before, first)
    expect(after.score).toBe(1)
    expect(after.body).toHaveLength(3)
    expect(after.food).not.toEqual({ x: 2, y: 1 })
  })

  it('endet an der Wand', () => {
    const state = createGame({ cols: 3, rows: 3, rng: first })
    expect(tick(state, first).over).toBe(false)
    expect(tick(tick(state, first), first).over).toBe(true)
  })

  it('endet beim Biss in den eigenen Körper', () => {
    const trapped: SnakeState = {
      cols: 10,
      rows: 10,
      body: [
        { x: 3, y: 2 },
        { x: 3, y: 3 },
        { x: 2, y: 3 },
        { x: 2, y: 2 },
        { x: 1, y: 2 },
      ],
      direction: 'up',
      pending: 'left',
      food: { x: 9, y: 9 },
      score: 0,
      over: false,
    }

    expect(tick(trapped, first).over).toBe(true)
  })

  it('lässt den Kopf auf die weichende Schwanzzelle nachrücken', () => {
    const loop: SnakeState = {
      cols: 10,
      rows: 10,
      body: [
        { x: 3, y: 2 },
        { x: 3, y: 3 },
        { x: 2, y: 3 },
        { x: 2, y: 2 },
      ],
      direction: 'up',
      pending: 'left',
      food: { x: 9, y: 9 },
      score: 0,
      over: false,
    }

    expect(tick(loop, first).over).toBe(false)
  })

  it('bleibt nach dem Ende unverändert', () => {
    const over: SnakeState = {
      cols: 5,
      rows: 5,
      body: [{ x: 1, y: 1 }],
      direction: 'right',
      pending: 'right',
      food: { x: 3, y: 3 },
      score: 7,
      over: true,
    }

    expect(tick(over, first)).toBe(over)
  })
})
```

- [ ] **Step 3: Tests laufen lassen, Fehlschlag prüfen**

Run: `npm test -- logic`
Expected: FAIL — `Failed to resolve import "./logic"`.

- [ ] **Step 4: `logic.ts` implementieren**

`games/snake/src/logic.ts`:

```ts
export type Vec = { x: number; y: number }
export type Direction = 'up' | 'down' | 'left' | 'right'
export type Rng = () => number

export type SnakeState = {
  readonly cols: number
  readonly rows: number
  /** Kopf zuerst. */
  readonly body: readonly Vec[]
  /** Zuletzt ausgeführte Richtung. */
  readonly direction: Direction
  /** Richtung für den nächsten Tick. */
  readonly pending: Direction
  readonly food: Vec
  readonly score: number
  readonly over: boolean
}

const DELTA: Record<Direction, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}

function occupies(body: readonly Vec[], x: number, y: number): boolean {
  return body.some((cell) => cell.x === x && cell.y === y)
}

export function placeFood(body: readonly Vec[], cols: number, rows: number, rng: Rng): Vec {
  const free: Vec[] = []
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!occupies(body, x, y)) free.push({ x, y })
    }
  }

  const fallback = body[0] ?? { x: 0, y: 0 }
  if (free.length === 0) return fallback

  const index = Math.min(free.length - 1, Math.floor(rng() * free.length))
  return free[index] ?? fallback
}

export function createGame(options: { cols: number; rows: number; rng: Rng }): SnakeState {
  const { cols, rows, rng } = options
  const head: Vec = { x: Math.floor(cols / 2), y: Math.floor(rows / 2) }
  const body: Vec[] = [head, { x: head.x - 1, y: head.y }]

  return {
    cols,
    rows,
    body,
    direction: 'right',
    pending: 'right',
    food: placeFood(body, cols, rows, rng),
    score: 0,
    over: false,
  }
}

/** Gegenrichtungen werden verworfen — sonst fährt die Schlange in sich selbst. */
export function turn(state: SnakeState, direction: Direction): SnakeState {
  if (state.over) return state
  if (direction === OPPOSITE[state.direction]) return state
  return { ...state, pending: direction }
}

export function tick(state: SnakeState, rng: Rng): SnakeState {
  if (state.over) return state

  const head = state.body[0]
  if (!head) return state

  const direction = state.pending
  const delta = DELTA[direction]
  const next: Vec = { x: head.x + delta.x, y: head.y + delta.y }

  if (next.x < 0 || next.y < 0 || next.x >= state.cols || next.y >= state.rows) {
    return { ...state, direction, over: true }
  }

  const eats = next.x === state.food.x && next.y === state.food.y
  // Ohne Futter rückt der Schwanz weg — seine Zelle ist im selben Tick wieder frei.
  const kept = eats ? state.body : state.body.slice(0, -1)

  if (occupies(kept, next.x, next.y)) {
    return { ...state, direction, over: true }
  }

  const body = [next, ...kept]

  return {
    ...state,
    direction,
    body,
    score: eats ? state.score + 1 : state.score,
    food: eats ? placeFood(body, state.cols, state.rows, rng) : state.food,
  }
}
```

- [ ] **Step 5: Tests laufen lassen, Erfolg prüfen**

Run: `npm test -- logic`
Expected: PASS, 12 Tests.

- [ ] **Step 6: Verlinken und verifizieren**

Run: `npm install && npm run verify`
Expected: `@walker/game-snake` wird verlinkt, Gesamt-Exit 0.

- [ ] **Step 7: Commit**

```bash
git add games/snake package-lock.json
git commit -m "feat(snake): add pure game logic"
```

---

### Task 8: Manifest-Plugin, Vite-Konfiguration und Hub

**Files:**
- Create: `tools/games-manifest.ts`, `tools/games-manifest.test.ts`, `tools/walker-games-plugin.ts`, `tools/__fixtures__/ok/games/demo/game.json`, `tools/__fixtures__/ok/games/zebra/game.json`, `tools/__fixtures__/ok/games/broken/.gitkeep`, `tools/__fixtures__/bad/games/mismatch/game.json`, `vite.config.ts`, `index.html`, `hub/src/main.ts`, `hub/src/style.css`, `hub/src/virtual.d.ts`

**Interfaces:**
- Consumes: nichts
- Produces:
  - `type GameManifest = { id: string; title: string; description: string; tags: string[] }`
  - `function readGames(root: string): GameManifest[]` — liest `<root>/games/*/game.json`, sortiert nach `title`
  - `function walkerGamesPlugin(root: string): Plugin` — bedient das virtuelle Modul `virtual:walker-games` mit `export const games`

- [ ] **Step 1: Fixtures anlegen**

`tools/__fixtures__/ok/games/demo/game.json`:

```json
{
  "id": "demo",
  "title": "Beta",
  "description": "Zweites Spiel nach Titel.",
  "tags": ["test"]
}
```

`tools/__fixtures__/ok/games/zebra/game.json`:

```json
{
  "id": "zebra",
  "title": "Alpha",
  "description": "Erstes Spiel nach Titel.",
  "tags": ["test"]
}
```

`tools/__fixtures__/ok/games/broken/.gitkeep` — leere Datei. Der Ordner ohne `game.json` beweist, dass unvollständige Ordner übersprungen werden; ohne die Datei würde Git den leeren Ordner nicht mitnehmen.

`tools/__fixtures__/bad/games/mismatch/game.json`:

```json
{
  "id": "other",
  "title": "Falsch benannt",
  "description": "id passt nicht zum Ordner.",
  "tags": ["test"]
}
```

- [ ] **Step 2: Fehlschlagende Tests schreiben**

`tools/games-manifest.test.ts`:

```ts
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readGames } from './games-manifest'

const okRoot = fileURLToPath(new URL('./__fixtures__/ok/', import.meta.url))
const badRoot = fileURLToPath(new URL('./__fixtures__/bad/', import.meta.url))
const badTitleRoot = fileURLToPath(new URL('./__fixtures__/bad-title/', import.meta.url))
const badTagsRoot = fileURLToPath(new URL('./__fixtures__/bad-tags/', import.meta.url))
const emptyRoot = fileURLToPath(new URL('./__fixtures__/', import.meta.url))

describe('readGames', () => {
  it('liest alle Manifeste und sortiert nach Titel', () => {
    expect(readGames(okRoot).map((game) => game.id)).toEqual(['zebra', 'demo'])
  })

  it('überspringt Ordner ohne game.json', () => {
    expect(readGames(okRoot).map((game) => game.id)).not.toContain('broken')
  })

  it('liefert eine leere Liste, wenn es kein games-Verzeichnis gibt', () => {
    expect(readGames(emptyRoot)).toEqual([])
  })

  it('lehnt ein Manifest ab, dessen id nicht zum Ordner passt', () => {
    expect(() => readGames(badRoot)).toThrow(/mismatch/)
  })

  it('lehnt ein Manifest ohne title ab', () => {
    expect(() => readGames(badTitleRoot)).toThrow(/title/)
  })

  it('lehnt tags ab, die keine Liste von Strings sind', () => {
    expect(() => readGames(badTagsRoot)).toThrow(/tags/)
  })
})
```

- [ ] **Step 3: Tests laufen lassen, Fehlschlag prüfen**

Run: `npm test -- games-manifest`
Expected: FAIL — `Failed to resolve import "./games-manifest"`.

- [ ] **Step 4: `games-manifest.ts` implementieren**

`tools/games-manifest.ts`:

```ts
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

export type GameManifest = {
  id: string
  title: string
  description: string
  tags: string[]
}

/**
 * Prüft eine geparste `game.json` vollständig, statt sie nur zu casten. Manifeste werden von
 * Hand geschrieben — ein Tippfehler soll beim Build eine lesbare Meldung ergeben und nicht
 * als "undefined" auf der Startseite landen.
 */
function toManifest(value: unknown, file: string, dir: string): GameManifest {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${file}: erwartet ein JSON-Objekt`)
  }

  const { id, title, description, tags } = value as Record<string, unknown>

  if (id !== dir) {
    throw new Error(`${file}: id "${String(id)}" passt nicht zum Ordner "${dir}"`)
  }
  if (typeof title !== 'string' || title.length === 0) {
    throw new Error(`${file}: title fehlt oder ist kein nicht-leerer String`)
  }
  if (typeof description !== 'string') {
    throw new Error(`${file}: description fehlt oder ist kein String`)
  }
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    throw new Error(`${file}: tags muss eine Liste von Strings sein`)
  }

  return { id: dir, title, description, tags: tags as string[] }
}

/**
 * Einzige Registrierungsstelle für Spiele: der Ordner selbst.
 * Kein zentrales Register, das man zu pflegen vergessen kann.
 */
export function readGames(root: string): GameManifest[] {
  const gamesDir = resolve(root, 'games')
  if (!existsSync(gamesDir)) return []

  return readdirSync(gamesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ dir: entry.name, file: join(gamesDir, entry.name, 'game.json') }))
    .filter((candidate) => existsSync(candidate.file))
    .map(({ dir, file }) => toManifest(JSON.parse(readFileSync(file, 'utf8')), file, dir))
    .sort((a, b) => a.title.localeCompare(b.title))
}
```

- [ ] **Step 5: Tests laufen lassen, Erfolg prüfen**

Run: `npm test -- games-manifest`
Expected: PASS, 6 Tests.

- [ ] **Step 6: Vite-Plugin implementieren**

`tools/walker-games-plugin.ts`:

```ts
import type { Plugin } from 'vite'
import { readGames } from './games-manifest'

const VIRTUAL_ID = 'virtual:walker-games'
const RESOLVED_ID = '\0virtual:walker-games'

/** Stellt die Spieleliste als Modul `virtual:walker-games` bereit. */
export function walkerGamesPlugin(root: string): Plugin {
  return {
    name: 'walker-games',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null
    },
    load(id) {
      if (id !== RESOLVED_ID) return null
      return `export const games = ${JSON.stringify(readGames(root))}`
    },
  }
}
```

- [ ] **Step 7: `vite.config.ts` anlegen**

```ts
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { readGames } from './tools/games-manifest'
import { walkerGamesPlugin } from './tools/walker-games-plugin'

const root = fileURLToPath(new URL('.', import.meta.url))

const gameInputs = Object.fromEntries(
  readGames(root).map((game) => [game.id, resolve(root, 'games', game.id, 'index.html')]),
)

export default defineConfig({
  root,
  plugins: [walkerGamesPlugin(root)],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        hub: resolve(root, 'index.html'),
        ...gameInputs,
      },
    },
  },
})
```

Die Entry-Liste entsteht beim Laden der Config. Ein neu angelegtes Spiel braucht deshalb einen Neustart des Dev-Servers.

- [ ] **Step 8: Typdeklaration für das virtuelle Modul anlegen**

`hub/src/virtual.d.ts`:

```ts
declare module 'virtual:walker-games' {
  import type { GameManifest } from '../../tools/games-manifest'
  export const games: GameManifest[]
}
```

- [ ] **Step 9: Hub-Seite anlegen**

`index.html` (Repo-Root):

```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>WalkerGames</title>
  </head>
  <body>
    <main>
      <h1>WalkerGames</h1>
      <ul id="games"></ul>
    </main>
    <script type="module" src="/hub/src/main.ts"></script>
  </body>
</html>
```

`hub/src/style.css`:

```css
:root {
  color-scheme: dark;
  --bg: #0e1116;
  --panel: #151a21;
  --text: #e6e9ee;
  --muted: #9aa4b2;
  --accent: #8ce99a;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font: 16px/1.5 system-ui, sans-serif;
}

main {
  max-width: 42rem;
  margin: 0 auto;
  padding: 3rem 1.25rem;
}

h1 {
  margin: 0 0 2rem;
  font-size: 2rem;
  letter-spacing: -0.02em;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

li {
  background: var(--panel);
  border-radius: 0.5rem;
  padding: 1rem 1.25rem;
}

a {
  color: var(--accent);
  font-weight: 600;
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

p {
  margin: 0.25rem 0 0;
  color: var(--muted);
}

.empty {
  color: var(--muted);
}
```

`hub/src/main.ts`:

```ts
import { games } from 'virtual:walker-games'
import './style.css'

const list = document.querySelector<HTMLUListElement>('#games')
if (!list) throw new Error('#games fehlt im Dokument')

if (games.length === 0) {
  const empty = document.createElement('li')
  empty.className = 'empty'
  empty.textContent = 'Noch keine Spiele. Anleitung in games/AGENTS.md.'
  list.append(empty)
} else {
  for (const game of games) {
    const item = document.createElement('li')

    const link = document.createElement('a')
    link.href = `/games/${game.id}/`
    link.textContent = game.title

    const description = document.createElement('p')
    description.textContent = game.description

    item.append(link, description)
    list.append(item)
  }
}
```

- [ ] **Step 10: Verify**

Run: `npm run verify`
Expected: Exit 0, 6 neue Tests in `tools/`.

- [ ] **Step 11: Hub im Browser prüfen**

Dev-Server im Hintergrund starten (`npm run dev`), dann mit den Playwright-Tools prüfen:
`browser_navigate` auf `http://localhost:5173/`, `browser_snapshot`, `browser_console_messages`.

Expected: Überschrift "WalkerGames" und der Hinweis "Noch keine Spiele." — Snake hat noch keine
`game.json`. Keine Fehler in der Konsole. Danach Server beenden.

- [ ] **Step 12: Build prüfen**

Run: `npm run build`
Expected: `dist/index.html` entsteht. Exit 0.

- [ ] **Step 13: Commit**

```bash
git add tools vite.config.ts index.html hub
git commit -m "feat(hub): discover games from game.json and list them"
```

---

### Task 9: Snake spielbar machen

**Files:**
- Create: `games/snake/game.json`, `games/snake/index.html`, `games/snake/src/main.ts`

**Interfaces:**
- Consumes: `runGame`, `Scene`, `Renderer`, `InputState`, `createScoreStore`, `createAudio` aus `@walker/core`; `createGame`, `tick`, `turn`, `SnakeState` aus `./logic`; das `GameManifest`-Schema aus Task 8
- Produces: den Entry-Point `games/snake/index.html`; `game.json` mit `id: "snake"`

- [ ] **Step 1: Manifest anlegen**

`games/snake/game.json`:

```json
{
  "id": "snake",
  "title": "Snake",
  "description": "Klassische Schlange. Iss, wachse, stoß nirgends an.",
  "tags": ["arcade", "singleplayer"]
}
```

- [ ] **Step 2: HTML-Entry anlegen**

`games/snake/index.html`:

```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>Snake — WalkerGames</title>
    <style>
      html,
      body {
        margin: 0;
        height: 100%;
        background: #0e1116;
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
        touch-action: none;
      }
    </style>
  </head>
  <body>
    <canvas id="game"></canvas>
    <script type="module" src="./src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 3: Szene und Start implementieren**

`games/snake/src/main.ts`:

```ts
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
```

- [ ] **Step 4: Verify**

Run: `npm run verify`
Expected: Exit 0.

- [ ] **Step 5: Im Browser prüfen**

Dev-Server im Hintergrund starten (`npm run dev`), dann mit den Playwright-Tools prüfen:

1. `browser_navigate` auf `http://localhost:5173/games/snake/`.
2. `browser_console_messages` — keine Fehler.
3. `browser_evaluate` mit
   `() => { const c = document.querySelector('canvas'); return { w: c.width, h: c.height } }`
   — beide Werte größer als 0, das Canvas ist also auf Geräteauflösung skaliert.
4. `browser_take_screenshot` — Spielfeld, rotes Futter, grüne Schlange, Zeile "Score 0   Best 0".
5. `browser_press_key` `ArrowDown`, kurz warten, erneut Screenshot — die Schlange ist gewachsen
   oder hat die Richtung gewechselt, das Bild unterscheidet sich vom vorigen.

Ton, Spielgefühl und Bestwert-über-Reload prüft der Mensch am Ende der Plan-Ausführung; das ist
über Playwright nicht sinnvoll abzunehmen. Danach Server beenden.

- [ ] **Step 6: Hub prüfen**

Dev-Server starten, `browser_navigate` auf `http://localhost:5173/`.
Expected: Der Hub listet jetzt "Snake" mit Beschreibung; der Link zeigt auf `/games/snake/`.
Danach Server beenden.

- [ ] **Step 7: Build prüfen**

Run: `npm run build`
Expected: `dist/index.html` und `dist/games/snake/index.html` entstehen. Exit 0.

- [ ] **Step 8: Commit**

```bash
git add games/snake
git commit -m "feat(snake): add playable scene, manifest and entry point"
```

---

### Task 10: AGENTS.md-Dateien

**Files:**
- Create: `AGENTS.md`, `packages/core/AGENTS.md`, `games/AGENTS.md`

**Interfaces:**
- Consumes: die tatsächlichen Befehle, Pfade und Exporte aus den Tasks 1–9
- Produces: nichts, worauf Code zugreift

Diese Datei kommt zuletzt, damit sie beschreibt, was existiert, statt was geplant war. Vor dem Commit jede Angabe gegen das Repo prüfen — eine veraltete AGENTS.md ist schlechter als keine.

- [ ] **Step 1: Wurzel-`AGENTS.md` schreiben**

```markdown
# WalkerGames

Monorepo für kleine Arcade-Spiele. TypeScript (strict), Canvas2D über den eigenen Core
`@walker/core`, npm workspaces, Vite Multi-Page-Build, Vitest, Biome.
Bewusst ohne Spiel-Engine. Klingt eine Aufgabe nach Phaser oder PixiJS: erst fragen.

## Commands

| Zweck | Befehl |
|---|---|
| Dev-Server | `npm run dev` |
| Ein Spiel isoliert | `npm run dev -- --open /games/snake/` |
| Build nach `dist/` | `npm run build` |
| Alle Tests | `npm test` |
| Ein Test | `npm test -- <pattern>` |
| Lint + Format prüfen | `npm run check` |
| Autofix | `npm run check:fix` |
| Typen | `npm run typecheck` |
| Vor jedem Commit | `npm run verify` |

`npm run verify` muss grün sein, bevor committet wird.

## Struktur

- `packages/core` — geteilte Spieltechnik. Siehe `packages/core/AGENTS.md`.
- `games/<id>` — ein Spiel pro Ordner. Siehe `games/AGENTS.md`.
- `index.html` + `hub/src` — Startseite, listet Spiele aus `games/*/game.json`.
- `tools/` — Build-Hilfen: Manifest-Leser und Vite-Plugin.

## Regeln

- Spiele importieren nie andere Spiele. Geteilt wird ausschließlich über `@walker/core`.
- Spiellogik ist rein: bekommt `dt` und `InputState`, gibt neuen Zustand zurück.
  Kein `Date.now()`, kein `Math.random()`, kein Canvas-Zugriff in Logik-Modulen.
  Zufall wird als `rng: () => number` hineingereicht; `Math.random` einsetzen darf nur `main.ts`.
- Neue Laufzeit-Abhängigkeit? Erst fragen. `@walker/core` bleibt abhängigkeitsfrei.
- Neues Spiel angelegt: Dev-Server neu starten. Die Entry-Liste entsteht beim Laden von
  `vite.config.ts`.

## Code-Style

Benannte Exporte, keine Default-Exporte — außer in `vite.config.ts` und `vitest.config.ts`,
die die Werkzeuge per Default-Export laden. `type` für Datenformen, `interface` nur für
Verträge, die implementiert werden (`Scene`). Formatierung macht Biome — nicht von Hand.

​```ts
export type Vec = { x: number; y: number }

export function move(position: Vec, delta: Vec): Vec {
  return { x: position.x + delta.x, y: position.y + delta.y }
}
​```

## Nicht anfassen

- `dist/` — generiert.
- `package-lock.json` — nur über `npm`-Befehle ändern.
- Das `game.json`-Schema — ein neues Feld erfordert Anpassungen in
  `tools/games-manifest.ts` und im Hub. Nicht einseitig ändern.

## Git

Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`), ein Thema pro Commit.
Feature-Arbeit auf einem Branch; `main` bleibt lauffähig.

## Bei Unklarheit

Fragen statt raten — besonders bei neuer Abhängigkeit, Änderung an der `core`-API
und Änderung am `game.json`-Schema.
```

Die beiden mit `​` markierten Zeilen im Code-Style-Block sind im Plan escaped; in der echten Datei stehen dort normale ```-Fences.

- [ ] **Step 2: `packages/core/AGENTS.md` schreiben**

```markdown
# @walker/core

Geteilte Spieltechnik: Loop, Input, Renderer, Szenen, Audio, Highscores.
Jede Änderung an einem Export trifft alle Spiele.

## Regeln

- Keine Laufzeit-Abhängigkeiten. Dieses Paket hat keinen `dependencies`-Block, und das bleibt so.
- Nichts aus `games/` importieren. Der Core kennt keine Spiele.
- Öffentliche API ist alles, was `src/index.ts` re-exportiert. Eine Signatur ändern heißt,
  alle Aufrufstellen in `games/` im selben Commit mitzuziehen.
- Kein `console.log` in `update`- oder `render`-Pfaden. Die laufen 60-mal pro Sekunde.
- `Math.random()` und `Date.now()` nicht aufrufen. Beides wird von außen hineingereicht.

## Zusagen der Input-API

- `createInput({ keyboard: window })` ruft für **jede** gemappte Taste `preventDefault()` auf,
  ungeachtet des Event-Ziels. Gewollt: Pfeiltasten und Leertaste sollen die Seite nicht scrollen.
  Preis: Eine Spielseite darf kein Textfeld enthalten. Braucht ein Spiel eines (Namenseingabe),
  muss `createInput` vorher um eine Zielprüfung erweitert werden — nicht das Textfeld um einen Workaround.
- `snapshot()` genau einmal pro Update-Schritt aufrufen. Der zweite Aufruf im selben Schritt
  verliert alle Taps, weil `snapshot()` die Tap-Menge leert.
- Ein zweiter Finger setzt den Swipe-Ursprung neu. Multitouch-Gesten sind nicht vorgesehen.

## Tests

Reine Logik wird getestet: `advance`, `ActionTracker`, `keyToAction`, `swipeToAction`,
`stepScene`, `createScoreStore`. Neue reine Logik ohne Test wird nicht übernommen.

Browser-Glue wird nicht unit-getestet: `renderer.ts`, `audio.ts`, die DOM-Listener in
`createInput`, `runGame`. Entsteht dort Logik, wandert sie vorher in eine reine Funktion.

Der Loop ist über `Scheduler` testbar — Tests geben einen eigenen Scheduler herein statt
`requestAnimationFrame` zu benutzen. Siehe `src/loop.test.ts`.
```

- [ ] **Step 3: `games/AGENTS.md` schreiben**

```markdown
# games/

Ein Ordner pro Spiel. `snake/` ist die Referenz — bei Unsicherheit dort nachsehen.

## Neues Spiel anlegen

1. `games/<id>/` anlegen. `<id>` kleingeschrieben, Bindestriche statt Leerzeichen.
2. `package.json`: Name `@walker/game-<id>`, `"private": true`, `"type": "module"`,
   Abhängigkeit `"@walker/core": "*"`.
3. `game.json` mit `id`, `title`, `description`, `tags`. Die `id` muss dem Ordnernamen
   entsprechen, sonst bricht der Build ab.
4. `index.html` mit `<canvas id="game">` und `<script type="module" src="./src/main.ts">`.
5. `src/logic.ts` — reiner Zustand, keine Browser-APIs.
6. `src/logic.test.ts` — Tests für Kollision, Punktestand, Spielende.
7. `src/main.ts` — `Scene`-Implementierung, am Ende `runGame({ canvas, scene })`.
8. `npm install`, dann `npm run dev -- --open /games/<id>/`.

Der Hub findet das Spiel automatisch über `game.json`; es gibt kein zentrales Register.
Nach dem Anlegen den Dev-Server neu starten — die Entry-Liste entsteht beim Config-Laden.

## Regeln

- Logik in `logic.ts`, Darstellung in `main.ts`. Tests treffen nur `logic.ts`.
- `logic.ts` bekommt Zufall als Parameter (`rng: () => number`) und ruft ihn nie selbst.
  `Math.random` einsetzen darf nur `main.ts`.
- Zustand wird nicht mutiert: Funktionen geben einen neuen Zustand zurück.
- Kein Import aus einem anderen Spiel.
- Feste Spielfeldgröße in Zellen; die Umrechnung in Pixel passiert erst in `render`.
```

- [ ] **Step 4: Angaben gegen das Repo prüfen**

Run: `npm run verify && npm run build`
Expected: Exit 0. Zusätzlich von Hand prüfen: Jeder in den drei Dateien genannte Befehl steht so in `package.json`, jeder genannte Pfad existiert, jeder genannte Export steht in `packages/core/src/index.ts`.

- [ ] **Step 5: Länge prüfen**

Run: `wc -l AGENTS.md packages/core/AGENTS.md games/AGENTS.md`
Expected: jede Datei unter 150 Zeilen.

- [ ] **Step 6: Commit**

```bash
git add AGENTS.md packages/core/AGENTS.md games/AGENTS.md
git commit -m "docs: add nested AGENTS.md files for repo, core and games"
```

---

## Fertig, wenn

- `npm run verify` grün ist.
- `npm run build` `dist/index.html` und `dist/games/snake/index.html` erzeugt.
- Snake im Browser spielbar ist, Punkte zählt und den Bestwert über einen Reload behält.
- Der Hub Snake listet und der Link funktioniert.
- Die drei AGENTS.md-Dateien existieren, unter 150 Zeilen liegen und nur Befehle und Pfade
  nennen, die es wirklich gibt.
