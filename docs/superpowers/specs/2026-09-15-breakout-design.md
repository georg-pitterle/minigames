# Breakout: Steine abräumen, Foto freilegen

**Datum:** 2026-09-15
**Status:** Freigegeben

## Zweck

Breakout für Kinder. Hinter dem Steinfeld liegt eines der privaten Fotos. Jeder zerbrochene Stein legt ein Stück davon frei, bis das ganze Foto zu sehen ist.

Das Kind kann nicht verlieren. Es gibt keine Leben, kein Game Over, keine Punkte und keinen Highscore. Lesen muss es nicht können.

## Spielablauf

### Runde

- Runde `n` hat ein quadratisches Raster aus `k × k` Steinen mit `k = min(4 + 2 · (n − 1), 8)`, also 16, 36 und ab Runde 3 immer 64 Steine.
- Jede Runde bekommt ein neues Foto, siehe „Foto".
- Ein Stein bricht beim ersten Treffer.

### Ball

- Zu Rundenbeginn liegt der Ball ruhend mittig auf dem Paddle und fährt mit ihm mit.
- Ein Tipp irgendwo oder die Leertaste startet ihn. Startwinkel zufällig 15–35° links oder rechts von der Senkrechten, nach oben.
- Fällt der Ball unten aus dem Bild, gilt er 3 s als verloren. Solange ist ein trauriger Smiley zu sehen, siehe „Aussehen". Danach liegt der Ball wieder ruhend auf dem Paddle. Die Steine bleiben, wie sie sind.
- Während der 3 s startet ein Tipp keinen Ball und verkürzt die Wartezeit nicht; das Paddle lässt sich weiter bewegen.
- Tempo in Pixeln pro Sekunde: `Diagonale · f`, mit `f` = 0,33 in Runde 1, 0,40 in Runde 2 und 0,47 ab Runde 3. Die Werte werden im Browser nachgestimmt.
- Ball-Radius: 2 % der kürzeren Feldseite, mindestens 8 px.

### Paddle

- Breite 25 % der Feldbreite, mindestens 80 px. Höhe 2,5 % der Feldhöhe, mindestens 14 px.
- Mittelpunkt `max(48 px, 10 % der Höhe)` über dem unteren Rand.
- Ein Tipp setzt das Ziel des Paddles auf die x-Position des Tipps. Das Paddle gleitet mit höchstens `1,6 · Feldbreite` pro Sekunde dorthin und hält am Ziel an, ohne zu überschießen. Mehrere Tipps in einem Schritt: der letzte zählt.
- Pfeiltasten links/rechts (und A/D) bewegen das Paddle mit derselben Geschwindigkeit und löschen ein Tipp-Ziel.
- Das Paddle bleibt vollständig im Feld.
- Ein Tipp startet einen ruhenden Ball **und** setzt das Ziel.

### Abprallen

- Wände links, rechts und oben reflektieren den Ball.
- Das Paddle reflektiert nur einen Ball, der nach unten fliegt. Der neue Winkel hängt von der Trefferstelle ab: `t = (Ball.x − Paddle.x) / (Paddlebreite / 2)`, auf −1…1 geklemmt; Winkel zur Senkrechten `t · 65°`. Damit ist der Ball nie flacher als 25° zur Waagrechten. Das Tempo bleibt gleich.

### Feier und nächste Runde

- Mit dem letzten Stein beginnt die Feier: Der Ball verschwindet, das Foto funkelt, eine Fanfare aus vier aufsteigenden Tönen spielt.
- Die ersten 1,5 s der Feier werden alle Tipps ignoriert.
- Danach wird daraus ein Zwischenbildschirm: das freie Foto, darunter ein großes, pulsierendes ▶ und links daneben der Haus-Knopf. Paddle und Balken sind ausgeblendet.
- Auf dem Zwischenbildschirm tut nur ein Tipp auf ▶ oder Haus etwas. ▶ startet Runde `n + 1`, Haus führt zum Portal. Tipps irgendwo sonst bleiben ohne Wirkung. Leertaste oder Enter wirken wie ▶.
- Lage des ▶: Mittelpunkt waagrecht mittig, senkrecht bei 72 % der Feldhöhe, also zwischen Steinfeld und Paddle-Bereich. Radius `max(40 px, 14 % der kürzeren Seite)` wie bei Ballons. Trefferfläche: Kreis mit dem 1,2-fachen Radius, unabhängig vom Pulsieren.

