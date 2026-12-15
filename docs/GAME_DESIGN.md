# Game Design – WorldDominationGame

> Verbindliche Spielspezifikation. Programmiert wird schrittweise nach der Roadmap (Kapitel 12).
> Zahlenwerte stehen zentral in `src/game/config.js`. Bei Abweichungen gilt `config.js`.

---

## 1. Grundprinzip

- Taktisches 3D-Gebietseroberungsspiel („Capture the Flag“) für iPad und Handy im Browser.
- Spielfeld: schwebendes Diorama-Brett mit **45 organisch geformten Gebieten** unterschiedlicher Größe. Die Grenzen sind dunkel wie auf einer historischen Landkarte.
- 4 Zivilisationen (1 Mensch + 3 KIs, später Multiplayer) starten in den 4 festen Ecken mit je **7 Gebieten**. Die Mitte ist neutral.
- **Fairness durch Spiegel-Symmetrie:** Die Karte ist an beiden Achsen gespiegelt. Alle Zivilisationen haben exakt gleiche Gebiete, Startwerte und Nachbarschaften.
- Gebiete produzieren je nach Größe unterschiedlich viele Truppen (Kapitel 5). Verteidigungsboni gibt es nur durch **Hauptstadt** und **Forts**.
- Ziel: Die Hauptstädte der Gegner erobern. Wer als Letzter übrig bleibt, gewinnt.

### Karte & Koordinaten (seit M3)

- Erzeugt von `src/game/mapgen.js` aus festen Saatpunkten (`mapSeed`): gewichtete Voronoi-Zellen mit leichter Sinus-Verwirbelung → organische Grenzen.
- Normierte Koordinaten `u` (West → Ost) und `v` (Nord → Süd), beide von −1 bis +1.
- Jedes Gebiet hat eine `id` (0 … 44), einen Namen, eine Fläche, eine Produktion, einen **Anker** (Platz für Helm/Fort/Monument) und eine **Nachbarliste**.
- **Nachbarn** sind Gebiete mit einer gemeinsamen Grenze, bloße Eck-Berührungen zählen nicht. Ein Zug geht immer genau zu einem Nachbarn.

---

## 2. Startmenü (Meilenstein 6)

- Auswahl: **Zufall („Random“)** oder eine bestimmte Zivilisation, jeweils mit kurzem Hypetext.
- Platzhalter-Buttons: **Modus** (KI vs. Multiplayer) und **Rundenlänge** (Standard 1:30 = 90 s).
- Start-Button → Fort-Platzierung → erste Runde.

---

## 3. Die 4 Zivilisationen

| # | Zivilisation | Ecke (fest) | Optik / Monument | 3D-Symbol |
|---|---|---|---|---|
| 1 | **Römisches Imperium** | Nordwest | Terrakotta, warmer Stein, römische Monument-Architektur, Zypressen/Pinien, gepflasterte Plätze | römischer Helm |
| 2 | **Ägypten** | Nordost | Wüstensand, Dünen, Oasen, Palmen, **Pyramiden**, **Boote im Nil** | Pharaonenhelm |
| 3 | **Griechenland** | Südwest | **Akropolis** auf Terrassen/Anhöhe, weißer/cremefarbener Stein, blaue Akzente, Kuppeln, Oliven/Zypressen | griechischer Helm |
| 4 | **Babylon** | Südost | **Hängende Gärten** (gestufte Terrassen/Türme mit Grün), Lehmziegel mit Blau/Gold, Fluss- und Ackerflächen | babylonischer Helm |

**Hypetexte:**

1. **Rom:** „Marschiere über gepflasterte Straßen, sichere deine Grenzen und baue aus deiner Festung ein unaufhaltsames Reich.“
2. **Ägypten:** „Zwischen goldenen Dünen, Palmen und Hafenwasser wartet dein Reich auf den richtigen Moment zum Sturm.“
3. **Griechenland:** „Weiße Säulen, blaue Akzente und kluge Züge – überliste deine Gegner, bevor sie reagieren können.“
4. **Babylon:** „Von hohen Türmen blickst du auf das Schlachtfeld und schlägst genau dort zu, wo niemand damit rechnet.“

Die Zivilisationen unterscheiden sich **nur optisch**. Spielerisch sind alle gleich stark.

---

## 4. Spielaufbau

- Jede Zivilisation startet mit einer **Base aus 7 Gebieten** in ihrer Ecke. Die **Hauptstadt** ist das Eckgebiet.
- **Gleiche Start-Truppen für alle:** `startTroopsTotal` = 30. Davon stehen 8 in der Hauptstadt, der Rest wird gleichmäßig auf die 6 übrigen Base-Gebiete verteilt (4/4/4/4/3/3).
- Die **neutrale Mitte** (17 Gebiete) hat überwiegend `0` Truppen, vereinzelt 1–2 (`neutralWeakChance`, `neutralWeakMax`). Die Verteilung ist ebenfalls gespiegelt.
- **Fort-Platzierung (Phase `setup`):** Jeder Spieler baut **2 Forts** auf eigenen Base-Gebieten außer der Hauptstadt. Jedes Fort hat eine feste **Grundstärke von 10** (`fortBaseStrength`). Die Truppenzahl des Gebiets ändert sich durch den Bau nicht. Erst danach beginnt die Planungsphase.
  - In M3 setzen alle Spieler ihre Forts automatisch an die Front (Gebiete mit den meisten Nachbarn außerhalb der Base). Die Auswahl per Tippen folgt in M4.

---

## 5. Truppen & Bewegung

- `0` Truppen auf einem Gebiet sind erlaubt. Ein solches Gebiet ohne Hauptstadt wird **ohne Kampf** eingenommen.
- Ein Zug geht immer **genau 1 Schritt** in ein direkt benachbartes Gebiet.
- **Forts:** Die feste Grundstärke 10 zieht nie. **Alle Truppen auf einem Fort-Gebiet darüber hinaus** (Start, Produktion, Nachschub) können ganz normal verschoben werden oder angreifen. Anzeige am Fort: `15` (nur Grundstärke) bzw. `15+X` (X = bewegliche Truppen).
- **Verschieben auf ein eigenes Nachbarfeld:**
  - Die Truppenanzahl wird per Auswahlbutton gewählt. Man darf auch alle Truppen abziehen, sodass das Startfeld bei `0` steht.
  - Im Zielfeld werden die Truppen addiert.
