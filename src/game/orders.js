/*
 * Befehle („Orders“) – gleiche Schnittstelle für Mensch, KI und später Netzwerk.
 *
 * Ein Befehl: { orderSeq, playerId, from, to, troops, placedAtMs }
 *   orderSeq    fortlaufende Nummer nach Zeitpunkt des Setzens (1, 2, 3 …)
 *   placedAtMs  Zeitpunkt innerhalb der Planungsphase (0 … roundDurationSec·1000)
 *
 * Regeln beim Planen:
 *   - Ziel muss direkt benachbart sein (1 Schritt).
 *   - Die feste Fort-Grundstärke (15) zieht nie; alle Truppen auf dem Fort-Gebiet
 *     darüber hinaus sind normal beweglich.
 *   - Verfügbar sind nur Truppen, die zu Rundenbeginn auf dem Feld standen,
 *     abzüglich ruhender und bereits verplanter Truppen (Ruhe-Regel: in dieser
 *     Runde ankommende Truppen zählen nie als verfügbar).
 *   - Verschieben auf eigenes Feld: 1 … alle verfügbaren Truppen.
 *   - Angriff auf fremdes/neutrales Feld: mindestens minAttackTroops.
 *   - Bestätigte Befehle können nicht einzeln zurückgenommen werden.
 */
import { getPlayer } from './state.js';
import { isValidRoute } from './routes.js';

/** Verfügbare (bewegbare) Truppen auf einem Feld für die Planung. */
export function availableTroops(state, orders, playerId, from) {
  const t = state.territories[from];
  if (!t || t.owner !== playerId) return 0;
  const planned = orders
    .filter((o) => o.playerId === playerId && o.from === from)
    .reduce((sum, o) => sum + o.troops, 0);
  return Math.max(0, t.troops - t.resting - planned);
}

/**
 * Prüft einen Befehls-Entwurf { playerId, from, to, troops, route? }.
 * route (optional) = restlicher Weg ab `to` (Mehr-Felder-Ziel, je Runde 1 Feld).
 * @returns {{ ok: boolean, reason?: string, kind?: 'move' | 'attack' }}
 */
export function validateOrder(state, orders, draft, config) {
  const { playerId, from, to, troops } = draft;
  const player = getPlayer(state, playerId);
  if (state.phase !== 'planning') return { ok: false, reason: 'Gerade ist keine Planungsphase.' };
  if (!player || !player.alive) return { ok: false, reason: 'Spieler ist ausgeschieden.' };
  const src = state.territories[from];
  const dst = state.territories[to];
  if (!src || !dst) return { ok: false, reason: 'Unbekanntes Gebiet.' };
  if (src.owner !== playerId) return { ok: false, reason: 'Das Startgebiet gehört dir nicht.' };
  if (!state.map.territories[from].neighbors.includes(to)) {
    return { ok: false, reason: 'Nur auf direkt benachbarte Gebiete.' };
  }
  if (!Number.isInteger(troops) || troops < 1) return { ok: false, reason: 'Mindestens 1 Truppe wählen.' };
  if (draft.route !== undefined && !isValidRoute(state, to, draft.route)) {
    return { ok: false, reason: 'Ungültige Route.' };
  }
  const kind = dst.owner === playerId ? 'move' : 'attack';
  if (kind === 'attack' && troops < config.minAttackTroops) {
    return { ok: false, reason: `Angriff braucht mindestens ${config.minAttackTroops} Truppe(n).` };
  }
  const available = availableTroops(state, orders, playerId, from);
  if (troops > available) {
    return { ok: false, reason: `Nur ${available} Truppe(n) verfügbar (ruhende und verplante zählen nicht).` };
  }
  return { ok: true, kind };
}

/**
 * Befehl bestätigen (✓). Gibt eine NEUE Befehlsliste zurück.
 * orderSeq = nächste freie Nummer; placedAtMs = Zeitpunkt des Setzens.
 */
export function addOrder(state, orders, draft, config, opts = {}) {
  // clampTroops: weniger Truppen da als gewünscht (z. B. laufende Route) → so viele wie verfügbar
  if (opts.clampTroops) draft = { ...draft, troops: Math.min(draft.troops, availableTroops(state, orders, draft.playerId, draft.from)) };
  const check = validateOrder(state, orders, draft, config);
  if (!check.ok) return { ok: false, reason: check.reason, orders };
  const orderSeq = orders.reduce((m, o) => Math.max(m, o.orderSeq), 0) + 1;
  const order = {
    orderSeq,
    playerId: draft.playerId,
    from: draft.from,
    to: draft.to,
    troops: draft.troops,
    placedAtMs: draft.placedAtMs ?? 0,
  };
  if (draft.route && draft.route.length > 1) order.route = [...draft.route];
  return { ok: true, kind: check.kind, order, orders: [...orders, order] };
}

/**
 * Befehle aller Spieler zusammenführen und nach Zeitpunkt sortiert neu nummerieren.
 * Bei gleichem Zeitpunkt entscheidet die bisherige orderSeq.
 * So bekommen auch KI-Befehle mit simulierten Klickzeiten die richtige Reihenfolge.
 */
export function sequenceOrders(orders) {
  return [...orders]
    .sort((a, b) => a.placedAtMs - b.placedAtMs || a.orderSeq - b.orderSeq)
    .map((o, i) => ({ ...o, orderSeq: i + 1 }));
}
