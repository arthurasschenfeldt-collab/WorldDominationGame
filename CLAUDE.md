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
index.html               Einstieg, Import-Map, HUD-Container (#hud)
style.css                Vollbild-Layout, Touch-Regeln, HUD, Panels, Fehler-Banner
src/main.js              verbindet Config, Zustand, Szene, Kamera, Antippen, Panels, Render-Schleife

src/game/                REINE Logik/Daten (kein Three.js, kein DOM, kein Math.random)
  config.js              zentrale Spielparameter
  rng.js                 mulberry32 + randInt
  civilizations.js       4 Zivilisationen (id, Name, feste Ecke, Hypetext)
  map.js                 Kartenaufbau: Startregionen, Hauptstädte, tileName (A1–G7), neighbors
  demoState.js           Vorschau-Zustand für M2 (setResting/toggleResting/adjustTroops) – wird ab M3 durch state.js ersetzt

src/render/              Three.js-Darstellung
  layout3d.js            Maße (TILE, TILE_TOP), tileCenter(), cellAt()
  palette.js             Erkennungsfarben je Zivilisation, Bodenfarben, Materialfarben
  geometryUtils.js       part()/mergeParts(): Grundformen → 1 Geometrie mit Vertex-Farben
  board.js               Brett + Sockel, Felder als InstancedMesh (instanceId = Feld-id), setHighlight()
  decorations.js         Bodenfarbe je Feld + Landschafts-Deko (Feldmitte bleibt frei!)
  props.js               Kleinmodelle (Häuser, Bäume, Boote, Fort) + PropLayer (InstancedMesh je Typ)
  monuments.js           4 Hauptstadt-Monumente + wehende Flaggen, capitalTop (Helmhöhe)
  helmets.js             5 Helm-/Marker-Geometrien
  markers.js             zeigt Zustand an: Helme, Zahlen-Schilder, Zzz, Forts – nur über sync(state)
  selection.js           pulsierender Auswahlrahmen
  scene.js               Renderer, Licht, baut alles zusammen
  camera.js              MapControls mit harten Grenzen; Kamera sieht Ebene 1 (Sprites)

src/ui/                  DOM-Oberfläche
  errorBanner.js         Fehler-Banner (klassisches Skript, kein Modul)
  tapPicker.js           Tap-Erkennung (≤12 px, ≤450 ms, 1 Finger) + Raycast → Feld-id
  tileInfo.js            Info-Karte zum gewählten Feld
  devPanel.js            🧪 Vorschau-Panel (Testschalter, nur Callbacks)

docs/GAME_DESIGN.md      Spielregeln, Annahmen (A1–A18), Darstellung, Roadmap
vendor/                  später: Three.js lokal für die Offline-PWA
```

## Technische Konventionen
- **Zustand → Anzeige:** Der Zustand wird nie direkt verändert. Funktionen geben einen neuen Zustand zurück, danach ruft main.js `markers.sync(state)` auf.
- **Feld-id** = `y * gridSize + x`, gilt überall gleich (Logik, InstancedMesh, Raycast).
- **Ecken fest:** Rom NW (A1), Ägypten NO (G1), Griechenland SW (A7), Babylon SO (G7).
- **Sprites** (Zahlen, Zzz) liegen auf Ebene 1 und werden beim Raycast ignoriert. Raycast-Treffer werden über die x/z-Position dem Feld zugeordnet.
- **Performance:** Wiederkehrendes als InstancedMesh, Modelle mit `mergeParts` zu einer Geometrie verschmelzen, Pixelratio ≤ 2, nur 1 schattenwerfendes Licht.
- `window.__game` (getState/select/getSelected) ist nur für Browser-Tests gedacht.

## Testen ohne Computer
- Nach dem Push 1–2 Minuten warten, dann die Pages-URL im Safari/Chrome öffnen (ggf. neu laden).
- Lokal im Container: Playwright, dabei jsdelivr-Requests auf das npm-Paket `three@0.170.0` umleiten (der CDN-Host ist in der Sandbox gesperrt). Screenshots für iPad quer und iPhone hoch, dazu Tap-Test per `page.touchscreen.tap`.

## Status
- **Meilenstein 1 abgeschlossen:** Doku, schwebendes Diorama-Brett, Touch-Kamera, Fehler-Banner.
- **Meilenstein 2 abgeschlossen:**
  - 7×7-Karte mit Regionen-Landschaft.
  - 4 Monumente mit Flaggen.
  - 5 Helm-Typen mit Zahlen-Schildern.
  - Schlafsymbol (Zzz, kippender Helm).
  - Fort-Modell.
  - Antippen mit Hervorhebung und Info-Karte.
  - 🧪 Vorschau-Panel.

## Nächste Session: Meilenstein 3 – Reine Spiellogik + `tests.html`
Ausschließlich in `src/game/` (kein Three.js, kein DOM):
1. `state.js`: echter Startzustand aus `config.js` mit Startwerten aus A6/A7 und einer Fort-Platzierungsphase (A1). Er ersetzt `demoState.js`, das Format der Tiles bleibt gleich.
2. `orders.js`: Befehle `{orderSeq, playerId, from, to, troops, placedAtMs}`, Prüfung (Nachbar, verfügbare Truppen, Ruhe-Regel), Rundenplanung.
3. `combat.js`: Mini-Runden-Kampf `A^k/(A^k+V^k)`, Mauer-Verteidiger von Fort und Hauptstadt (A3), nur seedbarer PRNG.
4. `rules.js`: `resolveRound(state, orders, seed) → { state, events }` mit Ausführung nach `orderSeq` und Konfliktregeln (Kapitel 6), Produktion, Ausscheiden und Gebietsübergabe (Kapitel 8).
5. `tests.html` + `tests/*.js`: kleine eigene Test-Runner-Seite im Browser (grün/rot), die auch auf dem iPad läuft.