- **Angriff auf ein fremdes oder neutrales Nachbarfeld:**
  - Dafür braucht es mindestens 1 Truppe (`minAttackTroops`).
  - Vor dem Auslösen wird die **gegnerische Truppenstärke** angezeigt (inkl. Fort- bzw. Hauptstadt-Bonus).
- **Bestätigung:** Jeder Befehl wird mit einem **Haken (✓)** bestätigt. Danach ist er **nicht mehr einzeln abbrechbar**.
- **Truppenproduktion** (am Ende jeder Runde, je eigenem Gebiet):
  - Hauptstadt: `capitalProduction` = +2.
  - Große Gebiete (Fläche ≥ 1,2 × Median): `productionLarge` = +2.
  - Alle anderen Gebiete: `productionBase` = +1.
  - Neutrale Gebiete produzieren nichts.

### Ruhe-Regel

- Truppen, die in dieser Runde von A nach B bewegt wurden, **ruhen** für den Rest der Runde auf B.
  - Sie dürfen nicht weiterziehen und **verteidigen mit kleinem Malus** (Zzz): Ruhende Truppen zählen im Kampf nur mit `restingDefenseMultiplier` = 85 % (kaufmännisch gerundet, z. B. 20 ruhende → 17). Verluste treffen trotzdem die echten Truppen.
  - Darstellung: ein **Schlafsymbol (💤) über dem 3D-Helm** von B.
- Truppen, die schon vorher auf B standen, dürfen weiterziehen.
- In der Planung heißt das: Verfügbar auf einem Feld sind *Truppen zu Rundenbeginn minus die bereits verplanten Abzüge*. Ankommende Truppen zählen in dieser Runde nie als verfügbar.

---

## 6. Rundenablauf

1. **Planungsphase (1:30 = 90 s, `roundDurationSec`)**
   - Mensch und 3 KIs planen **gleichzeitig**.
   - Jeder bestätigte Befehl erhält eine fortlaufende **Befehlsnummer `orderSeq`**, sortiert nach dem Zeitpunkt, an dem er gesetzt wurde.
   - Mit dem Button **„Fertig“** kann der Mensch die Planung früher beenden. Die Phase endet, wenn alle fertig sind oder die Zeit abläuft.
2. **Ausführ-/Abklingphase**
   - Alle Befehle werden streng nach `orderSeq` nacheinander **animiert** ausgeführt.
   - Danach folgen Zufallsereignisse und Produktion, dann beginnt die nächste Runde.

### Befehls-Schnittstelle („Orders“), multiplayerfähig

```js
// Beispiel eines Befehls (reines JSON)
{ orderSeq: 17, playerId: 'rome', from: 23, to: 31, troops: 5, placedAtMs: 8420 }
```

- Mensch, KI und später Netzwerk-Spieler erzeugen **dieselben** Befehle über dieselbe Funktion.
- Die Spiellogik ist eine reine Funktion: `(zustand, befehle, seed) → neuer zustand + ereignisliste`.
  Die Grafik spielt die Ereignisliste nur als Animation ab.

### Konflikte

- **Gegenseitiger Angriff (A greift B an, B greift A an):** Wer zuerst bestätigt hat (kleinere `orderSeq`), greift zuerst an. Sein Kampf läuft komplett durch. Danach greift die Gegenseite mit den Truppen an, die ihr dann noch verfügbar sind.
- **Zwei Angriffe auf dasselbe neutrale Feld mit 0 Truppen:** Der Schnellere besetzt es zuerst und verteidigt es sofort gegen den Zweiten.
- **Befehl nicht mehr ausführbar:** Gehört das Herkunftsfeld bei der Ausführung nicht mehr dem Spieler, verfällt der Befehl. Hat es weniger Truppen als geplant, werden nur die vorhandenen Truppen bewegt. Bei 0 vorhandenen Truppen verfällt der Befehl (Annahme).

---

## 7. Kampf

- Ein Kampf läuft in **Mini-Runden**. In jeder Mini-Runde verliert genau eine Seite 1 Truppe:
  - Der Verteidiger verliert mit der Wahrscheinlichkeit `p = A^k / (A^k + V^k)`.
  - Der Angreifer verliert mit der Wahrscheinlichkeit `1 − p`.
  - Dabei ist `A` die aktuelle Angreiferzahl, `V` die aktuelle Verteidigerstärke und `k = combatExponent ≈ 1.3`.
- **Begrenzte Zufalls-Odds:** `p` wird auf `combatChanceMin` … `combatChanceMax` (5 % … 95 %) begrenzt. Kein Kampf ist völlig sicher oder völlig hoffnungslos.
- Der Kampf endet, wenn eine Seite bei 0 ist.
- **Übermacht-Niederlage:** Greift jemand mit Übermacht an (mehr Truppen als die Verteidigungsstärke aus Mauer + Truppen) und hat trotzdem Pech, verliert er höchstens `overwhelmLossMultiplier` = 2 × diese Verteidigungsstärke. Dann bricht er ab, die übrigen Angreifer ziehen sich ins Herkunftsgebiet zurück und ruhen dort für den Rest der Runde.
- **Sieg des Angreifers:** Die überlebenden Angreifer ziehen ein, das Feld wechselt den Besitzer, und die Truppen ruhen (Ruhe-Regel).
- Der Zufall kommt ausschließlich aus dem seedbaren PRNG (`mulberry32`). So ist jede Partie reproduzierbar und multiplayerfähig.
- **Animation:** eine kurze, witzige Kampfszene (z. B. Helme „hauen sich auf den Kopf“) und danach eine Ergebnisanzeige (z. B. „−4 / −2“).

### Hauptstadt & Forts

- **Fort (präzisiert im Upgrade nach M3):** feste **Grundstärke 10** (`fortBaseStrength`, geändert von 15). Sie wirkt wie Mauer-Verteidiger: Im Kampf fällt sie zuerst, danach kämpfen die beweglichen Truppen des Gebiets. Nach jedem Kampf erholt sie sich vollständig. Sie zieht nie. Ein Fort mit 0 beweglichen Truppen muss also trotzdem gegen 15 erobert werden.
- Wer ein Fort erobert, übernimmt es samt Grundstärke. Seine überlebenden Angreifer sind normale, bewegliche Truppen.
- **Hauptstadt:** *(geändert im 7. Upgrade)* feste **Stadtmauer mit 20 Soldaten** (`capitalWallStrength` = 20) in Form von **„Mauer-Verteidigern“**. Sie fallen im Kampf zuerst, danach kämpfen die echten Truppen. Vor jedem neuen Kampf erholen sie sich vollständig. Eine Hauptstadt mit 0 Truppen muss deshalb trotzdem erobert werden.