## Layout

Alles in CSS-Pixeln, berechnet aus der Feldgröße `w × h`:

- Rand `m = max(12 px, 3 % der kürzeren Seite)`.
- Oben ein Anzeigestreifen von 36 px.
- Steinfeld: `x` von `m` bis `w − m`, `y` von 36 px bis `55 % · h`.
- Die Steine füllen das Steinfeld lückenlos, `k` Spalten und `k` Reihen.
- Darunter freier Raum, dann das Paddle.

`layout(field, k)` rechnet das jedes Mal neu aus. Ändert sich die Feldgröße (Drehen, Fenster), wandern die Steine mit; Ball und Paddle werden ins Feld geklemmt.

## Foto

### Auswahl

- Das Foto richtet sich nach dem Viewport: Ist das Feld höher als breit, kommen Fotos im Hochformat in Frage, sonst Fotos im Querformat. Ein Foto ist Hochformat, wenn es höher als breit ist.
- Gibt es kein passendes Foto, kommen alle in Frage.
- Nie dasselbe Foto zweimal hintereinander, solange mehr als eines in Frage kommt.
- Die Wahl passiert beim Rundenwechsel. Laden die Fotos erst, während Runde 1 schon läuft, wählt `step` nachträglich, sobald welche da sind.
- Dreht sich das Gerät mitten in einer Runde, bleibt das Foto; die nächste Runde wählt neu.

### Ausschnitt

- Das Foto füllt das Steinfeld vollständig (cover) und wird dabei beschnitten.
- Der Ausschnitt zentriert sich auf den Mittelwert aller Gesichter aus `assets/faces.json`, die zu diesem Foto gehören. Ohne Eintrag auf die Bildmitte. Am Bildrand wird geklemmt, der Ausschnitt bleibt immer innerhalb des Fotos.

### Mosaik-Steine

- Jeder Stein zeigt die Durchschnittsfarbe seines Fotostücks. Das Kind sieht anfangs eine grobe Pixel-Ahnung des Bildes; jeder Treffer zeigt echtes Detail.
- `main.ts` zeichnet den Ausschnitt in ein Offscreen-Canvas der Größe `8k × 8k`, liest die Pixel und mittelt pro Stein über die reine Funktion `averageColors`. Das Ergebnis wird zwischengespeichert und nur bei anderem Foto, anderem `k` oder anderem Seitenverhältnis des Steinfelds neu gerechnet.
- Jeder Stein hat eine Kante: oben und links heller, unten und rechts dunkler. Zwischen den Steinen ist keine Lücke, damit das Foto nirgends vorzeitig durchscheint.

### Ohne Fotos

Fehlen die Fotos oder lädt keines, bekommt jede Reihe eine eigene Farbe aus einer Regenbogen-Palette. Hinter den Steinen liegt ein weicher Farbverlauf. Das Spiel läuft genauso.

## Aussehen

