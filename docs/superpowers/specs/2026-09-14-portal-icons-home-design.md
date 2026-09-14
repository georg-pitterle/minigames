# Portal mit großen Icons und Haus-Knopf in den Spielen

**Datum:** 2026-09-14
**Status:** Freigegeben

## Zweck

Die Startseite ist bisher eine dunkle Textliste. Kinder, die nicht lesen können, finden dort ihr
Spiel nicht. Aus den Spielen führt außerdem kein Weg zurück.

Das Portal wird hell und verspielt, mit großen Kacheln und gezeichneten Icons. Jedes Spiel bekommt
einen Haus-Knopf zurück zum Portal, der zum Spiel passt und Kleinkinder nicht versehentlich
hinauswirft.

## Portal

### Aussehen

- Hintergrund: Verlauf von Himmelblau oben zu Wiesengrün unten, wie in Ballons und Guck-guck.
  Sonne und zwei Wolken als CSS-Pseudo-Elemente, rein dekorativ.
- Schrift: `ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`. Keine externen Schriften,
  die strikte CSP würde sie blockieren.
- Oben groß der Titel „WalkerGames“.
- Darunter ein Grid aus Kacheln. Mindestbreite je Kachel 10rem, auf dem Handy zwei pro Reihe, auf
  dem Tablet drei oder mehr.
- Eine Kachel ist ein einziger Link auf `/games/<id>/`: abgerundete Ecken, kräftige Farbe, heller
  Innenbereich für das Icon.
- Inhalt einer Kachel von oben nach unten: Icon mit etwa 60 % der Kachelbreite, Titel groß und fett,
  Beschreibung klein. Die Beschreibung ist für Eltern.
- Kachelfarben reihum aus der Ballon-Palette Rot, Gelb, Blau, Grün, Lila. Die Farbe kommt über die
  Klassen `tile--0` bis `tile--4`, nie über ein `style`-Attribut.
- Rückmeldung: Beim Antippen federt die Kachel über `:active` kurz kleiner. Bei Hover wippt sie
  leicht. Unter `prefers-reduced-motion: reduce` gibt es keine Bewegung.
- Sichtbarer Fokusrahmen für die Bedienung per Tastatur.
- Reihenfolge wie bisher: alphabetisch nach Titel, so liefert es `readGames`.
- Ohne Spiele bleibt der Hinweis auf `games/AGENTS.md`.

### Icons

- Jedes Spiel liefert `games/<id>/icon.svg`, quadratisch mit `viewBox="0 0 120 120"`. Farben stehen
  als Präsentationsattribute im SVG (`fill`, `stroke`), nicht als `style`.
- Motive:
  - Ballons: roter Ballon mit Glanzlicht und Schnur, dahinter ein kleinerer gelber und ein blauer.
  - Guck-guck: grüner Busch, darüber schaut ein gelber Smiley hervor.
  - Snake: grüne Schlange mit Auge und Zunge, daneben ein roter Apfel.
- Der Hub lädt die Icons mit
  `import.meta.glob('/games/*/icon.svg', { eager: true, query: '?url&no-inline', import: 'default' })`.
  Vite legt sie damit als eigene Dateien in `dist/assets/` ab. Ohne `no-inline` würden SVGs unter
  4 KB als `data:`-URI eingebettet, und die strikte CSP könnte sie blockieren.
- Die reine Funktion `iconUrlsById(modules)` in `hub/src/icons.ts` ordnet die Glob-Schlüssel den
  Spiel-IDs zu, etwa `/games/snake/icon.svg` zu `snake`.
- `readGames` prüft, ob `icon.svg` im Spielordner liegt. Fehlt die Datei, bricht der Build mit
  `<ordner>: icon.svg fehlt` ab.
- Das `game.json`-Schema bleibt unverändert. Das Icon ist eine Datei-Konvention und kein Feld.

## Haus-Knopf

### API in `@walker/core`

Neue Dateien: `packages/core/src/home.ts` und `packages/core/src/home.css`. `home.ts` importiert die
CSS-Datei, Vite bündelt sie in das Stylesheet jedes Spiels.

```ts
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

export function mountHomeButton(options?: HomeButtonOptions): HomeButton
```

`index.ts` exportiert beide Typen und die Funktion.

### Aussehen

- Ein `<a class="walker-home" href="/" aria-label="Zurück zur Spielauswahl">`, am Ende von `body`
  eingehängt.
- Runder Knopf, 64 px Durchmesser, weißer Grund, grüner Rand (`#30a46c`), weicher Schatten.
- Das Haus-Symbol entsteht mit `createElementNS` als SVG-Elemente, nie über `innerHTML` mit Inline-Style.
- `position: fixed` und `z-index` über dem Canvas. Die Lage bestimmt jedes Spiel in seiner eigenen
  `style.css` über den Selektor `.walker-home`. Der Core kennt keine Spiel-Layouts.
