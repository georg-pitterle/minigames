# Angelspiel: Steg, Bach und eine Wanderkarte

**Datum:** 2026-12-22
**Status:** Gebaut in `games/angeln`, alle fünf Stationen

## Zweck

Ein kleiner Angler zieht von Gewässer zu Gewässer. An jeder Station lernt er genau einen neuen
Skill. Zielgruppe ist ein 4-Jähriger: nur Tippen, kein Text, kein Verlieren.

Fünf Stationen, eine nach der anderen: Steg, Bach, Ruderboot, Abend, Meer. Steg und Bach kamen zuerst,
die übrigen drei am selben Tag auf Wunsch des Nutzers.

Ordner und `id`: `games/angeln`. Kein Eingriff in den Core, kein neues Feld in `game.json`, keine
neue Abhängigkeit.

## Aussehen

Papierschnitt: flache Formen mit weichem Schatten, warme Farben, Blick von der Seite. Das Wasser ist
aufgeschnitten, das Kind sieht den Fisch zum Haken schwimmen. Verworfen: Wachsmalkreide von oben
(Fische nur als Schatten) und Sticker-Comic über die Schulter (Angler verdeckt das Wasser).

Der ursprüngliche Skill fürs Ruderboot, „Fischschatten", entfiel dadurch: Man sieht die Fische
ohnehin. An seine Stelle trat das Lenken des Hakens.

## Modi

| Modus     | Bild                                                              | Haus-Knopf führt |
| --------- | ----------------------------------------------------------------- | ---------------- |
| `wahl`    | vier Angler nebeneinander oder 2×2                                | ins Portal       |
| `karte`   | Weg mit fünf Stationen, der Angler steht an der zuletzt besuchten | zu `wahl`        |
| `station` | eine der fünf Stationen                                           | zu `karte`       |
| `feier`   | volle Fischkiste, danach von selbst weiter zu `karte`             | zu `karte`       |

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
- Anfangs ist nur der Steg erreicht. 5 Fänge an einer Station öffnen die nächste: Der Nebel darüber
  zieht ab.
- Stationen im Nebel wackeln beim Antippen und tun sonst nichts.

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

## Station Ruderboot: Haken lenken

- Ein Tipp rudert das Boot und führt den Haken genau an die getippte Stelle, auch in die Tiefe.
- Nach dem Tipp lockt der Haken 3 s lang: Fische in der Nähe schwimmen ihm entgegen und beißen bei
  Berührung von selbst. Ohne Tipp beißt nichts, sonst finge das Spiel allein.
- Drei Fische ziehen in verschiedenen Tiefen. Für einen gefangenen schwimmt ein neuer herein.

## Station Abend: Laterne und Köder

Die erste Fassung war zu leicht: Ein Wurf lockte alle Fische dauerhaft ins Licht. Seither gilt:

- Im Dunkeln schimmern die Fische nur. Ein Tipp senkt die Laterne an die Stelle. Ihr Licht verrät per
  Denkblase, worauf ein Fisch Appetit hat; die Blase bleibt danach sichtbar.
- Unten liegen drei Köder: Donut, Käse und Stinkesocke. Ein Tipp hängt einen unter die Laterne.
- Nur ein Fisch, der genau diesen Köder mag und im Licht ist, kommt und knabbert. Andere schütteln sich
  und ziehen weiter. Ohne Köder verweilen Fische im Licht, damit Zeit zum Aussuchen bleibt.
- Nur der knabbernde Fisch lässt sich fangen. Nach 6 s ist der Köder weggefuttert, der Fisch bleibt.
- Jeder Fang verbraucht den Köder. Der nächste Fisch hat einen neuen Wunsch.
- Solange ein Fisch kommt, bleibt die Laterne stehen, damit der Köder nicht vor ihm flieht.

## Station Meer: große Angel

- Ablauf wie am Steg, aber mit Riesenfischen und einem Drill nach dem Biss: Der Fisch wehrt sich 0,8 s,
  dann zieht ein Tipp ihn ein Stück hoch. Nach zwei Zügen ist er gefangen.
- Kommt 5 s lang kein Tipp, rutscht er einen Zug zurück. Verloren geht er nie.
- Logik in `steg.ts` über `tugsNeeded`: Hier teilen sich zwei Stationen wirklich dieselbe Mechanik.

## Gemeinsam für alle Stationen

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
- Fehlt eine Station im Stand, zählt sie als 0: So bleiben Stände aus der Zeit mit zwei Stationen gültig.
- `save.ts` prüft beim Lesen jedes Feld. Kaputte Werte setzen nur den betroffenen Spieler zurück.
- Ist der Speicher gesperrt, läuft das Spiel weiter und vergisst den Stand beim Schließen.
- Gefangene Fischarten speichert diese Fassung **nicht**: Es gibt kein Bild, das sie zeigen würde.
  Ein Fischalbum kann später dazukommen.

