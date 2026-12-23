# Portal mit Icons und Haus-Knopf Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Startseite wird ein helles, kindgerechtes Portal mit großen Icon-Kacheln, und jedes Spiel bekommt einen Haus-Knopf zurück zum Portal.

**Architecture:** Jedes Spiel liefert `games/<id>/icon.svg`; `readGames` erzwingt die Datei, der Hub lädt sie per `import.meta.glob`. `@walker/core` bekommt `mountHomeButton` — ein HTML-Link über dem Canvas mit eigener CSS-Datei, wahlweise mit Gedrückthalten. Die Spiele positionieren den Knopf in ihrer `style.css` und blenden ihn in `main.ts` je nach Phase ein.

**Tech Stack:** TypeScript (strict), Vite 8 (`import.meta.glob`, `?url&no-inline`), CSS, SVG, Vitest, Biome, Playwright-MCP für die Browser-Prüfung.

**Spec:** `docs/superpowers/specs/2026-09-14-portal-icons-home-design.md`

## Global Constraints

- Arbeit auf dem Branch `feat/portal-home` (existiert, Spec ist dort committet). `master` bleibt lauffähig.
- Die Fotos in `assets/personal_images/` sind privat: nie einchecken, verschieben, umbenennen, kopieren oder verändern. Screenshots nie ins Repo legen; `.playwright-mcp/` ist ignoriert.
- Keine neuen npm-Abhängigkeiten. `@walker/core` bleibt ohne Laufzeit-Abhängigkeiten und importiert nichts aus `games/`.
- Kein Inline-CSS, kein Inline-JS in HTML: kein `<style>`, kein `style="…"`, kein `<script>` ohne `src`, keine `on…="…"`. `element.style.setProperty` aus TypeScript ist erlaubt (CSSOM).
- SVG-Icons: Farben nur als Präsentationsattribute (`fill`, `stroke`), nie `style`.
- Icons werden mit `query: '?url&no-inline'` geladen, damit keine `data:`-URIs entstehen.
- Das `game.json`-Schema bleibt unverändert.
- Benannte Exporte, keine Default-Exporte. `type` für Datenformen.
- Formatierung macht Biome (`npm run check:fix`), nicht von Hand.
- `npm run verify` muss vor jedem Commit grün sein.
- Jede AGENTS.md bleibt unter 150 Zeilen.
- Conventional Commits, ein Thema pro Commit. Commit-Nachrichten enden mit `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.

Werte aus der Spec, wörtlich:

- Kachel-Mindestbreite 10rem; Handy zwei pro Reihe. Icon etwa 60 % der Kachelbreite.
- Palette Rot `#e5484d`, Gelb `#f5c211`, Blau `#3b82f6`, Grün `#30a46c`, Lila `#8e4ec6`; Klassen `tile--0` bis `tile--4`.
- Schrift `ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`.
- Haus-Knopf 64 px, weißer Grund, grüner Rand `#30a46c`, `aria-label="Zurück zur Spielauswahl"`, Ziel `/`.
- Guck-guck: `holdSeconds: 1`, immer sichtbar, oben rechts 16 px plus `env(safe-area-inset-*)`.
- Ballons: Tipp, sichtbar in `celebrating` ab `CELEBRATION_LOCK`; rechte Kante bei `50% − 1,08 · max(40px, 14vmin) − 24px`, vertikal mittig.
- Snake: Tipp, sichtbar solange `state.over`; waagerecht mittig, oberer Rand 40 px unter der Bildmitte.
- Fehlermeldung bei fehlendem Icon: `<ordner>: icon.svg fehlt`.

## File Structure

| Datei                                                     | Verantwortung                             |
| --------------------------------------------------------- | ----------------------------------------- |
| `tools/games-manifest.ts`                                 | prüft zusätzlich `icon.svg`               |
| `tools/games-manifest.test.ts`                            | Test für fehlendes Icon                   |
| `tools/__fixtures__/ok/games/{demo,zebra}/icon.svg`       | gültige Fixtures bekommen Icons           |
| `tools/__fixtures__/no-icon/games/demo/game.json`         | neues Fixture ohne Icon                   |
| `games/{ballons,guckguck,snake}/icon.svg`                 | gezeichnete Spiel-Icons                   |
| `hub/src/icons.ts`                                        | reine Zuordnung Glob-Schlüssel → Spiel-ID |
| `hub/src/icons.test.ts`                                   | Tests dazu                                |
| `vitest.config.ts`                                        | `hub` in die Test-Includes                |
| `index.html`                                              | Portal-Markup                             |
| `hub/src/main.ts`                                         | Kacheln bauen                             |
| `hub/src/style.css`                                       | Portal-Aussehen                           |
| `packages/core/src/home.ts`                               | `mountHomeButton`                         |
| `packages/core/src/home.css`                              | Aussehen des Haus-Knopfs                  |
| `packages/core/src/index.ts`                              | Export                                    |
| `games/*/src/main.ts`                                     | Knopf einhängen und steuern               |
| `games/*/style.css`                                       | Lage des Knopfs                           |
| `AGENTS.md`, `games/AGENTS.md`, `packages/core/AGENTS.md` | Doku                                      |

Stand vor Task 1: `npm test` meldet 13 Testdateien, 142 Tests.

---

### Task 1: `icon.svg` pro Spiel, vom Build erzwungen

**Files:**