---

## 8. Sieg & Niederlage

- **Fällt die Hauptstadt**, scheidet der Spieler **sofort** aus.
  - Gebiete, die **an seine Hauptstadt oder seine Forts angrenzen** (und die Fort-Felder selbst), gehen an den Eroberer.
  - Alle übrigen Gebiete werden **neutral** und behalten ihre bisherige Truppenzahl.
- Wer als Letzter übrig bleibt, gewinnt. Scheidet der Mensch aus, endet die Partie mit „Niederlage“ und der Option „Weiter zuschauen“ (Annahme).

---

## 9. Offene Fragen / Getroffene Annahmen

| # | Thema | Getroffene Annahme | Offen / später klären |
|---|---|---|---|
| A1 | **Fort-Platzierung** | Phase `setup` vor Runde 1. Forts nur auf eigene Gebiete, nicht auf die Hauptstadt, höchstens 1 pro Gebiet. KI und (in M3) alle Spieler setzen automatisch an die Front. | Sollen Forts auch später (z. B. per Ereignis) gebaut werden können? |
| A2 | **Fort bei Eroberung** | Das Fort bleibt stehen und gehört danach dem Eroberer, inklusive der Grundstärke 10. Die überlebenden Angreifer sind bewegliche Truppen. | Alternativ: Das Fort wird bei Eroberung zerstört. |
| A3 | **Fort-Stärke 10** | *(geändert: 15 → 10)* Die 10 sind eine **feste Grundstärke** wie die Mauer-Verteidiger der Hauptstadt (20): Sie fällt im Kampf zuerst, erholt sich danach und zieht nie. Alle Truppen darüber hinaus sind beweglich. | Soll die Grundstärke später durch Ereignisse schwanken können? |
| A4 | **Runde zurücksetzen** | Vor „Fertig“ darf der Spieler **alle** Befehle dieser Runde auf einmal zurücksetzen (Button „Runde zurücksetzen“). Einzelne Befehle bleiben unwiderruflich. Die `orderSeq` neuer Befehle richtet sich nach ihrem neuen Zeitpunkt. | Soll das in Multiplayer erlaubt bleiben? |
| A5 | **Zeitpunkte der KI-Befehle** | Die KIs berechnen ihre Befehle sofort, bekommen aber **simulierte Klickzeitpunkte** über die Planungszeit verteilt (per PRNG, je nach Persönlichkeit: Aggressiv eher früh, Vorsichtig eher spät). Sonst wäre die KI immer „schneller“. | – |
| A6 | **Truppenproduktion** | *(geändert in M3)* Am **Ende** jeder Runde: Hauptstadt +2, große Gebiete +2, sonst +1. Forts produzieren wie ihr Gebiet; diese Truppen sind beweglich („+X“). | Werte nach Testspielen anpassen. |
| A7 | **Startwerte** | *(geändert in M3)* 30 Truppen je Spieler (Hauptstadt 8, Rest 4/4/4/4/3/3). Neutral meist 0, ca. 30 % der Gebiete mit 1–2 Truppen (gespiegelt). | – |
| A8 | **Ecken-Zuordnung** | **Fest:** Rom NW, Ägypten NO, Griechenland SW, Babylon SO. „Zufall“ wählt die Zivilisation, die Ecke ergibt sich daraus. | Soll die Kamera beim Start auf die eigene Ecke blicken? (Karte bleibt immer gleich.) |
| A9 | **Mehrere Befehle vom selben Feld** | Erlaubt, solange verfügbare Truppen übrig sind (z. B. 3 nach Norden und 2 nach Osten). | – |
| A10 | **Zufallsereignisse** | Höchstens 1 Ereignis pro Runde mit Chance `eventChancePerRound` (25 %), angewendet nach der Ausführphase. | – |
| A11 | **Spielende ohne Sieger** | Sicherheitsgrenze `maxRounds`. Danach gewinnt, wer die meisten Gebiete hat. | – |
| A12 | **Neutrale Felder** | Neutrale Truppen greifen nie an und wachsen nicht. | – |
| A13 | **Gebietsnamen** | *(geändert in M3)* Base-Gebiete tragen historische Namen (z. B. Roma, Latium …; Memphis, Gizeh …; Athen, Attika …; Babylon, Ur …), die Mitte erfundene Namen (z. B. „Nebelhügel“). | – |
| A14 | **Landschaft ist rein optisch** | Startgebiete zeigen die Landschaft ihrer Zivilisation. Neutrale Felder sind schlicht und nehmen zur nächsten Ecke hin deren Stil an. Kein Feld bekommt dadurch einen Bonus. | Soll sich die Optik eines Feldes nach einer Eroberung ändern? Bisher zeigen nur Helm, Zahlen-Schild und Farbe den Besitzer. |
| A15 | **Hauptstadt-Gebiet** | Das Monument steht am Anker des Hauptstadt-Gebiets (Eckgebiet). | – |
| A16 | **Vorschau-Zustand** | *(ersetzt in M3)* Die Startseite zeigt den echten Startzustand mit automatisch gesetzten Forts. Zusätzlich ruht als Demo je Zivilisation ein Base-Gebiet. | – |
| A17 | **Anzeige der Ruhe-Regel** | Ruht mindestens 1 Truppe, erscheint „Zzz“ über dem Helm und der Helm kippt schläfrig zur Seite. Die Info-Karte nennt die Zahl der ruhenden Truppen. | – |
| A18 | **Antippen** | Ein kurzer Tap wählt ein Gebiet: Es leuchtet pulsierend auf, und die Info-Karte erscheint. Ein erneuter Tap auf dasselbe Gebiet oder ein Tap daneben hebt die Auswahl auf. Ziehen und 2-Finger-Gesten wählen nichts aus. | Ab M4 öffnet der Tap das Befehlsmenü (Ziehen/Angreifen). |
| A19 | **Sichtbarkeit (Nebel)** | *(geändert im 4. Upgrade)* Besitzer sind immer sichtbar (kräftige Besitzfarbe). Truppenzahlen sieht man nur auf eigenen und direkt angrenzenden Gebieten. Überall sonst wird **gar nichts** angezeigt: kein Helm, keine Zahl, kein „?“. Forts und Wächter sind immer sichtbar, ihre Plakette nur, wenn man die Zahl sehen darf. Ruhende Truppen (Mond-Medaillon) sieht man nur, wo man die Zahl sieht. | – |
| A20 | **0 Truppen** | Ein sichtbares Gebiet mit 0 Truppen zeigt weder Helm noch Zahl, nur seine Besitzfarbe. | – |
| A21 | **Ruhende Truppen bei Ausführung** | Werden mehr Truppen befohlen als bewegbar sind (z. B. weil Ankömmlinge ruhen), zieht nur der bewegbare Teil. Bei 0 verfällt der Befehl. | – |
| A22 | **Wasser** | Nil, Euphrat und die Ägäis-Bucht sind nur Optik. Sie blockieren keine Züge. | Später echte Flüsse/Küsten mit Effekt? |
| A24 | **Gelände (Hügel/Berge)** | Rein optisch, ohne Spieleffekt. Das Relief wird je Symmetrie-Klasse gewählt (gespiegelte Gebiete sehen gleich aus). Um Helme, Forts, Hauptstädte, Wasser und den Kartenrand bleibt es flach. | Sollen Berge später Verteidigungsboni geben? |
| A25 | **Hauptstädte als Städte** | Das Wahrzeichen steht etwas kleiner im Zentrum, darum Häuserringe, Stadtmauer mit Türmen und 20 Wächtern (siehe A40) und landestypische Extras (Ägypten zusätzlich Hafenstege am Nil). Rein optisch. | – |
| A26 | **Umgebung** | *(ersetzt im 5. Upgrade)* Statt Wolken-Horizont liegt rund um die Karte „unerkundetes Land“ (siehe A35). | – |
| A27 | **Feste Zivilisations-Perspektive** | *(geändert im 7. Upgrade)* Es gibt **keine Drehung und kein Kippen** mehr (weder Touch noch Maus). Jede Zivilisation hat eine eigene feste Blickrichtung (`view.camera.civAzimuthDeg`): Die eigene Ecke mit der Hauptstadt liegt vorne, der Blick geht schräg über die Karte zu den Gegnern. Die Neigung ist fest (`fixedPolar`). Die Perspektive gilt die ganze Partie. Die Gebietsnamen und die Kartusche werden passend gedreht, damit sie lesbar sind. Der Knopf unten rechts zentriert die Startansicht. | Sollen Spieler später zwischen zwei Blickwinkeln wählen dürfen? |
| A28 | **Besitzfarbe an Miniaturen** | Gebäude, Stadtmauern und Hafenstege werden in der Besitzfarbe ihres Gebiets getönt und ändern sich bei Eroberung mit. Bäume, Felsen und Gelände bleiben natürlich. | – |
| A29 | **Wächter auf Forts** | Statt eines Schützen steht ein gerüsteter Wächter mit Speer, Schild und Helm im Stil des Besitzers auf dem Turm. Neutral trägt er graue Eisenrüstung. Rein optisch, die Fort-Regel (15 + X) bleibt unverändert. | – |
| A30 | **Gebietsnamen auf der Karte** | Namen stehen in Kursivschrift unter dem Anker jedes Gebiets, Hauptstädte fett in Großbuchstaben. | – |
| A31 | **Lesbarkeits-Regel für Details** | Deko (Bäume, Büsche, Felsen, Weiler, Ufer-Schilf, Brücken) steht nur auf freien Flächen. Sie hält Abstand zu Gebietsnamen, Grenzen (≥ 2 Rasterzellen), Ankern mit Helm, Fort und Zahlen, Hauptstädten und Wasser. Unter Namen bleibt das Gelände flach. Stadthäuser meiden den Stadtnamen. | – |
| A32 | **Kamera-Gefühl** | *(geändert im 7. Upgrade)* 1 Finger schiebt die Karte (der gegriffene Punkt bleibt unter dem Finger, kurzes Nachgleiten `panInertia`). 2 Finger zoomen (Pinch, geglättet `zoomSmoothing`), der Punkt zwischen den Fingern bleibt dabei liegen. Beim Wechsel 1 ↔ 2 Finger werden Griffpunkt und Fingerabstand neu gesetzt → kein Springen. Zoom hart begrenzt auf `minCameraDistance` … `maxCameraDistance` (zusätzlich höchstens `maxZoomOut` × „ganzes Brett passt“). Der Blickpunkt bleibt über der Karte (+ `panMargin`). | Feintuning nach Tests auf echten Geräten |
| A33 | **Wolken-Abstand** | *(entfällt im 5. Upgrade)* Die schwebenden Wolken wurden durch das unerkundete Land ersetzt. Dessen Nebelschwaden liegen nie höher als die Kartenoberfläche und sind über der Karte ausgeblendet. | – |
| A34 | **Besitzfarben** | Kräftige, eindeutige Farben in `view.colors`: Rom Kaiserrot, Ägypten Safrangelb, Griechenland Königsblau, Babylon Smaragdgrün. Gebietsflächen bestehen zu 78 % aus der Besitzfarbe, neutrale Gebiete sind helles Pergament mit grauer Kante. | – |
| A35 | **Unerkundetes Land** | *(überarbeitet im 6. Upgrade)* Die Karte endet bündig ohne Rahmen. Rundherum liegt auf gleicher Höhe eine große Fläche im Stil historischer Seekarten. Grundton warmes Dunkelbraun/Sepia mit feinem Wabenraster und zarten Skizzen (Berge, Wälder, Hügel, Wellen). Kartenschmuck: Windrosen mit Goldspitzen, Kurslinien, Segelschiffe, Anker, Maßstab, Kartusche „Terra incognita“. Am Kartenrand nur eine scharfe Tuschelinie und ein weicher, formtreuer Schatten. Ferndunst und dezente Nebelschwaden. Farben, Dichte und Positionen in `view.surroundings`. Rein optisch. | Soll das unerkundete Land später echte Karte werden (größere Welt)? |
| A36 | **Vor/Zurück** | *(entfällt im 7. Upgrade)* Vor/Zurück geht jetzt einfach mit 1 Finger (Schieben). | – |
| A37 | **Kartensymbole** | Hauptstadtnamen tragen eine kleine goldene Krone. Die Info-Karte zeigt je Zeile ein feines Linien-Symbol (Schild, Helm, Mond, Ähre, Krone, Turm, Pfeil, Fahne, Verbindungen). Alle Symbole liegen auf freien Flächen (Namensfläche inkl. Krone wird freigehalten). | – |
| A38 | **Tippen vs. Schieben** | Ein Tippen ist 1 Finger, höchstens `view.touch.tapMovePx` (12 px) Bewegung und höchstens `tapMaxMs` (550 ms). Alles andere ist Schieben/Zoomen und wählt nichts aus. | – |
| A39 | **Hauptstadt-Mauer 20** | Die feste Befestigung der Hauptstadt sind **20 Mauer-Soldaten** (`capitalWallStrength`). Sie fallen im Kampf zuerst und erholen sich nach jedem Kampf vollständig (wie bisher, nur 20 statt 25). | – |
| A40 | **Mauer in 3D** | Um jede Hauptstadt steht ein Mauerring mit Türmen und genau **20 Wächtern** in Besitzfarbe (`view.capitalWall`). Animationen: Aufbau beim Spielstart, Beben bei einem Angriff, Einsturz bei Eroberung (Wächter verschwinden). Die Mauer steht nur im Hauptstadt-Gebiet, nie auf Namen, Wasser oder außerhalb der Karte; sie ist niedrig, damit Plaketten frei bleiben. Wird die Stadt zurückerobert, baut sich die Mauer neu auf (rein optisch, die Kampfregel bleibt A39). | – |
| A41 | **Zzz-Malus** | Ruhende Verteidiger kämpfen mit 85 % (`restingDefenseMultiplier`, gerundet: 1–2 Ruhende haben praktisch keinen Malus, 20 Ruhende zählen als 17). Mauer und Fort-Grundstärke ruhen nie. | Malus später stärker/schwächer? |
| A42 | **Begrenzte Odds** | Die Verlustchance je Mini-Runde liegt immer zwischen 5 % und 95 % (`combatChanceMin/Max`). Die Formel `A^k/(A^k+V^k)` bleibt, nur die Extreme werden gekappt. | – |
| A43 | **Übermacht-Rückzug** | „Übermacht“ = gesendete Truppen > Verteidigungsstärke (Mauer + effektive Truppen). Der Verlust ist auf 2 × diese Stärke gedeckelt, nicht nur auf 2 × die Truppen, damit ein Angriff auf eine leere Hauptstadt (nur Mauer) nicht verlustfrei wird. Rückkehrer ruhen. Ereignis `retreat`. | – |
| A44 | **Durchbrochene Hauptstadtmauer** | Kein eigenes Feld `wallBreached` nötig: Eine eroberte Hauptstadt hat automatisch keine Mauer mehr, weil ihr Gründer sofort ausscheidet und die Mauer nur dem Gründer gilt (`defenseOf`). | – |
| A45 | **Mensch spielt Rom** | Bis zum Startmenü (M6) spielt der Mensch immer Rom (`humanPlayer`). Die KIs setzen ihre Forts sofort, der Mensch tippt seine 2 Forts. | – |
| A46 | **KI-Befehle sofort** | Die KIs planen zu Rundenbeginn auf einmal und gelten als „fertig“. Ihre Klickzeiten sind simuliert, die Reihenfolge entscheidet allein `orderSeq` nach Zeitpunkt. Sobald der Mensch „Fertig“ drückt (oder 30 s ablaufen), beginnt die Ausführung. | – |
| A47 | **Ausführung im Nebel** | Animiert werden nur Ereignisse, deren Start oder Ziel der Spieler sehen darf. Alles andere wird sofort angewendet, ohne etwas zu verraten. Zeitraffer-Knopf: alle Animationen × 0,3. | – |
| A48 | **Niederlage & Zuschauen** | Fällt die eigene Hauptstadt, erscheint „Niederlage“ mit „Weiter zuschauen“ (alle Truppen sichtbar, Runden laufen mit kurzer Pause automatisch) und „Neues Spiel“. Gewinnt eine Zivilisation, erscheint „Sieg!“ bzw. „Niederlage“ mit „Neues Spiel“. | – |
| A49 | **Helm ziehen & „Alle bewegen?“** | *(überarbeitet)* Befehle gibt man, indem man den **eigenen Helm** (Finger höchstens `view.touch.helmetGrabPx` = 46 px daneben) auf das Ziel zieht. Finger woanders = Karte schieben. Beim Loslassen erscheint „Alle X Truppen bewegen?“ mit **Ja** (alle verfügbaren) oder **Anpassen** (Regler 1 … verfügbar, „Bestätigen“). × bricht ab. Antippen zeigt nur die Info-Karte. Geplante Befehle: Pfeil mit dem **Helm in der Pfeilmitte** und der Zahl darüber; am Startgebiet zeigt die Plakette nur noch die verbleibenden Truppen (reine Anzeige). | – |
| A50 | **Routen (Mehr-Felder-Ziele)** | Ein entferntes Ziel ergibt eine Route (günstigster Weg: eigenes Feld kostet `routeCostOwn` 1, fremdes `routeCostForeign` 3). Truppen marschieren **je Runde genau 1 Feld**. Der Rest wird im Zustand gemerkt (`state.routes`) und zu Beginn der nächsten Planung automatisch wieder als Befehl gesetzt (mit den dann noch verfügbaren Truppen). „Zurücksetzen“ bricht laufende Routen ab. Der Rest des Weges erscheint als blasser Pfeil. | – |
| A51 | **Kampf-Stopp** | Gibt es unterwegs einen Kampf, endet die Route dort **immer** – auch nach einem Sieg. Ein kampflos besetztes leeres Feld unterbricht die Route nicht. | – |
| A52 | **Kompakte Ansicht** | Rauszoomen begrenzt (`maxCameraDistance` 19,5, Hochformat 30 – Brett seit A56 1,5× größer, höchstens „Brett passt gerade“). Start näher an der Karte (`startZoom` 0,78), brauner Außenbereich kleiner (seit A55 Papierbogen `surroundings.size` 17 auf Wolken). Die Karte selbst wird dadurch größer dargestellt, alle Proportionen bleiben gleich. | – |
| A53 | **Gebietsgrößen** | Die Gewichte der Saatpunkte werden mit `mapSizeVariation` (1,8) verstärkt: Große Gebiete werden größer, kleine kleiner (Verhältnis größtes : kleinstes ca. 5 statt 4). Reihenfolge, Spiegelsymmetrie und die Produktionsregel (groß = Fläche ≥ 1,2 × Median) bleiben unverändert. | – |
| A54 | **Pause** | Knopf „Pause“ in der Rundenleiste (Planung und Ausführung). Die Spielzeit steht: Uhr, Animationen und Ausführung halten an, Befehle, „Fertig“ und „Zurücksetzen“ sind gesperrt. Ansehen, Zoomen und Schieben der Karte bleiben möglich. „Weiter“ setzt genau dort fort. | – |
| A55 | **Wolkenmeer & Papierkarte** | Die Karte liegt auf einem kleinen, gealterten Papierbogen (warmes Gold → Orangebraun, Flecken, Tuscheskizzen, Windrosen, Schiffe, Anker, Maßstab; kein Wabenmuster) mit gerissenem, angebranntem Rand. Darunter liegt ein endloses, sanft ziehendes Wolkenmeer in zwei Schichten, das am Horizont in den Himmel übergeht. Werte in `view.surroundings`. | – |
| A56 | **Größere Karte** | Das Spielbrett ist 1,5× so groß (`BOARD_SIZE` 10,5), Helme, Forts und Gebäude behalten ihre Größe → Gebiete wirken deutlich größer als die Figuren. Kamera-Werte und Deko-Dichte (`view.decorDensity` 2) sind angepasst. | – |
| A23 | **Kartenform** | Feste Karte (gleicher `mapSeed`), spiegelsymmetrisch für Fairness. Größere Base-Gebiete in den Ecken, neutrale Mitte mit großem Zentrum („Rabenkamm“). | Soll es später mehrere Karten zur Auswahl geben? |

