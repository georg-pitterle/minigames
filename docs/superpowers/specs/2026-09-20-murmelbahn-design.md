# Murmelbahn: Bahn bauen, Murmel rollen lassen

**Datum:** 2026-09-20
**Status:** Freigegeben

## Zweck

Ein Physik-Baukasten für Kinder von etwa vier bis acht Jahren. Das Kind setzt Rampen, Bretter und
Trampoline in ein Raster, tippt auf ▶, und eine Murmel rollt hindurch. Sie soll unterwegs alle
Gesichter einsammeln.

Die Belohnung ist die Physik selbst: Man sieht sofort, warum die Murmel abbiegt, springt oder
liegen bleibt. Regeln muss niemand erklären, lesen muss das Kind nicht können.

Das Kind kann nicht verlieren. Ein Lauf, der danebengeht, führt zurück zum Bauen — die Bahn bleibt
stehen, wie sie war. Es gibt keine Leben, keine Zeitmessung und keinen Punktestand.

Dies ist das erste Spiel im Monorepo mit einer Laufzeit-Abhängigkeit. Siehe „Abhängigkeit planck".

## Modi

| Modus       | Bild                                         | Haus-Knopf |
| ----------- | -------------------------------------------- | ---------- |
| `menue`     | Level-Kacheln und die Kachel „Freies Bauen"  | sichtbar   |
| `bauen`     | Raster mit Bahn, Teile-Leiste unten          | sichtbar   |
| `laeuft`    | dieselbe Bahn, Murmel rollt, Leiste gedämpft | verborgen  |
| `geschafft` | Bahn mit eingesammelten Gesichtern, großes ▶ | sichtbar   |

Der Haus-Knopf wird ohne `holdSeconds` eingehängt, ein Tipp genügt — wie bei `farben` und `memory`.
Während `laeuft` ist er verborgen, damit ein Fehltipp keinen laufenden Versuch abbricht; der Lauf
endet ohnehin nach spätestens 20 s.

## Spielablauf

### Startbild

- Kacheln in zwei Spalten: sechs Level, danach „Freies Bauen".
- Kein Level ist gesperrt. Ein geschafftes Level bekommt einen Haken in der Ecke.
- Welche Level geschafft sind, hält `createScoreStore` unter `murmelbahn.done` als Liste von
  Level-`id`s. Verlorener Speicher kostet nur die Haken.
- Ein Tipp auf eine Kachel geht nach `bauen`.

### Bauen

- Das Raster hat immer 8 Spalten und 10 Zeilen. Es ist nicht vom Viewport abhängig: Die Zellgröße
  in Pixeln ändert sich beim Drehen des Geräts, das Spielfeld selbst nie.
- Unten liegt die Leiste mit sieben Knöpfen: fünf Teile, Papierkorb, ▶.
- Ein Tipp auf einen Leisten-Knopf wählt das Werkzeug. Das gewählte Werkzeug ist hervorgehoben.
- Mit einem Teil als Werkzeug: Tipp auf eine leere Zelle setzt das Teil in Lage 0 und zieht eins
  vom Vorrat ab. Tipp auf eine Zelle mit einem Teil **derselben** Art dreht es um 90°. Tipp auf ein
  Teil anderer Art oder auf ein festes Hindernis tut nichts.
- Mit dem Papierkorb als Werkzeug: Tipp auf ein gesetztes Teil entfernt es und gibt es dem Vorrat
  zurück. Feste Hindernisse des Levels lassen sich nicht entfernen.
- Ist der Vorrat einer Teileart leer, ist ihr Knopf blass und nicht wählbar. War sie gewählt,
  wechselt das Werkzeug auf den Papierkorb.
- Im Freispiel ist der Vorrat unbegrenzt; dort steht keine Zahl am Knopf.
- ▶ geht nach `laeuft`. Das ist auch ohne ein einziges gesetztes Teil erlaubt.
- Leertaste und Enter wirken wie ▶, Escape geht zurück ins Startbild.

### Lauf