- Modify: `tools/games-manifest.ts`
- Modify: `tools/games-manifest.test.ts`
- Create: `tools/__fixtures__/ok/games/demo/icon.svg`
- Create: `tools/__fixtures__/ok/games/zebra/icon.svg`
- Create: `tools/__fixtures__/no-icon/games/demo/game.json`
- Create: `games/ballons/icon.svg`
- Create: `games/guckguck/icon.svg`
- Create: `games/snake/icon.svg`
- Modify: `games/AGENTS.md`

**Interfaces:**

- Consumes: nichts
- Produces: Jeder Spielordner `games/<id>/` enthält `icon.svg`. `readGames(root)` wirft `Error` mit Text `<pfad-zum-ordner>: icon.svg fehlt`, wenn die Datei fehlt. Signatur und `GameManifest` bleiben unverändert.

- [ ] **Step 1: Fixture ohne Icon anlegen**

`tools/__fixtures__/no-icon/games/demo/game.json`:

```json
{
  "id": "demo",
  "title": "Demo",
  "description": "Gültiges Manifest, aber kein Icon.",
  "tags": []
}
```

- [ ] **Step 2: Failing Test schreiben**

In `tools/games-manifest.test.ts` unter `badTagsRoot` ergänzen:

```ts
const noIconRoot = fileURLToPath(new URL('./__fixtures__/no-icon/', import.meta.url))
```

und im `describe`-Block als letzten Test:

```ts
it('lehnt ein Spiel ohne icon.svg ab', () => {
  expect(() => readGames(noIconRoot)).toThrow(/demo: icon\.svg fehlt/)
})
```

- [ ] **Step 3: Test laufen lassen, er muss scheitern**

Run: `npm test -- games-manifest`
Expected: FAIL in „lehnt ein Spiel ohne icon.svg ab“ („expected [Function] to throw an error“). Die übrigen Tests bestehen.

- [ ] **Step 4: Prüfung implementieren**

In `tools/games-manifest.ts` die `readGames`-Kette ersetzen:

```ts
  return readdirSync(gamesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ dir: entry.name, file: join(gamesDir, entry.name, 'game.json') }))
    .filter((candidate) => existsSync(candidate.file))
    .map(({ dir, file }) => {
      const manifest = toManifest(JSON.parse(readFileSync(file, 'utf8')), file, dir)
      // Erst nach dem Manifest prüfen: Ein kaputtes game.json soll seinen eigenen Fehler melden.
      if (!existsSync(join(gamesDir, dir, 'icon.svg'))) {
        throw new Error(`${join(gamesDir, dir)}: icon.svg fehlt`)
      }
      return manifest
    })
    .sort((a, b) => a.title.localeCompare(b.title))
```

- [ ] **Step 5: Test laufen lassen — jetzt scheitern die ok-Fixtures**

Run: `npm test -- games-manifest`
Expected: „lehnt ein Spiel ohne icon.svg ab“ PASS; „liest alle Manifeste und sortiert nach Titel“ und „überspringt Ordner ohne game.json“ FAIL mit `icon.svg fehlt`.

- [ ] **Step 6: Fixture-Icons anlegen**

`tools/__fixtures__/ok/games/demo/icon.svg` und `tools/__fixtures__/ok/games/zebra/icon.svg`, beide mit genau diesem Inhalt:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"></svg>
```

- [ ] **Step 7: Tests laufen lassen**

Run: `npm test -- games-manifest`
Expected: PASS, 7 Tests.

- [ ] **Step 8: Spiel-Icons anlegen**

`games/ballons/icon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <g fill="none" stroke="#5b6470" stroke-width="2.5" stroke-linecap="round">
    <path d="M38 71 q-6 14 2 28" />
    <path d="M84 66 q8 14 -2 30" />
    <path d="M60 94 q-7 10 0 22" />
  </g>
  <ellipse cx="38" cy="44" rx="20" ry="23" fill="#3b82f6" />
  <path d="M38 66 l4 5 h-8 z" fill="#1d5fd0" />
  <ellipse cx="84" cy="40" rx="19" ry="22" fill="#f5c211" />
  <path d="M84 61 l4 5 h-8 z" fill="#c79a00" />
  <ellipse cx="60" cy="58" rx="27" ry="31" fill="#e5484d" />
  <path d="M60 88 l5 6 h-10 z" fill="#b3262b" />
  <ellipse cx="49" cy="44" rx="5" ry="10" fill="#ffffff" fill-opacity="0.5" transform="rotate(30 49 44)" />
</svg>
```

`games/guckguck/icon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <circle cx="60" cy="46" r="26" fill="#ffffff" />
  <circle cx="60" cy="46" r="23" fill="#ffd43b" />
  <circle cx="51" cy="40" r="3.5" fill="#3d2c00" />
  <circle cx="69" cy="40" r="3.5" fill="#3d2c00" />
  <path d="M49 49 q11 10 22 0" fill="none" stroke="#3d2c00" stroke-width="3.5" stroke-linecap="round" />
  <g fill="#2e7d32">
    <ellipse cx="60" cy="96" rx="50" ry="20" />
    <circle cx="30" cy="84" r="22" />
    <circle cx="60" cy="80" r="22" />
    <circle cx="90" cy="84" r="22" />
  </g>
  <g fill="#43a047">
    <circle cx="30" cy="82" r="17" />
    <circle cx="60" cy="78" r="17" />
    <circle cx="90" cy="82" r="17" />
  </g>
  <g fill="#66bb6a">
    <circle cx="24" cy="76" r="5" />
    <circle cx="54" cy="71" r="5" />
    <circle cx="84" cy="76" r="5" />
  </g>