- Hintergrund außerhalb des Steinfelds: dunkles Blau.
- Paddle: abgerundet, hell, mit Glanzlicht. Ball: weiß mit weichem Schatten.
- Zerbrechender Stein: 0,3 s lang schrumpft er auf seinen Mittelpunkt und verblasst, dazu fliegen vier kleine Splitter in Steinfarbe diagonal weg. Alles aus `age` berechnet, ohne Zufall.
- Trauriger Smiley, solange der Ball verloren ist: gelber Kreis mit dunklem Rand, zwei Augen, nach unten gebogener Mund. Durchmesser 30 % der kürzeren Feldseite, mittig im freien Raum zwischen Steinfeld und Paddle. Blendet in den ersten 0,2 s ein und in den letzten 0,3 s aus. Kein Text.
- Funkeln in der Feier: kleine blinkende Sterne über dem Foto, Positionen aus dem Index abgeleitet, Helligkeit aus `phaseTime`.
- Anzeige: oben mittig ein Balken über 60 % der Breite, gefüllt mit dem Anteil zerbrochener Steine. Klein oben links „Runde n", gedacht für Eltern.

## Töne

Nur Oszillatoren aus `createAudio`, keine Sounddateien. `main.ts` vergleicht den Zustand vor und nach `step`:

| Ereignis                  | Ton                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Stein bricht              | kurzer `triangle`-Beep, Tonhöhe aus C-Dur-Pentatonik, obere Reihen höher; höchstens drei pro Schritt |
| `paddleHits` steigt       | tiefer `sine`-Plopp, 220 Hz, 60 ms                                                                   |
| Ball wechselt nach `lost` | zwei fallende Töne, 392 Hz und 262 Hz                                                                |
| Feier beginnt             | Fanfare C5, E5, G5, C6 wie bei Ballons                                                               |

## Spiel: Aufteilung

| Datei                          | Verantwortung                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `games/breakout/package.json`  | `@walker/game-breakout`, Abhängigkeit `@walker/core`                                                                |
| `games/breakout/game.json`     | `id: "breakout"`, `title: "Breakout"`, Beschreibung „Steine abräumen und ein Foto freilegen.", Tags `kind`, `touch` |
| `games/breakout/icon.svg`      | Paddle, Ball, Steinreihe mit Loch, `viewBox="0 0 120 120"`, `<title>`                                               |
| `games/breakout/index.html`    | Canvas `#game`, `style.css`, `src/main.ts`                                                                          |
| `games/breakout/style.css`     | Seite, Canvas, Lage von `.walker-home` links neben dem ▶ bei `top: 72%`                                             |
| `games/breakout/src/layout.ts` | rein: Feld-Geometrie — Steinfeld, Paddle-Maße, Ball-Radius, ▶-Lage, Ausrichtung                                     |
| `games/breakout/src/ball.ts`   | rein: Ball bewegen mit Wänden, Steinen, Paddle und Teilschritten                                                    |
| `games/breakout/src/logic.ts`  | rein: Zustand, Runde, Paddle, Ball-Modi, Feier, Foto-Wahl, Tonhöhen                                                 |
| `games/breakout/src/photo.ts`  | rein: `faceFocus`, `coverCrop`, `averageColors`                                                                     |
| `games/breakout/src/draw.ts`   | Hintergrund, Foto, Mosaik-Steine, Zerbrechen, Paddle, Ball, Balken, Funkeln, ▶                                      |
| `games/breakout/src/main.ts`   | Kompositionswurzel: Feldgröße, `Math.random`, Fotos laden, Mosaik-Farben, Töne, Haus-Knopf                          |

Kein Core-Umbau. `loadImage` ist im Core privat; Breakout lädt ganze Fotos mit einer eigenen kleinen Funktion in `main.ts`, statt die Core-API zu erweitern. Gesichter lädt Breakout nicht; es liest nur `faces.json` über `parseFaces` für den Fokus.

## Logik-Schnittstelle

Breakout ist kein Gitterspiel im Sinne von Snake: Ball und Paddle bewegen sich frei. Die Logik rechnet in CSS-Pixeln, die Feldgröße kommt jeden Schritt herein — wie bei Ballons.