- Die Murmel erscheint mittig in der Startzelle und fällt sofort.
- Berührt sie ein Ziel, verschwindet das Gesicht mit einem Funkeln und zählt als eingesammelt.
- Der Lauf endet auf zwei Arten:
  1. **Geschafft** — alle Ziele eingesammelt. Weiter zu `geschafft`.
  2. **Verloren** — die Murmel fällt unten aus dem Raster, oder sie ruht (Tempo unter 0,05 m/s)
     eine volle Sekunde lang, oder 20 s sind um. Zurück zu `bauen`.

  Die Bahn bleibt in beiden Fällen unverändert stehen.
- Bei „Verloren" hüpft die Murmel noch 0,4 s als Andeutung nach und verschwindet dann. Kein
  trauriges Gesicht, kein Text.
- Tipps werden während `laeuft` ignoriert, außer dem Doppelzweck der Leiste: ein Tipp auf ▶
  bricht den Lauf ab und geht sofort zurück nach `bauen`. Dafür zeigt der Knopf während `laeuft`
  ein ⏹.

### Geschafft

- Die Murmel bleibt liegen, die eingesammelten Gesichter erscheinen groß am oberen Rand, eine
  Fanfare aus vier aufsteigenden Tönen spielt.
- Die ersten 1,5 s werden alle Tipps ignoriert — wie bei `breakout`.
- Danach: ▶ startet das nächste Level (nach dem letzten: zurück ins Startbild), Haus führt zum
  Portal. Tipps sonstwo bleiben ohne Wirkung.
- Im Freispiel gibt es kein `geschafft`; dort hat das Level keine Ziele und der Lauf endet nur
  über „Verloren".

## Teile

Jedes Teil belegt genau eine Zelle und hat vier Lagen (`turn` 0–3, je 90° im Uhrzeigersinn).
Maße in Zelleinheiten, siehe „Physik".

| Art          | Form                                                   | Reibung | Restitution | Lagen                                      |
| ------------ | ------------------------------------------------------ | ------- | ----------- | ------------------------------------------ |
| `rampe`      | Balken 1,3 lang, 0,12 dick, 45° über die Zelldiagonale | 0,30    | 0,05        | vier Schrägen                              |
| `brett`      | Balken 1,0 lang, 0,12 dick, waagrecht                  | 0,30    | 0,05        | waagrecht / senkrecht (2 × 2 gleich)       |
| `trampolin`  | wie `brett`, gebogen gezeichnet                        | 0,10    | **0,85**    | wie `brett`                                |
| `umlenker`   | V aus zwei Balken, Öffnung 0,5 breit                   | 0,30    | 0,05        | Öffnung nach oben / rechts / unten / links |
| `drehteller` | Kreuz aus zwei Balken, 1,2 lang, um die Zellmitte      | 0,30    | 0,10        | Startwinkel 0°, 45°, 90°, 135°             |

- Alle Teile sind statische Körper, außer `drehteller`: der ist kinematisch und dreht sich mit
  1,2 rad/s. Lage 0 und 2 drehen im Uhrzeigersinn, Lage 1 und 3 dagegen.
- Feste Hindernisse eines Levels sind dieselben Formen, nur unveränderlich, und werden in einem
  dunkleren Ton gezeichnet.

## Level

```ts
export type Cell = { readonly col: number; readonly row: number }
export type PieceKind = 'rampe' | 'brett' | 'trampolin' | 'umlenker' | 'drehteller'
export type Piece = { readonly cell: Cell; readonly kind: PieceKind; readonly turn: 0 | 1 | 2 | 3 }

export type Level = {
  readonly id: number
  readonly start: Cell
  readonly targets: readonly Cell[]
  readonly fixed: readonly Piece[]
  readonly stock: Readonly<Record<PieceKind, number>>
  readonly solution: readonly Piece[]
}
```

- `solution` ist kein Spielinhalt. Der Test setzt sie, lässt die Welt laufen und prüft, dass alle
  Ziele fallen. Damit ist jedes Level nachweislich mit dem gegebenen Vorrat lösbar.