</svg>
```

`games/snake/icon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M18 100 C18 78 58 90 58 68 C58 48 26 50 30 32 C33 20 60 26 76 38" stroke="#1f5f2c" stroke-width="18" />
    <path d="M18 100 C18 78 58 90 58 68 C58 48 26 50 30 32 C33 20 60 26 76 38" stroke="#3f9e4f" stroke-width="13" />
    <path d="M18 100 C18 78 58 90 58 68 C58 48 26 50 30 32 C33 20 60 26 76 38" stroke="#6cc36f" stroke-width="4" />
  </g>
  <path d="M93 41 h9 l4 -4 M102 41 l4 4" fill="none" stroke="#d6336c" stroke-width="2.5" stroke-linecap="round" />
  <ellipse cx="82" cy="40" rx="13" ry="11" fill="#2f8a3f" stroke="#1f5f2c" stroke-width="2.5" />
  <circle cx="85" cy="35" r="3.5" fill="#f2c230" />
  <ellipse cx="85" cy="35" rx="1" ry="2.8" fill="#111111" />
  <circle cx="94" cy="94" r="14" fill="#e5484d" />
  <path d="M94 80 l2 -7" stroke="#6b4226" stroke-width="3" stroke-linecap="round" />
  <ellipse cx="101" cy="75" rx="6" ry="3" fill="#40c057" transform="rotate(-30 101 75)" />
</svg>
```

- [ ] **Step 9: `games/AGENTS.md` ergänzen**

Im Abschnitt „Neues Spiel anlegen“ die Schritte 3 bis 8 ersetzen durch:

```markdown
3. `game.json` mit `id`, `title`, `description`, `tags`. Der Build prüft alle vier:
   `id` gleich Ordnername, `title` nicht leer, `description` ein String, `tags` eine Liste
   von Strings. Verstoß bricht den Build ab, siehe `tools/games-manifest.ts`.
4. `icon.svg`, quadratisch mit `viewBox="0 0 120 120"`, Farben als `fill`/`stroke`-Attribute,
   nie `style`. Der Hub zeigt es groß auf der Kachel; fehlt es, bricht der Build ab.
5. `index.html` mit `<canvas id="game">`, `<link rel="stylesheet" href="./style.css" />` und
   `<script type="module" src="./src/main.ts">`. Styles in `style.css`, nie inline — siehe
   CSP-Regel in `AGENTS.md`.
6. `src/logic.ts` — reiner Zustand, keine Browser-APIs.
7. `src/logic.test.ts` — Tests für Kollision, Punktestand, Spielende.
8. `src/main.ts` — `Scene`-Implementierung, am Ende `runGame({ canvas, scene })`.
9. `npm install`, dann `npm run dev -- --open /games/<id>/`.
```

- [ ] **Step 10: Verify und Build prüfen**

Run: `npm run verify`
Expected: Typecheck ohne Fehler, Biome ohne Befund, `Test Files  13 passed`, `Tests  143 passed`.

Run: `npm run build`
Expected: Build erfolgreich, keine Meldung `icon.svg fehlt`.

Falls Biome die SVG- oder JSON-Formatierung bemängelt: `npm run check:fix`, dann erneut `npm run verify`.

- [ ] **Step 11: Commit**

```bash
git add tools/games-manifest.ts tools/games-manifest.test.ts tools/__fixtures__ games/ballons/icon.svg games/guckguck/icon.svg games/snake/icon.svg games/AGENTS.md
git commit -m "feat: require an icon.svg for every game

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: Helles Portal mit Icon-Kacheln

**Files:**

- Create: `hub/src/icons.ts`
- Create: `hub/src/icons.test.ts`
- Modify: `vitest.config.ts:6`
- Modify: `index.html`
- Modify: `hub/src/main.ts` (komplett)
- Modify: `hub/src/style.css` (komplett)
- Modify: `AGENTS.md` (Strukturzeile zum Hub)

**Interfaces:**

- Consumes: `games/<id>/icon.svg` aus Task 1; `games` aus `virtual:walker-games` (`GameManifest[]`: `id`, `title`, `description`, `tags`).
- Produces: `iconUrlsById(modules: Record<string, string>): Map<string, string>` in `hub/src/icons.ts`. Nur vom Hub genutzt.

- [ ] **Step 1: `hub` in die Vitest-Includes**

`vitest.config.ts`, Zeile mit `include` ersetzen:

```ts
    include: ['{packages,games,tools,hub}/**/*.test.ts'],
```

- [ ] **Step 2: Failing Test schreiben**

`hub/src/icons.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { iconUrlsById } from './icons'

describe('iconUrlsById', () => {
  it('ordnet jeden Glob-Schlüssel der Spiel-ID aus dem Ordnernamen zu', () => {
    const icons = iconUrlsById({
      '/games/snake/icon.svg': '/assets/icon-a1.svg',
      '/games/guckguck/icon.svg': '/assets/icon-b2.svg',
    })
    expect(icons.get('snake')).toBe('/assets/icon-a1.svg')
    expect(icons.get('guckguck')).toBe('/assets/icon-b2.svg')
  })

  it('ignoriert Pfade, die nicht direkt games/<id>/icon.svg sind', () => {
    const icons = iconUrlsById({
      '/games/snake/sub/icon.svg': '/x.svg',
      '/games/snake/logo.svg': '/y.svg',
      '/other/snake/icon.svg': '/z.svg',
    })
    expect(icons.size).toBe(0)
  })
})
```

