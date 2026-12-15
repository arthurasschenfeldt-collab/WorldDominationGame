/*
 * Zentrale Spiel- und Balancing-Konfiguration.
 *
 * WICHTIG (Architektur-Invariante): Dateien in /src/game/ importieren
 * NIEMALS Three.js oder DOM-APIs. Diese Datei enthält nur reine Daten.
 *
 * Werte mit "(Annahme)" sind vorläufig und in docs/GAME_DESIGN.md im
 * Kapitel "Offene Fragen / Getroffene Annahmen" begründet.
 */

export const CONFIG = Object.freeze({
  // --- Karte -------------------------------------------------------------
  mapSeed: 7,                // fester Startwert für die Gebietsformen (gleiche Karte bei jedem Spiel)
  mapGridResolution: 128,    // Raster, auf dem Flächen/Nachbarn der Gebiete berechnet werden
  mapSizeVariation: 1.8,     // verstärkt die Größenunterschiede der Gebiete (Gewichte × Faktor; Reihenfolge
                             // groß/klein und Spiegelsymmetrie bleiben gleich, 1 = bisherige Karte)
  playerCount: 4,            // 4 Zivilisationen, je eine feste Ecke
  baseTerritories: 7,        // Start-Base je Spieler inkl. Hauptstadt (Info, ergibt sich aus der Karte)

  // --- Truppen -----------------------------------------------------------
  startTroopsTotal: 30,      // (Annahme) Start-Truppen je Spieler, für alle gleich
  capitalStartTroops: 8,     // (Annahme) davon in der Hauptstadt; Rest gleichmäßig auf die Base
  neutralWeakChance: 0.3,    // (Annahme) Anteil neutraler Gebiete mit schwachen Truppen
  neutralWeakMax: 2,         // (Annahme) max. Truppen auf solchen neutralen Gebieten
  productionBase: 1,         // neue Truppen je Gebiet und Runde
  productionLarge: 2,        // große Gebiete produzieren mehr
  capitalProduction: 2,      // Hauptstadt-Produktion
  largeAreaFactor: 1.2,      // „groß“ = Fläche ≥ Faktor × Median aller Gebiete
  minAttackTroops: 1,        // Angriff braucht mindestens 1 Truppe

  // --- Befestigungen -----------------------------------------------------
  fortsPerPlayer: 2,         // jeder Spieler platziert 2 Forts
  fortBaseStrength: 10,      // feste Grund-Verteidigung eines Forts (statisch, erholt sich nach jedem Kampf)
                             // = „fortBaseDefense“: 10 Grundverteidiger bleiben stehen, alle troops sind beweglich
  capitalWallStrength: 20,   // Hauptstadt-Mauer: 20 Soldaten Befestigung je Kampf (statisch, erholt sich)

  // --- Kampf -------------------------------------------------------------
  // Verteidiger verliert eine Truppe mit Chance A^k / (A^k + V^k)
  combatExponent: 1.3,
  combatChanceMin: 0.05,          // begrenzte Zufalls-Odds: Verlustchance je Mini-Runde nie unter 5 % …
  combatChanceMax: 0.95,          // … und nie über 95 % (kein Kampf ist völlig sicher oder völlig hoffnungslos)
  restingDefenseMultiplier: 0.85, // Zzz-Malus: ruhende Truppen verteidigen mit 85 % (kaufmännisch gerundet)
  overwhelmLossMultiplier: 2,     // Übermacht-Niederlage: Angreifer verliert höchstens 2 × Verteidigungsstärke,
                                  // der Rest zieht sich zurück (und ruht)

  // --- Rundenablauf ------------------------------------------------------
  roundDurationSec: 90,      // Planungsphase in Sekunden (1:30; später im Menü wählbar)

  // --- Routen (Mehr-Felder-Ziele) ------------------------------------------
  // Truppen laufen je Runde genau 1 Feld entlang ihrer Route; nach einem Kampf endet die Route.
  routeCostOwn: 1,           // Wegkosten durch eigenes Gebiet (Routensuche)
  routeCostForeign: 3,       // Wegkosten durch fremdes/neutrales Gebiet (dort muss gekämpft werden)
  maxRounds: 200,            // (Annahme) Sicherheitsgrenze gegen Endlosspiele

  // --- KI (Meilenstein 4, src/game/ai.js) ---------------------------------
  humanPlayer: 'rome',            // (Annahme bis zum Startmenü in M6) Der Mensch spielt Rom
  ai: Object.freeze({
    difficulty: 'normal',         // 'easy' | 'normal' | 'hard'
    // Persönlichkeiten der KIs in Reihenfolge der übrigen Zivilisationen (Rom = Mensch →
    // Ägypten aggressiv, Griechenland vorsichtig, Babylon Opportunist)
    personalities: Object.freeze(['aggressive', 'cautious', 'opportunist']),
    // Klickzeitpunkte als Anteil der Planungszeit [von, bis] (Annahme A5)
    clickWindow: Object.freeze({
      aggressive: Object.freeze([0.05, 0.3]),
      cautious: Object.freeze([0.6, 0.9]),
      opportunist: Object.freeze([0.3, 0.7]),
    }),
    // Zielbewertung (höher = attraktiver)
    score: Object.freeze({
      empty: 100, weakBase: 50, resting: 5, production: 5, enemy: 3, capital: 12,
      opportunistWeak: 25, opportunistNeutral: 10,
    }),
    levels: Object.freeze({
      // threshold: Angriff ab Verhältnis gesendet : Verteidigungsstärke
      // overkill: Faktor über dem Mindestbedarf, cautiousReserve: Anteil, der stehen bleibt
      // maxOrders: Befehle je Runde, topN: Auswahl unter den besten N Zielen, clickSpread: Streuung
      easy: Object.freeze({
        threshold: Object.freeze({ aggressive: 1.5, cautious: 2.5, opportunist: 1.6 }),
        overkill: 1.0, cautiousReserve: 0.1, maxOrders: 3, topN: 3, clickSpread: 0.2,
      }),
      normal: Object.freeze({
        threshold: Object.freeze({ aggressive: 1.0, cautious: 2.0, opportunist: 1.2 }),
        overkill: 1.3, cautiousReserve: 0.2, maxOrders: 8, topN: 1, clickSpread: 0.1,
      }),
      hard: Object.freeze({
        threshold: Object.freeze({ aggressive: 1.0, cautious: 1.8, opportunist: 1.1 }),
        overkill: 1.5, cautiousReserve: 0.35, maxOrders: 14, topN: 1, clickSpread: 0.05,
      }),
    }),
  }),

  // --- Zufall ------------------------------------------------------------
  defaultSeed: 12345,        // Startwert für den seedbaren Zufall (mulberry32)
  eventChancePerRound: 0.25, // (Annahme) Chance auf ein Zufallsereignis je Runde (ab M5)

  // --- Darstellung (nur Zahlen/Farben, keine Grafik-Objekte) -------------
  // Wird von src/render/ und main.js gelesen. Farben als Hex-Zahl bzw. CSS-Text.
  view: Object.freeze({
    camera: Object.freeze({
      fov: 40,               // Bildwinkel in Grad
      fixedPolar: 0.88,      // feste Neigung: schräge Brettspiel-Sicht (≈ 50° von oben) – unveränderlich
      // Fester Blickwinkel je Zivilisation (Grad um die Hochachse): eigene Hauptstadt vorne,
      // Blick schräg über das Brett auf die Gegner. Kein Drehen während der Partie.
      civAzimuthDeg: Object.freeze({ rome: -135, egypt: 135, greece: -45, babylon: 45 }),
      minCameraDistance: 3.2,   // nächster Zoom (nicht in Figuren/Boden hinein)
      maxCameraDistance: 19.5,  // harte Obergrenze beim Rauszoomen (3D-Einheiten) – nicht zu weit weg
      maxCameraDistancePortrait: 30, // dasselbe im Hochformat (Handy): Karte steht quer, braucht etwas mehr Abstand
      maxZoomOut: 1.0,       // zusätzlich: höchstens Faktor × „ganzes Brett passt“ (je Bildschirmform)
      startZoom: 0.78,       // Start-Abstand = Faktor × „ganzes Brett passt“ (Karte füllt den Bildschirm)
      startShiftToOwn: 1.05,   // Startblick um so viele Einheiten zur eigenen Seite verschoben (eigene Hauptstadt gut sichtbar)
      targetY: 0.55,         // Blickpunkt über der Karte → Brett liegt tiefer im Bild
      boundingRadius: 7.8,   // Radius einer Kugel um die Karte (Brett 10,5)
      panMargin: 0.3,        // Blickpunkt darf so weit (3D-Einheiten) über den Kartenrand hinaus
      panInertia: 0.9,       // Nachgleiten nach dem Loslassen je Bild (0 = sofort stopp)
      zoomSmoothing: 0.72,   // Glättung des Zooms je Bild (0 = sofort, näher an 1 = weicher)
      wheelZoomStep: 0.0015, // Mausrad-Zoom je Rad-Einheit (nur Desktop)
    }),
    // Touch: Unterscheidung kurzer Tap ↔ Ziehen
    touch: Object.freeze({
      helmetGrabPx: 46,      // so nah (Pixel) muss der Finger am eigenen Helm sein, um ihn zu ziehen
      tapMovePx: 12,         // bis zu so vielen Pixeln Bewegung gilt eine Berührung noch als Tap
      tapMaxMs: 550,         // längere Berührungen sind kein Tap
    }),
    // Hauptstadt-Mauer (Darstellung): 20 Soldaten auf einem Mauerring um die Stadt
    decorDensity: 2,         // Deko-Dichte je Gebiet (Brett 1,5× größer → mehr Bäume/Weiler, damit nichts leer wirkt)
    // Ausführphase (Meilenstein 4): Dauer der Animationen in Sekunden
    anim: Object.freeze({
      march: 0.75,           // Helm marschiert zum Ziel
      battle: 1.5,           // Kopfnüsse + Ergebnis „−4 / −2“
      flash: 0.45,           // Farbring bei Eroberung
      retreat: 0.7,          // Rückzug
      eliminated: 2.2,       // „… fällt!“
      gap: 0.12,             // Pause zwischen zwei Ereignissen
      fastFactor: 0.3,       // Zeitraffer: Dauer × Faktor
      spectatePause: 1.2,    // Zuschauen: kurze Pause statt 30 s Planung
    }),
    capitalWall: Object.freeze({
      radius: 0.52,          // Abstand des Mauerrings vom Stadtzentrum (3D-Einheiten)
      segments: 30,          // Mauerstücke rundum (außerhalb des Hauptstadt-Gebiets entfallen sie)
      buildSeconds: 2.2,     // Dauer der Aufbau-Animation beim Spielstart
      shakeSeconds: 0.9,     // Erschütterung bei einem Angriff
      fallSeconds: 1.6,      // Einsturz bei Eroberung
    }),
    light: Object.freeze({
      exposure: 1.0,
      sunColor: 0xfff1dc,    // warmes Tageslicht
      sunIntensity: 2.4,
      hemiSky: 0xcfe6ff,     // Himmelslicht (hellblau)
      hemiGround: 0x8a7458,  // Bodenreflex (warm)
      hemiIntensity: 1.0,
      fillColor: 0xbcd4ff,   // kühles Gegenlicht
      fillIntensity: 0.45,
      envIntensity: 0.22,    // Umgebungsspiegelung (klein → matt)
    }),
    // Kräftige, eindeutige Besitzfarben (Karte, Helm-Sockel, Badges, Gebäude-Tönung, Wächter)
    colors: Object.freeze({
      rome: 0xc4161c,        // Kaiserrot
      egypt: 0xf0a000,       // Safrangelb/Gold
      greece: 0x1d5fd6,      // Königsblau
      babylon: 0x12924a,     // Smaragdgrün
      neutral: 0x9b9384,     // Steingrau (neutrale Gebiete: helles Pergament, graue Kante)
    }),
    // Umgebung rund um die Karte: „unerkundetes Land“ im Stil historischer Seekarten (Sepia/Dunkelbraun)
    surroundings: Object.freeze({
      size: 17,              // Seitenlänge des Papierbogens (3D-Einheiten; Brett = 10,5) – schmaler Rand
      tear: 0.55,            // wie tief der Rand eingerissen ist (3D-Einheiten)
      paper: 0xe2b26a,       // warmes Gold (Mitte des Bogens), Stil gealterter Seekarten
      paperEdge: 0xb87a36,   // Orangebraun zum Rand hin
      burn: 0x4a2410,        // angebrannter Rand
      ink: 0x3a2210,         // dunkle Tinte für Skizzen und Kartenschmuck
      gold: 0xd0a254,        // Gold-Akzente (Windrosen-Spitzen)
      sail: 0xf0dcb0,        // helle Segel
      cloudBase: 0xd3deea,   // Grundton des Wolkenmeers (auch Dunstfarbe)
      cloudLight: 0xffffff,  // helle Wolkenkuppen
      cloudShade: 0x93a6bb,  // kühle Wolkenschatten
      cloudDepth: -2.2,      // Höhe des Wolkenmeers unter der Karte
      cloudSpan: 400,        // Größe der Wolkenfläche („endlos“ bis zum Horizont)
      cloudTile: 16,         // Größe einer Wolken-Kachel (3D-Einheiten)
      cloudDrift: 0.0025,    // Zuggeschwindigkeit der Wolken
      fogNear: 22,           // ab hier verblasst das Wolkenmeer im Dunst …
      fogFar: 70,            // … bis es am Horizont mit dem Himmel verschmilzt
      sketchCount: 150,      // Anzahl kleiner Tuscheskizzen (ruhig halten!)
      edgeShadow: 0.2,       // weicher Schatten direkt außerhalb des Kartenrands (3D-Einheiten)
      // Kartenschmuck auf dem Papierrand (Positionen in 3D-Einheiten; Brett reicht von −5,25 bis +5,25,
      // Papier bis ca. ±8 – alles muss dazwischen liegen)
      ornaments: Object.freeze([
        { type: 'rose', x: -6.75, z: 6.75, r: 0.85, rhumb: true },
        { type: 'rose', x: 6.8, z: -6.8, r: 0.7 },
        { type: 'ship', x: 6.85, z: 1.4, s: 0.42, flip: true },
        { type: 'ship', x: -6.85, z: -2.4, s: 0.4 },
        { type: 'ship', x: 1.8, z: 6.85, s: 0.36, flip: true },
        { type: 'ship', x: -3.4, z: -6.85, s: 0.38 },
        { type: 'anchor', x: 6.85, z: -3.6, s: 0.26 },
        { type: 'anchor', x: -6.85, z: 2.4, s: 0.25 },
        { type: 'anchor', x: 3.8, z: -6.85, s: 0.24 },
        { type: 'scale', x: 5.0, z: 6.9, w: 1.6 },
      ]),
    }),
    sky: Object.freeze({
      top: '#86bfe8',        // klares Himmelblau
      middle: '#c4dcef',
      horizon: '#d3deea',    // = Wolkenfarbe: Horizont und Wolkenmeer gehen nahtlos ineinander über
    }),
  }),
});
