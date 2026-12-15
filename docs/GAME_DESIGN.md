# Game Design – WorldDominationGame

> Verbindliche Spielspezifikation. Programmiert wird schrittweise nach der Roadmap (Kapitel 10).
> Zahlenwerte stehen zentral in `src/game/config.js`. Bei Abweichungen gilt `config.js`.

---

## 1. Grundprinzip

- Taktisches 3D-Gebietseroberungsspiel („Capture the Flag“) für iPad und Handy im Browser.
- Spielfeld: schwebendes Diorama-Brett mit **7×7 = 49 Gebieten** (`gridSize`, konfigurierbar).
- 4 Zivilisationen (1 Mensch + 3 KIs, später Multiplayer) starten in den 4 Ecken.
- Alle Felder produzieren gleich viele Truppen. Es gibt keinen Geländebonus, nur **Hauptstadt** und **Forts** geben Verteidigungsboni.
- Ziel: Die Hauptstädte der Gegner erobern. Wer als Letzter übrig bleibt, gewinnt.

### Koordinaten

- Gebiet `(x, y)` mit `x, y ∈ 0 … gridSize−1`, Nummer `id = y * gridSize + x`.
- Nachbarn sind nur die 4 Felder horizontal und vertikal, nicht diagonal.

---

## 2. Startmenü (Meilenstein 6)

- Auswahl: **Zufall („Random“)** oder eine bestimmte Zivilisation, jeweils mit kurzem Hypetext.
- Platzhalter-Buttons: **Modus** (KI vs. Multiplayer) und **Rundenlänge** (Standard 30 s).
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

- Jede Zivilisation startet mit einem **2×2-Startgebiet** in ihrer Ecke (`startAreaSize`).
- Die **Hauptstadt** liegt auf dem äußersten Eckfeld des Startgebiets (Annahme).
- Alle anderen Felder sind **neutral** und haben neutrale Truppen (`neutralStartTroops`).
- Startgebiete beginnen mit `startTroopsPerTile` Truppen pro Feld.
- **Fort-Platzierung:** Vor der ersten Runde platziert jeder Spieler **2 Forts** (`fortsPerPlayer`). Details siehe Kapitel 9.

---

## 5. Truppen & Bewegung

- `0` Truppen auf einem Gebiet sind erlaubt. Ein solches Feld ohne Fort und ohne Hauptstadt wird **ohne Kampf** eingenommen.
- Ein Zug geht immer **genau 1 Feld weit**, horizontal oder vertikal.
- **Verschieben auf ein eigenes Nachbarfeld:**
  - Die Truppenanzahl wird per Auswahlbutton gewählt. Man darf auch alle Truppen abziehen, sodass das Startfeld bei `0` steht.
  - Im Zielfeld werden die Truppen addiert.
- **Angriff auf ein fremdes oder neutrales Nachbarfeld:**
  - Dafür braucht es mindestens 1 Truppe (`minAttackTroops`).
  - Vor dem Auslösen wird die **gegnerische Truppenstärke** angezeigt (inkl. Fort- bzw. Hauptstadt-Bonus).
- **Bestätigung:** Jeder Befehl wird mit einem **Haken (✓)** bestätigt. Danach ist er **nicht mehr einzeln abbrechbar**.
- **Truppenproduktion:** Jedes eigene Feld erzeugt zu Beginn jeder Runde `productionPerTile` neue Truppen (Annahme). Neutrale Felder produzieren nichts.

### Ruhe-Regel

- Truppen, die in dieser Runde von A nach B bewegt wurden, **ruhen** für den Rest der Runde auf B.
  - Sie dürfen nicht weiterziehen, **verteidigen aber normal**.
  - Darstellung: ein **Schlafsymbol (💤) über dem 3D-Helm** von B.
- Truppen, die schon vorher auf B standen, dürfen weiterziehen.
- In der Planung heißt das: Verfügbar auf einem Feld sind *Truppen zu Rundenbeginn minus die bereits verplanten Abzüge*. Ankommende Truppen zählen in dieser Runde nie als verfügbar.

---

## 6. Rundenablauf