- [ ] **Step 3: Test laufen lassen, er muss scheitern**

Run: `npm test -- icons`
Expected: FAIL, `Failed to resolve import "./icons"` bzw. „Cannot find module“.

- [ ] **Step 4: Implementieren**

`hub/src/icons.ts`:

```ts
const ICON_PATH = /^\/games\/([^/]+)\/icon\.svg$/

/** Macht aus den Schlüsseln von `import.meta.glob('/games/*\/icon.svg')` eine Zuordnung Spiel-ID → URL. */
export function iconUrlsById(modules: Record<string, string>): Map<string, string> {
  const icons = new Map<string, string>()
  for (const [path, url] of Object.entries(modules)) {
    const id = ICON_PATH.exec(path)?.[1]
    if (id) icons.set(id, url)
  }
  return icons
}
```

- [ ] **Step 5: Test laufen lassen**

Run: `npm test -- icons`
Expected: PASS, 2 Tests.

- [ ] **Step 6: `index.html` ersetzen**

```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>WalkerGames</title>
  </head>
  <body>
    <div class="sky" aria-hidden="true"></div>
    <main class="portal">
      <h1 class="portal__title">WalkerGames</h1>
      <ul id="games" class="tiles"></ul>
    </main>
    <script type="module" src="/hub/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 7: `hub/src/main.ts` ersetzen**

```ts
import { games } from 'virtual:walker-games'
import { iconUrlsById } from './icons'
import './style.css'

/** Anzahl der Kachelfarben `tile--0` bis `tile--4` in style.css. */
const TILE_COLORS = 5

// no-inline: Kleine SVGs würden sonst als data:-URI eingebettet, und die CSP des Servers blockt sie.
const iconUrls = iconUrlsById(
  import.meta.glob<string>('/games/*/icon.svg', {
    eager: true,
    query: '?url&no-inline',
    import: 'default',
  }),
)

const list = document.querySelector<HTMLUListElement>('#games')
if (!list) throw new Error('#games fehlt im Dokument')

if (games.length === 0) {
  const empty = document.createElement('li')
  empty.className = 'empty'
  empty.textContent = 'Noch keine Spiele. Anleitung in games/AGENTS.md.'
  list.append(empty)
} else {
  for (const [index, game] of games.entries()) {
    const link = document.createElement('a')
    link.className = `tile tile--${index % TILE_COLORS}`
    link.href = `/games/${game.id}/`

    const frame = document.createElement('span')
    frame.className = 'tile__frame'
    const url = iconUrls.get(game.id)
    if (url) {
      const icon = document.createElement('img')
      icon.className = 'tile__icon'
      icon.src = url
      icon.alt = ''
      icon.draggable = false
      frame.append(icon)
    }

    const title = document.createElement('span')
    title.className = 'tile__title'
    title.textContent = game.title

    const description = document.createElement('span')
    description.className = 'tile__description'
    description.textContent = game.description

    link.append(frame, title, description)

    const item = document.createElement('li')
    item.append(link)
    list.append(item)
  }
}
```

- [ ] **Step 8: `hub/src/style.css` ersetzen**

```css
:root {
  color-scheme: light;
  --sky-top: #8fd0ff;
  --sky-bottom: #d8f0ff;
  --grass-top: #b6e388;
  --grass-bottom: #7cc35a;
  --ink: #1f3a4d;
  --cloud: rgba(255, 255, 255, 0.9);
}

html {
  min-height: 100%;
  background: var(--grass-bottom);
}

body {
  position: relative;
  margin: 0;
  min-height: 100vh;
  min-height: 100dvh;
  overflow-x: hidden;
  color: var(--ink);
  font-family: ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif;
  background: linear-gradient(
    to bottom,
    var(--sky-top) 0,
    var(--sky-bottom) 17rem,
    var(--grass-top) 17rem,
    var(--grass-bottom) 100%
  );
  -webkit-tap-highlight-color: transparent;
}

/* Sonne und zwei Wolken, rein dekorativ. */
.sky {
  position: absolute;
  inset: 0 0 auto;
  height: 0;
  pointer-events: none;
}

.sky::before {
  content: "";
  position: absolute;
  top: 1.5rem;
  right: 2rem;
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 50%;
  background: #ffe066;
  box-shadow: 0 0 0 0.75rem rgba(255, 224, 102, 0.35);
}

.sky::after {
  content: "";
  position: absolute;
  top: 3rem;
  left: 8%;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  background: var(--cloud);
  box-shadow:
    2.1rem -0.9rem 0 0.5rem var(--cloud),
    4.4rem 0 0 -0.1rem var(--cloud),
    55vw 1.5rem 0 -0.3rem var(--cloud),
    calc(55vw + 1.9rem) 0.8rem 0 0.3rem var(--cloud),
    calc(55vw + 3.8rem) 1.5rem 0 -0.5rem var(--cloud);
}

.portal {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  max-width: 60rem;
  margin: 0 auto;
  padding: 3rem max(1rem, env(safe-area-inset-right)) 4rem max(1rem, env(safe-area-inset-left));
}

