# WalkerGames — Monorepo für kleine Arcade-Spiele

**Datum:** 2026-09-10
**Status:** Freigegeben

## Zweck

Ein Monorepo, in dem viele kleine Casual-/Arcade-Spiele (Snake-, Tetris-, Breakout-Klasse) schnell entstehen. Alle Spiele erscheinen auf einer gemeinsamen Hub-Seite und werden als ein statischer Ordner deployt.

Explizites Nebenziel: Das Repo muss für einen Coding-Agenten stabil bearbeitbar sein. Deshalb ein eigener, kleiner Core statt einer großen Fremd-Engine — der Agent kann die gesamte geteilte API im Kontext halten.

## Entscheidungen

| Bereich      | Wahl                            | Begründung                                                          |
| ------------ | ------------------------------- | ------------------------------------------------------------------- |
| Sprache      | TypeScript, `strict`            | —                                                                   |
| Rendering    | Canvas2D über eigenen Mini-Core | Arcade-Spiele brauchen keine Engine; Bundle <50 KB; volle Kontrolle |
| Paketmanager | npm workspaces                  | —                                                                   |
| Build        | Vite, Multi-Page                | Ein Entry pro Spiel + Hub, ein `dist/`                              |
| Tests        | Vitest                          | Kein DOM nötig, weil Logik von Rendering getrennt ist               |
| Lint/Format  | Biome                           | Ein Binary, ein Befehl, weniger Config-Drift als ESLint+Prettier    |

Verworfen: **Phaser 3** (~1 MB Runtime, große API-Fläche, Overkill für Tetris) und **PixiJS** (WebGL-Sprite-Budget wird von Arcade-Spielen nie erreicht; zwei Systeme statt einem).

Escape-Hatch: Spiele sind unabhängige Workspace-Pakete. Ein einzelnes Spiel darf sich eine eigene Abhängigkeit ziehen, wenn es sie wirklich braucht.

## Struktur

```
WalkerGames/
├─ AGENTS.md
├─ package.json                 # private, nur Scripts + devDeps
├─ tsconfig.base.json           # strict, noUncheckedIndexedAccess
├─ biome.json
├─ vite.config.ts
├─ packages/
│  └─ core/                     # @walker/core
│     ├─ AGENTS.md
│     └─ src/
├─ games/
│  ├─ AGENTS.md
│  └─ snake/                    # @walker/game-snake
│     ├─ index.html
│     ├─ game.json
│     └─ src/main.ts
└─ hub/
   ├─ index.html
   └─ src/main.ts
```

### Hub-Mechanik

Ein Vite-Plugin scannt zur Buildzeit `games/*/game.json` und erzeugt daraus die Spieleliste. Ein Spiel wird ausschließlich in seinem eigenen Ordner registriert; es gibt kein zentrales Register, dessen Pflege man vergessen kann.

`game.json`-Schema:

```json
{
  "id": "snake",
  "title": "Snake",
  "description": "Klassische Schlange. Iss, wachse, stoß nirgends an.",
  "tags": ["arcade", "singleplayer"]
}
```

Genau diese vier Felder, alle Pflicht. `tools/games-manifest.ts` prüft sie beim Build und verwirft unbekannte Felder stillschweigend — ein neues Feld braucht deshalb eine Änderung dort und im Hub.

### Build-Output

`dist/index.html` (Hub) und `dist/games/<id>/index.html` pro Spiel. Ein statischer Ordner, ein Deploy.

### Abhängigkeitsregel

Spiele importieren niemals andere Spiele. Geteilt wird ausschließlich über `@walker/core`. `core` importiert nichts aus `games/`.

## `@walker/core`

```ts
runGame({ canvas, scene: new TitleScene(), tickRate: 60 })

interface Scene {
  update(dt: number, input: InputState): Scene | void // Rückgabe = Szenenwechsel
  render(g: Renderer, alpha: number): void
}
```

