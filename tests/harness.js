/*
 * Mini-Test-Werkzeug (ohne Bibliothek, ohne Build-Schritt).
 * Läuft im Browser (tests.html) und in Node.
 */

const registry = [];
let currentGroup = 'Allgemein';

/** Gruppe für die folgenden Tests (Überschrift auf der Testseite). */
export function group(name) {
  currentGroup = name;
}

/** Test anmelden. opts.browserOnly = nur im Browser ausführen. */
export function test(name, fn, opts = {}) {
  registry.push({ group: currentGroup, name, fn, browserOnly: !!opts.browserOnly });
}

export class AssertionError extends Error {}

export function assert(condition, message = 'Bedingung ist falsch') {
  if (!condition) throw new AssertionError(message);
}

export function assertEqual(actual, expected, message = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new AssertionError(`${message ? message + ': ' : ''}erwartet ${e}, bekommen ${a}`);
}

/** Alle angemeldeten Tests ausführen. → [{ group, name, ok, error, skipped }] */
export async function runAll({ isBrowser }) {
  const results = [];
  for (const t of registry) {
    if (t.browserOnly && !isBrowser) {
      results.push({ group: t.group, name: t.name, ok: true, skipped: true });
      continue;
    }
    try {
      await t.fn();
      results.push({ group: t.group, name: t.name, ok: true });
    } catch (err) {
      results.push({ group: t.group, name: t.name, ok: false, error: err && err.message ? err.message : String(err) });
    }
  }
  return results;
}