- Sechs Level, steigend: Level 1 hat ein Ziel und zwei Teile im Vorrat, Level 6 hat drei Ziele,
  sechs Teile und zwei feste Hindernisse.
- Das Freispiel ist ein Level mit `id: 0`, ohne `targets`, ohne `fixed` und mit `Infinity` in jedem
  `stock`-Eintrag. Es taucht nicht in der Level-Folge auf.

## Physik

### Einheiten und Grenze

Die Logik rechnet in **Zelleinheiten**: eine Zelle ist ein Meter, das Raster also 8 × 10 m,
Ursprung links oben, `y` nach unten. Erst `layout` rechnet in CSS-Pixel um. Die Bahn verhält sich
damit auf jedem Gerät gleich, und Tests brauchen keine Feldgröße.

`planck` ist ausschließlich in `world.ts` sichtbar. Nach außen gibt das Modul nur Daten:

```ts
export type Snapshot = {
  readonly marble: { readonly x: number; readonly y: number; readonly angle: number } | null
  readonly hits: readonly number[] // Indizes in level.targets, in dieser Welt bereits getroffen
  readonly impacts: readonly number[] // Aufprallgeschwindigkeiten dieses Schritts
  readonly restingFor: number // Sekunden unter 0,05 m/s
  readonly escaped: boolean // unten aus dem Raster gefallen
}

export type World = { readonly brand: unique symbol } // undurchsichtig

export function buildWorld(level: Level, pieces: readonly Piece[]): World
export function stepWorld(world: World, dt: number): Snapshot
export function disposeWorld(world: World): void
```

Kein `planck`-Typ erreicht `logic.ts`, `draw.ts` oder `main.ts`.

### Mutation

Die `planck`-Welt ist ein mutables Objekt und widerspricht damit der Regel „Zustand wird nicht
mutiert" aus `games/AGENTS.md`. Die Regel bleibt trotzdem unangetastet, weil die Welt nicht Teil
des Spielzustands ist:

- Sie lebt nur im Modus `laeuft` und nur in `main.ts`.
- Jedes ▶ **baut sie neu** aus Level und Bauplan; beim Verlassen von `laeuft` ruft `main.ts`
  `disposeWorld`.
- `logic.ts` sieht pro Schritt nur den `Snapshot` und gibt wie jedes andere Spiel einen neuen
  Zustand zurück.

Der Bauplan ist die Wahrheit, die Welt nur seine kurzlebige Auswertung.

### Takt und Parameter

- Fester Schritt **1/120 s** mit Akkumulator in `main.ts`, höchstens 8 Schritte je Frame. Ein
  Frame-Ruckler darf die Bahn nicht ändern.
- Schwerkraft 12 m/s² — etwas über der echten, damit ein Lauf zügig wirkt.
- Murmel: Kreis mit Radius 0,18 m, Dichte 1, Reibung 0,20, Restitution 0,20, `bullet: true` gegen
  Durchschlüpfen bei hohem Tempo.
- Ziele sind Sensor-Kreise mit Radius 0,35 m um die Zellmitte; ein Sensor löst nur einmal aus.
- Links, rechts und oben begrenzen statische Wände das Raster. Unten ist es offen.
- `planck` ruft kein `Math.random`. Die Welt wird in fester Reihenfolge aufgebaut: erst Wände, dann
  `level.fixed`, dann `pieces` nach Zeile und Spalte sortiert, zuletzt die Murmel. Gleicher Bauplan
  ergibt damit denselben Lauf.

## Zustand und Logik