---

## 9a. Darstellung auf dem Brett (seit Meilenstein 2, überarbeitet in M3)

- **Karte:** Gebiete sind in Besitzfarbe eingefärbt und tragen entlang der Grenze ein kräftiges Farbband. Die Grenzlinien sind dunkel, neutrale Gebiete hell pergament-grau. Feine Papier-Körnung, Flüsse und Bucht.
- **Pro Gebiet (am Anker):**
  - Sichtbare Truppen > 0: schwebender 3D-Helm der Besitzer-Zivilisation (neutral = graue Spielfigur), darüber ein Zahlen-Schild. Die Zahl poppt bei jeder Änderung kurz auf.
  - 0 Truppen: nichts.
  - Im Nebel: waberndes „?“ in einer Nebelwolke, ohne Helm.
- **Erkennungsfarben:** Rom Rot, Ägypten Gold, Griechenland Blau, Babylon Grün, neutral Grau.
- **Helme:**
  - Rom: Bronzehelm mit rotem Querkamm.
  - Ägypten: blaue Pharaonenkrone mit Gold und Kobra.
  - Griechenland: korinthischer Helm mit Augenschlitz und blauem Längskamm.
  - Babylon: goldener Spitzhelm mit Lapis-Bändern und grünem Busch.
- **Monumente (Hauptstadt):**
  - Rom: Amphitheater-Rundbau mit Bögen.
  - Ägypten: Pyramiden mit Goldspitze und Obelisk.
  - Griechenland: Akropolis-Tempel auf Terrassen.
  - Babylon: Hängende Gärten.
  - Jedes Monument trägt eine wehende Flagge in der Erkennungsfarbe.
