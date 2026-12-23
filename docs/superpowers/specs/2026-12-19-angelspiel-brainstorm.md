# Angelspiel — Brainstorming-Stand

Status: **Abgeschlossen am 2026-12-22.** Es gilt das Design in
[2026-12-22-angelspiel-design.md](2026-12-22-angelspiel-design.md). Die offene Frage unten ist
entschieden: gezeichnete Figuren (C). Diese Datei bleibt als Verlauf stehen.

## Idee

Ein kleiner Angler macht sich auf den Weg zum Fischen. Zuerst lernt er das Angeln selbst, später
kommt an jeder Station ein neuer Skill dazu. 2D, gebaut auf `@walker/core` (keine Engine, siehe
`AGENTS.md`).

## Entschieden

- **Zielgruppe: ein 4-Jähriger.** Nur Tippen, kein Text, kein Verlieren. Ein leichtes Timing ist
  erlaubt, etwa tippen, _solange_ der Schwimmer unten ist.
- **Reise mit Stationen.** Jede Station bringt genau einen neuen Skill.
- **Wanderkarte beim Wiederöffnen.** Ein Weg mit allen Stationen, das Männchen steht an der
  zuletzt besuchten. Erreichte Stationen leuchten und lassen sich antippen, die nächste liegt
  im Nebel.
- **Spielerwahl am Anfang.** Man wählt, als wer man spielt, und jeder Spieler hat einen eigenen
  Stand.
- **Ein Gerät genügt.** Der Stand liegt im Browser, kein Abgleich zwischen Geräten.

## Vorschläge, noch nicht bestätigt

- **Stationen:**

  | Station          | Skill         | Tun                                           |
  | ---------------- | ------------- | --------------------------------------------- |
  | Steg am Teich    | Angeln lernen | Auswerfen, warten, tippen                     |
  | Bach mit Steinen | Kescher       | Springende Fische im Flug antippen            |
  | Ruderboot am See | Fischschatten | Gezielt zu den großen Fischen werfen          |
  | Abend am Ufer    | Laterne       | Licht lockt leuchtende Fische an              |
  | Meer             | Große Angel   | Zweimal tippen, um den Riesenfisch einzuholen |

- **Grundablauf:** Tipp ins Wasser wirft dorthin aus. Fische kommen als Schatten, der Schwimmer
  zuckt und taucht ab. Ein Tipp holt den Fisch raus, er landet im Eimer. Ein verpasster Fisch
  schwimmt weg, und der nächste kommt.
- **Überraschungsfänge:** Stiefel, Quietsche-Ente, Schatzkiste.
- **Eine Hand zeigt jeden neuen Skill einmal vor**, ohne Text.
- **Speichern:** automatisch nach jedem Fang, ohne Knopf. Gespeichert werden die erreichten
  Stationen und die gefangenen Fischarten, jeweils pro Spieler. Das geht ohne Core-Änderung,
  so wie `murmelbahn` seine gelösten Level über `createScoreStore` ablegt, oder mit einem eigenen
  `localStorage`-Schlüssel in `main.ts`.
- **Haus-Knopf** mit Halten, wie bei `guckguck`. Er führt von der Station zur Karte, von dort
  zur Spielerwahl und dann ins Portal, über `onPress` wie bei `murmelbahn`.

## Offene Frage

**Wie sieht die Spielerwahl aus?** `assets/faces.json` enthält nur Bildausschnitte ohne Angabe,
wer darauf ist. Es sind wenige Personen, und manche kommt mehrfach vor. Auf GitHub Pages und in
der Cloud gibt es gar keine Fotos.

- A) Jeder Ausschnitt ist ein Spieler. Dann gibt es Dubletten, und ohne Fotos fehlt die Auswahl.
- B) `faces.json` bekommt ein Feld `person`. Das ist eine Änderung an der Core-API und braucht
  die Zustimmung des Nutzers.
- C) Gezeichnete Figuren, unabhängig von Fotos.

Empfehlung: B, mit C als Rückfall, damit das Spiel auch ohne Fotos startet. Ebenfalls noch
offen: Ist der 4-Jährige auf den Fotos, oder kommt ein Foto von ihm dazu?
