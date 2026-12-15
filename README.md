# WorldDominationGame

Ein taktisches 3D-Gebietseroberungsspiel für **iPad und Handy** direkt im Browser.
Vier antike Zivilisationen (Rom, Ägypten, Griechenland, Babylon) kämpfen auf einem
schwebenden Diorama-Brett mit 7×7 Gebieten um die Hauptstädte der anderen.

**Jetzt spielen:** https://arthurasschenfeldt-collab.github.io/WorldDominationGame/

## Stand
Meilenstein 4: spielbare Partie gegen 3 KIs (aggressiv, vorsichtig, Opportunist) mit animierten Kämpfen.
Organische Gebietskarte (45 Gebiete) im Stil einer historischen Landkarte,
vier Zivilisationen mit je 7 Start-Gebieten, kräftige Besitzfarben, verborgene Truppenzahlen auf fernen Gebieten (Nebel),
Forts als graue Wehrtürme mit Schützen („15+X“) und die komplette Spiellogik.
Historischer Brettspiel-Look: Pergament-Karte mit Höhenlinien und Gebietsnamen, umgeben von „unerkundetem Land“
im Stil alter Strategiekarten, realistische Helme und gerüstete Turmwächter, feste Perspektive je Zivilisation und Hauptstädte mit animierter Mauer (20 Soldaten).
Über den Regler-Knopf oben rechts lassen sich Testrunden ausführen.

**Regel-Tests:** https://arthurasschenfeldt-collab.github.io/WorldDominationGame/tests.html
Spielregeln und Roadmap: [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

## Bedienung
- **Spielen:** Zuerst 2 eigene Gebiete antippen (Forts). Dann in jeder Runde (1:30): einen eigenen Helm mit dem
  Finger aufs Ziel ziehen (auch weiter weg: die Truppen laufen dann 1 Feld pro Runde). Es erscheint „Alle bewegen?“
  → „Ja“ oder „Anpassen“ (Regler). × bricht ab. Mit „Fertig“ startet die Runde sofort, „Pause“ hält alles an.
- **1 Finger:** Karte verschieben
- **2 Finger:** zoomen (mit festen Grenzen)
- **Tippen:** Gebiet auswählen (Info-Karte unten links)
- **Fadenkreuz unten rechts:** Ansicht zentrieren
- Die Karte dreht und kippt nicht: Jede Zivilisation blickt aus ihrer eigenen Ecke über die Karte.
- **Regler-Knopf oben rechts:** Vorschau-Panel (Ansicht wechseln, Testrunde, Schlafsymbol, Truppen)

## Technik
Reines HTML, CSS und JavaScript ohne Build-Schritt. 3D mit [Three.js](https://threejs.org/)
(MIT-Lizenz, Version 0.170.0). Details für Entwickler: [`CLAUDE.md`](CLAUDE.md).
Lizenzen und Danksagungen: [`CREDITS.md`](CREDITS.md).