- **Fort:** grauer, fein gemauerter Wehrturm auf einer achteckigen Bastion mit Zinnen, Gesimsbändern und Schießscharten. Oben steht ein **Schütze** in Besitzfarbe, darüber `15` oder `15+X` (im Nebel „?“). Auf einem Fort gibt es **keinen Helm**.
- **Um den Anker bleibt Platz frei** von Deko, damit Fort, Helm und Monument immer gut sichtbar sind.

### Helm ziehen, Pause, Wolkenmeer & größere Karte (2. Upgrade nach M4)

- Befehle durch Ziehen des eigenen Helms, danach „Alle bewegen? Ja / Anpassen“ (A49).
- Helm steht in der Mitte des Befehlspfeils, am Start nur noch der Rest.
- Pause-Knopf: Uhr und Animationen stehen, keine Befehle (A54).
- Papierkarte mit gerissenem Rand auf einem endlosen Wolkenmeer (A55).
- Spielbrett 1,5× größer im Verhältnis zu den Figuren (A56).

### Steuerung, Regler-Drag-&-Drop, Routen & Karte (Upgrade nach M4)

- Runden-Timer 1:30 als klare Uhr mit Fortschrittsbalken, letzte 10 s rot pulsierend.
- Kartusche „Terra incognita“ entfernt.
- Truppen-Regler in der Mitte → Drag & Drop aufs Ziel, × bricht ab (A49).
- Routen über mehrere Felder, 1 Feld je Runde, Kampf-Stopp (A50, A51).
- Forts 10 statt 15, Hauptstadt-Mauer bleibt 20.
- Kompaktere Ansicht mit Zoom-Grenze und stärker variierende Gebietsgrößen (A52, A53).

