# CLAUDE.md – Projektgedächtnis WorldDominationGame

## Projektziel
Taktisches 3D-Gebietseroberungsspiel (7×7-Raster, 4 antike Zivilisationen, 1 Mensch gegen 3 KIs,
später Multiplayer) als Browser-Spiel/PWA für **iPad & Handy**.
Live: https://arthurasschenfeldt-collab.github.io/WorldDominationGame/ (GitHub Pages, Branch `main`, Root).
Vollständige Regeln: `docs/GAME_DESIGN.md`.

## Zusammenarbeit
- Der Nutzer ist **Anfänger**, kann nicht programmieren und arbeitet nur auf iPad/Handy (kein Terminal, keine Konsole).
- **Immer auf Deutsch** antworten. Kurz erklären: was gebaut wurde, welche Annahmen getroffen wurden und wie man es auf iPad/Handy testet.
- Funktionierende Schritte direkt auf **`main`** committen (Commit-Nachrichten auf Deutsch). Pages aktualisiert sich dann automatisch.
- Pro Session **nur den beauftragten Meilenstein** umsetzen, danach stoppen.
- Kein Over-Engineering, kleine Dateien, deutsche Kommentare, keine kostenpflichtigen Dienste.

## Architektur-Invarianten (verbindlich)
1. **Kein Build-Schritt:** reines HTML/CSS/JS (ES-Module). Kein npm, Vite oder Webpack im Projekt.
2. **Three.js 0.170.0 (MIT)** per Import-Map in `index.html` von `cdn.jsdelivr.net`. Code importiert nur `three` bzw. `three/addons/...`. Für die Offline-PWA später nach `/vendor` verlegen (siehe `vendor/README.md`).
3. **Nur relative Pfade** (`./src/...`, `./style.css`), denn die Seite läuft unter `/WorldDominationGame/`.
4. **Touch-First & Mobile Safari:** `touch-action: none` auf dem Canvas, kein Scrollen, kein Rubber-Banding, kein Seiten-Zoom, Touch-Ziele ≥ 44×44 px. Querformat bevorzugt, Hochformat nutzbar. Safe-Area beachten.
5. **Logik und Grafik strikt trennen:**
   - `src/game/` importiert **niemals** Three.js oder DOM-APIs.
   - Der Spielzustand ist reines, serialisierbares JSON.
   - Mensch und KI nutzen dieselbe `Orders`-Schnittstelle mit fortlaufender `orderSeq` (nach Zeitpunkt des Befehls).
   - Zufall nur über einen seedbaren PRNG (`mulberry32`), **nie `Math.random()` in `src/game/`**.
6. **Alle Balancing- und Spielwerte** stehen in `src/game/config.js`.
7. **Fehler sichtbar machen:** `src/ui/errorBanner.js` (klassisches Skript, vor den Modulen geladen) zeigt JS-, Modul- und Ladefehler als Banner. Dazu gibt es einen Start-Wächter: `main.js` setzt am Ende `window.__gameStarted = true`. Neue Fehler mit `window.showGameError(text)` melden.

## Ordnerstruktur
```
index.html            Einstieg, Import-Map, HUD-Overlay
style.css             Vollbild-Layout, Touch-Regeln, HUD, Fehler-Banner
src/main.js           verbindet Config, Szene, Kamera, HUD, Render-Schleife
src/game/config.js    zentrale Spielparameter (reine Daten)
src/render/scene.js   Renderer, Licht, Szene
src/render/board.js   schwebendes Diorama-Brett (Kacheln als InstancedMesh, id = y*gridSize+x)
src/render/camera.js  MapControls mit harten Grenzen (Zoom, Neigung, Drehung, Verschieben)
src/ui/errorBanner.js Fehler-Banner (kein Modul)
docs/GAME_DESIGN.md   Spielregeln, Annahmen, Roadmap
vendor/               später: Three.js lokal für die Offline-PWA
```
Geplant: `src/game/` (state, rules, combat, rng, ai, events), `src/render/` (monuments, helmets), `src/ui/` (hud, menu), `tests.html`.

## Testen ohne Computer
- Nach dem Push 1–2 Minuten warten, dann die Pages-URL im Safari/Chrome öffnen (ggf. neu laden).
- Lokal im Container: Playwright mit umgeleitetem jsdelivr-Request auf das npm-Paket `three@0.170.0`, weil der CDN-Host in der Sandbox gesperrt sein kann.

## Status
**Meilenstein 1 abgeschlossen:** Doku, Ordnerstruktur, schwebendes Diorama-Brett mit warmem Abendlicht, Kontaktschatten und 7×7-Kacheln, Touch-Kamera mit Grenzen, Reset-Button, Fehler-Banner.

## Nächste Session: Meilenstein 2
Karte und Optik der Zivilisationen, noch **ohne** Spiellogik:
1. Startgebiete 2×2 in den Ecken farblich/thematisch gestalten (Rom NW, Ägypten NO, Griechenland SW, Babylon SO). Restliche Felder neutral.
2. Je ein Hauptstadt-Monument aus einfachen Three.js-Grundformen (Rom-Monument, Pyramiden + Nil-Boot, Akropolis, Hängende Gärten) in `src/render/monuments.js`.
3. 3D-Helme pro Zivilisation (`src/render/helmets.js`) als Truppen-Marker auf den Feldern, mit Platzhalter-Zahl.
4. Schlafsymbol 💤 über einem Helm (an-/abschaltbar). Fort-Modell als Platzhalter.
5. Kachel-Antippen hervorheben (Raycast auf das InstancedMesh, `instanceId` = Gebiets-id).
Dabei die Performance auf älteren iPads im Blick behalten (InstancedMesh, wenige Lichter, Pixelratio ≤ 2).
