# WorldDominationGame

Ein taktisches 3D-Gebietseroberungsspiel für **iPad und Handy** direkt im Browser.
Vier antike Zivilisationen (Rom, Ägypten, Griechenland, Babylon) kämpfen auf einem
schwebenden Diorama-Brett mit 7×7 Gebieten um die Hauptstädte der anderen.

**Jetzt spielen:** https://arthurasschenfeldt-collab.github.io/WorldDominationGame/

## Stand
Meilenstein 2 – Karte & Zivilisationen: 7×7-Karte mit den vier Zivilisationen in festen Ecken,
Hauptstadt-Monumenten mit Flaggen, 3D-Helmen, Truppen-Schildern und Schlafsymbol.
Felder lassen sich antippen. Über 🧪 oben rechts öffnet sich ein Vorschau-Panel zum Testen.
Spielregeln und Roadmap: [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

## Bedienung
- **1 Finger:** Brett verschieben
- **2 Finger:** zoomen und (begrenzt) drehen
- **Tippen:** Feld auswählen (Info-Karte unten links)
- **⟲ unten rechts:** Ansicht zurücksetzen
- **🧪 oben rechts:** Vorschau-Panel (Schlafsymbol, Truppen testen)

## Technik
Reines HTML, CSS und JavaScript ohne Build-Schritt. 3D mit [Three.js](https://threejs.org/)
(MIT-Lizenz, Version 0.170.0). Details für Entwickler: [`CLAUDE.md`](CLAUDE.md).
Lizenzen und Danksagungen: [`CREDITS.md`](CREDITS.md).