| Modul      | Verantwortung                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| `loop`     | Fixer Timestep für deterministische Updates, variables Rendering mit Interpolation                             |
| `scene`    | Genau eine aktive Szene, kein Stack; Wechsel durch Rückgabewert aus `update`                                   |
| `input`    | Tastatur + Touch → semantische Aktionen (`up`/`down`/`fire`); pro Frame eingefroren                            |
| `renderer` | Dünne Canvas2D-Hülle: `clear`, `rect`, `sprite`, `text`. Kein nach außen sichtbarer Zustand                    |
| `audio`    | WebAudio, ein Oszillator pro `play`, kein Pool; `AudioContext` entsteht erst beim ersten Ton (Autoplay-Policy) |
| `storage`  | Highscores in localStorage, versioniertes Schema                                                               |

`core` bleibt frei von Laufzeit-Abhängigkeiten.

### Kernprinzip

Spiellogik erhält Zustand und einen injizierten `rng: () => number` und gibt neuen Zustand zurück. Kein Canvas-Zugriff, kein `Date.now()`, kein `Math.random()`. `dt` und `InputState` erreichen erst die Präsentationsschicht in `main.ts`; dort endet die Reinheit. Damit ist Spiellogik ohne Browser testbar und Verhalten verifizierbar statt behauptet.

## Tests

- `packages/core`: Unit-Tests für `loop`, `input` (reine Logik sowie Tastatur- und Touch-Anbindung über synthetische Events), `scene` (`stepScene`) und `storage`. `renderer`, `audio` und `runGame` bleiben ungetestet — sie brauchen ein echtes Canvas bzw. einen `AudioContext`.
- `games/*`: Tests für reine Logik — Kollision, Punktestand, Spielende. Kein DOM, kein Canvas.
- Kein E2E, kein Screenshot-Testing.

## Commands

| Zweck               | Befehl                                      |
| ------------------- | ------------------------------------------- |
| Dev-Server          | `npm run dev`                               |
| Ein Spiel isoliert  | `npm run dev -- --open /games/snake/`       |
| Build               | `npm run build`                             |
| Tests               | `npm test`                                  |
| Ein Test            | `npm test -- <pattern>`                     |
| Lint + Format-Check | `npm run check`                             |
| Autofix             | `npm run check:fix`                         |
| Typen               | `npm run typecheck`                         |
| Vor Commit          | `npm run verify` (typecheck + check + test) |

## AGENTS.md

Drei Dateien; die nächstliegende gewinnt.

**Wurzel (~60 Zeilen):** Stack · Commands-Tabelle · Code-Style mit einem Beispiel (benannte Exporte, `type` für Datenformen, keine Default-Exporte) · Architektur-Regel (Spiele importieren nie andere Spiele) · Boundaries (`dist/`, `package-lock.json`, `game.json`-Schema nicht eigenmächtig ändern) · Git-Konvention · Verhalten bei Unklarheit.

**`packages/core/AGENTS.md` (~20 Zeilen):** API ist stabil, Änderungen brechen alle Spiele. Kein `console.log` in Hot-Loops. Keine neuen Laufzeit-Abhängigkeiten.

**`games/AGENTS.md` (~25 Zeilen):** Rezept für ein neues Spiel, Verweis auf `snake` als Referenz, Trennung von Logik und Rendering.

Bewusst ausgelassen: allgemeine Qualitätsfloskeln, Erklärungen zu TypeScript, Wiederholung dessen, was Biome erzwingt. Grundlage ist die Recherche zum AGENTS.md-Format: unter 150 Zeilen bleiben, exakte Befehle statt Beschreibungen, ein Code-Beispiel pro Konvention, keine veralteten Angaben.

## Erster Meilenstein

Gerüst, `@walker/core`, **Snake** als lauffähiges Referenzspiel, Hub der es listet. Snake ist die Referenz, auf die AGENTS.md zeigt.

## Bewusst nicht enthalten

Deployment-Pipeline, Mehrspieler, Asset-Pipeline über statische Dateien hinaus, zweites Spiel.