```ts
export type Field = { width: number; height: number }
export type Orientation = 'portrait' | 'landscape'
export type Rect = { x: number; y: number; width: number; height: number }

export type Layout = {
  bricks: Rect // Steinfeld gesamt
  brickWidth: number
  brickHeight: number
  paddleY: number // Mittelpunkt in der Höhe; x ist Zustand
  paddleWidth: number
  paddleHeight: number
  ballRadius: number
}

export type Ball = { x: number; y: number; vx: number; vy: number }
export type BallMode = 'resting' | 'flying' | 'lost'
export type Breaking = { index: number; age: number }

export type BreakoutState = {
  round: number
  size: number // k
  bricks: readonly boolean[] // Reihe für Reihe, true = steht
  breaking: readonly Breaking[]
  paddleX: number | null // Mittelpunkt, null bis zum ersten gültigen Feld
  paddleTarget: number | null
  ball: Ball
  ballMode: BallMode
  lostTime: number
  phase: 'playing' | 'celebrating'
  phaseTime: number
  photo: number | null // Index in die geladenen Fotos
  paddleHits: number
}

export type StepInput = {
  dt: number
  taps: readonly Point[]
  left: boolean
  right: boolean
  launch: boolean
  field: Field
  photos: readonly Orientation[]
}

export function createGame(): BreakoutState
export function layout(field: Field, size: number): Layout
export function playButton(field: Field): { x: number; y: number; radius: number }
export function step(state: BreakoutState, input: StepInput, rng: () => number): BreakoutState
export function pickPhoto(
  photos: readonly Orientation[],
  want: Orientation,
  last: number | null,
  rng: () => number,
): number | null
```

- `step` gibt einen neuen Zustand zurück und mutiert nicht.
- Reihenfolge in `step`: Foto nachwählen, falls nötig; Tipps und Tasten auswerten; Paddle bewegen; Ball bewegen mit Kollisionen; Zerbrechen altern lassen und nach 0,3 s entfernen; Phase fortschreiben.
- Ist Breite oder Höhe des Felds 0, bewegt sich nichts; nur Zeiten laufen weiter.
- `createGame` setzt `paddleX` auf `null`; der erste Schritt mit gültigem Feld setzt es auf die Feldmitte. Ein ruhender Ball liegt in jedem Schritt mittig auf dem Paddle, `ball.x`/`ball.y` werden dafür neu gesetzt.

### Kollision

- Der Ball bewegt sich in Teilschritten, pro Teilschritt höchstens einen halben Radius weit. So tunnelt er auch bei großem `dt` nicht durch einen Stein.
- Pro Teilschritt: Wände prüfen, dann Steine, dann Paddle.
- Steine: Alle stehenden Steine, deren Rechteck den Ball-Kreis berührt, brechen gleichzeitig. Die Richtung ändert sich höchstens einmal, bestimmt am nächstgelegenen berührten Stein: Liegt der Ballmittelpunkt seitlich des Steins, dreht `vx`; ober- oder unterhalb, dreht `vy`; an einer Ecke die Achse mit der kleineren Eindringtiefe; liegt der Mittelpunkt im Stein, dreht `vy`. Eine Komponente dreht nur, wenn der Ball auf den Stein zufliegt.
- Bricht der letzte Stein, wechselt die Phase sofort nach `celebrating`; der Ball wird nicht mehr bewegt.

### Rundenwechsel

`round + 1`, neues `size`, alle Steine stehen, `breaking` leer, `ballMode = 'resting'`, `paddleTarget = null`, `phase = 'playing'`, `phaseTime = 0`, `photo = pickPhoto(photos, Ausrichtung des Felds, bisheriges photo, rng)`.

## Foto-Hilfen

```ts
export function faceFocus(faces: readonly Face[], file: string): { x: number; y: number }
export function coverCrop(
  image: { width: number; height: number },
  area: { width: number; height: number },
  focus: { x: number; y: number },
): { sx: number; sy: number; sw: number; sh: number }
export function averageColors(
  data: Uint8ClampedArray, // RGBA
  width: number,
  height: number,
  cols: number,
  rows: number,
): readonly string[] // '#rrggbb', Reihe für Reihe
```

