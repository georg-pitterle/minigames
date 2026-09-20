# Renner: springen, sammeln, weiterlaufen

**Datum:** 2026-09-20
**Status:** Freigegeben

## Zweck

Endless-Runner nach dem Vorbild des Dinosauriers, den Chrome und Firefox ohne Internet zeigen. Die Figur läuft von allein nach rechts, Hindernisse kommen entgegen, ein Knopf oder ein Tipp lässt sie springen.

Arcade-Kern mit sanfter Kante: Tempo und Punkte steigen ohne Ende, ein Treffer beendet die Runde aber nicht sofort. Drei Herzen geben Kleinen Luft, der Highscore hält es für Große interessant.

Die Figur ist ein kleiner Roboter auf Raupen: eckiger Kopf mit Visier und zwei Augenlichtern, Antenne, Rumpf mit Farbstreifen, darunter ein Raupenlaufwerk. Fotos kommen hier bewusst nicht vor — als Kopf sahen die Gesichts-Ausschnitte nicht gut aus.

Ordner `games/renner`, id `renner`, Titel „Renner", Beschreibung „Spring über Steine und sammle Sterne.", tags `["arcade", "kind", "touch"]`.

## Maße

Alle Größen leiten sich aus dem Feld ab (`w` = Breite, `h` = Höhe in CSS-Pixeln), damit sich das Spiel auf Handy und Monitor gleich anfühlt. Die Werte werden im Browser nachgestimmt.

- Boden: `0,82 · h`.
- Läufer: `0,11 · h` breit, `0,16 · h` hoch, feste x-Position bei `0,18 · w`. Größen hängen an der Höhe, damit die Figur auf jedem Seitenverhältnis gleich proportioniert bleibt; nur die Lauflinie und alle waagrechten Tempi kommen aus der Breite.
- Schwerkraft `4,2 · h` pro Sekunde², Absprunggeschwindigkeit `1,45 · h` pro Sekunde. Daraus: Scheitel rund `0,25 · h`, Sprungdauer rund 0,69 s.
- Tempo: Start `0,5 · w` pro Sekunde, wächst um `0,02 · w` je Sekunde, Deckel `1,1 · w` pro Sekunde — nach 30 s am Anschlag.

## Spielablauf

### Laufen und Springen

- Die Figur läuft immer. Steuerung ist ein einziger Befehl: springen.
- Springen löst aus bei `wasPressed('fire')`, `wasPressed('up')` oder einem Tipp irgendwo auf dem Canvas.
- Der Sprung startet nur vom Boden. Kein Doppelsprung, Halten der Taste ändert nichts an der Höhe.
- Die Höhe `y` zählt über dem Boden und wird nie negativ; beim Aufsetzen ist `y = 0` und `grounded = true`.

### Hindernisse

- Nächstes Hindernis nach `0,85 + rng() · 0,75` Sekunden.
- Art per `rng()`: `stein` oder `strunk`. Höhe `0,10 – 0,16 · h`, Breite `0,06 – 0,10 · h`.
- Sie starten rechts außerhalb des Bildes, wandern `speed · dt` nach links und fallen aus der Liste, sobald `x + width < 0`.
- Der zeitliche Abstand bleibt konstant. Das steigende Tempo frisst die Reaktionszeit — das ist die ganze Schwierigkeitskurve. Der räumliche Abstand wächst dabei mit, ein Sprung passt also immer zwischen zwei Hindernisse.

### Sterne und Herzen

- Nächstes Sammelstück nach `1,6 + rng() · 2,2` Sekunden, `y` zwischen `0,12` und `0,26 · h` über dem Boden, also in Sprunghöhe.
- In der Regel ein Stern: 5 Punkte.
- Ein Herz statt eines Sterns nur, wenn `lives < 3`, und nur in jedem sechsten Fall. Es gibt ein Herz zurück, höchstens bis 3.
- Eingesammeltes verschwindet sofort aus der Liste.

### Treffer und Ende

- Kollision ist ein Rechteckvergleich (AABB). Die Hitbox der Figur ist 0,7 ihrer Breite, mittig — wohlwollend zugunsten des Kindes.
- Ein Treffer kostet ein Herz und setzt `invuln = 1,2 s`. Solange blinkt die Figur und kann nicht erneut getroffen werden. Das Hindernis bleibt stehen und wandert normal weiter.
- Bei `lives === 0` geht die Runde in `phase: 'over'`. Die Welt steht still, die Tafel zeigt Punkte und Bestwert.
- Die Tafel nimmt 0,8 s lang (`OVER_LOCK`) keinen Neustart an, damit ein gehaltener Finger sie nicht sofort wegdrückt.
- Danach startet Leertaste, `up`, `fire` oder ein Tipp eine neue Runde.

### Punkte

