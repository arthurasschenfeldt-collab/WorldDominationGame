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
  fortBaseStrength: 15,      // feste Grund-Verteidigung eines Forts (statisch, erholt sich nach jedem Kampf)
  capitalDefenseBonus: 25,   // (Annahme) Hauptstadt = 25 Mauer-Verteidiger je Kampf

  // --- Kampf -------------------------------------------------------------
  // Verteidiger verliert eine Truppe mit Chance A^k / (A^k + V^k)
  combatExponent: 1.3,

  // --- Rundenablauf ------------------------------------------------------
  roundDurationSec: 30,      // Planungsphase in Sekunden
  maxRounds: 200,            // (Annahme) Sicherheitsgrenze gegen Endlosspiele

  // --- Zufall ------------------------------------------------------------
  defaultSeed: 12345,        // Startwert für den seedbaren Zufall (mulberry32)
  eventChancePerRound: 0.25, // (Annahme) Chance auf ein Zufallsereignis je Runde (ab M5)

  // --- Darstellung (nur Zahlen/Farben, keine Grafik-Objekte) -------------
  // Wird von src/render/ und main.js gelesen. Farben als Hex-Zahl bzw. CSS-Text.
  view: Object.freeze({
    camera: Object.freeze({
      fov: 40,               // Bildwinkel in Grad
      fixedPolar: 0.88,      // feste Neigung: schräge Brettspiel-Sicht (≈ 50° von oben), kippt nie
      startAzimuth: 0,       // Standard-Ausrichtung: Norden oben
      minDistance: 2.6,      // nächster Zoom
      maxZoomOut: 1.3,       // weitester Zoom = Faktor × „alles passt“
      startZoom: 0.92,       // Start-Abstand = Faktor × „alles passt“
      targetY: 0.55,         // Blickpunkt über der Karte → Brett liegt tiefer im Bild
      boundingRadius: 5.2,   // Radius einer Kugel um Brett + Rahmen
      damping: 0.09,         // Trägheit beim Verschieben/Drehen (kleiner = weicher)
      rotateSpeed: 0.55,
      panSpeed: 0.95,
      zoomSpeed: 0.9,
      twistInertia: 0.86,    // Nachlauf der Zwei-Finger-Drehung je Bild (0 = sofort stopp)
      zoomSmoothing: 0.72,   // Glättung des Zooms je Bild (0 = sofort, näher an 1 = weicher)
      resetSpeed: 5,         // Tempo der Rückdrehung nach Norden (Kompass)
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
    // Wolken: nur außerhalb des Rahmens und unterhalb der Spielfläche
    clouds: Object.freeze({
      clearance: 0.4,        // Mindestabstand (3D-Einheiten) jeder Wolke zum Rahmen
      maxTop: -0.35,         // höchster Punkt einer Wolke (Kartenoberfläche liegt bei +0.1)
      underTop: -0.55,       // höchster Punkt der Wolkendecke unter dem Brett
    }),
    sky: Object.freeze({
      top: '#7fbfee',        // klares Himmelblau
      middle: '#b9dcf5',
      horizon: '#eef4f4',    // heller Horizont hinter den Wolken
    }),
  }),
});