.portal__title {
  margin: 0 0 2.5rem;
  text-align: center;
  font-size: clamp(2.5rem, 9vw, 4rem);
  font-weight: 800;
  color: #ffffff;
  text-shadow:
    0 3px 0 #2f7fc0,
    0 6px 14px rgba(20, 60, 100, 0.3);
}

.tiles {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 13rem));
  justify-content: center;
  gap: 1.25rem;
}

.tile {
  --tile: #e5484d;
  --tile-dark: #b3262b;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  box-sizing: border-box;
  height: 100%;
  padding: 0.9rem 0.9rem 1.1rem;
  border-radius: 1.75rem;
  background: var(--tile);
  box-shadow:
    0 6px 0 var(--tile-dark),
    0 12px 24px rgba(20, 50, 30, 0.25);
  color: #ffffff;
  text-align: center;
  text-decoration: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  transition:
    transform 120ms ease,
    box-shadow 120ms ease;
}

.tile--0 {
  --tile: #e5484d;
  --tile-dark: #b3262b;
}

/* Auf Gelb ist weiße Schrift schlecht lesbar. */
.tile--1 {
  --tile: #f5c211;
  --tile-dark: #c79a00;
  color: #3d2c00;
}

.tile--2 {
  --tile: #3b82f6;
  --tile-dark: #1d5fd0;
}

.tile--3 {
  --tile: #30a46c;
  --tile-dark: #1f7a4d;
}

.tile--4 {
  --tile: #8e4ec6;
  --tile-dark: #6a2fa0;
}

.tile__frame {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1;
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.92);
}

.tile__icon {
  width: 78%;
  height: 78%;
}

.tile__title {
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1.1;
}

.tile__description {
  font-size: 0.85rem;
  line-height: 1.3;
  opacity: 0.9;
}

.tile:active {
  transform: translateY(4px) scale(0.96);
  box-shadow:
    0 2px 0 var(--tile-dark),
    0 6px 12px rgba(20, 50, 30, 0.25);
}

.tile:focus-visible {
  outline: 4px solid #ffffff;
  outline-offset: 4px;
}

/* Nur mit echter Maus: Auf Touch-Geräten bliebe :hover nach dem Tippen hängen. */
@media (hover: hover) {
  .tile:hover {
    animation: tile-wobble 600ms ease-in-out;
  }
}

@keyframes tile-wobble {
  0%,
  100% {
    rotate: 0deg;
  }
  25% {
    rotate: -2deg;
  }
  75% {
    rotate: 2deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tile {
    transition: none;
  }

  .tile:hover {
    animation: none;
  }

  .tile:active {
    transform: none;
  }
}

.empty {
  padding: 1rem 1.25rem;
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.85);
  text-align: center;
}
```

`rotate` statt `transform` in der Animation, damit sie sich nicht mit dem `transform` von `:active` gegenseitig überschreibt.

- [ ] **Step 9: `AGENTS.md` Strukturzeile**

Ersetzen:

```markdown
- `index.html` + `hub/src` — Startseite, listet Spiele aus `games/*/game.json`.
```

durch:

```markdown
- `index.html` + `hub/src` — Startseite, eine Kachel pro `games/*/game.json` mit `icon.svg`.
```

- [ ] **Step 10: Verify und Build**

Run: `npm run check:fix` und danach `npm run verify`
Expected: grün, `Test Files  14 passed`, `Tests  145 passed`.

Run: `npm run build`
Expected: Build erfolgreich.

Run (Bash): `ls dist/assets/*.svg | wc -l; grep -l "data:image/svg" dist/assets/*.js || echo "keine data-URIs"`
Expected: `3` und `keine data-URIs`.

- [ ] **Step 11: Kurzer Blick im Browser**

`npm run dev` im Hintergrund starten und `http://localhost:5173/` mit Playwright öffnen (`browser_navigate`), `browser_take_screenshot` bei 1200×800 und nach `browser_resize` auf 400×800. Prüfen: drei Kacheln mit Icons, am Handy zwei pro Reihe, keine horizontale Scrollleiste. Sieht ein Icon verzerrt oder abgeschnitten aus, Koordinaten in dessen `icon.svg` korrigieren. Dev-Server danach stehen lassen, Task 4 braucht ihn wieder.

- [ ] **Step 12: Commit**

```bash
git add vitest.config.ts hub/src/icons.ts hub/src/icons.test.ts hub/src/main.ts hub/src/style.css index.html AGENTS.md
git commit -m "feat(hub): kid-friendly portal with large icon tiles

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

Wurde in Step 11 ein Icon korrigiert, dieses `games/<id>/icon.svg` mit in denselben Commit nehmen.

---

### Task 3: Haus-Knopf im Core

**Files:**

- Create: `packages/core/src/home.ts`
- Create: `packages/core/src/home.css`
- Modify: `packages/core/src/index.ts`
- Modify: `packages/core/AGENTS.md`

**Interfaces:**

- Consumes: nichts
- Produces (aus `@walker/core`):
  - `type HomeButtonOptions = { href?: string; holdSeconds?: number }`
  - `type HomeButton = { show(): void; hide(): void; dispose(): void }`
  - `mountHomeButton(options?: HomeButtonOptions): HomeButton` — hängt `<a class="walker-home">` an `document.body`, sichtbar nach dem Aufruf.
  - CSS-Klasse `.walker-home` — Spiele setzen darauf `top`/`right`/`left`/`margin` in ihrer `style.css`. Der Core setzt `position: fixed`, aber keine Lage.

Ohne Unit-Test (DOM + Timer, siehe Spec). Geprüft über Typecheck und Browser in Task 5.

- [ ] **Step 1: `packages/core/src/home.css` anlegen**

```css
.walker-home {
  position: fixed;
  z-index: 10;
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border: 4px solid #30a46c;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 4px 12px rgba(30, 60, 90, 0.3);
  color: #30a46c;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform 120ms ease;
}

/* display: grid würde das hidden-Attribut sonst überstimmen. */
.walker-home[hidden] {
  display: none;
}

