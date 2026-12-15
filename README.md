# WorldDominationGame

Ein taktisches 3D-Gebietseroberungsspiel für **iPad und Handy** direkt im Browser.
Vier antike Zivilisationen (Rom, Ägypten, Griechenland, Babylon) kämpfen auf einem
schwebenden Diorama-Brett mit 7×7 Gebieten um die Hauptstädte der anderen.

**Jetzt spielen:** https://arthurasschenfeldt-collab.github.io/WorldDominationGame/

## Stand
Meilenstein 3: organische Gebietskarte (45 Gebiete) im Stil einer historischen Landkarte,
vier Zivilisationen mit je 7 Start-Gebieten, kräftige Besitzfarben, verborgene Truppenzahlen auf fernen Gebieten (Nebel),
Forts als graue Wehrtürme mit Schützen („15+X“) und die komplette Spiellogik.
Historischer Brettspiel-Look: Pergament-Karte mit Höhenlinien und Gebietsnamen, umgeben von „unerkundetem Land“
im Stil alter Strategiekarten, realistische Helme und gerüstete Turmwächter, freie 360°-Drehung mit Kompass.
Über den Regler-Knopf oben rechts lassen sich Testrunden ausführen.

**Regel-Tests:** https://arthurasschenfeldt-collab.github.io/WorldDominationGame/tests.html
Spielregeln und Roadmap: [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

## Bedienung
- **1 Finger:** Brett verschieben
- **2 Finger:** zoomen, frei um 360° drehen (auch wie ein Drehregler) und gemeinsam hoch/runter schieben = nach vorne/hinten fahren
- **🧭 unten rechts:** sanft nach Norden ausrichten
- **Tippen:** Gebiet auswählen (Info-Karte unten links)
- **⟲ unten rechts:** Ansicht zurücksetzen
- **Regler-Knopf oben rechts:** Vorschau-Panel (Ansicht wechseln, Testrunde, Schlafsymbol, Truppen)

## Technik
Reines HTML, CSS und JavaScript ohne Build-Schritt. 3D mit [Three.js](https://threejs.org/)
(MIT-Lizenz, Version 0.170.0). Details für Entwickler: [`CLAUDE.md`](CLAUDE.md).
Lizenzen und Danksagungen: [`CREDITS.md`](CREDITS.md).