### Spielbare Partie (Meilenstein 4)

- **Start:** KIs setzen ihre Forts, du tippst 2 eigene Gebiete (nicht die Hauptstadt).
- **Planung (1:30):** Rundenleiste oben mit Uhr „m:ss“, „Fertig“ und „Zurücksetzen“. Tippe dein Gebiet → Regler in der Mitte → Truppen aufs Ziel ziehen (siehe A49). Geplante Befehle als Pfeile mit Zahl in deiner Farbe.
- **Ausführung:** Ereignisse nacheinander: Helm marschiert, zwei Helme hauen sich auf den Kopf, Ergebnis „−4 / −2“ steigt auf, Eroberung mit Farbring und Umfärben der Karte, Rückzug, „… fällt!“. Zeitraffer-Knopf.
- **Ende:** „Sieg!“ / „Niederlage“ mit „Weiter zuschauen“ und „Neues Spiel“.

### Feste Perspektive & Hauptstadt-Mauer (7. Upgrade nach M3)

- **Keine Drehung, kein Kippen:** Kompass- und Dreh-Knöpfe sind entfernt. Jede Zivilisation blickt aus ihrer eigenen Ecke über die Karte (A27).
- **Steuerung:** 1 Finger schiebt, 2 Finger zoomen mit festen Grenzen, kurzes Tippen wählt aus (A32, A38).
- **Lesbare Namen:** Gebietsnamen und Kartusche drehen sich zur Blickrichtung der Zivilisation.
- **Hauptstadt-Mauer:** 20 Soldaten in Regel, Config und 3D, mit Aufbau-, Beben- und Einsturz-Animation (A39, A40).