1. **Planungsphase (30 s, `roundDurationSec`)**
   - Mensch und 3 KIs planen **gleichzeitig**.
   - Jeder bestätigte Befehl erhält eine fortlaufende **Befehlsnummer `orderSeq`**, sortiert nach dem Zeitpunkt, an dem er gesetzt wurde.
   - Mit dem Button **„Fertig“** kann der Mensch die Planung früher beenden. Die Phase endet, wenn alle fertig sind oder die Zeit abläuft.
2. **Ausführ-/Abklingphase**
   - Alle Befehle werden streng nach `orderSeq` nacheinander **animiert** ausgeführt.
   - Danach folgen Zufallsereignisse und Produktion, dann beginnt die nächste Runde.

### Befehls-Schnittstelle („Orders“), multiplayerfähig

```js
// Beispiel eines Befehls (reines JSON)
{ orderSeq: 17, playerId: 2, from: 23, to: 24, troops: 5, placedAtMs: 8420 }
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
- Der Kampf endet, wenn eine Seite bei 0 ist.
- **Sieg des Angreifers:** Die überlebenden Angreifer ziehen ein, das Feld wechselt den Besitzer, und die Truppen ruhen (Ruhe-Regel).
- Der Zufall kommt ausschließlich aus dem seedbaren PRNG (`mulberry32`). So ist jede Partie reproduzierbar und multiplayerfähig.
- **Animation:** eine kurze, witzige Kampfszene (z. B. Helme „hauen sich auf den Kopf“) und danach eine Ergebnisanzeige (z. B. „−4 / −2“).

### Hauptstadt & Forts

- **Fort:** Kampfstärke = **15 Truppen** (`fortStrength`).
- **Hauptstadt:** großer Verteidigungsbonus (`capitalDefenseBonus`, vorläufig 25).
- Umsetzung (Annahme): Der Bonus zählt in jedem Kampf als zusätzliche **„Mauer-Verteidiger“**. Sie müssen zuerst besiegt werden, danach kämpfen die echten Truppen. Mauer-Verteidiger erholen sich vollständig vor jedem neuen Kampf.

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
| A1 | **Fort-Platzierung** | Vor Runde 1 gibt es eine eigene Platzierungsphase (gleiche Zeit wie eine Runde). Forts kommen nur auf eigene Felder, nicht auf die Hauptstadt und nicht zwei auf dasselbe Feld. Die KI platziert automatisch. | Sollen Forts auch später (z. B. per Ereignis) gebaut werden können? |
| A2 | **Fort bei Eroberung** | Das Fort bleibt stehen und gehört danach dem Eroberer (sein Bonus wirkt dann für ihn). | Alternativ: Das Fort wird bei Eroberung zerstört. |
| A3 | **Wie wirkt der Fort-/Hauptstadt-Bonus?** | Als zusätzliche Mauer-Verteidiger in jedem Kampf (siehe Kapitel 7). Ein Fort-Feld mit 0 Truppen muss deshalb trotzdem erobert werden. | Feinjustierung der Werte nach Testspielen. |
| A4 | **Runde zurücksetzen** | Vor „Fertig“ darf der Spieler **alle** Befehle dieser Runde auf einmal zurücksetzen (Button „Runde zurücksetzen“). Einzelne Befehle bleiben unwiderruflich. Die `orderSeq` neuer Befehle richtet sich nach ihrem neuen Zeitpunkt. | Soll das in Multiplayer erlaubt bleiben? |
| A5 | **Zeitpunkte der KI-Befehle** | Die KIs berechnen ihre Befehle sofort, bekommen aber **simulierte Klickzeitpunkte** über die 30 s verteilt (per PRNG, je nach Persönlichkeit: Aggressiv eher früh, Vorsichtig eher spät). Sonst wäre die KI immer „schneller“. | – |
| A6 | **Truppenproduktion** | +1 pro eigenem Feld und Runde, zu Rundenbeginn. Hauptstadt und Forts produzieren nicht mehr als andere Felder. | Wert nach Testspielen anpassen. |
| A7 | **Startwerte** | 5 Truppen pro Startfeld, 3 Truppen pro neutralem Feld. | – |
| A8 | **Ecken-Zuordnung** | **Fest:** Rom NW (A1), Ägypten NO (G1), Griechenland SW (A7), Babylon SO (G7). „Zufall“ wählt die Zivilisation, die Ecke ergibt sich daraus. | Soll die Kamera beim Start auf die eigene Ecke blicken? (Karte bleibt immer gleich.) |
| A9 | **Mehrere Befehle vom selben Feld** | Erlaubt, solange verfügbare Truppen übrig sind (z. B. 3 nach Norden und 2 nach Osten). | – |
| A10 | **Zufallsereignisse** | Höchstens 1 Ereignis pro Runde mit Chance `eventChancePerRound` (25 %), angewendet nach der Ausführphase. | – |
| A11 | **Spielende ohne Sieger** | Sicherheitsgrenze `maxRounds`. Danach gewinnt, wer die meisten Gebiete hat. | – |
| A12 | **Neutrale Felder** | Neutrale Truppen greifen nie an und wachsen nicht. | – |
| A13 | **Feldnamen** | Wie beim Schach: Spalte A–G (links → rechts), Zeile 1–7 (hinten → vorne). A1 = Rom-Hauptstadt. | – |
| A14 | **Landschaft ist rein optisch** | Startgebiete zeigen die Landschaft ihrer Zivilisation. Neutrale Felder sind schlicht und nehmen zur nächsten Ecke hin deren Stil an. Kein Feld bekommt dadurch einen Bonus. | Soll sich die Optik eines Feldes nach einer Eroberung ändern? Bisher zeigen nur Helm, Zahlen-Schild und Farbe den Besitzer. |
| A15 | **Hauptstadt-Feld** | Das Monument steht auf dem 1×1-Hauptstadtfeld (Eckfeld). Die anderen 3 Startfelder zeigen passende Bauten (z. B. Nil mit Booten, Äcker mit Fluss). | – |
| A16 | **Demo-Zustand (nur M2)** | Die Vorschau setzt pro Zivilisation **1 Demo-Fort** auf das Startfeld diagonal zur Hauptstadt. Neutrale Felder bekommen zufällig 0–5 Truppen. Echte Startwerte und die Platzierung von 2 Forts folgen ab M3/M4. | – |
| A17 | **Anzeige der Ruhe-Regel** | Ruht mindestens 1 Truppe, erscheint „Zzz“ über dem Helm und der Helm kippt schläfrig zur Seite. Die Info-Karte nennt die Zahl der ruhenden Truppen. | – |
| A18 | **Antippen** | Ein kurzer Tap wählt ein Feld (Hervorhebung + Info-Karte). Ein erneuter Tap auf dasselbe Feld oder ein Tap daneben hebt die Auswahl auf. Ziehen und 2-Finger-Gesten wählen nichts aus. | Ab M4 öffnet der Tap das Befehlsmenü (Ziehen/Angreifen). |

---

## 9a. Darstellung auf dem Brett (seit Meilenstein 2)

- **Pro Feld:** schwebender 3D-Helm (Zivilisation des Besitzers, neutral = graue Spielfigur) auf einem farbigen Sockel, darüber ein Zahlen-Schild mit der Truppenanzahl.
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
- **Fort:** runder Steinturm mit Zinnen in der Feldmitte; der Helm schwebt darüber.
- **Feldmitte bleibt frei** von Deko, damit Fort und Helm immer gut sichtbar sind.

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

KIs nutzen dieselbe `Orders`-Schnittstelle und denselben seedbaren Zufall wie der Mensch.

---

## 12. Roadmap / Meilensteine

| # | Inhalt | Status |
|---|---|---|
| M1 | Fundament, Doku & schwebendes 3D-Diorama-Brett mit Touch-Kamera | ✅ fertig |
| M2 | 7×7-Karte, Monumente der 4 Zivilisationen, 3D-Helme & Schlafsymbol | ✅ fertig |
| M3 | Reine Spiellogik + Browser-Testseite `tests.html` | offen |
| M4 | Spielbare Partie gegen 3 KIs (Planung, Haken-Bestätigung, Kampf-Animation) | offen |
| M5 | Zufallsereignisse | offen |
| M6 | Startmenü, Einstellungen, Speichern/Laden & optionale CC0-Sounds | offen |
| M7 | PWA (`manifest.json`, Icons, Service Worker, Three.js lokal unter `/vendor`) | offen |
