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
  gridSize: 7,               // 7×7 = 49 Gebiete
  playerCount: 4,            // 4 Zivilisationen, je eine Ecke
  startAreaSize: 2,          // Startgebiet 2×2 in jeder Ecke

  // --- Truppen -----------------------------------------------------------
  startTroopsPerTile: 5,     // (Annahme) Truppen je eigenem Startfeld
  neutralStartTroops: 3,     // (Annahme) Truppen je neutralem Feld
  productionPerTile: 1,      // (Annahme) neue Truppen je eigenem Feld und Runde
  minAttackTroops: 1,        // Angriff braucht mindestens 1 Truppe
  moveRange: 1,              // Züge immer genau 1 Feld (horizontal/vertikal)

  // --- Befestigungen -----------------------------------------------------
  fortsPerPlayer: 2,         // jeder Spieler platziert 2 Forts
  fortStrength: 15,          // Kampfstärke eines Forts = 15 Truppen
  capitalDefenseBonus: 25,   // (Annahme) Hauptstadt = 25 zusätzliche Verteidiger

  // --- Kampf -------------------------------------------------------------
  // Verteidiger verliert eine Truppe mit Chance A^k / (A^k + V^k)
  combatExponent: 1.3,

  // --- Rundenablauf ------------------------------------------------------
  roundDurationSec: 30,      // Planungsphase in Sekunden
  maxRounds: 200,            // (Annahme) Sicherheitsgrenze gegen Endlosspiele

  // --- Zufall ------------------------------------------------------------
  defaultSeed: 12345,        // Startwert für den seedbaren Zufall (mulberry32)
  eventChancePerRound: 0.25, // (Annahme) Chance auf ein Zufallsereignis je Runde
});
