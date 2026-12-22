# Angelspiel: Steg, Bach und eine Wanderkarte

**Datum:** 2026-12-22
**Status:** Freigegeben, Steg und Bach gebaut in `games/angeln`

## Zweck

Ein kleiner Angler zieht von Gewässer zu Gewässer. An jeder Station lernt er genau einen neuen
Skill. Zielgruppe ist ein 4-Jähriger: nur Tippen, kein Text, kein Verlieren.

Die erste Fassung hat zwei Stationen, Steg und Bach, samt Spielerwahl, Karte und Speichern. Ruderboot,
Abend und Meer liegen auf der Karte im Nebel. Sie folgen, wenn das Kind die ersten beiden mag.

Ordner und `id`: `games/angeln`. Kein Eingriff in den Core, kein neues Feld in `game.json`, keine
neue Abhängigkeit.

## Aussehen

Papierschnitt: flache Formen mit weichem Schatten, warme Farben, Blick von der Seite. Das Wasser ist
aufgeschnitten, das Kind sieht den Fisch zum Haken schwimmen. Verworfen: Wachsmalkreide von oben
(Fische nur als Schatten) und Sticker-Comic über die Schulter (Angler verdeckt das Wasser).

Folge für später: „Fischschatten" taugt nicht mehr als Skill fürs Ruderboot, weil man die Fische
ohnehin sieht. Diese Station braucht vor dem Bau eine neue Idee.

## Modi

| Modus | Bild | Haus-Knopf führt |
|---|---|---|
| `wahl` | vier Angler nebeneinander oder 2×2 | ins Portal |
| `karte` | Weg mit fünf Stationen, der Angler steht an der zuletzt besuchten | zu `wahl` |
| `station` | Steg oder Bach | zu `karte` |
| `feier` | volle Fischkiste, danach von selbst weiter zu `karte` | zu `karte` |

Der Haus-Knopf ist immer sichtbar, mit `holdSeconds: 1` und `onPress`.

## Spielerwahl

- Vier gezeichnete Angler, unterschieden durch Farbe **und** Hut: rot mit Kappe, blau mit
  Südwester, gelb mit Strohhut, grün mit Bommelmütze.
- Die Wahl erscheint bei jedem Start. Wer schon gespielt hat, trägt Fische am Stock: einen je
  geschaffter Station.
- Fotos spielen keine Rolle. Spätere Fotoköpfe gehen ohne Core-Änderung: `loadFaces` nimmt auch
  eine Liste mit nur einem Ausschnitt.

## Karte

- Erreichte Stationen leuchten und lassen sich antippen. Der Angler läuft hin (höchstens 1,2 s),
  dann öffnet sich die Station.
- Anfangs ist nur der Steg erreicht. 5 Fänge am Steg öffnen den Bach: Der Nebel darüber zieht ab.
- Stationen im Nebel wackeln beim Antippen und tun sonst nichts.
- Ruderboot, Abend und Meer bleiben in dieser Fassung im Nebel, auch nach 5 Fängen am Bach.

## Station Steg: Angeln

1. **Bereit.** Ein Tipp wirft aus. Er bestimmt nur, wie weit rechts; der Haken sinkt von
   selbst. Ein Tipp neben das Wasser wirft an dessen nächsten Rand.
2. **Warten,** 1,5 bis 3,5 s. Ein Fisch schwimmt heran, der Schwimmer zuckt. Tipps lassen ihn
   nur wippen. Sie werfen nicht neu aus, sonst käme ein ungeduldig tippendes Kind nie zu einem Fisch.
3. **Biss,** 2,5 s. Der Schwimmer ist unten, Ringe laufen über das Wasser. Ein Tipp **irgendwo**
   holt den Fang heraus.
4. **Fang.** Der Fisch fliegt in die Kiste, dann wieder „Bereit".

Verpasst: Der Fisch schwimmt weg, der Schwimmer bleibt liegen, und es geht zurück zu „Warten".
Jeder verpasste Biss in Folge verlängert den nächsten um 1 s, bis höchstens 5 s. Ein Fang setzt
das zurück.

## Station Bach: Kescher

- Alle 1 bis 2 s springt ein Fisch in einem Bogen von 1,8 s über die Steine. Es ist immer
  höchstens einer in der Luft.
- Ein Tipp auf den Fisch fängt ihn. Der Trefferradius ist großzügig: 14 % der kürzeren Feldseite,
  mindestens 48 px.
- Ein Tipp daneben schwenkt den Kescher durch die Luft, ohne Folgen.
- Nach zwei verpassten Fischen springt der nächste langsamer (2,6 s), bis wieder einer gefangen ist.

## Gemeinsam für beide Stationen

- **Vormachen statt erklären:** Beim ersten Besuch zeigt eine gezeichnete Hand den Skill einmal
  vor. Danach erscheint sie wieder, wenn 8 s lang kein Tipp kam, obwohl einer möglich wäre.
