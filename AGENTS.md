# WalkerGames

Monorepo für kleine Arcade-Spiele. TypeScript (strict), Canvas2D über den eigenen Core
`@walker/core`, npm workspaces, Vite Multi-Page-Build, Vitest, Biome.
Bewusst ohne Spiel-Engine. Klingt eine Aufgabe nach Phaser oder PixiJS: erst fragen.

## Commands

| Zweck                            | Befehl                                                 |
| -------------------------------- | ------------------------------------------------------ |
| Dev-Server                       | `npm run dev`                                          |
| Ein Spiel isoliert               | `npm run dev -- --open /games/snake/`                  |
| Build nach `dist/`               | `npm run build`                                        |
| Alle Tests                       | `npm test`                                             |
| Ein Test                         | `npm test -- <pattern>`                                |
| Lint + Format prüfen             | `npm run check`                                        |
| Autofix                          | `npm run check:fix`                                    |
| Typen                            | `npm run typecheck`                                    |
| Vor jedem Commit                 | `npm run verify`                                       |
| Release nach games.gpit.dedyn.io | `./ship.ps1` (lokal, nicht eingecheckt)                |
| GitHub Pages (`/minigames/`)     | Push auf `master`, siehe `.github/workflows/pages.yml` |

`npm run verify` muss grün sein, bevor committet wird.

## Struktur

- `packages/core` — geteilte Spieltechnik inklusive Gesichter. Siehe `packages/core/AGENTS.md`.
- `games/<id>` — ein Spiel pro Ordner. Siehe `games/AGENTS.md`.
- `index.html` + `hub/src` — Startseite, eine Kachel pro `games/*/game.json` mit `icon.svg`.
- `tools/` — Build-Hilfen: Manifest-Leser und Vite-Plugins.
  - `shrink-photos.ts` verkleinert die privaten Fotos im Build (kürzere Seite 1080 px, EXIF
    gedreht, ohne Metadaten). Die Größe bestimmt Breakout, das ganze Fotos zeigt. Der
    Dev-Server liefert die Originale.
  - `offline-cache.ts` schreibt `dist/sw.js` und hängt die Registrierung an jede Seite. Der
    Service Worker hält jede gebaute Datei im Cache; die Cache-Version ist ein Hash über den
    Build. HTML kommt zuerst aus dem Netz (höchstens 2 s, sonst aus dem Cache), alles andere aus dem
    Cache: Ein Release erscheint so beim ersten Aufruf, offline läuft weiter alles. Nur im Build,
    nie im Dev-Server.
  - `web-app.ts` macht den Build installierbar (PWA, `standalone`, Scope `/`): schreibt
    `dist/manifest.webmanifest` und rendert `hub/app-icon.svg` per sharp zu `dist/icons/*.png`,
    verlinkt beides in jeder Seite. Steht in `vite.config.ts` vor `offline-cache`, damit die
    Dateien im Cache landen. Nur im Build; prüfen mit `npm run build` und `npm run preview`.
- Basis-Pfad: Der Build liegt unter `/`, mit `BASE_PATH=/minigames/` darunter (GitHub Pages).
  `tools/base-path.ts` normalisiert ihn, `vite.config.ts` reicht ihn an Vite, Manifest und
  Service Worker. Im Browser-Code nie `/` fest verdrahten, sondern `import.meta.env.BASE_URL`.
- `assets/faces.json` — Gesichts-Ausschnitte aus den Fotos, eingecheckt. Snake, Ballons,
  Guck-guck, Memory und Murmelbahn laden sie über `loadFaces` aus dem Core. Breakout zeigt ganze Fotos und liest die
  Liste nur, um den Ausschnitt auf die Gesichter zu zentrieren. Angeln, Angeln Pro und Übermacht kommen ohne Fotos aus.

## Regeln

- Spiele importieren nie andere Spiele. Geteilt wird ausschließlich über `@walker/core`.
- Zwei Schichten pro Spiel. `logic.ts` ist rein: nimmt Zustand und `rng: () => number`,
  gibt neuen Zustand zurück. Kein `Date.now()`, kein `Math.random()`, kein Canvas-Zugriff.
- `main.ts` ist die Kompositionswurzel: dort kommen `dt` und `InputState` aus `Scene.update`
  an, dort wird `Math.random` hineingereicht, dort laufen Ton und Highscore. `Scene.update`
  ist damit ausdrücklich nicht rein — die Reinheit endet an dieser Grenze.
- Neue Laufzeit-Abhängigkeit? Erst fragen. `@walker/core` bleibt abhängigkeitsfrei. Bisher hat
  nur `murmelbahn` eine (`planck`, eine Box2D-Portierung für Starrkörper-Physik): Sie steht in
  `games/murmelbahn/package.json`, nie im Core, und nur `world.ts` importiert sie.
- Neues Spiel angelegt: Dev-Server neu starten. Die Entry-Liste entsteht beim Laden von
  `vite.config.ts`.
- Kein Inline-CSS, kein Inline-JS: kein `<style>`, kein `style="…"`, kein `<script>` ohne `src`,
  keine `onclick="…"`. Der Server liefert mit strikter Content-Security-Policy aus. CSS gehört in
  `.css`-Dateien, JS in `.ts`-Dateien. `tools/inline-code.test.ts` prüft jede HTML-Seite.

## Code-Style

Benannte Exporte, keine Default-Exporte — außer in `vite.config.ts` und `vitest.config.ts`,
die die Werkzeuge per Default-Export laden. `type` für Datenformen, `interface` nur für
Verträge, die implementiert werden (`Scene`). Formatierung macht Biome — nicht von Hand.

```ts
export type Vec = { x: number; y: number }

export function move(position: Vec, delta: Vec): Vec {
  return { x: position.x + delta.x, y: position.y + delta.y }
}
```

## Nicht anfassen

- `assets/personal_images/` — private Fotos, nie im Repo. Nie einchecken, verschieben,
  umbenennen oder verändern. Ohne sie läuft jedes Spiel weiter, nur ohne Gesichter.
  Beim Release gehen sie über `dist/` bewusst mit auf den Server; `ship.ps1` bricht ab,
  wenn sie lokal fehlen.
- `dist/` — generiert.
- `package-lock.json` — nur über `npm`-Befehle ändern.
- Das `game.json`-Schema — ein neues Feld erfordert Anpassungen in
  `tools/games-manifest.ts` und im Hub. Nicht einseitig ändern.

## Git

Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`), ein Thema pro Commit.
Trunk ist `master`. Feature-Arbeit auf einem Branch; `master` bleibt lauffähig.

## Bei Unklarheit

Fragen statt raten — besonders bei neuer Abhängigkeit, Änderung an der `core`-API
und Änderung am `game.json`-Schema.
