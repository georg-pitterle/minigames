# Ballons: Luftballone mit Gesichtern platzen lassen

**Datum:** 2026-09-13
**Status:** Freigegeben

## Zweck

Ein Tippspiel für Kinder ab 3 Jahren. Luftballone schweben über den Bildschirm, ein Tipp lässt sie platzen und bringt einen Punkt. Die Ballone tragen die Gesichter aus `assets/faces.json`.

Das Kind kann nicht lesen und nicht verlieren. Es gibt keinen Timer, kein Game Over und kein Menü.

## Spielablauf

### Runde

- Ziel der Runde `n`: `5 + 2 · (n − 1)` geplatzte Ballone, also 5, 7, 9, …
- Ballone erscheinen einzeln. Jeder fliegt zufällig **von unten nach oben oder von oben nach unten** (je 50 %), an zufälliger x-Position, mit sanftem seitlichem Pendeln.
- Gleichzeitig sichtbar sind höchstens `min(2 + n, 6)` Ballone.
- Ein neuer Ballon erscheint nur, solange `geplatzt + sichtbar < Ziel`. Der letzte Ballon der Runde löst damit genau die Feier aus, und es bleibt keiner übrig.
- Ein verpasster Ballon verlässt das Bild, wird entfernt und später ersetzt.

### Spawn-Takt

Zwischen zwei Ballonen liegen zufällig 0,6–1,4 s. Der erste Ballon einer Runde erscheint nach 0,5 s. Ist die Obergrenze erreicht, wartet der Takt, bis wieder Platz ist.

### Tempo

- Grundspanne: Ein Ballon braucht zufällig 6–12 s für die ganze Bildhöhe.
- Pro Runde steigt das Tempo um 20 % der Grundspanne: Faktor `1 + 0,2 · (n − 1)`.
- Ab Runde 6 bleibt der Faktor bei 2.
- Die Geschwindigkeit ist relativ zur Bildhöhe, damit sich Handy und Tablet gleich anfühlen.

### Tippen

- Ein Ballon platzt beim `pointerdown`, also sofort bei Berührung. Jeder Finger zählt einzeln, ein Mausklick ebenso.
- Trefferfläche: Kreis mit dem 1,2-fachen Ballonradius um den Ballonmittelpunkt.
- Liegen mehrere Ballone unter einem Tipp, platzen alle, und jeder zählt.
- Ein Tipp neben alle Ballone bewirkt nichts.

### Feier und nächste Runde

- Mit dem letzten geplatzten Ballon beginnt die Feier: Konfetti-Regen und eine Fanfare aus vier aufsteigenden Tönen.
- Die ersten 1,5 s der Feier werden Tipps ignoriert, damit Weiterpatschen die Feier nicht sofort beendet.
- Danach zeigt ein großes, pulsierendes ▶-Symbol, dass ein Tipp weitergeht. Ein Tipp irgendwo startet Runde `n + 1`.

## Aussehen

### Ballon

- Farbe zufällig aus Rot, Gelb, Blau, Grün und Lila.
- Leicht ovaler Körper mit Glanzlicht, kleiner dreieckiger Knoten unten, geschwungene Schnur.
- Radius: 11 % der kürzeren Bildseite, mindestens 36 px.
- Gesicht als Kreis mittig im Ballon, etwa 70 % der Ballonbreite, weißer Rand.
- Jeder neue Ballon bekommt ein zufälliges Gesicht, nie zweimal hintereinander dasselbe.
- Ohne geladene Gesichter bleibt der Ballon ohne Gesicht.

Die Schnur hängt immer unten am Ballon, auch wenn er nach unten fliegt.

### Platzen

Etwa 0,3 s lang fliegen acht Fetzen in Ballonfarbe vom Mittelpunkt auseinander und verblassen, dazu ein kleiner heller Stern. Ton: kurzer Beep, Typ `triangle`, Tonhöhe zufällig zwischen 520 und 880 Hz.

Core-Audio hat nur Oszillatoren. Sounddateien gibt es bewusst nicht.

### Anzeige

- Oben mittig eine Reihe kleiner Ballon-Symbole, eines pro Ballon des Ziels. Noch nicht geplatzt: grauer Umriss. Geplatzt: bunt.
- Passen die Symbole nicht in eine Zeile, werden sie kleiner, bis zu einer Mindestgröße von 14 px; darunter bricht die Reihe in eine zweite Zeile um.
- Klein oben links: „Runde n", gedacht für Eltern.

### Hintergrund

Heller Himmel als senkrechter Verlauf von Hellblau nach fast Weiß, dazu drei weiche, feststehende Wolken.

## Core-Änderung 1: Tipp-Positionen

`InputState` kennt bisher nur Aktionen. Für Ballons braucht ein Spiel die Position eines Tipps.