- `faceFocus`: Mittelwert der `x`/`y` aller Einträge mit passendem `file`, sonst `{ x: 0.5, y: 0.5 }`.
- `coverCrop`: `scale = max(area.width / image.width, area.height / image.height)`, Ausschnitt `area / scale`, zentriert auf `focus` in Bildpixeln, auf das Bild geklemmt.
- `averageColors`: teilt das Pixelfeld in `cols × rows` Blöcke und mittelt je Block Rot, Grün und Blau.

## Fehlerfälle

| Fall                                                                 | Verhalten                                                                                         |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Smiley passt nicht zwischen Steinfeld und Paddle (sehr flaches Feld) | Durchmesser schrumpft auf den freien Raum, mindestens 40 px, darf dann Steine überdecken          |
| Fotos fehlen oder laden nicht                                        | `photos` leer, Regenbogen-Steine über Verlauf, Warnung in der Konsole wie bei den anderen Spielen |
| Fotos laden, während Runde 1 läuft                                   | Foto wird nachgewählt, Steine färben sich um                                                      |
| Canvas-Größe ändert sich                                             | Layout neu, Ball und Paddle ins Feld geklemmt, Foto bleibt bis zur nächsten Runde                 |
| Feldgröße 0                                                          | nichts bewegt sich                                                                                |
| `faces.json` hat keinen Eintrag zum Foto                             | Ausschnitt auf die Bildmitte                                                                      |
| Ball steckt nach Resize in einem Stein                               | Stein bricht im nächsten Teilschritt, `vy` dreht                                                  |

## Tests

**Logik** (`games/breakout/src/logic.test.ts`)

- Rastergröße 4, 6, 8 und ab Runde 3 gedeckelt.
- `layout`: Steinfeld innerhalb des Felds, Paddle unten, Mindestgrößen greifen bei kleinem Feld.
- Ein Tipp startet einen ruhenden Ball nach oben und setzt das Paddle-Ziel.
- Das Paddle erreicht sein Ziel, ohne zu überschießen, und bleibt im Feld.
- Pfeiltasten bewegen das Paddle und löschen das Ziel.
- Der Ball prallt an linker, rechter und oberer Wand ab.
- Ein Ball mit sehr großem `dt` tunnelt nicht durch einen Stein.
- Ein getroffener Stein bricht, landet in `breaking`, und `vy` dreht.
- Das Paddle lenkt ab: Treffer am Rand ergibt nie weniger als 25° zur Waagrechten; `paddleHits` steigt.
- Ein aufwärts fliegender Ball durchfliegt das Paddle ohne Abprallen.
- Ball unten raus: `lost`, nach 3 s `resting` auf dem Paddle, Steine unverändert.
- Ein Tipp während `lost` startet keinen Ball und verkürzt die 3 s nicht, bewegt aber das Paddle.
- Letzter Stein: `celebrating`, Ball bewegt sich nicht mehr.
- Tipp auf ▶ in der Feier vor 1,5 s wird ignoriert.
- Nach 1,5 s startet ein Tipp auf ▶ Runde `n + 1` mit größerem Raster und neuem Foto.
- Nach 1,5 s bleibt ein Tipp neben ▶ ohne Wirkung.
- `launch` (Leertaste/Enter) nach 1,5 s wirkt wie ▶.
- `playButton(field)`: Mittelpunkt bei 50 % / 72 %, Radius mit Untergrenze 40 px.
- Feldgröße 0: Zustand bleibt bis auf Zeiten gleich.
- `pickPhoto`: passende Ausrichtung, Rückfall auf alle, keine Wiederholung, `null` ohne Fotos.
- Laden Fotos während Runde 1, wird nachgewählt.

**Foto-Hilfen** (`games/breakout/src/photo.test.ts`)

- `faceFocus` mittelt passende Einträge, ignoriert fremde, fällt auf die Mitte zurück.
- `coverCrop` hat das Seitenverhältnis des Steinfelds, liegt im Bild und klemmt am Rand.
- `averageColors` mittelt Blöcke korrekt, auch bei zwei verschiedenfarbigen Hälften.