- `progress` zählt in Feldbreiten, nicht in Pixeln: `progress += (speed / w) · dt`.
- Punkte: `floor(progress · 10)` plus 5 je Stern. Damit hängt der Highscore nicht an der Fenstergröße.
- Bestwert über `createScoreStore('renner')`.

## Aufbau

```
games/renner/
  package.json        @walker/game-renner, Abhängigkeit @walker/core
  game.json           id, title, description, tags
  icon.svg            120×120, Figur im Sprung über einen Stein, Stern darüber
  index.html          canvas#game, style.css, src/main.ts
  style.css           Canvas-Größe, Lage von .walker-home unten links
  src/logic.ts        reiner Zustand
  src/logic.test.ts
  src/draw.ts         Zeichnen, wie snake/src/draw.ts
  src/main.ts         Szene, Ton, Highscore
```

### Zustand

```ts
export type Phase = 'running' | 'over'
export type ObstacleKind = 'stein' | 'strunk'
export type PickupKind = 'stern' | 'herz'

export type Field = { width: number; height: number }
export type Obstacle = { id, x, width, height, kind: ObstacleKind }
export type Pickup = { id, x, y, radius, kind: PickupKind }

export type RunState = {
  phase, phaseTime, progress, stars, lives, invuln,
  spawnIn, pickupIn, nextId,
  runner: { y, vy, grounded },
  obstacles: readonly Obstacle[],
  pickups: readonly Pickup[],
}
```

Alle Felder sind `readonly`, jeder Schritt gibt einen neuen Zustand zurück.

`phaseTime` zählt die Sekunden seit Beginn der Phase: im Lauf treibt es Tempo und Laufbewegung, auf der Tafel die Sperrzeit. Tempo und Punktestand stehen nicht im Zustand, sondern fallen aus `speedAt(phaseTime)` und `score(state)` — nichts Abgeleitetes wird doppelt gehalten.

### Grenze rein / unrein

- `logic.ts` exportiert `createRun()` und `step(state, { dt, jump, field }, rng)`, dazu die reinen Hilfen `metrics`, `speedAt`, `score`, `overlaps` und `runnerBox`. Kein `Date.now`, kein `Math.random`, kein Canvas-Zugriff. `rng` kommt als Parameter herein.
- `main.ts` ist die Kompositionswurzel: Tipp oder Taste wird zu `jump`, `Math.random` geht hinein, `createAudio` liefert vier Töne (Sprung, Stern, Treffer, Ende), `createScoreStore('renner')` hält den Bestwert. `mountHomeButton()` ist nur auf `over` sichtbar.
- `draw.ts` bekommt Zustand und Renderer und zeichnet — keine Logik.

### Aussehen

- Himmel als senkrechter Verlauf, darüber Wolken und Hügel als Parallax direkt aus `progress` gerechnet (Faktor 0,15 und 0,3). Kein eigener Zustand dafür.
- Wiese als Fläche mit einer Grasnarbe an der Kante.
- Die Figur: Roboter aus abgerundeten Flächen — Kopf mit dunklem Visier und zwei leuchtenden Augen, wippende Antenne, Rumpf mit Streifen und Brustlicht, darunter ein Raupenlaufwerk als Kapsel mit zwei Rollen. Die Stollen und die Rollen laufen aus `progress`, nicht aus der Uhr: im Stillstand stünden sie still. Arme und Antenne wippen aus `phaseTime`, in der Luft ruhig. Ein weicher Schatten am Boden schrumpft mit der Sprunghöhe. Während `invuln` blinkt die Figur.
- Steine als grauer Bogen, Strünke als brauner Block mit Jahresringen, Sterne als gedrehter Fünfzack, Herzen rot.
- HUD: Herzen links oben, Punkte rechts oben. Tafel auf `over` mit Punkten, Bestwert und dem Hinweis zum Neustart.

## Tests

`src/logic.test.ts` trifft nur `logic.ts`, `rng` ist ein fester Stub:

- Sprung löst nur am Boden aus, in der Luft passiert nichts (kein Doppelsprung).
- Schwerkraft bringt die Figur zurück auf `y === 0` und `grounded === true`.
- Hindernisse wandern nach links und fallen aus der Liste, sobald sie links draußen sind.
- Ein Treffer kostet genau ein Herz und setzt `invuln`.
- Während `invuln` kostet dasselbe Hindernis kein zweites Herz.
- `lives === 0` führt zu `phase: 'over'`; danach ändert sich die Welt nicht mehr.
- Ein Stern verschwindet und gibt 5 Punkte.
- Ein Herz erscheint nur bei `lives < 3` und füllt höchstens bis 3 auf.
- Steine sind breiter als hoch, Strünke höher als breit.
- Punkte steigen mit der Strecke.
- Das Tempo steigt und bleibt unter dem Deckel.

## Abgrenzung

Nicht in dieser Fassung: Ducken, fliegende Hindernisse, Doppelsprung, Pause, Tag-Nacht-Wechsel, mehrere Spielfiguren zur Auswahl.
