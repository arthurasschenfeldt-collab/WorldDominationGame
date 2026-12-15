/*
 * Test: Architektur-Regeln für /src/game/ (nur im Browser, liest die Quelltexte).
 */
import { group, test, assert } from './harness.js';

const GAME_FILES = [
  'civilizations.js', 'combat.js', 'config.js', 'devTools.js', 'mapgen.js', 'names.js',
  'orders.js', 'rng.js', 'round.js', 'rules.js', 'state.js', 'visibility.js', 'ai.js', 'replay.js', 'routes.js',
];

group('Architektur');

test('src/game nutzt kein Three.js, kein DOM und kein Math.random', async () => {
  for (const file of GAME_FILES) {
    const res = await fetch('./src/game/' + file);
    assert(res.ok, file + ' nicht gefunden');
    // Kommentare entfernen, damit Erklärtexte nicht stören
    const code = (await res.text()).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert(!/from\s+['"]three/.test(code), file + ' importiert Three.js');
    assert(!/Math\.random/.test(code), file + ' nutzt Math.random');
    assert(!/\b(document|window)\./.test(code), file + ' nutzt das DOM');
  }
}, { browserOnly: true });