```ts
export type Mode = 'menue' | 'bauen' | 'laeuft' | 'geschafft'
export type Tool = PieceKind | 'muell'

export type MurmelState = {
  readonly mode: Mode
  readonly levelId: number
  readonly pieces: readonly Piece[]
  readonly stock: Readonly<Record<PieceKind, number>>
  readonly tool: Tool
  readonly hits: readonly number[]
  readonly marble: { readonly x: number; readonly y: number; readonly angle: number } | null
  readonly elapsed: number
  readonly phaseTime: number
  readonly done: readonly number[]
}

export function createGame(done: readonly number[]): MurmelState
export function tap(state: MurmelState, point: Point, layout: Layout): MurmelState
export function press(state: MurmelState, action: 'fire' | 'pause'): MurmelState
export function applySnapshot(state: MurmelState, snap: Snapshot, dt: number): MurmelState
export function pieceAt(pieces: readonly Piece[], cell: Cell): Piece | null
export function nextLevelId(state: MurmelState): number | null
```

- `tap` ist die einzige Stelle, die eine Tipp-Position deutet. Sie bekommt das fertige `Layout`
  herein und bleibt damit rein.
- `applySnapshot` entscheidet über den Modus-Wechsel: alle Ziele getroffen → `geschafft` und
  `levelId` in `done`; `escaped`, `restingFor >= 1` oder `elapsed >= 20` → zurück zu `bauen`.
- Kein Aufruf von `Math.random`: Das Spiel braucht keinen Zufall außer der Auswahl der Gesichter,
  und die trifft `main.ts`.

## Layout

Alles in CSS-Pixeln, berechnet aus der Feldgröße `w × h`:

- Rand `m = max(12 px, 3 % der kürzeren Seite)`.
- Leiste unten: Höhe `max(72 px, 12 % von h)`, volle Breite.
- Zellgröße `s = min((w − 2m) / 8, (h − Leiste − 2m) / 10)`. Das Raster ist `8s × 10s` groß und
  liegt waagrecht mittig, senkrecht mittig im Raum über der Leiste.
- Die sieben Leisten-Knöpfe teilen die Breite gleichmäßig. Die Trefferfläche eines Knopfs ist sein
  ganzes Siebtel mal die volle Leistenhöhe — großzügig für kleine Finger.
- Level-Kacheln im Startbild: zwei Spalten, quadratisch, Abstand `m`, waagrecht mittig.

`layout(field)` rechnet das jedes Mal neu. Beim Drehen des Geräts wandert die Bahn mit; der Bauplan
in Zellen bleibt unberührt.

## Gesichter

- Die Ziele zeigen Gesichter aus `assets/faces.json` über `loadFaces`, wie `snake` und `memory`.
  `main.ts` wählt sie beim Betreten von `bauen` mit `Math.random` und `nextFaceIndex`.
- Ohne die privaten Fotos zeigt jedes Ziel einen gelben Stern. Kein Fehler, nur weniger hübsch.
- Laden die Fotos, während schon gebaut wird, erscheinen die Gesichter nachträglich.

## Ton

Über `createAudio` aus dem Core:

| Ereignis            | Ton                                                                |
| ------------------- | ------------------------------------------------------------------ |
| Teil gesetzt        | kurzer Klick, 440 Hz, 40 ms                                        |
| Teil entfernt       | kurzer Klick, 220 Hz, 40 ms                                        |
| Aufprall der Murmel | Tonhöhe nach Aufprallwucht, 300–900 Hz, höchstens alle 60 ms einer |
| Ziel eingesammelt   | aufsteigender Zweiklang                                            |
| Geschafft           | Fanfare aus vier Tönen                                             |

Die Aufprallwucht kommt aus dem Snapshot als `impacts`. `main.ts` macht daraus Töne; `logic.ts`
sieht sie nicht an.

## Fehlerfälle