**Zeichen-Hilfen** (`games/breakout/src/draw.test.ts`)

- `smileyCircle(field, layout)` liegt mittig zwischen Steinfeld und Paddle, hat 30 % der kürzeren Seite und schrumpft bei flachem Feld, nie unter 40 px.

**Browser** per Playwright: Screenshot mit Mosaik-Steinen, Klicks steuern das Paddle und starten den Ball, zerbrochene Steine zeigen das Foto, Konsole ohne Fehler außer dem bekannten `favicon.ico`-404. Wie es sich für ein Kind anfühlt, beurteilt der Mensch.

Nicht unit-getestet: Zeichnen, Bilder laden und Töne.

## Doku

- `AGENTS.md`: Bei `assets/faces.json` Breakout ergänzen (liest nur den Fokus).
- `games/AGENTS.md`: bei „Zurück zum Portal" Breakout als Beispiel für Feier mit ▶.
- `AGENTS.md`: bei `tools/shrink-photos.ts` 1080 px statt 512 px, mit Breakout als Grund.

## Fotogröße im Build

`tools/shrink-photos.ts` (auf `master`) verkleinert die privaten Fotos beim Build auf eine kürzere Seite von `PHOTO_SHORT_SIDE`, bisher 512 px — bemessen an den Gesichts-Sprites der anderen Spiele. Breakout zeigt das ganze Foto im Steinfeld. Das ist die größte Fotofläche aller Spiele, und dort soll das Foto nicht in voller Qualität, aber ohne sichtbare Pixel erscheinen.

- Bezugsgerät: Handy hochkant, 390 × 844 CSS-Pixel, Pixeldichte 3. Das Steinfeld ist dort etwa 366 × 428 CSS-Pixel groß, also rund 1100 × 1280 Gerätepixel.
- Die vorhandenen Fotos im Hochformat haben 3:4 oder 9:16. Mit 1080 px kürzerer Seite füllen sie dieses Steinfeld ohne nennenswertes Hochskalieren.
- `PHOTO_SHORT_SIDE` steigt deshalb für alle Spiele von 512 auf **1080 px**. Eine zweite, nur für Breakout größere Fassung gibt es nicht: Der Service Worker legt jede gebaute Datei in den Cache, zwei Fassungen würden mehr laden als eine größere.
- Gemessen an den vier echten Fotos, JPEG-Qualität 82: 95–161 KB je Foto, zusammen etwa 530 KB.
- Breakout legt seinen Bedarf als `PHOTO_MIN_SHORT_SIDE = 1080` in `games/breakout/src/photo.ts` fest. `tools/shrink-photos.test.ts` prüft, dass `PHOTO_SHORT_SIDE` nicht darunter fällt — so wie es heute schon die Sprite-Größe der Gesichter prüft.
- Ein Original, das kleiner ist, wird nicht vergrößert und erscheint entsprechend weicher. Ein Querformat-Foto im Hochkant-Steinfeld ist nur der Rückfall, wenn kein Hochformat da ist, und darf ebenfalls weicher wirken.
- Querformat auf dem Handy (Steinfeld sehr breit und flach) wird bei Pixeldichte 3 bis etwa 1,7-fach hochskaliert. Das nehmen wir hin.

Breakout rechnet mit der tatsächlichen Bildgröße (`coverCrop`, `averageColors`); `faces.json` misst relativ. Die Logik hängt also an keiner festen Auflösung, nur die Schärfe.

## Bewusst nicht enthalten

- Leben, Game Over, Punkte, Highscore
- Power-ups, mehrere Bälle, harte Steine
- Endspiel-Hilfe für die letzten Steine (bei 8×8 später nachrüstbar)
- Ziehen des Paddles mit dem Finger (bräuchte eine Core-Erweiterung)
- Pause
