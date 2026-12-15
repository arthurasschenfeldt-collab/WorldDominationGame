/*
 * Namen der Gebiete (reine Daten).
 * Start-Base: historische Landschafts-/Städtenamen der jeweiligen Zivilisation.
 * Neutrale Mitte: erfundene, leicht verspielte Namen.
 */

/** Index 0 = Hauptstadt, danach die 6 übrigen Base-Gebiete. */
export const BASE_NAMES = Object.freeze({
  rome: ['Roma', 'Latium', 'Etrurien', 'Campania', 'Umbrien', 'Picenum', 'Samnium'],
  egypt: ['Memphis', 'Gizeh', 'Faiyum', 'Theben', 'Abydos', 'Sais', 'Bubastis'],
  greece: ['Athen', 'Attika', 'Korinth', 'Sparta', 'Argos', 'Delphi', 'Olympia'],
  babylon: ['Babylon', 'Ur', 'Uruk', 'Nippur', 'Kisch', 'Lagasch', 'Eridu'],
});

export const NEUTRAL_NAMES = Object.freeze([
  'Nebelhügel', 'Krähenfurt', 'Salzsteppe', 'Wolfstal', 'Ziegenweide', 'Mittelmoor',
  'Bernsteinhain', 'Sturmklippe', 'Eichenrast', 'Steinfurt', 'Feigental', 'Kupferhöhe',
  'Schilfmark', 'Löwenpass', 'Sonnenfeld', 'Grauweide', 'Rabenkamm', 'Honigtal',
  'Windmark', 'Distelgrund', 'Herz der Welt', 'Ölbaumhang', 'Fuchsgrund', 'Silberbach',
]);