## Aufbau

Jede Station ist ein eigenes Modul mit denselben reinen Funktionen (`start`, `tap`, `tick`). Eine
neue Station ist damit eine neue Datei plus ein Eintrag.

| Datei                                                                                          | Aufgabe                                                             |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `logic.ts`                                                                                     | Modi, Fortschritt, Kiste, Feier; reicht Tipps an die Station weiter |
| `steg.ts` (auch Meer), `bach.ts`, `boot.ts`, `abend.ts`                                        | Ablauf je Station, rein, `rng` als Parameter                        |
| `stations.ts`                                                                                  | verteilt Tipps und Zeit an die richtige Station                     |
| `swimmers.ts`                                                                                  | frei schwimmende Fische für Ruderboot und Abend                     |
| `save.ts`                                                                                      | Stand lesen, prüfen, schreiben; `Storage` kommt als Parameter       |
| `layout.ts`                                                                                    | Lage von Anglern, Stationen, Wasser und Kiste, hoch und quer        |
| `catches.ts`                                                                                   | Fischarten, Überraschungen und ihre Auswahl                         |
| `paper.ts`, `figures.ts`                                                                       | Papierformen mit Schatten und Zwischenspeicher; Angler, Fänge, Hand |
| `draw-map.ts`                                                                                  | Wahl und Karte                                                      |
| `draw-station.ts`, `draw-steg.ts`, `draw-bach.ts`, `draw-boot.ts`, `draw-abend.ts`, `props.ts` | Stationen, Fischkiste und Feier; geteilte Requisiten                |
| `main.ts`                                                                                      | Szene, Ton, Speichern, Haus-Knopf                                   |

Verworfen:

- **Eine gemeinsame Angel-Mechanik mit Parametern je Station.** Auswerfen und Kescher teilen sich
  fast nichts, das gäbe vor allem Sonderfälle.
- **Ein eigenes Spiel je Station.** Spiele dürfen einander nicht importieren, und Karte und Stand
  gehören zusammen.

Positionen speichert die Logik relativ zum Feld (0 bis 1). So übersteht ein laufender Wurf das
Drehen des Geräts.

## Ton

| Ereignis  | Ton                                       |
| --------- | ----------------------------------------- |
| Auswerfen | kurzer Ton abwärts, Plopp                 |
| Zucken    | leiser Tick                               |
| Biss      | tiefes Blubb, damit das Kind auch hinhört |
| Fang      | aufsteigender Zweiklang                   |
| Ente      | Quietschen                                |
| Feier     | Fanfare aus vier Tönen                    |

## Fehlerfälle

| Fall                                  | Verhalten                                    |
| ------------------------------------- | -------------------------------------------- |
| Fotos fehlen                          | egal, das Spiel benutzt keine                |
| Mehrere Tipps in einem Frame          | höchstens ein Fang je Fisch                  |
| Feldgröße 0                           | kein Tipp trifft etwas, nichts wird `NaN`    |
| Langer Aussetzer (Tab im Hintergrund) | ein Schritt überspringt höchstens eine Phase |

## Tests

- `steg.ts`: Tipps beim Warten verzögern den Biss nicht; Fang nur beim Biss; Biss wird nach
  Fehlversuchen länger und nach einem Fang wieder kurz.
- `bach.ts`: Treffer und Fehltipp, höchstens ein Fisch in der Luft, langsamer nach zwei verpassten.
- `boot.ts`: Ein Tipp genügt je Fisch; ohne Tipp kein Fang.
- `abend.ts`: Laterne allein fängt nichts; nur der richtige Köder lockt; jeder Fang braucht einen neuen.
- Drill: Tipps während der Gegenwehr verpuffen; der Fisch geht nie verloren.
- `logic.ts`: Planloses Tippen schafft jede neue Station. Der Bach öffnet nach genau 5 Fängen; Nebel-Stationen bleiben zu; Spieler
  beeinflussen einander nicht; Wiederbesuch ohne Feier.
- `save.ts`: Hin- und Rückweg, kaputtes JSON, falsche Typen, gesperrter Speicher.
- `layout.ts`: Hoch- und Querformat, Tippflächen mindestens 64 px und ohne Überlappung.

Dazu ein Durchlauf im Browser mit Handygröße: Wahl, Steg, Feier, Bach, neu laden, Stand noch da.

## Woran wir merken, dass es klappt

Das Kind fängt am Steg ohne Hilfe fünf Fische und will danach zum Bach. Klappt das nicht, wird zuerst
der Steg besser: Alles Weitere baut darauf auf.