| Fall                                      | Verhalten                                                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Fotos fehlen oder laden nicht             | Ziele sind Sterne, Warnung in der Konsole wie bei den anderen Spielen                                                  |
| Canvas sehr klein oder sehr flach         | Zellgröße schrumpft; unter 18 px je Zelle bleibt sie stehen und das Raster wird abgeschnitten gezeichnet               |
| Feldgröße 0                               | nichts bewegt sich, kein Tipp trifft etwas                                                                             |
| Murmel bleibt in einer Ecke hängen        | `restingFor` erreicht 1 s, Lauf endet, Bahn bleibt stehen                                                              |
| Murmel dreht endlos im Drehteller         | 20-s-Grenze beendet den Lauf                                                                                           |
| Tab im Hintergrund, großes `dt`           | höchstens 8 Physikschritte je Frame; die Murmel läuft langsamer, nie anders                                            |
| Speicher (`localStorage`) nicht verfügbar | `createScoreStore` fällt auf flüchtig zurück, Haken fehlen                                                             |
| Vorrat leer und Teil gewählt              | Werkzeug wechselt auf Papierkorb                                                                                       |
| `planck` lädt nicht                       | Seite zeigt das Startbild; ▶ tut nichts. Die Physik ist Teil des Bundles, dieser Fall tritt nur bei kaputtem Cache auf |

## Tests

**Logik** (`games/murmelbahn/src/logic.test.ts`)

- Tipp auf einen Leisten-Knopf wählt das Werkzeug; Tipp daneben ändert nichts.
- Tipp auf eine leere Zelle setzt das Teil in Lage 0 und zieht den Vorrat ab.
- Tipp auf dasselbe Teil dreht es 0 → 1 → 2 → 3 → 0 und rührt den Vorrat nicht an.
- Tipp auf ein Teil anderer Art lässt Bauplan und Vorrat unverändert.
- Papierkorb entfernt ein Teil und gibt es dem Vorrat zurück.
- Papierkorb entfernt kein festes Hindernis.
- Leerer Vorrat: Werkzeug fällt auf Papierkorb zurück, kein Teil wird gesetzt.
- Freispiel: `Infinity` im Vorrat bleibt `Infinity` nach dem Setzen.
- ▶ geht nach `laeuft`, auch ohne gesetztes Teil; ⏹ während `laeuft` geht zurück nach `bauen`.
- `applySnapshot`: alle Ziele getroffen → `geschafft`, `levelId` landet in `done`.
- `applySnapshot`: `escaped`, `restingFor >= 1` und `elapsed >= 20` führen je zurück nach `bauen`,
  und `pieces` bleibt dabei gleich.
- Tipp in den ersten 1,5 s von `geschafft` wird ignoriert; danach startet ▶ das nächste Level.
- Nach dem letzten Level führt ▶ ins Startbild.
- Feldgröße 0: Zustand bleibt bis auf Zeiten gleich.

**Level** (`games/murmelbahn/src/levels.test.ts`)

- Jedes Level: `start` und alle `targets` liegen im Raster, keine zwei Teile in derselben Zelle,
  `solution` verbraucht nicht mehr als `stock`.
- Jedes Level ist lösbar: `buildWorld(level, level.solution)`, 20 s in Schritten von 1/120 s
  gelaufen, sammelt alle Ziele ein.
- Die Level-`id`s sind eindeutig und beginnen bei 1; das Freispiel hat `id: 0`.

**Welt** (`games/murmelbahn/src/world.test.ts`) — `planck` läuft headless in Node, kein DOM nötig.

- Determinismus: zweimal derselbe Bauplan, dieselbe Schrittfolge, identische Snapshots.
- Eine Murmel über leerem Raster fällt senkrecht und meldet `escaped`.
- Eine Murmel auf einem `brett` kommt zur Ruhe: `restingFor` wächst.
- Eine `rampe` lenkt die Murmel zur Seite ab.
- Ein `trampolin` wirft die Murmel höher zurück als ein `brett`.
- Ein Ziel-Sensor meldet seinen Index genau einmal.
- Der `drehteller` dreht sich in Lage 0 anders herum als in Lage 1.

**Layout** (`games/murmelbahn/src/layout.test.ts`)

- Raster liegt vollständig über der Leiste und innerhalb des Rands, in Hoch- und Querformat.
- Zellgröße fällt nicht unter 18 px.
- `cellAt` trifft die richtige Zelle an den Zellgrenzen; außerhalb ergibt `null`.
- Die sieben Knopfflächen decken die Leiste lückenlos und überschneidungsfrei ab.