### Dunkelbraunes Umfeld & historischer Kartenschmuck (6. Upgrade nach M3)

- **Umfeld:** gleiche Grundstruktur (Wabenraster, Skizzen, Dunst), aber in warmem Dunkelbraun/Sepia (`view.surroundings.paper`, `haze`). Weniger, zartere Skizzen (`sketchCount`), damit es ruhig bleibt.
- **Kartenschmuck** (Liste `view.surroundings.ornaments`):
  - große Windrose mit Goldspitzen, Gradstrichen und Kurslinien wie auf Portolankarten;
  - kleine Windrose im Nordosten;
  - vier Segelschiffe mit hellen Segeln, Wimpel und Bugwellen;
  - drei Anker mit Tau;
  - Maßstab „Meilen“ (die Kartusche „Terra incognita“ ist seit dem Steuerungs-Upgrade entfernt).
  - Alles liegt außerhalb der Karte. Skizzen halten Abstand zum Schmuck.
- **Bündiger Rand:** Der helle Nebelsaum am Kartenrand ist entfernt, ebenso der breite dunkle Innenrand der Karte und ein über die Ecken hinausragender Schattenstreifen. Übrig bleiben eine scharfe Tuschelinie genau auf der Kante und ein weicher Schatten, der der Kartenform folgt (`edgeShadow`). Die Umgebung liegt nur 1,5 mm unter der Kartenoberfläche.
- **Steuerung unverändert geprüft:**
  - feste Neigung, 360° drehen, 2 Finger hoch/runter = vor/zurück;
  - Grenze 0,15 über dem Kartenrand;
  - Antippen überall zuverlässig.

### Unerkundetes Land & Vor/Zurück (5. Upgrade nach M3)

- **Kein Kasten mehr:** Holzrahmen, Bodenplatte und das Schweben sind entfernt. Die Karte endet bündig, eine feine Tuschelinie umrahmt sie.
- **Umgebung:** unerkundetes Land im Stil alter Strategiekarten (A35). Es nimmt den ganzen Bereich rund um die Karte ein und verblasst in der Ferne im warmen Dunst.
- **Kamera:** feste schräge Neigung, 360° drehen, mit 2 Fingern hoch/runter nach vorne/hinten fahren (A36).
- **Antippen:** Rückfall auf die Kartenebene, falls ein Strahl exakt auf einer Dreieckskante des Geländes landet. Damit greift jeder Tipp.
- **Symbole:** Krone an Hauptstädten, Linien-Icons in der Info-Karte (A37).

### Klarheit & Bedienung (4. Upgrade nach M3)

- **Farben:** kräftige, eindeutige Besitzfarben ohne verwaschene Zwischentöne (A34).
- **Kamera:** feste schräge Neigung; 1 Finger verschiebt, 2 Finger drehen um 360° und zoomen (A27).
- **Wolken:** nur außerhalb des Rahmens und unterhalb der Spielfläche, mit geprüftem Sicherheitsabstand (A33).
- **Kein „?“ mehr:** Im Nebel steht einfach nichts, die Gebietsfarbe zeigt den Besitzer (A19).
- **Plaketten:** Truppenzahl auf einer Plakette in Besitzfarbe mit Goldrand und cremefarbener Serifen-Ziffer. Forts zeigen eine geteilte Plakette `10 | +X` mit grauem Steinfeld für die feste Grundstärke. Ruhende Truppen tragen ein Pergament-Medaillon mit Mondsichel und „z z“.
- **Bedienelemente:**
  - Titel und Panels als Pergamentkarten mit Messingrand und Serifenschrift.
  - Runde Knöpfe aus dunklem Holz mit Messingring.
  - Linien-Icons statt Emojis: Regler (Testpanel), Kompass, Rückstellpfeil.

### Visueller Feinschliff (3. Upgrade nach M3)

- **Himmel:** klarer, hellblauer Tageshimmel mit hellem Horizont (Farben in `config.js` → `view.sky`), weiße Tageswolken mit leicht bläulichen Schattenseiten.
- **Brett:** Der Holzrahmen ist nur noch minimal höher als die Karte und verdeckt keine Randgebiete. Die Startansicht blickt etwas über die Kartenmitte (`view.camera.targetY`), dadurch liegt das Brett tiefer im Bild und oben bleibt Himmel.
- **Matter Look:** höhere Rauheit für Gelände, Holz, Häuser und Metall, schwächere Spiegelung, warmes Tageslicht mit weicheren Schatten (Werte in `view.light`).
- **Proportionen:** Helme und Wächter etwas kleiner, passend zu Häusern und Bäumen.
- **Neue Details:** kleine Busch-/Baumgruppen, Schilf und Steine an den Ufern, je zwei Steinbrücken über Nil und Euphrat. Alles folgt der Lesbarkeits-Regel (A31).

### Historischer Brettspiel-Look (2. Upgrade nach M3)

- **Brett:** flach wie ein edles Brettspiel. Dünne Kartenplatte in einem Rahmen aus dunklem Nussholz mit Goldeinlage, Messing-Eckbeschlägen und einem Kompass-Medaillon an der Südkante. Kein tiefer Erdsockel mehr.
- **Wolken:** dichter Wolkenkranz direkt um den Rahmen, eine Wolkendecke unter dem Brett, ein ziehender Horizont weiter draußen und treibende Nebelschwaden. Alles schwebt leicht animiert.
- **Karte als Pergament:**
  - gealtertes Papier mit Flecken, Körnung und dunkleren Rändern;
  - Gebiete in gedeckter Besitzfarbe mit kräftigem Grenzband und tuschig-dunklen Grenzlinien;
  - Höhenlinien und Schraffur an Hügeln und Bergen;
  - Flüsse mit dunkler Uferlinie und parallelen Uferlinien im Land;
  - Gebietsnamen in Kursivschrift.
- **Helme (nach Referenzbildern):**
  - Rom: Galea aus Silber/Eisen mit Goldband, Stirnschild, Wangenklappen mit Goldrand und Rosetten, ausgestelltem Nackenschutz.
  - Ägypten: Pharao mit blau-gold gestreiftem Nemes, Stirnband und Kobra.
  - Griechenland: korinthischer Bronzehelm mit Augenöffnungen, Nasenschutz und Rosshaar-Busch.
  - Babylon: Spangen-Kegelhelm aus Bronze mit Goldspangen, blauem Stirnband, Nasal und Kettenbrünne.
  - Alle Helme glänzen metallisch dank einer weichen Umgebungsspiegelung.
