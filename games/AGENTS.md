# games/

Ein Ordner pro Spiel. `snake/` ist die Referenz — bei Unsicherheit dort nachsehen.

## Neues Spiel anlegen

1. `games/<id>/` anlegen. `<id>` kleingeschrieben, Bindestriche statt Leerzeichen.
2. `package.json`: Name `@walker/game-<id>`, `"private": true`, `"type": "module"`,
   Abhängigkeit `"@walker/core": "*"`.
3. `game.json` mit `id`, `title`, `description`, `tags`. Der Build prüft alle vier:
   `id` gleich Ordnername, `title` nicht leer, `description` ein String, `tags` eine Liste
   von Strings. Verstoß bricht den Build ab, siehe `tools/games-manifest.ts`.
4. `icon.svg`, quadratisch mit `viewBox="0 0 120 120"` und `<title>` (verlangt Biome). Farben
   als `fill`/`stroke`-Attribute, nie `style`. Der Hub zeigt es groß auf der Kachel; fehlt es,
   bricht der Build ab.
5. `index.html` mit `<canvas id="game">`, `<link rel="stylesheet" href="./style.css" />` und
   `<script type="module" src="./src/main.ts">`. Styles in `style.css`, nie inline — siehe
   CSP-Regel in `AGENTS.md`.
6. `src/logic.ts` — reiner Zustand, keine Browser-APIs.
7. `src/logic.test.ts` — Tests für Kollision, Punktestand, Spielende.
8. `src/main.ts` — `Scene`-Implementierung, am Ende `runGame({ canvas, scene })`.
9. `npm install`, dann `npm run dev -- --open /games/<id>/`.

Der Hub findet das Spiel automatisch über `game.json`; es gibt kein zentrales Register.
Nach dem Anlegen den Dev-Server neu starten — die Entry-Liste entsteht beim Config-Laden.

## Eingabe

`Scene.update` bekommt ein `InputState` mit `isDown(action)` und `wasPressed(action)`.
Aktionen sind `up`, `down`, `left`, `right`, `fire`, `pause` — belegt mit Pfeiltasten, WASD,
Leertaste/Enter und Escape/P. Sie kommen nur von der Tastatur.

- Am Handy gibt es `input.taps`: Positionen in CSS-Pixeln relativ zum Canvas, ein Frame
  lang, aus `pointerdown` — funktioniert mit Finger und Maus. Jedes Spiel muss allein mit Tipps
  spielbar sein. Keine Wischgesten.
- Ziehen über `input.drag` (gehaltene Position oder `null`) ist nur in Spielen mit dem Tag `erwachsene`
  erlaubt, und nur zusätzlich zum Tippen. Beispiel: `outnumbered/src/main.ts`; dort lenkt nur ein Zug, der
  in der Schlacht begann, nicht der Finger, der noch auf einer Karte liegt.
- Richtungen aus Tipps: relativ zur Spielfigur und ihrer Fahrtrichtung. Beispiel:
  `directionToward` in `snake/src/logic.ts` — 135 Grad je Querrichtung, vorn und hinten je 45.
- Die Seite bewegt sich nicht beim Tippen; das erledigt `runGame`. Details in
  `packages/core/AGENTS.md`.
- Eine Spielseite darf kein Textfeld enthalten. Alle gemappten Tasten werden geschluckt,
  damit Pfeiltasten die Seite nicht scrollen.

## Zurück zum Portal

Jedes Spiel hängt `mountHomeButton({ href: import.meta.env.BASE_URL })` aus `@walker/core` ein und setzt die Lage in `style.css`
über `.walker-home`. Wann der Knopf sichtbar ist, entscheidet `main.ts` mit `show()`/`hide()`:

- Tippspiele für Kleinkinder, die immer laufen: zusätzlich `holdSeconds: 1`, immer
  sichtbar. Beispiele: `guckguck` und `angeln` (über `onPress` von der Station zur Karte, zur
  Spielerwahl, dann ins Portal).
- Spiele mit Pause-Bild, Feier oder Spielende: einfacher Tipp, nur dort sichtbar.
  Beispiele: `ballons`, `memory` und `farben` (neben dem ▶), `snake` und `renner` (Game over),
  `angeln-pro` (immer sichtbar, führt über `onPress` erst zur Levelwahl),
  `outnumbered` (immer sichtbar, in der Schlacht erst Pause, dann Portal),
  `breakout` (Zwischenbildschirm, auf dem nur ▶ und Haus reagieren), `murmelbahn` (sichtbar außer im Lauf;
  im Level führt er über `onPress` zur Levelübersicht, erst dort ins Portal).

## Regeln

- Logik in `logic.ts`, Darstellung in `main.ts`. Tests treffen nur `logic.ts`.
- `logic.ts` bekommt Zufall als Parameter (`rng: () => number`) und ruft ihn nie selbst.
  `Math.random` einsetzen darf nur `main.ts`.
- Zustand wird nicht mutiert: Funktionen geben einen neuen Zustand zurück.
- Kein Import aus einem anderen Spiel.
- Gitterspiele rechnen in Zellen mit fester Feldgröße; die Umrechnung in Pixel passiert erst in
  `render`. Spiele ohne Gitter dürfen in CSS-Pixeln rechnen, wenn die Feldgröße als Parameter in
  die Logik kommt. Beispiel: `ballons/src/logic.ts`. `murmelbahn` treibt das weiter: dort ist die
  Zelle zugleich die Physik-Einheit (eine Zelle = ein Meter), sodass die Bahn geräteunabhängig läuft.
- Eigene Formen, Verläufe und Drehungen über `g.context`, immer mit `save()`/`restore()`
  paarweise. Beispiel: `snake/src/draw.ts`.
- Weiche Schatten (`shadowBlur`) in Bildschirmgröße sind am Handy zu teuer für jeden Frame. Unbewegte
  Bilder einmal in ein eigenes Canvas malen und kopieren. Beispiel: `createBackdrops` in
  `angeln/src/paper.ts`.
- Neue Station in `angeln`: ein Modul wie `boot.ts` (`start`, `tap`, `tick`), ein Eintrag in `STATIONS`
  (`save.ts`; alte Stände ohne sie zählen dort als 0) und in `stations.ts`, das Bild in einer eigenen
  `draw-*.ts` mit Verweis in `draw-station.ts`, dazu Platz auf der Karte (`layout.ts`, `draw-map.ts`).
- Neues Level in `angeln-pro`: Mit Wurf, Biss und Drill ein Modul nach dem Vertrag `Water` (`water.ts`) und
  ein Eintrag in `level.ts`. Mit eigenem Ablauf ein Modul nach `Round` (`round.ts`), ein Eintrag in
  `rounds.ts` und ein `draw-*.ts` mit Verweis in `draw-round.ts`. Immer dazu `save.ts`, eine `scene-*.ts` mit
  Verweis in `stage.ts` und Texte in `texts.ts`. Ein Bot-Test muss zeigen, dass
  stumpfes Tippen es nicht löst. Regeln in `docs/superpowers/specs/2026-12-23-angeln-pro-design.md`.
- Balance in `outnumbered`: Zahlen stehen in `waves.ts`, Karten in `cards.ts`. Nach jeder Änderung muss
  `balance.test.ts` grün sein: Der abwägende Bot hält weit über Welle 10 hinaus durch,
  wer in einer Spur stehen bleibt oder blind Karten stapelt, nicht. Fässer, Tafeln, Tore und Gegner wachsen
  über `scaleOf` im selben Takt; die Karten gleichen `toughness` aus. Neue Karten daran messen, ob sie im
  Mix mit anderen weiter tragen als gar keine.