- **Überraschungen:** Jeder sechste Fang im Schnitt ist ein Stiefel, eine Quietsche-Ente oder eine
  Schatzkiste. Er zählt wie ein Fisch. Der erste Fang einer Station ist immer ein Fisch.
- **Fischkiste:** Fünf Plätze zeigen den Fortschritt. Ist sie voll, folgt `feier` (3 s, Tipps
  werden ignoriert), dann die Karte.
- **Weiterspielen:** Wer eine geschaffte Station wieder besucht, beginnt mit leerer Kiste. Beim
  fünften Fang funkelt sie und leert sich, ohne Feier und ohne Rückkehr zur Karte.

## Speichern

Ein eigener `localStorage`-Schlüssel, `walker:v1:angeln`. `createScoreStore` passt nicht: Es merkt
sich nur Höchstwerte, die zuletzt besuchte Station kann aber auch wieder zurückgehen.

```ts
export type PlayerSave = { catches: Record<StationId, number>; last: StationId }
```

- Gespeichert wird je Spieler nach jedem Fang und beim Betreten einer Station.
- `catches` zählt bis 5 und bleibt dort. Eine halb volle Kiste ist beim nächsten Mal noch halb voll.
- `save.ts` prüft beim Lesen jedes Feld. Kaputte Werte setzen nur den betroffenen Spieler zurück.
- Ist der Speicher gesperrt, läuft das Spiel weiter und vergisst den Stand beim Schließen.
- Gefangene Fischarten speichert diese Fassung **nicht**: Es gibt kein Bild, das sie zeigen würde.
  Ein Fischalbum kann später dazukommen.

## Aufbau

Jede Station ist ein eigenes Modul mit denselben reinen Funktionen (`start`, `tap`, `tick`). Eine
neue Station ist damit eine neue Datei plus ein Eintrag.

| Datei | Aufgabe |
|---|---|
| `logic.ts` | Modi, Fortschritt, Kiste, Feier; reicht Tipps an die Station weiter |
| `steg.ts`, `bach.ts` | Ablauf je Station, rein, `rng` als Parameter |
| `save.ts` | Stand lesen, prüfen, schreiben; `Storage` kommt als Parameter |
| `layout.ts` | Lage von Anglern, Stationen, Wasser und Kiste, hoch und quer |
| `catches.ts` | Fischarten, Überraschungen und ihre Auswahl |
| `paper.ts`, `figures.ts` | Papierformen mit Schatten und Zwischenspeicher; Angler, Fänge, Hand |
| `draw-map.ts`, `draw-station.ts` | Wahl und Karte; Steg, Bach und Feier |
| `main.ts` | Szene, Ton, Speichern, Haus-Knopf |

Verworfen:

- **Eine gemeinsame Angel-Mechanik mit Parametern je Station.** Auswerfen und Kescher teilen sich
  fast nichts, das gäbe vor allem Sonderfälle.
- **Ein eigenes Spiel je Station.** Spiele dürfen einander nicht importieren, und Karte und Stand
  gehören zusammen.

Positionen speichert die Logik relativ zum Feld (0 bis 1). So übersteht ein laufender Wurf das
Drehen des Geräts.

## Ton

| Ereignis | Ton |
|---|---|
| Auswerfen | kurzer Ton abwärts, Plopp |
| Zucken | leiser Tick |
| Biss | tiefes Blubb, damit das Kind auch hinhört |
| Fang | aufsteigender Zweiklang |
| Ente | Quietschen |
| Feier | Fanfare aus vier Tönen |

## Fehlerfälle

| Fall | Verhalten |
|---|---|
| Fotos fehlen | egal, das Spiel benutzt keine |
| Mehrere Tipps in einem Frame | höchstens ein Fang je Fisch |
| Feldgröße 0 | kein Tipp trifft etwas, nichts wird `NaN` |
| Langer Aussetzer (Tab im Hintergrund) | ein Schritt überspringt höchstens eine Phase |

## Tests

- `steg.ts`: Tipps beim Warten verzögern den Biss nicht; Fang nur beim Biss; Biss wird nach
  Fehlversuchen länger und nach einem Fang wieder kurz.
- `bach.ts`: Treffer und Fehltipp, höchstens ein Fisch in der Luft, langsamer nach zwei verpassten.
- `logic.ts`: Der Bach öffnet nach genau 5 Fängen; Nebel-Stationen bleiben zu; Spieler
  beeinflussen einander nicht; Wiederbesuch ohne Feier.
- `save.ts`: Hin- und Rückweg, kaputtes JSON, falsche Typen, gesperrter Speicher.
- `layout.ts`: Hoch- und Querformat, Tippflächen mindestens 64 px und ohne Überlappung.

Dazu ein Durchlauf im Browser mit Handygröße: Wahl, Steg, Feier, Bach, neu laden, Stand noch da.

## Woran wir merken, dass es klappt

Das Kind fängt am Steg ohne Hilfe fünf Fische und will danach zum Bach. Klappt das nicht, wird erst
der Steg besser und nicht Station drei gebaut.