```ts
export type Point = { x: number; y: number }

export type InputState = {
  isDown(action: Action): boolean
  wasPressed(action: Action): boolean
  /** Berührungen und Klicks seit dem letzten Schritt, in CSS-Pixeln relativ zum Canvas. Gilt einen Frame. */
  readonly taps: readonly Point[]
}
```

- `ActionTracker.point(p: Point)` merkt eine Position vor. `snapshot()` gibt die gesammelten Positionen heraus und leert die Liste — dieselbe Regel wie für Aktions-Taps: genau ein `snapshot()` pro Update-Schritt.
- `createInput` hört am `touch`-Ziel zusätzlich auf `pointerdown`. Die Umrechnung von Client- in Canvas-Koordinaten macht die reine Funktion `toLocalPoint(clientX, clientY, rect)`, wobei `rect` die Form `{ left, top }` hat.
- Die Wischgesten-Logik bleibt unverändert. Snake verhält sich genau wie vorher und ignoriert `taps`.
- Ist das `touch`-Ziel kein `Element`, fehlt `getBoundingClientRect`; dann gilt `{ left: 0, top: 0 }`.

## Core-Änderung 2: Gesichter geteilt

`games/snake/src/faces.ts` und `faces.test.ts` ziehen unverändert nach `packages/core/src/faces.ts` und `packages/core/src/faces.test.ts`. `packages/core/src/index.ts` exportiert `Face`, `ParsedFaces`, `Crop`, `parseFaces`, `cropSquare`, `nextFaceIndex`, `urlsByFileName` und `loadFaces`. Snake importiert von `@walker/core`.

`import.meta.glob` ist Vite-spezifisch und bleibt deshalb in `main.ts` jedes Spiels. Der Core bleibt werkzeugfrei und abhängigkeitsfrei.

## Spiel: Aufteilung

| Datei                             | Verantwortung                                                           |
| --------------------------------- | ----------------------------------------------------------------------- |
| `games/ballons/package.json`      | `@walker/game-ballons`, Abhängigkeit `@walker/core`                     |
| `games/ballons/game.json`         | `id: "ballons"`, `title: "Ballons"`, Tags `kleinkind`, `touch`          |
| `games/ballons/index.html`        | Canvas `#game`, `touch-action: none`                                    |
| `games/ballons/src/logic.ts`      | rein: Runde, Spawnen, Bewegung, Treffer, Platz-Effekte, Feier, Konfetti |
| `games/ballons/src/logic.test.ts` | Tests der Logik                                                         |
| `games/ballons/src/draw.ts`       | Himmel, Ballon, Platz-Effekt, Symbolreihe, Konfetti, ▶                  |
| `games/ballons/src/main.ts`       | Kompositionswurzel: Feldgröße, `Math.random`, Gesichter laden, Töne     |

Beschreibung in `game.json`: „Luftballone platzen lassen. Für die Kleinsten."

## Logik-Schnittstelle

Ballons ist kein Gitterspiel. Die Logik rechnet deshalb mit freien Positionen in CSS-Pixeln statt in Zellen. `games/AGENTS.md` bekommt dafür eine Ausnahme: Spiele ohne Gitter dürfen in CSS-Pixeln rechnen, wenn die Feldgröße als Parameter hineinkommt.

```ts
export type Field = { width: number; height: number }

export type Balloon = {
  id: number
  x: number
  y: number
  /** Pixel pro Sekunde, negativ heißt nach oben. */
  vy: number
  radius: number
  /** Index in die Farbpalette. */
  color: number
  /** Index in die geladenen Gesichter, null ohne Gesicht. */
  face: number | null
  swayPhase: number
}

export type Pop = { x: number; y: number; radius: number; color: number; age: number }

export type Confetti = { x: number; y: number; vx: number; vy: number; color: number; spin: number }

export type BalloonsState = {
  round: number
  goal: number
  popped: number
  balloons: Balloon[]
  pops: Pop[]
  confetti: Confetti[]
  phase: 'playing' | 'celebrating'
  /** Sekunden seit Beginn der aktuellen Phase. */
  phaseTime: number
  spawnIn: number
  lastFace: number | null
  nextId: number
}

export function createGame(): BalloonsState

export function step(
  state: BalloonsState,
  input: { dt: number; taps: readonly Point[]; field: Field; faceCount: number },
  rng: () => number,
): BalloonsState
```