.walker-home:active {
  transform: scale(0.92);
}

.walker-home:focus-visible {
  outline: 4px solid #1f3a4d;
  outline-offset: 3px;
}

.walker-home__icon {
  position: absolute;
  inset: -4px;
  width: 64px;
  height: 64px;
  overflow: visible;
}

.walker-home__house {
  fill: none;
  stroke: currentColor;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* Ring beim Gedrückthalten: startet oben und läuft im Uhrzeigersinn voll. */
.walker-home__ring {
  fill: none;
  stroke: #f5c211;
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  transform: rotate(-90deg);
  transform-origin: 32px 32px;
  opacity: 0;
}

.walker-home.is-holding .walker-home__ring {
  opacity: 1;
  animation: walker-home-fill var(--walker-hold, 1s) linear forwards;
}

@keyframes walker-home-fill {
  to {
    stroke-dashoffset: 0;
  }
}
```

- [ ] **Step 2: `packages/core/src/home.ts` anlegen**

```ts
import './home.css'

const SVG_NS = 'http://www.w3.org/2000/svg'

export type HomeButtonOptions = {
  /** Ziel des Knopfs. Standard: '/'. */
  href?: string
  /** Wie lange der Knopf gehalten werden muss. Ohne Angabe genügt ein Tipp. */
  holdSeconds?: number
}

export type HomeButton = {
  show(): void
  hide(): void
  dispose(): void
}

/**
 * Runder Haus-Knopf über dem Canvas, zurück zur Spielauswahl. Das Aussehen kommt aus home.css,
 * die Lage bestimmt das Spiel in seiner style.css über `.walker-home`.
 *
 * Der Knopf ist ein eigenes Element neben dem Canvas: Tipps darauf erreichen `createInput` nicht.
 */
export function mountHomeButton(options: HomeButtonOptions = {}): HomeButton {
  const { href = '/', holdSeconds } = options

  const link = document.createElement('a')
  link.className = 'walker-home'
  link.href = href
  link.setAttribute('aria-label', 'Zurück zur Spielauswahl')
  link.append(createIcon())

  const cleanups: Array<() => void> = []
  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
  ): void => {
    link.addEventListener(type, handler)
    cleanups.push(() => link.removeEventListener(type, handler))
  }

  // Langes Drücken öffnet sonst Kontextmenü oder Link-Vorschau.
  listen('contextmenu', (event) => event.preventDefault())

  if (holdSeconds !== undefined) {
    // CSSOM statt style-Attribut: Das erlaubt die Content-Security-Policy.
    link.style.setProperty('--walker-hold', `${holdSeconds}s`)
    let timer: ReturnType<typeof setTimeout> | undefined

    const cancel = (): void => {
      clearTimeout(timer)
      timer = undefined
      link.classList.remove('is-holding')
    }

    listen('pointerdown', (event) => {
      event.preventDefault()
      cancel()
      link.classList.add('is-holding')
      timer = setTimeout(() => {
        cancel()
        location.assign(href)
      }, holdSeconds * 1000)
    })
    listen('pointerup', cancel)
    listen('pointercancel', cancel)
    listen('pointerleave', cancel)
    // Ein kurzer Tipp soll nichts tun; navigiert wird nur über den Timer.
    listen('click', (event) => event.preventDefault())
    cleanups.push(cancel)
  }

  document.body.append(link)

  return {
    show: () => {
      if (link.hidden) link.hidden = false
    },
    hide: () => {
      if (!link.hidden) link.hidden = true
    },
    dispose: () => {
      for (const cleanup of cleanups) cleanup()
      link.remove()
    },
  }
}

function createIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'walker-home__icon')
  svg.setAttribute('viewBox', '0 0 64 64')
  svg.setAttribute('aria-hidden', 'true')

  const ring = document.createElementNS(SVG_NS, 'circle')
  ring.setAttribute('class', 'walker-home__ring')
  ring.setAttribute('cx', '32')
  ring.setAttribute('cy', '32')
  ring.setAttribute('r', '29')
  ring.setAttribute('pathLength', '100')

  // Dach, Hauswand, Tür.
  const house = document.createElementNS(SVG_NS, 'path')
  house.setAttribute('class', 'walker-home__house')
  house.setAttribute('d', 'M18 32 L32 19 L46 32 M22 28 V45 H42 V28 M29 45 V37 H35 V45')

  svg.append(ring, house)
  return svg
}
```

- [ ] **Step 3: Export in `packages/core/src/index.ts`**

Nach der Zeile mit `export { cropSquare, … } from './faces'` einfügen:

```ts
export type { HomeButton, HomeButtonOptions } from './home'
export { mountHomeButton } from './home'
```

- [ ] **Step 4: `packages/core/AGENTS.md` ergänzen**

Erste Zeile nach der Überschrift ersetzen:

```markdown
Geteilte Spieltechnik: Loop, Input, Renderer, Szenen, Audio, Highscores, Haus-Knopf.
```

Vor `## Zusagen der Input-API` einen Abschnitt einfügen:

