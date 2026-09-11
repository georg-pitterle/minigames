# games/

Ein Ordner pro Spiel. `snake/` ist die Referenz — bei Unsicherheit dort nachsehen.

## Neues Spiel anlegen

1. `games/<id>/` anlegen. `<id>` kleingeschrieben, Bindestriche statt Leerzeichen.
2. `package.json`: Name `@walker/game-<id>`, `"private": true`, `"type": "module"`,
   Abhängigkeit `"@walker/core": "*"`.
3. `game.json` mit `id`, `title`, `description`, `tags`. Der Build prüft alle vier:
   `id` gleich Ordnername, `title` nicht leer, `description` ein String, `tags` eine Liste
   von Strings. Verstoß bricht den Build ab, siehe `tools/games-manifest.ts`.
4. `index.html` mit `<canvas id="game">` und `<script type="module" src="./src/main.ts">`.
5. `src/logic.ts` — reiner Zustand, keine Browser-APIs.
6. `src/logic.test.ts` — Tests für Kollision, Punktestand, Spielende.
7. `src/main.ts` — `Scene`-Implementierung, am Ende `runGame({ canvas, scene })`.
8. `npm install`, dann `npm run dev -- --open /games/<id>/`.

Der Hub findet das Spiel automatisch über `game.json`; es gibt kein zentrales Register.
Nach dem Anlegen den Dev-Server neu starten — die Entry-Liste entsteht beim Config-Laden.

## Regeln

- Logik in `logic.ts`, Darstellung in `main.ts`. Tests treffen nur `logic.ts`.
- `logic.ts` bekommt Zufall als Parameter (`rng: () => number`) und ruft ihn nie selbst.
  `Math.random` einsetzen darf nur `main.ts`.
- Zustand wird nicht mutiert: Funktionen geben einen neuen Zustand zurück.
- Kein Import aus einem anderen Spiel.
- Feste Spielfeldgröße in Zellen; die Umrechnung in Pixel passiert erst in `render`.
