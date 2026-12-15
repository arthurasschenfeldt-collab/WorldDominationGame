# CLAUDE.md – Projektgedächtnis WorldDominationGame

## Projektziel
Taktisches 3D-Gebietseroberungsspiel (organische Karte mit 45 Gebieten, 4 antike Zivilisationen, 1 Mensch gegen 3 KIs,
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
tests.html               Regel-Tests im Browser (grün/rot), läuft auch auf dem iPad
style.css                Vollbild-Layout, Touch-Regeln, HUD, Panels, Fehler-Banner
src/main.js              verbindet Config, Zustand, Szene, Kamera, Antippen, Panels, Render-Schleife

src/game/                REINE Logik/Daten (kein Three.js, kein DOM, kein Math.random)
  config.js              zentrale Spiel-/Balancing-Werte (u. a. roundDurationSec 90, capitalWallStrength 20,
                         fortBaseStrength 10, mapSizeVariation, routeCostOwn/Foreign,
                         restingDefenseMultiplier 0.85, combatChanceMin/Max 0.05/0.95, overwhelmLossMultiplier 2,
                         humanPlayer, ai: Persönlichkeiten/Schwierigkeit/Klickzeiten) + view (u. a. view.anim)
                         (Kamera: fixedPolar, civAzimuthDeg je Zivilisation, min/maxCameraDistance; view.touch
                         Tap-Schwellen; view.capitalWall Mauer-Animation; Licht, Himmel, Besitzfarben view.colors,
                         Umgebung view.surroundings – nur Zahlen/Farben)
  rng.js                 mulberry32 + randInt
  civilizations.js       4 Zivilisationen (id, Name, feste Ecke, Hypetext)
  names.js               Gebietsnamen (Base historisch, Mitte erfunden)
  mapgen.js              generateMap(): organische, spiegelsymmetrische Gebiete (Voronoi + Verwirbelung),
                         Raster ids/distance, Nachbarn, Fläche, Anker, locate(u,v)
  state.js               Zustand (JSON), createInitialState, buildMapData, defenseOf (Mauern/Fort-Grundstärke,
                         ruhende Truppen mit Malus → effective),
                         Forts (placeFort, autoPlaceAllForts)
  orders.js              Befehle: availableTroops, validateOrder, addOrder, sequenceOrders
  combat.js              fight(): Mini-Runden A^k/(A^k+V^k), begrenzte Odds (chanceMin/Max), Mauer-Verteidiger,
                         Rückzug bei maxAttackerLosses
  rules.js               resolveRound(state, orders, seed, config) → { state, events } (Events u. a. move, battle,
                         conquer, retreat, void, eliminated, victory, production)
  round.js               Planungsphase: startPlanning, planOrder, timeLeftMs, markReady, isPlanningOver, resetPlayerOrders
  visibility.js          Nebel: visibleTroopIds(state, viewer), viewFor()
  ai.js                  KI (3 Persönlichkeiten, Schwierigkeit aus config.ai): planAiOrders, planAllAiOrders,
                         aiPersonalities – nutzt addOrder, nur seedbarer Zufall
  replay.js              applyEvent(state, event) für die Schritt-für-Schritt-Anzeige, battleResultText
  routes.js              Mehr-Felder-Routen: findRoute, routeDraft, isValidRoute, routeOrders (state.routes →
                         Befehle; 1 Feld je Runde, Kampf-Stopp in rules.js)
  devTools.js            nur Test-Hilfen (setResting, adjustTroops, randomOrders)

src/render/              Three.js-Darstellung
  layout3d.js            BOARD_SIZE 10.5 (1,5× – Gebiete groß im Vergleich zu den Figuren), TILE_TOP, uvToLocal()/localToUv()
  palette.js             CIV_COLORS (= config.view.colors), Bodenfarben, Materialfarben
  biomes.js              Landschaft je Gebiet (Base = Zivilisation, neutral → nächste Ecke)
  terrain.js             Höhenprofil (Hügel/Berge, flach um Anker/Hauptstadt/Wasser/Rand): heightAt, slopeAt, peaks
  water.js               Nil, Euphrat, Ägäis-Bucht (nur Optik), waterDepth(), riverPoint()
  mapLabels.js           Gebietsnamen: Position/Größe/Freihaltefläche inkl. Krone bei Hauptstädten (mapLabels, onLabel,
                         labelDistance; Freihaltefläche = „X“ aus beiden Diagonalen), labelAngleFor(azimuth)
  mapPainter.js          malt die Karte als 1024²-Pergament-Textur (Flecken, gedeckte Besitzfarben, Grenzband,
                         Tuschelinien, Höhenlinien/Schraffur, Uferlinien, Gebietsnamen),
                         paint(owners), setLabelAngle(rad) (Namen zur Blickrichtung drehen), setSelected(id)
                         (Leucht-Maske), idAt(u,v)
  geometryUtils.js       part()/mergeParts(): Grundformen → 1 Geometrie mit Vertex-Farben; bevelBox, lathe
  board.js               die Karte: Gelände-Mesh (200² Segmente, Textur, Auswahl über emissiveMap), endet bündig
                         (kein Rahmen, kein Schweben)
  surroundings.js        Papierbogen (warmes Goldbraun, gerissener/angebrannter Rand, durchsichtig außerhalb) mit
                         Tuscheskizzen und Kartenschmuck aus config.view.surroundings.ornaments (Windrosen + Kurslinien,
                         Galeonen, Anker, Maßstab), Tuschelinie + Schatten am Kartenrand; darunter endloses
                         Wolkenmeer (2 ziehende Schichten) + Dunst in Wolkenfarbe
  decorations.js         Deko je Gebiet auf Geländehöhe (Baumgruppen, Weiler, Gehöfte, Felsen, Bergwald), Boote;
                         gibt { group, recolor(owners, colors) } zurück
  cities.js              Hauptstädte: 3 Häuserringe (abgestufte Höhen) innerhalb der Mauer, Hauptstraßen, Hafen
  capitalWalls.js        animierte Hauptstadt-Mauer: Mauerring + Türme + genau 20 Wächter in Besitzfarbe (InstancedMesh);
                         sync(state) (Aufbau bei Besitz, Einsturz bei Eroberung), onAttack(id) (Beben), update(t)
  props.js               feine Kleinmodelle (bevelBox/lathe) + grauer Wehrturm (FORT_TOP) + PropLayer
                         (merkt sich das Gebiet je Gebäude, recolor() tönt in Besitzfarbe)
  monuments.js           4 Wahrzeichen (verkleinert) am Hauptstadt-Anker + Flaggen, capitalTop
  helmets.js             realistische Helme (Galea, Nemes, korinthisch, Spangenhelm) + neutraler Marker,
                         helmetMaterial (metallisch), guardGeometry(owner) = gerüsteter Turmwächter
  markers.js             sync(state, visibleIds): Helme (nur >0 und sichtbar), Plaketten in Besitzfarbe mit Goldrand
                         (Aufpoppen), Forts + Wächter mit geteilter Plakette „10 | +X“, Mond-Medaillon für Ruhe;
                         im Nebel KEINE Anzeige (kein „?“)
  orderArrows.js         geschwungene Befehlspfeile: set([{from,to,troops,color,civ?,ghost?}]); mit civ steht der Helm
                         in der Pfeilmitte, die Zahl darüber; ghost = blasser Routen-Rest
  battleFx.js            Animationen: march, battle (Kopfnüsse + „−4 / −2“), flash (Eroberung), toast, clear
  scene.js               Renderer, Licht, Umgebungsspiegelung (RoomEnvironment), baut alles zusammen
  cameraLimits.js        zoomLimits/clampZoom als reine Rechnung (ohne Three.js, getestet)
  camera.js              eigener Kamera-Regler (keine MapControls, Werte aus config.view.camera): FESTE Neigung und
                         FESTE Blickrichtung je Zivilisation (setCivilization), KEINE Drehung/Kippung; 1 Finger
                         schiebt (Griffpunkt bleibt unter dem Finger), 2 Finger zoomen (Pinch), Neu-Verankerung bei
                         1↔2 Fingern, harte Zoom-/Pan-Grenzen im update(); resetView(), getDistance(), getLimits()

src/ui/                  DOM-Oberfläche
  errorBanner.js         Fehler-Banner (klassisches Skript, kein Modul)
  tapPicker.js           Tap-Erkennung (≤12 px, ≤550 ms, 1 Finger) + Raycast → Gebiets-id (über painter.idAt),
                         Rückfall auf die Kartenebene, wenn der Strahl nichts trifft
  tileInfo.js            Info-Karte zum gewählten Gebiet (nebel-bewusst), Linien-Icons je Zeile
  matchFlow.js           Ablauf der Partie: Forts setzen → Planung (Timer, Befehle) → Ausführung (Ereignisse
                         animiert) → Ende/Zuschauen; tap(id), tick(t), newGame(), watch()
  roundBar.js            Rundenleiste oben: Phase, Hinweis, Uhr m:ss (formatClock), „Fertig“, „Zurücksetzen“, „Zeitraffer“, „Pause“
  helmetDrag.js          Helm ziehen (Capture-Phase am Canvas, stoppt Kamera/Antippen für diesen Finger), Marke + Hinweis
  troopPicker.js         Popup „Alle X bewegen?“ (Ja / Anpassen → Regler, Bestätigen), × bricht ab
  endScreen.js           Sieg/Niederlage mit „Weiter zuschauen“ / „Neues Spiel“
  devPanel.js            🧪 Vorschau-Panel (Ansicht wechseln, Planung sofort beenden, Schlaf, Truppen, Neues Spiel)

tests/                   harness.js (Mini-Test-Runner), helpers.js, map.test.js, rules.test.js, ai.test.js,
                         routes.test.js, ui.test.js (Timer, Zoom, Regler), architecture.test.js
docs/GAME_DESIGN.md      Spielregeln, Annahmen (A1–A56), Darstellung, Roadmap
vendor/                  später: Three.js lokal für die Offline-PWA
```

## Technische Konventionen
- **Zustand → Anzeige:** Der Zustand wird nie direkt verändert. Funktionen geben einen neuen Zustand zurück. main.js ruft dann `painter.paint(owners)` (nur bei Besitzwechsel) und `markers.sync(state, visibleTroopIds(state, viewer))` auf.
- **Gebiets-id** = Index in `state.territories` und `state.map.territories`. Dieselbe id gilt in mapgen, Textur und Raycast.
- **Statische Kartendaten** (`state.map`) ändern sich nie. Die Grafik ruft zusätzlich `generateMap(CONFIG)` auf, um die Formen zu bekommen; das Ergebnis ist deterministisch.
- **Ecken fest:** Rom NW (u<0,v<0), Ägypten NO, Griechenland SW, Babylon SO.
- **Karte spiegelsymmetrisch:** Saatpunkte nur für ein Viertel in `mapgen.js`. Änderungen dort wirken für alle fair.
- **Sprites** (Plaketten, Mond-Medaillon) liegen auf Ebene 1 und werden beim Raycast ignoriert.
- **Lesbarkeit zuerst:** Neue Deko immer über `put()` in decorations.js platzieren (prüft `isFree`: Namen, Grenzen, Anker, Hauptstädte, Wasser). Namensflächen kommen aus `mapLabels.js`.
- **Darstellungs-Werte** (Kamera, Licht, Himmel) stehen in `CONFIG.view` – dort anpassen, nicht im Render-Code.
- **Höhen:** Alles, was auf der Karte steht, nutzt `TILE_TOP + terrain.heightAt(u, v)`. Gelände ist rein optisch.
- **Kampfstärke:** Im Kampf zählt `defenseOf().effective` (ruhende mit Malus), Verluste treffen die echten `troops`.
- **Fort-Regel:** `troops` sind immer bewegliche Truppen. Die feste Grundstärke kommt nur über `defenseOf()` (Hauptstadt 20 = `capitalWallStrength`, Fort 10 = `fortBaseStrength`) in den Kampf und steht nie in `troops`.
- **Performance:** Wiederkehrendes als InstancedMesh, Modelle mit `mergeParts` verschmelzen, Pixelratio ≤ 2, nur 1 schattenwerfendes Licht. Karten-Textur nur bei Besitzwechsel neu malen (~1 Mio. Pixel).
- **Besitzwechsel:** main.js ruft `painter.paint(owners)` und `decorations.recolor(owners, CIV_COLORS)` gemeinsam auf.
- **Feste Perspektive:** Es gibt keine Drehung und kein Kippen. `main.applyPerspective(civ)` setzt Kamera
  (`rig.setCivilization`), Namenswinkel (`painter.setLabelAngle`) und Kartusche (`surroundings.setTextAngle`) gemeinsam.
  Neue Blickrichtungen nur über `view.camera.civAzimuthDeg` (immer diagonal: ±45°/±135°, sonst passen die
  Namens-Freihalteflächen nicht).
- **Hauptstadt-Mauer:** main.js ruft `capitalWalls.sync(state)` in `setState` und `capitalWalls.onAttack(id)` für
  Kampf-Events mit `walls > 0`.
- **HUD-Stil:** Pergament-Karten (`--parchment`, Messingrand `--brass`, Serifenschrift `--serif`) und runde Holz-Knöpfe (`--wood`) mit SVG-Linien-Icons – keine Emojis in Bedienelementen.
- **Umgebung:** Alles in surroundings.js liegt außerhalb der Karte und nie höher als die Kartenoberfläche (TILE_TOP). Neuen Kartenschmuck als Eintrag in `view.surroundings.ornaments` anlegen (type: rose/ship/anchor/scale/cartouche). Nichts darf über den Kartenrand ragen; an der Kante gibt es keinen Rahmen und keinen hellen Saum, nur Tuschelinie + Schatten (`ctx.shadowBlur`).
- **Partie-Ablauf:** Nur `matchFlow.js` entscheidet über Phasen. Er ruft Regeln (`planOrder`, `resolveRound`,
  `planAllAiOrders`) und zeigt Ereignisse über `applyEvent` + `fx`/`arrows`. Am Ende jeder Ausführung wird immer
  der echte Endzustand aus `resolveRound` übernommen.
- **Befehle des Menschen:** Helm ziehen (`helmetDrag` → `flow.dragStartAt/hoverAt/dropAt`) → Popup (`troopPicker`)
  → `flow.confirmOrder` → `routeDraft` + `planOrder` (1. Schritt + `route`). Laufende Routen (`state.routes`) setzt
  `startRound` über `routeOrders` automatisch. Geplante Abzüge zeigt main.js nur in der Anzeige (`setPlanned`).
- **Pause:** main.js führt eine Spielzeit `gameT`, die während der Pause steht (Uhr, Animationen, Ausführung);
  die Kamera nutzt die echte Zeit. `matchFlow` sperrt in der Pause alle Befehle.
- **Größen:** Brett 10,5 Einheiten; Figuren haben feste Größen. Kamera-/Umgebungswerte beziehen sich darauf.
- `window.__game` (getState/select/getSelected/getViewer/idAt/getAzimuth/getCamera/getPolar/getDistance/getLimits/setState/wallAttack/flow/tap/fx/picker/screenOf) ist nur für Browser-Tests gedacht.
- **Gesten testen:** Playwright + CDP `Input.dispatchTouchEvent` mit mehreren Touch-Punkten. Die Kameraposition je Schritt über `__game.getCamera()` aufzeichnen und auf Sprünge prüfen.

## Testen ohne Computer
- Nach dem Push 1–2 Minuten warten, dann die Pages-URL im Safari/Chrome öffnen (ggf. neu laden).
- Regel-Tests: `…/WorldDominationGame/tests.html` öffnen, oben steht grün „Alle … Tests bestanden“ oder rot die Fehler.
- Lokal im Container:
  - Logik-Tests laufen auch in Node: die Test-Dateien per `import()` laden und `runAll({isBrowser:false})` aufrufen.
  - Browser: Playwright, dabei jsdelivr-Requests auf das npm-Paket `three@0.170.0` umleiten (der CDN-Host ist in der Sandbox gesperrt). Screenshots für iPad quer und iPhone hoch, dazu Tap-Test per `page.touchscreen.tap`.

## Status
- **Meilenstein 1 abgeschlossen:** Doku, schwebendes Diorama-Brett, Touch-Kamera, Fehler-Banner.
- **Meilenstein 2 abgeschlossen:** Monumente mit Flaggen, 5 Helm-Typen, Schlafsymbol, Antippen, Info-Karte, 🧪 Vorschau-Panel.
- **Meilenstein 3 abgeschlossen:**
  - Organische, spiegelsymmetrische Karte (45 Gebiete, 7er-Bases, neutrale Mitte) mit dunklen Grenzen und Besitzfarben.
  - Nebel mit „?“, kein Helm bei 0 Truppen, Zahlen poppen bei Änderung auf.
  - Forts als Bastion mit Schütze und statischer Besatzung.
  - Komplette reine Spiellogik: Start, Forts, Befehle, Ruhe-Regel, Kampf, Konflikte, Ausscheiden, Sieg, Planungsphase, Sicht.
  - `tests.html` mit 47 Tests.
- **Upgrade nach M3 abgeschlossen:**
  - Feinere Miniatur-Modelle und Helme (Drehformen, Fasen).
  - Hauptstädte als kleine Städte mit Mauern.
  - Gelände mit Hügeln und Bergen (Fels, Schnee, Bergwald).
  - Mehr Details in neutralen Gebieten.
  - Wolken-Horizont.
  - Graue Wehrtürme mit „15+X“.
  - Fort-Regel präzisiert: Grundstärke 15 statisch, alles darüber beweglich.
  - `tests.html` mit 51 Tests.
- **2. Upgrade (historischer Brettspiel-Look) abgeschlossen:**
  - Flaches Brett mit Holzrahmen, dichter Wolkenkranz.
  - Pergament-Karte mit Höhenlinien, Schraffur, Uferlinien und Namen.
  - Realistische Helme nach Referenzbildern, gerüstete Wächter in Besitzfarbe.
  - Gebäude in Besitzfarbe getönt, detailliertere Hauptstädte.
  - Freie 360°-Drehung mit Twist-Geste und Kompass-Knopf.
  - Regeln unverändert, 51 Tests.
- **3. Upgrade (visueller Feinschliff & Touch-Kamera) abgeschlossen:**
  - Hellblauer Himmel.
  - Flacher Rahmen, Brett tiefer im Bild.
  - Matte Materialien, Tageslicht.
  - Stimmige Größen.
  - Neue Details (Büsche, Ufer, Brücken) mit strikter Lesbarkeits-Regel.
  - Weiche Kamera (Damping, Twist-Nachlauf, Zoom-Glättung, sprungfreie Fingerwechsel).
  - Darstellungswerte in `config.view`.
  - 51 Tests.
- **4. Upgrade (Klarheit & Bedienung) abgeschlossen:**
  - Kräftige Besitzfarben.
  - Feste schräge Neigung, 360° mit 2 Fingern.
  - Wolken mit geprüftem Abstand (0 Verstöße).
  - Kein „?“ mehr.
  - Edle Plaketten (`15 | +X`, Mond-Medaillon).
  - HUD im Pergament-/Holz-Stil mit SVG-Icons.
  - 51 Tests.
- **5. Upgrade (unerkundetes Land & Vor/Zurück) abgeschlossen:**
  - Rahmen entfernt, die Karte endet bündig.
  - Rundherum unerkundetes Land (Pergament, Waben, Skizzen, Windrose, Kartusche, Nebelsaum, Dunst).
  - 2-Finger-Vor/Zurück.
  - Robuster Tap (Ebenen-Rückfall).
  - Krone an Hauptstädten, Icons in der Info-Karte.
  - Wolken-Modul entfernt.
  - 51 Tests.
- **6. Upgrade (dunkelbraunes Umfeld & Kartenschmuck) abgeschlossen:**
  - Umfeld in Dunkelbraun/Sepia.
  - Historischer Kartenschmuck: Windrosen mit Kurslinien, Segelschiffe, Anker, Maßstab.
  - Rand wirklich bündig (Saum, Innenschatten und überstehender Schattenstreifen entfernt).
  - Steuerung geprüft.
  - 51 Tests.
- **7. Upgrade (feste Perspektive, Zoom-Grenzen, Hauptstadt-Mauer 20) abgeschlossen:**
  - Keine Drehung/Kippung mehr, Kompass- und Dreh-Knopf entfernt.
  - Feste Blickrichtung je Zivilisation, Namen lesbar mitgedreht.
  - 1 Finger schieben, 2 Finger zoomen mit min/maxCameraDistance, Tap-Schwelle in config.
  - Hauptstadt-Befestigung 20 Soldaten (Logik, Config, Tests) + animierte 3D-Mauer mit 20 Wächtern.
  - `tests.html` mit 53 Tests.
- **Regel-Integration (DeepSeek-Entwurf, geprüft) abgeschlossen:**
  - Zzz-Malus (ruhende Verteidiger 85 %), begrenzte Zufalls-Odds (5–95 %), Übermacht-Niederlage mit max. 2× Verlust
    und Rückzug (Ereignis `retreat`).
  - Aus dem Entwurf NICHT übernommen: alte Kamera-Werte und `capitalDefenseBonus` (hätten das 7. Upgrade
    zurückgedreht), Feld `wallBreached` (überflüssig, siehe A44).
  - `tests.html` mit 58 Tests.

- **Meilenstein 4 (spielbare Partie gegen 3 KIs) abgeschlossen:**
  - Fort-Platzierung per Tippen, Planung mit 30-s-Countdown, Befehlskarte, Pfeile, Fertig/Zurücksetzen.
  - KI aus DeepSeek-Entwurf geprüft und korrigiert (Fort-Truppen, Feldnamen, doppelte Verplanung, addOrder,
    Hinterland, gebündelte Angriffe), 3 Persönlichkeiten, Schwierigkeit in config.ai.
  - Ausführphase animiert (Marsch, Kopfnüsse, „−4 / −2“, Farbring, Rückzug, Fall), Zeitraffer, Nebel-bewusst.
  - Sieg/Niederlage, „Weiter zuschauen“. `tests.html` mit 69 Tests.

- **Steuerungs-Upgrade nach M4 abgeschlossen:** Timer 1:30 (Uhr m:ss), „Terra incognita“ entfernt, Truppen-Regler
  in der Mitte + Drag & Drop + ×, Routen über mehrere Felder (1 Feld je Runde, Kampf-Stopp), Forts 10, Zoom-Grenze
  (13 / Hochformat 20), kompakter Außenbereich, stärker variierende Gebietsgrößen. `tests.html` mit 81 Tests.

- **2. Upgrade nach M4 abgeschlossen:** Helm ziehen + „Alle bewegen? Ja / Anpassen“, Helm in der Pfeilmitte, Rest am
  Start, Pause-Knopf, Papierkarte mit Rissrand auf endlosem Wolkenmeer, Brett 1,5× größer. `tests.html` mit 82 Tests.

## Nächste Session: Meilenstein 5 – Zufallsereignisse
Siehe `docs/GAME_DESIGN.md` Kapitel 10 (`src/game/events.js`, höchstens 1 Ereignis pro Runde nach der Ausführung).
