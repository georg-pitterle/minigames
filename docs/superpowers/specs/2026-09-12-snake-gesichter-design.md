# Snake: echte Schlange, Gesichter als Futter

**Datum:** 2026-09-12
**Status:** Freigegeben

## Zweck

Die Spiele sollen mit den Fotos in `assets/personal_images/` individualisiert werden. Snake ist das erste:

- Die Schlange sieht aus wie eine echte Schlange — Kopf und Körper.
- Das Futter sind die Köpfe der Personen auf den Fotos.

## Fotos und Git

Die Fotos bleiben **lokal** und werden nicht eingecheckt. `.gitignore` ignoriert `assets/personal_images/`, nicht mehr den ganzen `assets/`-Ordner. Eingecheckt wird nur die Ausschnitt-Liste `assets/faces.json`, die Dateinamen und Koordinaten enthält, aber keine Bilddaten.

Ohne Fotos, etwa nach frischem Klonen, läuft Snake vollständig, nur mit neutralem Futter.

## Aussehen der Schlange

**Kopf:** abgerundete Keilform, etwas breiter als der Körper, in Laufrichtung gedreht. Zwei gelbe Augen mit schwarzer Schlitzpupille seitlich vorn, zwei Nasenlöcher an der Spitze. Eine rote, gespaltene Zunge züngelt etwa alle 1,5 s für 0,25 s.

Der Zungentakt folgt einer Szenen-Uhr, die `update` mit `dt` hochzählt — nicht `Date.now()`.

**Körper:** durchgehender Schlauch durch die Segmentmittelpunkte, zum Schwanz hin dünner, von 80 % auf 45 % der Zellbreite. Grüner Verlauf mit hellerem Rücken, dunkle Rautenschuppen entlang der Mittellinie.

**Bewegung:** zellweise wie bisher, ohne Gleiten zwischen den Zellen.

## Core-Änderung: `Renderer.context`

`Renderer` erhält zusätzlich:

```ts
readonly context: CanvasRenderingContext2D
```

Der Kontext ist bereits auf CSS-Pixel skaliert. Er ist ein bewusster Notausgang für Zeichnungen, die `rect`/`sprite`/`text` nicht abdecken. Ein Nachbau von Canvas2D im Renderer wurde verworfen: Jedes neue Spiel wollte die nächste Methode.

Regel, festgehalten in `packages/core/AGENTS.md`: Wer `context` benutzt, setzt `save()` und `restore()` paarweise, damit Transformationen und Stile nicht in den nächsten Zeichenaufruf durchsickern.

## Gesichter

### Ausschnitt-Liste `assets/faces.json`

```json
[{ "file": "georg_portrait.jpg", "x": 0.52, "y": 0.37, "size": 0.62 }]
```

| Feld     | Bedeutung                                                                                 |
| -------- | ----------------------------------------------------------------------------------------- |
| `file`   | Dateiname in `assets/personal_images/`                                                    |
| `x`, `y` | Mittelpunkt des Gesichts, relativ zu Bildbreite bzw. -höhe, 0–1                           |
| `size`   | Kantenlänge des quadratischen Ausschnitts, relativ zur kürzeren Bildseite, größer 0 bis 1 |

Relative Werte, damit die Fotos später verkleinert werden können, ohne die Liste zu ändern. Koordinaten beziehen sich auf das Bild, **wie der Browser es anzeigt**, also nach EXIF-Drehung.

Aktueller Bestand: sechs Gesichter aus vier Fotos.

- `georg_katja_malen.jpg`: Georg, Katja
- `georg_katja_strand.jpg`: Katja, Georg
- `georg_portrait.jpg`: Georg
- `katja_grinsen.jpg`: Katja

### Laden — `games/snake/src/faces.ts`

1. Die Liste wird importiert.
2. Die Foto-URLs kommen aus `import.meta.glob('/assets/personal_images/*', { eager: true, query: '?url', import: 'default' })`. Vorhandene Fotos bündelt Vite in den Build. Fehlende ergeben eine leere Zuordnung, der Build scheitert nicht.
3. Jedes Foto wird geladen. Jedes Gesicht wird **einmal** kreisrund in ein Offscreen-Canvas von 128 × 128 px geschnitten.
4. Das Ergebnis ist eine Liste fertiger Gesicht-Sprites, die asynchron gefüllt wird.

### Fehlerfälle

| Fall                       | Verhalten                                    |
| -------------------------- | -------------------------------------------- |
| Eintrag ungültig           | Eintrag verworfen, `console.warn` mit Grund  |
| Foto fehlt oder lädt nicht | Nur dieses Gesicht fällt weg, `console.warn` |
| Noch kein Gesicht geladen  | Futter ist ein roter Apfel                   |
| Gar kein Gesicht verfügbar | Futter bleibt der rote Apfel                 |

### Futter zeichnen

- Gesicht mit etwa **1,3 Zellen** Durchmesser, zentriert auf der Futterzelle, weißer Rand.
- Jedes neu erscheinende Futter bekommt ein zufälliges Gesicht, nie zweimal hintereinander dasselbe.
- `logic.ts` bleibt unberührt. `main.ts` erkennt eine neue Futterposition und wählt dann das Gesicht.

## Aufteilung

| Datei                           | Verantwortung                                                        |
| ------------------------------- | -------------------------------------------------------------------- |
| `packages/core/src/renderer.ts` | `context` herausgeben                                                |
| `games/snake/src/logic.ts`      | unverändert                                                          |
| `games/snake/src/faces.ts`      | Liste prüfen, Ausschnitte berechnen, Gesichter laden, Gesicht wählen |
| `games/snake/src/draw.ts`       | Schlange und Futter zeichnen                                         |
| `games/snake/src/main.ts`       | Kompositionswurzel: Szenen-Uhr, Gesichtswahl, Zufall hineinreichen   |
| `assets/faces.json`             | Ausschnitt-Liste, eingecheckt                                        |

## Tests

Reine Funktionen in `faces.ts`, ohne Browser getestet:

- `parseFaces(value: unknown)`: gültige Einträge übernehmen, ungültige mit Grund aussortieren. Ungültig sind: fehlendes Feld, falscher Typ, `x`/`y` außerhalb 0–1, `size` nicht in (0, 1].
- `cropSquare(face, width, height)`: Pixel-Quadrat `{ sx, sy, side }`, vollständig innerhalb des Bildes geklemmt.
- `nextFaceIndex(previous, count, rng)`: nie `previous`, wenn `count > 1`; `0` bei `count === 1`; `null` bei `count === 0`.

Nicht unit-getestet: das Laden der Bilder und das Zeichnen, weil beides ein echtes Canvas braucht.

Browser-Prüfung per Playwright-Screenshot: Schlangenkopf erkennbar, Futter zeigt ein Gesicht, Konsole ohne Fehler außer dem bekannten `favicon.ico`-404. Ob die Gesichter richtig sitzen, beurteilt der Mensch.

## Bewusst nicht enthalten

- Gleitende Bewegung zwischen Zellen
- Automatische Gesichtserkennung
- Verkleinern der Fotos
- Teilen von `faces.ts` mit anderen Spielen — erst, wenn ein zweites Spiel es braucht
- Anzeige, welche Person gefressen wurde
