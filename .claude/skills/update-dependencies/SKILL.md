---

name: update-dependencies
description: Use when updating npm dependencies or devDependencies in WalkerGames, when `npm outdated` lists updates, when asked to bump Vite, Vitest, Biome, TypeScript, sharp or planck, or when a GitHub Actions run warns about outdated action versions or a deprecated Node runtime.
---

# Abhängigkeiten aktualisieren

Aktualisiert die Abhängigkeiten und GitHub-Actions so, dass `master` lauffähig bleibt und GitHub
Pages weiter veröffentlicht. Es gibt nur wenige Pakete. Das Risiko liegt bei Major-Sprüngen und
bei Werkzeugen, deren Konfiguration ihre eigene Version enthält.

## Ablauf

1. **Branch anlegen:** `git switch master`, `git pull`, dann `git switch -c chore/deps-JJJJ-MM-TT`.
2. **Bestand aufnehmen:**
   - `npm outdated` für die Root-Pakete und `npm outdated --workspaces` für die Spiele. Beide
     laufen lassen: Die Variante mit `--include-workspace-root` lässt die Root-Pakete aus.
   - Die neuesten Action-Versionen: `gh api repos/actions/<name>/releases/latest --jq .tag_name`.
   - `.github/workflows/*.yml` für Action-Versionen. Die Warnungen des letzten Laufs zeigt
     `gh run view <id>`, etwa zu einer veralteten Node-Laufzeit einer Action.
3. **Minor und Patch zuerst**, alle zusammen: `npm update --workspaces --include-workspace-root`.
   Danach `npm run verify`. Bei Grün kommt ein Commit.
4. **Majors einzeln**, jeweils ein Paket:
   - Den Changelog oder Migrationsleitfaden lesen, bevor installiert wird.
   - Ein Paket im Root: `npm install <paket>@latest`. Ein Paket in einem Spiel:
     `npm install <paket>@latest -w games/<id>`.
   - Den Code anpassen, prüfen (siehe unten) und einen Commit pro Paket machen.
   - Ist die Migration groß, das Paket überspringen und im Bericht begründen. Nicht halb
     migrieren.
5. **Actions:** Die `uses: …@vN` in den Workflows auf die aktuelle Major-Version heben. Eigener
   Commit.
6. **Prüfen** nach jedem Schritt:
   - `npm run verify`
   - `npm run build`
   - Ein Build mit Pages-Pfad. In PowerShell: `$env:BASE_PATH='/minigames/'; npm run build`.
     In Git Bash: `MSYS_NO_PATHCONV=1 BASE_PATH=/minigames/ npm run build`. Ohne
     `MSYS_NO_PATHCONV` macht Git Bash aus dem Pfad `C:/Program Files/Git/minigames/`.
   - In `dist/index.html` müssen die Pfade mit `/minigames/` beginnen.
7. **Abschluss:** Den Bericht an den Nutzer schreiben (siehe unten). Mergen und pushen nur nach
   seiner Zustimmung. Nach dem Push den Pages-Lauf mit `gh run watch` verfolgen.

## Sonderfälle

| Paket             | Was zu beachten ist                                                                                                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@biomejs/biome`  | `biome.json` enthält die Version in `$schema`. Nach dem Update `npx biome migrate --write`, dann `npm run check:fix`. Reine Formatierungsänderungen kommen in einen eigenen Commit `chore: reformat with biome x.y`. Seit 2.6 formatiert Biome auch Markdown.                        |
| `vite` / `vitest` | Vitest bringt eine Peer-Abhängigkeit auf Vite mit. Majors gemeinsam heben, wenn npm sonst `ERESOLVE` meldet. Die eigenen Plugins in `tools/` hängen an der Plugin-API (`transformIndexHtml`, `generateBundle`, `emitFile`). Ihre Tests laufen in `verify`, der Build zeigt den Rest. |
| `typescript`      | Strikte Einstellungen in `tsconfig.json`. Neue Fehler im Typcheck beheben, keine Optionen lockern.                                                                                                                                                                                   |
| `sharp`           | Native Binärdateien. CI läuft auf Linux, lokal auf Windows. Nie `package-lock.json` oder `node_modules` löschen und neu erzeugen, sonst können die Linux-Pakete im Lockfile fehlen. Den Pages-Lauf nach dem Push prüfen.                                                             |
| `planck`          | Nur `games/murmelbahn`, nur `world.ts` importiert es. Die Tests decken nicht jedes Physikverhalten ab. Nach einem Minor- oder Major-Sprung den Nutzer bitten, ein Level der Murmelbahn zu spielen.                                                                                   |
| `@walker/core`    | Hat keine Abhängigkeiten und bekommt nie welche.                                                                                                                                                                                                                                     |

## Grenzen

- Kein neues Paket ohne Rückfrage, auch nicht als Ersatz für ein veraltetes.
- `package-lock.json` ändert sich nur durch `npm`-Befehle, nie von Hand.
- Kein `npm audit fix --force`: Es springt ungefragt über Majors.
- Schlägt `verify` fehl, wird nichts committet. Entweder den Fehler beheben oder das Paket
  zurücksetzen mit `git checkout -- package.json package-lock.json` und `npm install`.

## Commits

Conventional Commits, ein Thema pro Commit. Der Body nennt jede Änderung als `paket alt → neu`.

```
chore(deps): update minor and patch versions

planck 1.5.0 → 1.5.1
vitest 4.1.11 → 4.2.0

Co-Authored-By: …
```

Majors: `chore(deps): vite 8 → 9`. Actions: `chore(ci): actions/checkout v4 → v5`.

## Bericht an den Nutzer

1. Eine Tabelle mit allen Änderungen: Paket, alt, neu.
2. Übersprungene Majors, jeweils mit einem Satz zum Grund.
3. Ergebnis von `verify` und den beiden Builds.
4. Was der Nutzer selbst prüfen sollte, etwa die Murmelbahn nach einem Update von planck.
5. Die Frage, ob gemergt und gepusht werden soll.
