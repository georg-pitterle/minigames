# @walker/core

Geteilte Spieltechnik: Loop, Input, Renderer, Szenen, Audio, Highscores, Haus-Knopf.
Jede Änderung an einem Export trifft alle Spiele.

## Regeln

- Keine Laufzeit-Abhängigkeiten. Dieses Paket hat keinen `dependencies`-Block, und das bleibt so.
- Nichts aus `games/` importieren. Der Core kennt keine Spiele.
- Öffentliche API ist alles, was `src/index.ts` re-exportiert. Eine Signatur ändern heißt,
  alle Aufrufstellen in `games/` im selben Commit mitzuziehen.
- Kein `console.log` in `update`- oder `render`-Pfaden. Die laufen 60-mal pro Sekunde.
- `Math.random()` und `Date.now()` nicht aufrufen. Beides wird von außen hineingereicht.

## Renderer.context

`g.context` ist der rohe Canvas2D-Kontext, bereits auf CSS-Pixel skaliert — für alles, was
`rect`, `sprite` und `text` nicht können. Bewusst ein Notausgang statt eines Renderers, der
Canvas2D Methode für Methode nachbaut. Wer ihn benutzt, klammert mit `save()`/`restore()`:
Transformationen und Stile dürfen nicht in den nächsten Zeichenaufruf durchsickern.

## Gesichter

`faces.ts` prüft die Ausschnitt-Liste `assets/faces.json` und schneidet Gesichter aus den privaten
Fotos. Der Core kennt die Fotos nicht: Liste und URLs kommen als Parameter. `import.meta.glob` ist
Vite-spezifisch und steht deshalb in `main.ts` jedes Spiels, siehe `games/snake/src/main.ts`.
`loadFaces` löst nie mit einem Fehler auf; fehlende Fotos kosten nur ihr Gesicht.

## Haus-Knopf

`mountHomeButton({ holdSeconds? })` hängt einen runden Link zurück zur Spielauswahl an `body`.
Aussehen in `home.css`, die Lage setzt jedes Spiel in seiner `style.css` über `.walker-home` —
der Core kennt keine Spiel-Layouts. Als eigenes Element erreichen Tipps darauf das Canvas nicht.
Mit `holdSeconds` navigiert erst langes Halten, ein Ring zeigt den Fortschritt. `show()` und
`hide()` schreiben nur bei Änderung ins DOM und dürfen in jedem `update` laufen.

## Zusagen der Input-API

- `createInput({ keyboard: window })` ruft für **jede** gemappte Taste `preventDefault()` auf,
  ungeachtet des Event-Ziels. Gewollt: Pfeiltasten und Leertaste sollen die Seite nicht scrollen.
  Preis: Eine Spielseite darf kein Textfeld enthalten. Braucht ein Spiel eines (Namenseingabe),
  muss `createInput` vorher um eine Zielprüfung erweitert werden — nicht das Textfeld um einen Workaround.
- `snapshot()` genau einmal pro Update-Schritt aufrufen. Der zweite Aufruf im selben Schritt
  verliert alle Taps, weil `snapshot()` die Tap-Menge leert.
- `taps` enthält jede Berührung und jeden Klick seit dem letzten `snapshot()` als Position in
  CSS-Pixeln relativ zum `touch`-Ziel. Quelle ist `pointerdown`: Der Tipp zählt sofort, jeder
  Finger einzeln, ein Mausklick ebenso. Gilt genau einen Frame, wie Taps.
- Ein Touch-Tipp erzeugt zusätzlich `fire` über die Wischlogik, ein Mausklick nicht. Ein Spiel,
  das mit `taps` arbeitet, ignoriert `fire`.
- Tastatur und Touch unterscheiden sich bei `isDown`. Eine gehaltene Taste bleibt `isDown`,
  solange sie gedrückt ist. Eine Wischgeste dagegen gilt genau einen Frame — `isDown` ist
  danach wieder falsch, eine Richtung lässt sich per Touch nicht halten. Wer mit `isDown`
  statt `wasPressed` steuert, baut ein Spiel, das nur mit Tastatur funktioniert.
- Eine Wischrichtung zählt schon in `touchmove`, sobald der Finger die Schwelle überschreitet —
  nicht erst beim Loslassen. Danach wandert der Ursprung mit: Eine Berührung kann mehrere
  Richtungen melden, und ihr Loslassen erzeugt kein `fire` mehr.
- Ein zweiter Finger setzt den Swipe-Ursprung neu. Multitouch-Gesten sind nicht vorgesehen.

## Tests

Reine Logik wird getestet: `advance`, `ActionTracker`, `keyToAction`, `swipeToAction`,
`toLocalPoint`, `stepScene`, `createScoreStore`, `parseFaces`, `cropSquare`, `nextFaceIndex`,
`urlsByFileName`. Neue reine Logik ohne Test wird nicht übernommen.

Auch die Tastatur-Anbindung von `createInput` ist getestet: Node stellt `EventTarget` und
`Event` bereit, synthetische Events reichen. Siehe `src/input.test.ts`.

Ohne Unit-Tests bleiben nur `renderer.ts`, `audio.ts`, `loadFaces`, `runGame` und
`mountHomeButton` — sie brauchen ein echtes Canvas, einen `AudioContext` beziehungsweise ein DOM.
Entsteht dort Logik, wandert sie vorher in eine reine Funktion.

Der Loop ist über `Scheduler` testbar — Tests geben einen eigenen Scheduler herein statt
`requestAnimationFrame` zu benutzen. Siehe `src/loop.test.ts`.
