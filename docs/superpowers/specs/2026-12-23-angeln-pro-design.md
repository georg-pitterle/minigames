# Angeln Pro: Design

Status: gebaut. Eigenes Spiel neben `angeln`, für Erwachsene: mit Text, begrenzten Würfen und Verlieren.
Kein Code aus `angeln` geteilt (Regel: Spiele importieren keine Spiele), kein neuer Core-Export.

## Grundsatz

Kein Level darf mit einem Wurf oder stumpfem Tippen zu lösen sein. `drill.test.ts` und `logic.test.ts`
prüfen das mit Bots: `skilled` gewinnt, `masher`, `sleeper` und wahlloses Tippen nicht.

## Level

| Level       | Ziel                | Würfe | Können                                                                  |
| ----------- | ------------------- | ----- | ----------------------------------------------------------------------- |
| Bergsee     | Forelle über 1,2 kg | 6     | Ringe lesen, Richtung und Kraft stoppen, Seitenwind einrechnen          |
| Wildbach    | 3 Äschen            | 8     | Strömung lesen, höchstens zweimal nachhelfen, Steine meiden             |
| Schilfsee   | Hecht über 6 kg     | 4     | Dicke Blasen treffen, im Drill straff halten, sonst zieht er ins Schilf |
| Alter Hafen | 2 Zander            | 6     | Köder und Tiefe aus Mond, Wind und Wassertemperatur ableiten            |
| Sturm       | Marlin              | 1     | Langer Drill im Takt der Wellen                                         |

Hafen-Regeln: Vollmond Gummifisch, Halbmond Tauwurm, Neumond Leberkäse. Unter 9 °C tief, unter 15 °C
mittel, sonst flach; auflandiger Wind eine Stufe höher, ablandiger eine tiefer. Ein Fehlwurf sagt, was
nicht gepasst hat. Nach jedem Fang wechseln die Bedingungen.

## Ablauf eines Wurfs

`zielen → flug → wasser → biss → drill → kescher → fang`, bei Pech `pech` und zurück zu `zielen`.
Der Schwimmer zupft erst zur Probe; Anschlagen zählt nur, wenn er untergeht. Äsche und Stiefel kommen ohne
Drill in den Kescher. Der Marlin greift nach verpasstem Biss noch einmal an.

Drill: Jeder Tipp kurbelt und erhöht den Zug. In der Flucht bringt Kurbeln wenig und kostet Schnur. Zu
viel Zug reißt sie, schlaffe Schnur verliert den Haken und lässt den Fisch sich erholen.

Sterne: nach verbrauchten Würfen, beim Marlin nach Drillzeit. Fangbuch mit Rekord je Art, dazu ein Stiefel.

## Aufbau

- Je Gewässer ein Modul (`bergsee.ts` …) nach dem Vertrag `Water` in `water.ts`. `level.ts` führt die
  Phasen, `logic.ts` die Ansichten. Stellen auf dem Wasser sind geräteunabhängig (`Spot`).
- `layout.ts` rechnet Tipps um. Szenen haben eigene Einheiten, hoch und quer.
- `scene-*.ts` malt je Level Ebenen, `stage.ts` hält die letzten zwei Bühnen im Speicher. Pro Bild
  werden Ebenen nur kopiert, darüber kommt Bewegtes aus `draw-level.ts`.
- `fish.ts`, `angler.ts`: Figuren als Vektoren; Fische einmal gemalt, dann kopiert.
- Spielstand: `walker:v1:angeln-pro`.