- `show()` und `hide()` setzen `hidden`, aber nur, wenn sich der Wert ändert. Beide lassen sich
  deshalb in jedem Update-Schritt aufrufen.
- Nach `mountHomeButton` ist der Knopf sichtbar.
- `dispose()` entfernt das Element und alle Listener.

### Tippen

- Ohne `holdSeconds` ist der Knopf ein normaler Link.

### Halten

Mit `holdSeconds`:

- `pointerdown` setzt die Klasse `is-holding`. Ein Ring um den Knopf füllt sich per CSS-Animation
  in `holdSeconds` Sekunden. Die Dauer kommt als CSS-Variable `--walker-hold` über
  `style.setProperty`. Das ist CSSOM und unter der CSP erlaubt.
- Zugleich startet ein Timer über `holdSeconds`. Läuft er ab, folgt `location.assign(href)`.
- `pointerup`, `pointercancel` und `pointerleave` brechen ab: Timer stoppen, Klasse entfernen.
- `click` wird mit `preventDefault()` unterdrückt, ein kurzer Tipp bewirkt also nichts.
- `contextmenu` wird unterdrückt. `-webkit-touch-callout: none`, `user-select: none` und
  `touch-action: none` verhindern Link-Vorschau und Textauswahl beim langen Drücken auf iOS.

### Verhältnis zur Eingabe

Der Knopf ist ein eigenes Element neben dem Canvas. `pointerdown` und `touchend` auf dem Knopf
erreichen die Listener am Canvas nicht. Ein Tipp auf den Knopf zählt deshalb nie als Spiel-Tipp.

## Einbau in die Spiele

### Guck-guck

- `mountHomeButton({ holdSeconds: 1 })`, immer sichtbar.
- Lage: oben rechts, 16 px vom Rand, zusätzlich zu `env(safe-area-inset-*)`. Oben links steht der
  Punktestand. Die Sonne darf der Knopf teilweise verdecken.

### Ballons

- `mountHomeButton()`, ein Tipp genügt.
- Sichtbar nur in der Phase `celebrating` ab `CELEBRATION_LOCK`, also genau so lange wie das ▶.
- Lage: links neben dem ▶, vertikal mittig. Der ▶-Radius ist `max(40px, 14vmin)` und pulsiert um
  8 %. Die rechte Kante des Knopfs liegt deshalb bei `50% − 1,08 · max(40px, 14vmin) − 24px`.
  `vmin` entspricht der kürzeren Canvas-Seite, weil das Canvas die ganze Seite füllt.

### Snake

- `mountHomeButton()`, ein Tipp genügt.
- Sichtbar nur, solange `state.over` gilt.
- Lage: waagerecht mittig, oberer Rand 40 px unter der Bildmitte, also unter dem Game-over-Text.

### Sichtbarkeit steuern

Ballons und Snake rufen direkt nach `mountHomeButton()` `hide()` auf, damit der Knopf nicht beim
Start aufblitzt. Danach rechnet `main.ts` in jedem `update` aus, ob der Knopf sichtbar sein soll,
und ruft `show()` oder `hide()`. Unnötige DOM-Schreibzugriffe verhindert der Core.

## Tests

- `tools/games-manifest.test.ts`: Fehlt `icon.svg`, wirft `readGames` einen Fehler. Neues Fixture
  `tools/__fixtures__/no-icon/games/demo` mit gültigem `game.json`, ohne Icon. `ok/games/demo` und
  `ok/games/zebra` bekommen ein `icon.svg`.
- `readGames` prüft das Icon erst nach `toManifest`. Die `bad*`-Fixtures scheitern so weiter an
  ihrem eigenen Fehler und brauchen kein Icon.
- `hub/src/icons.test.ts`: `iconUrlsById` ordnet Schlüssel IDs zu und ignoriert unpassende Pfade.
- `mountHomeButton` bleibt ohne Unit-Test, wie `renderer.ts` und `audio.ts`. Es verdrahtet nur
  DOM-Ereignisse mit einem Timer. `packages/core/AGENTS.md` nennt es in der Liste der ungetesteten
  Teile.
- `tools/inline-code.test.ts` prüft weiterhin jede HTML-Seite.
- Abschluss: `npm run verify` grün, Portal und alle drei Spiele im Browser angesehen. Dabei
  Handybreite, Halten in Guck-guck, Knopf im Ballons-Feierbild und im Snake-Game-over prüfen.

## Dokumentation

- `games/AGENTS.md`: Beim Anlegen eines Spiels gehört `icon.svg` dazu. Außerdem ein Abschnitt zum
  Haus-Knopf.
- `packages/core/AGENTS.md`: Abschnitt zum Haus-Knopf und Nachtrag in der Liste der ungetesteten
  Teile.
- `AGENTS.md`: Strukturzeile zum Hub nennt die Icons.

## Nicht Teil davon

- Filter oder Gruppierung nach Tags.
- Gesichter aus den Fotos in Icons.
- Tastenkürzel für den Haus-Knopf.