**Browser** per Playwright: Screenshot einer gebauten Bahn, Klicks setzen und drehen Teile, ▶
lässt die Murmel laufen, Konsole ohne Fehler außer dem bekannten `favicon.ico`-404. Ob die Physik
sich gut anfühlt, beurteilt der Mensch.

Nicht unit-getestet: Zeichnen, Bilder laden, Töne.

## Abhängigkeit planck

- Paket `planck`, Version `^1.4`. Nachfolger von `planck.js`, eine TypeScript-Portierung von
  Box2D. Zlib-Lizenz.
- Keine eigenen Abhängigkeiten, ESM, Typen im Paket — kein `@types/…` nötig.
- Etwa 180 kB minifiziert, rund 55 kB gzip.
- Eingetragen in `games/murmelbahn/package.json` unter `dependencies`, **nicht** im Core.
  `@walker/core` bleibt abhängigkeitsfrei, und kein anderes Spiel lädt Physik mit.
- Vites Mehrseiten-Build legt `planck` in einen Chunk, den nur diese Seite anfordert. Der Service
  Worker cacht ihn mit; der Offline-Cache wächst einmalig um diese Größe.
- Begründung: Starrkörper mit Rotation, Stapeln, Reibung, Restitution und Durchschlupf-Schutz
  selbst zu schreiben hieße, Box2D nachzubauen. Das ist der Kern des Spiels, nicht sein Beiwerk.

## Dateien

| Datei                            | Aufgabe                                                                | rein      |
| -------------------------------- | ---------------------------------------------------------------------- | --------- |
| `games/murmelbahn/src/logic.ts`  | Modus, Bauplan, Vorrat, Werkzeug, Tipp-Deutung                         | ja        |
| `games/murmelbahn/src/levels.ts` | Level-Daten samt `solution`                                            | ja        |
| `games/murmelbahn/src/layout.ts` | Raster ↔ Pixel, Leisten- und Kachelflächen                             | ja        |
| `games/murmelbahn/src/world.ts`  | einzige Stelle mit `planck`; `buildWorld`, `stepWorld`, `disposeWorld` | gekapselt |
| `games/murmelbahn/src/draw.ts`   | Zeichnen auf `Renderer` und `g.context`                                | ja        |
| `games/murmelbahn/src/main.ts`   | Wurzel: `Math.random`, Physik-Takt, Ton, Speicher, Haus-Knopf          | nein      |

Dazu `game.json`, `icon.svg`, `index.html`, `style.css`, `package.json` nach `games/AGENTS.md`.

`game.json`: `id` `murmelbahn`, `title` „Murmelbahn", `description` „Rampen legen und die Murmel
rollen lassen.", `tags` `["kind", "touch"]`.

## Doku

- `AGENTS.md`: Bei „Neue Laufzeit-Abhängigkeit? Erst fragen." ergänzen, dass `murmelbahn` als
  einziges Spiel eine hat (`planck`) und warum.
- `AGENTS.md`: Bei `assets/faces.json` Murmelbahn in die Liste der Spiele aufnehmen, die Gesichter
  über `loadFaces` zeigen.
- `games/AGENTS.md`: Bei der Regel „Gitterspiele rechnen in Zellen" Murmelbahn als Beispiel für
  Zelleinheiten als Physik-Einheiten nennen.
- `games/AGENTS.md`: Bei „Zurück zum Portal" Murmelbahn zu den Spielen mit einfachem Tipp.

## Bewusst nicht enthalten

- Ziehen von Teilen mit dem Finger — bräuchte eine Core-Erweiterung um Wischgesten.
- Mehrere Murmeln gleichzeitig.
- Eigene Bahnen speichern oder teilen.
- Zeitmessung, Sternewertung, Punktestand, Highscore.
- Level-Editor.
- Teile mit Zustand über den Lauf hinaus (Schalter, Tore, Aufzüge).
- Physik im Startbild.