- `step` gibt einen neuen Zustand zurück und mutiert nicht.
- Reihenfolge in `step`: Tipps auswerten, dann bewegen und Ausgeflogene entfernen, dann spawnen, dann Effekte altern lassen.
- Ein nach oben fliegender Ballon startet mit seinem Mittelpunkt einen Radius unter dem unteren Rand, ein nach unten fliegender einen Radius über dem oberen Rand. Entfernt wird er, sobald er den gegenüberliegenden Rand um mehr als zwei Radien überschritten hat — so ist auch die Schnur aus dem Bild.
- Die x-Position beim Spawnen liegt so, dass der ganze Ballon im Bild ist.
- `field` liest `main.ts` in `update` aus `canvas.clientWidth` und `canvas.clientHeight`. Bei Breite oder Höhe 0 wird nicht gespawnt.
- Die Gesichtswahl ruft `nextFaceIndex(state.lastFace, faceCount, rng)` aus dem Core auf und bleibt damit testbar.
- Das Pendeln berechnet `draw.ts` aus `swayPhase` und einer Szenen-Uhr; es verändert die Trefferposition nicht. Die Auslenkung beträgt höchstens 6 px, weit innerhalb der großzügigen Trefferfläche.
- Konfetti entsteht beim Wechsel nach `celebrating`: 80 Teilchen verteilt über die Breite oberhalb des oberen Rands, fallen und werden unterhalb des unteren Rands entfernt.
- Beim Rundenwechsel: `round + 1`, `goal + 2`, `popped = 0`, Konfetti leer, `phase = 'playing'`, `spawnIn = 0,5`.

Töne entscheidet `main.ts` durch Vergleich vor und nach `step`: steigt `popped`, ein Platz-Ton je Ballon, höchstens drei pro Schritt; wechselt `phase` nach `celebrating`, die Fanfare.

## Fehlerfälle

| Fall                                           | Verhalten                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------ |
| Fotos fehlen oder laden nicht                  | `faceCount` ist 0, Ballone ohne Gesicht, Warnungen wie bei Snake               |
| Gesichter laden, während Ballone schon fliegen | Ballone ohne Gesicht bleiben ohne, neue bekommen eines                         |
| Canvas-Größe ändert sich                       | Ballone behalten ihre Position; außerhalb liegende fliegen normal aus dem Bild |
| Feldgröße 0                                    | kein Spawn, bestehende Ballone bewegen sich weiter                             |

## Tests

**Core**

- `snapshot().taps` enthält vorgemerkte Positionen genau einen Schritt lang, danach ist die Liste leer.
- `toLocalPoint` zieht `left` und `top` ab.
- `createInput` wandelt ein synthetisches `pointerdown` in einen Eintrag in `taps` um.
- Die verschobenen Face-Tests laufen im Core unverändert.

**Logik** (`games/ballons/src/logic.test.ts`)

- Es sind nie mehr als `min(2 + round, 6)` Ballone sichtbar.
- `popped + balloons.length` übersteigt nie `goal`.
- Ein Ballon nach oben startet unterhalb des Feldes, einer nach unten oberhalb.
- Ein ausgeflogener Ballon wird entfernt.
- Ein Tipp im Ballon lässt ihn platzen, erhöht `popped` und erzeugt einen `Pop`.
- Ein Tipp daneben ändert nichts.
- Zwei überlappende Ballone unter einem Tipp zählen beide.
- Erreicht `popped` das Ziel, wechselt `phase` nach `celebrating`, Konfetti entsteht und es wird nicht mehr gespawnt.
- Ein Tipp in der Feier vor 1,5 s wird ignoriert, danach startet er die nächste Runde mit Ziel `+ 2`.
- Der Tempo-Faktor ist ab Runde 6 gedeckelt.
- Zwei nacheinander gespawnte Ballone tragen bei `faceCount > 1` nie dasselbe Gesicht.
- Bei `faceCount` 0 tragen Ballone `face: null`.

**Browser** per Playwright: Screenshot mit Ballonen und Gesichtern, ein Klick auf einen Ballon lässt ihn platzen und färbt ein Symbol, Konsole ohne Fehler außer dem bekannten `favicon.ico`-404. Wie es sich für ein Kind anfühlt, beurteilt der Mensch.

Nicht unit-getestet: Zeichnen, Bilder laden und Töne, weil sie ein echtes Canvas bzw. einen `AudioContext` brauchen.

## Doku

- `packages/core/AGENTS.md`: Vertrag von `taps`, `faces.ts` als geteiltes Modul.
- `games/AGENTS.md`: Eingabe über `taps`; Ausnahme für Spiele ohne Gitter.
- `AGENTS.md`: Bei `packages/core` Gesichter ergänzen; bei `assets/faces.json` vermerken, dass Snake und Ballons sie über den Core nutzen.

## Bewusst nicht enthalten

- Highscore und Bestenliste
- Pause, Zeitlimit, Menü
- Sounddateien
- Pendeln als Teil der Trefferfläche
- Ballone, die sich gegenseitig ausweichen
- Anzeige, welche Person geplatzt ist