```markdown
## Haus-Knopf

`mountHomeButton({ holdSeconds? })` hängt einen runden Link zurück zur Spielauswahl an `body`.
Aussehen in `home.css`, die Lage setzt jedes Spiel in seiner `style.css` über `.walker-home` —
der Core kennt keine Spiel-Layouts. Als eigenes Element erreichen Tipps darauf das Canvas nicht.
Mit `holdSeconds` navigiert erst langes Halten, ein Ring zeigt den Fortschritt. `show()` und
`hide()` schreiben nur bei Änderung ins DOM und dürfen in jedem `update` laufen.
```

Im Abschnitt „Tests“ den Satz

```markdown
Ohne Unit-Tests bleiben nur `renderer.ts`, `audio.ts`, `loadFaces` und `runGame` — sie brauchen ein
echtes Canvas beziehungsweise einen `AudioContext`.
```

ersetzen durch:

```markdown
Ohne Unit-Tests bleiben nur `renderer.ts`, `audio.ts`, `loadFaces`, `runGame` und
`mountHomeButton` — sie brauchen ein echtes Canvas, einen `AudioContext` beziehungsweise ein DOM.
```

- [ ] **Step 5: Verify**

Run: `npm run check:fix` und danach `npm run verify`
Expected: grün, `Tests  145 passed` (keine neuen Tests).

- [ ] **Step 6: Commit**

```bash
git add packages/core/src/home.ts packages/core/src/home.css packages/core/src/index.ts packages/core/AGENTS.md
git commit -m "feat(core): home button back to the game selection

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 4: Haus-Knopf in den drei Spielen

**Files:**

- Modify: `games/guckguck/src/main.ts`, `games/guckguck/style.css`
- Modify: `games/ballons/src/main.ts`, `games/ballons/style.css`
- Modify: `games/snake/src/main.ts`, `games/snake/style.css`
- Modify: `games/AGENTS.md`

**Interfaces:**

- Consumes: `mountHomeButton(options?: { href?: string; holdSeconds?: number }): { show(): void; hide(): void; dispose(): void }` und CSS-Klasse `.walker-home` aus `@walker/core` (Task 3); `CELEBRATION_LOCK` aus `games/ballons/src/logic.ts`.
- Produces: nichts für andere Tasks.

- [ ] **Step 1: Guck-guck**

`games/guckguck/src/main.ts`: `mountHomeButton` in den Import aus `@walker/core` aufnehmen (alphabetisch nach `loadFaces`). Unter `const TONE_GAIN = 0.08` ergänzen:

```ts
/** Kleinkinder tippen überall hin. Zurück zum Portal geht es nur mit bewusstem Halten. */
const HOME_HOLD_SECONDS = 1
```

Am Dateiende nach `runGame(…)`:

```ts
mountHomeButton({ holdSeconds: HOME_HOLD_SECONDS })
```

`games/guckguck/style.css` anhängen:

```css
/* Oben rechts: Oben links steht der Punktestand. */
.walker-home {
  top: calc(16px + env(safe-area-inset-top));
  right: calc(16px + env(safe-area-inset-right));
}
```

- [ ] **Step 2: Ballons**

`games/ballons/src/main.ts`: `mountHomeButton` in den Import aus `@walker/core` aufnehmen (alphabetisch nach `loadFaces`). In `BalloonsScene` unter `#notes: Note[] = []`:

```ts
  #home = mountHomeButton()
```

Im Konstruktor als erste Zeile nach `this.#canvas = canvas`:

```ts
this.#home.hide()
```

In `update` direkt nach `this.#state = after`:

```ts
// Der Haus-Knopf erscheint zusammen mit dem ▶, also erst nach der Sperrzeit der Feier.
if (after.phase === 'celebrating' && after.phaseTime >= CELEBRATION_LOCK) this.#home.show()
else this.#home.hide()
```

`games/ballons/style.css` anhängen:

```css
/* Links neben dem ▶ aus drawPlayHint: Radius max(40px, 14vmin), pulsiert um 8 %. */
.walker-home {
  top: 50%;
  right: calc(50% + 1.08 * max(40px, 14vmin) + 24px);
  margin-top: -32px;
}
```

- [ ] **Step 3: Snake**

`games/snake/src/main.ts`: `mountHomeButton` in den Import aus `@walker/core` aufnehmen (alphabetisch nach `loadFaces`). In `SnakeScene` unter `#foodKey = ''`:

```ts
  #home = mountHomeButton()
```

Im Konstruktor als erste Zeile:

```ts
this.#home.hide()
```

In `update` den Block ab `if (this.#state.over) {` bis zum Methodenende ersetzen:

```ts
    if (this.#state.over) {
      if (input.wasPressed('fire')) {
        this.#state = createGame({ cols: COLS, rows: ROWS, rng: Math.random })
        this.#elapsed = 0
      }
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
```

`games/snake/style.css` anhängen:

```css
/* Unter dem Game-over-Text in der Bildmitte. */
.walker-home {
  top: calc(50% + 40px);
  left: 50%;
  margin-left: -32px;
}
```