- **Forts:** grauer Wehrturm, oben ein gerüsteter Wächter in Besitzfarbe (siehe A29).
- **Hauptstädte:** 4 Häuserringe mit abgestuften Höhen, gepflasterte Hauptstraßen, Stadtmauer mit Toren und Türmen.

### Miniatur-Look (Upgrade nach M3)

- **Modelle:** feiner proportioniert, mit abgefasten Kanten (`bevelBox`), glatten Drehformen (`lathe`), Dachüberständen, Fenstern, Türen und Schornsteinen.
- **Helme:** schlanke Drehformen auf flachem Farbring.
  - Rom: Galea mit Borstenkamm quer.
  - Ägypten: gestreiftes Nemes-Kopftuch mit Kobra.
  - Griechenland: korinthischer Helm mit Längskamm.
  - Babylon: ausgestellter Spitzhelm mit Feder.
- **Gelände:** sanftes Wellenland, Hügelgruppen und kleine Berge mit Felsfarbe und Schneekuppen, Felsformationen und Nadelwald an den Flanken.
- **Neutrale Gebiete:** je nach Größe mehr oder weniger Details: Baumgruppen, Weiler, Gehöfte (Scheune, Acker, Hütte) und Felsen.
- **Start-Bases:** Häusergruppen und Natur im Landesstil.
- **Hauptstädte:** kleine Miniatur-Städte um das Wahrzeichen, mit Stadtmauer und Türmen.
  - Rom: Terrakotta-Häuser, Villen und Kuppeltempel.
  - Ägypten: Lehmhäuser mit Dachpergolen, Pyramide und Hafen.
  - Griechenland: weiße Häuser auf Felsterrassen und Akropolis.
  - Babylon: Ziegelhäuser mit Zinnen, Türme und Hängende Gärten.
- **Atmosphäre:** Wolkenballen und Nebelschwaden rund um das schwebende Brett; die Auswahl leuchtet direkt im Gelände.

---

## 10. Zufallsereignisse (Meilenstein 5, `src/game/events.js`)

Ideen für ca. 10 witzige Ereignisse (alle über den seedbaren PRNG):

1. **Ziegenherde verirrt sich:** Ein zufälliges neutrales Feld bekommt +3 Truppen („wütende Ziegen“).
2. **Festmahl:** Ein Spieler bekommt +1 Truppe auf jedem Feld mit Grenze zum Gegner.
3. **Sandsturm:** Ein zufälliges Feld kann nächste Runde nicht angegriffen werden.
4. **Deserteure:** Ein großes Heer (≥ 15) verliert 2 Truppen.
5. **Glückliche Rüstungsschmiede:** Ein zufälliger Spieler kämpft nächste Runde mit `k + 0.2`.
6. **Orakel-Spruch:** Ein Spieler sieht kurz die geplanten KI-Befehle (nur Anzeige, nur Einzelspieler).
7. **Hochwasser:** Truppen auf einem zufälligen Randfeld halbieren sich (abgerundet).
8. **Söldner im Angebot:** Die Hauptstadt des schwächsten Spielers erhält +4.
9. **Pest der Langeweile:** Alle ruhenden Truppen eines Spielers schlafen eine Runde länger.
10. **Volksfest:** Alle Spieler bekommen +1 Truppe in ihrer Hauptstadt.

---

## 11. KI-Persönlichkeiten (Meilenstein 4)

| Persönlichkeit | Verhalten |
|---|---|
| **Aggressiv** | greift früh und oft an, auch bei knappen Verhältnissen (ab ca. 1:1), Klickzeitpunkte früh in der Runde |
| **Vorsichtig** | verstärkt Grenzen, Hauptstadt und Forts, greift nur bei klarer Überzahl an (≥ 2:1), klickt spät |
| **Opportunist** | sucht schwach besetzte Felder (0–2 Truppen) und geschwächte Gegner, schnappt neutrale Felder |

KIs nutzen dieselbe `Orders`-Schnittstelle (`addOrder`) und denselben seedbaren Zufall wie der Mensch.

**Umsetzung (M4, `src/game/ai.js`, Grundlage DeepSeek-Entwurf, geprüft):**
- Zuordnung: Die drei übrigen Zivilisationen bekommen der Reihe nach Aggressiv, Vorsichtig, Opportunist (Mensch = Rom → Ägypten aggressiv, Griechenland vorsichtig, Babylon Opportunist).
- Schwierigkeit `ai.difficulty` (leicht / normal / schwer) bestimmt Angriffsschwelle je Persönlichkeit, Überschuss, Reserve, Befehle je Runde und Streuung (`config.ai.levels`).
- Ablauf je KI: 1) Ziele an der Grenze bewerten (leer, schwach, ruhend, Produktion, Gegner, Hauptstadt) und angreifen, wenn die Schwelle erreicht ist. 2) Gebündelter Angriff mehrerer Nachbarn auf ein starkes Ziel (nicht bei „vorsichtig“). 3) Hinterland-Truppen ziehen schrittweise zur Front; Vorsichtige stärken bedrohte Grenzen und halten Reserven auf Hauptstadt und Forts.
- Die KI bewertet nur Nachbarn eigener Gebiete, deren Truppen laut Nebel ohnehin sichtbar sind (kein Schummeln).

---

## 12. Roadmap / Meilensteine

| # | Inhalt | Status |
|---|---|---|
| M1 | Fundament, Doku & schwebendes 3D-Diorama-Brett mit Touch-Kamera | ✅ fertig |
| M2 | Karte, Monumente der 4 Zivilisationen, 3D-Helme & Schlafsymbol | ✅ fertig |
| M3 | Organische Gebietskarte, Besitzfarben, Nebel, Forts mit Schützen, reine Spiellogik + `tests.html` | ✅ fertig |
| M4 | Spielbare Partie gegen 3 KIs (Planung, Haken-Bestätigung, Kampf-Animation) | ✅ fertig |
| M5 | Zufallsereignisse | offen |
| M6 | Startmenü, Einstellungen, Speichern/Laden & optionale CC0-Sounds | offen |
| M7 | PWA (`manifest.json`, Icons, Service Worker, Three.js lokal unter `/vendor`) | offen |