- [ ] **Step 4: `games/AGENTS.md` ergänzen**

Vor `## Regeln` einen Abschnitt einfügen:

```markdown
## Zurück zum Portal

Jedes Spiel hängt `mountHomeButton()` aus `@walker/core` ein und setzt die Lage in `style.css`
über `.walker-home`. Wann der Knopf sichtbar ist, entscheidet `main.ts` mit `show()`/`hide()`:

- Tippspiele für Kleinkinder, die immer laufen: `mountHomeButton({ holdSeconds: 1 })`, immer
  sichtbar. Beispiel: `guckguck`.
- Spiele mit Pause-Bild, Feier oder Spielende: einfacher Tipp, nur dort sichtbar.
  Beispiele: `ballons` (neben dem ▶), `snake` (Game over).
```

- [ ] **Step 5: Verify**

Run: `npm run check:fix` und danach `npm run verify`
Expected: grün, `Tests  145 passed`.

- [ ] **Step 6: Commit**

```bash
git add games/guckguck/src/main.ts games/guckguck/style.css games/ballons/src/main.ts games/ballons/style.css games/snake/src/main.ts games/snake/style.css games/AGENTS.md
git commit -m "feat: home button back to the portal in every game

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 5: Prüfung im Browser

**Files:**

- Modify nur bei Befund: die betroffenen Dateien aus Task 1–4.

Screenshots können private Gesichter zeigen: nur über Playwright-MCP (landet in ignoriertem `.playwright-mcp/`), nie ins Repo kopieren.

- [ ] **Step 1: Dev-Server**

Läuft er nicht mehr: `npm run dev` im Hintergrund starten. Neue Dateien in `games/` erfordern keinen Neustart, weil kein Spiel dazugekommen ist.

- [ ] **Step 2: Portal**

`browser_navigate` auf `http://localhost:5173/`, `browser_resize` 400×800, `browser_take_screenshot`.
Erwartet: helles Portal, Titel, zwei Kacheln pro Reihe, Icons scharf, keine horizontale Scrollleiste. Mit `browser_evaluate`: `document.documentElement.scrollWidth <= innerWidth` ergibt `true`.

`browser_click` auf die Kachel „Guck-guck“. Erwartet: URL `/games/guckguck/`.

- [ ] **Step 3: Guck-guck — Tipp tut nichts, Halten führt zurück**

Mit `browser_run_code_unsafe`:

```js
;async (page) => {
  const box = await page.locator('.walker-home').boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.click(x, y)
  await page.waitForTimeout(300)
  const afterTap = page.url()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.waitForTimeout(1300)
  await page.mouse.up()
  await page.waitForLoadState()
  return { afterTap, afterHold: page.url() }
}
```

Erwartet: `afterTap` endet auf `/games/guckguck/`, `afterHold` ist `http://localhost:5173/`.
Zusätzlich einmal `browser_take_screenshot` im Spiel: Knopf oben rechts, Punktestand oben links frei.

- [ ] **Step 4: Snake — Knopf erst beim Game over**

`browser_navigate` auf `http://localhost:5173/games/snake/`. Sofort `browser_evaluate`: `document.querySelector('.walker-home').hidden` → `true`.
Die Schlange läuft ohne Eingabe gegen die Wand. `browser_wait_for` 5 Sekunden, dann erneut prüfen → `false`. `browser_take_screenshot`: Knopf mittig unter „Game over“, überdeckt den Text nicht.
`browser_click` auf den Knopf (Selektor `.walker-home`). Erwartet: URL `http://localhost:5173/`.

- [ ] **Step 5: Ballons — Knopf neben dem ▶**

`browser_navigate` auf `http://localhost:5173/games/ballons/`, Viewport 400×800. Prüfen: `.walker-home` ist `hidden`.
Mit `browser_run_code_unsafe` bis zur Feier klicken:

```js
;async (page) => {
  const canvas = await page.locator('#game').boundingBox()
  for (let i = 0; i < 600; i += 1) {
    if (await page.locator('.walker-home').isVisible()) return 'sichtbar'
    const x = canvas.x + (((i * 37) % 10) / 10) * canvas.width + canvas.width / 20
    const y = canvas.y + (((i * 53) % 12) / 12) * canvas.height + canvas.height / 24
    await page.mouse.click(x, y)
    await page.waitForTimeout(50)
  }
  return 'nicht erreicht'
}
```

Erwartet: `'sichtbar'`. Sofort `browser_take_screenshot`: Knopf links neben dem ▶, berührt es nicht. Dasselbe bei 1200×800 prüfen (Seite neu laden, Skript erneut).
`browser_click` auf `.walker-home`. Erwartet: URL `http://localhost:5173/`.

- [ ] **Step 6: Produktions-Build**

Run: `npm run build`, dann `npm run preview` im Hintergrund, `browser_navigate` auf die ausgegebene Preview-URL.
Erwartet: Portal mit Icons, Haus-Knopf in `games/snake/` sieht aus wie im Dev-Server (Core-CSS ist gebündelt). `browser_console_messages`: keine Fehler.

- [ ] **Step 7: Befunde beheben und committen**

Für jeden Befund die Datei korrigieren, `npm run verify`, dann gezielt committen, z. B.:

```bash
git add games/ballons/style.css
git commit -m "fix(ballons): keep the home button clear of the play hint

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

Ohne Befund: kein Commit. Dev- und Preview-Server beenden.
