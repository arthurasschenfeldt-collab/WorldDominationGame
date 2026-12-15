/*
 * Rundenauflösung (Ausführ-/Abklingphase).
 *
 * resolveRound(state, orders, seed, config) → { state, events }
 *   1. Befehle werden nach orderSeq (Zeitpunkt des Setzens) nacheinander ausgeführt.
 *      Gegenseitige Angriffe: Wer zuerst bestätigt hat, kämpft zuerst bis zum Ende,
 *      danach greift die Gegenseite mit dem an, was ihr noch geblieben ist.
 *      Zwei Angriffe auf dasselbe neutrale 0-Feld: der Schnellere besetzt es,
 *      der Zweite muss es dann erobern.
 *      Ruhende Verteidiger kämpfen mit Malus (restingDefenseMultiplier), die Verlustchance je
 *      Mini-Runde ist begrenzt (combatChanceMin/Max), Übermacht-Niederlage → Rückzug.
 *      Routen: Truppen gehen je Runde genau 1 Feld; nach friedlicher Ankunft wird der Rest in
 *      state.routes gemerkt, nach einem Kampf endet die Route (Kampf-Stopp).
 *   2. Fällt eine Hauptstadt, scheidet ihr Besitzer sofort aus (Gebietsübergabe).
 *   3. Am Rundenende: Produktion, Ruhe-Zustand zurücksetzen, nächste Runde.
 *
 * events (für die Animation ab M4), z. B.:
 *   { type: 'move', orderSeq, playerId, from, to, troops }
 *   { type: 'battle', orderSeq, playerId, defender, from, to, sent, walls, defenders,
 *     restingDefenders, effectiveDefenders, overwhelm, ...fight-Ergebnis (inkl. retreated) }
 *   { type: 'retreat', orderSeq, playerId, from, to, troops, reason: 'overwhelm' }
 *   { type: 'conquer', orderSeq, playerId, from, to, troops, previousOwner }
 *   { type: 'void', orderSeq, playerId, reason }
 *   { type: 'eliminated', player, by }   { type: 'victory', winner }
 *   { type: 'production', amounts: { playerId: n } }
 */
import { cloneState, getPlayer, defenseOf } from './state.js';
import { sequenceOrders } from './orders.js';
import { fight } from './combat.js';
import { mulberry32 } from './rng.js';

/** Spieler `loser` scheidet aus, `winner` hat seine Hauptstadt erobert. */
function eliminate(state, loser, winner, events) {
  const player = getPlayer(state, loser);
  if (!player || !player.alive) return;
  player.alive = false;
  state.eliminated.push({ player: loser, by: winner, round: state.round });

  // Gebiete an Hauptstadt und Forts (und die Fort-Gebiete selbst) → Eroberer
  const capital = state.map.territories.find((t) => t.capitalOf === loser);
  const toWinner = new Set();
  const cores = [capital.id, ...state.territories.filter((t) => t.owner === loser && t.fort).map((t) => t.id)];
  for (const core of cores) {
    if (state.territories[core].owner === loser) toWinner.add(core);
    for (const n of state.map.territories[core].neighbors) {
      if (state.territories[n].owner === loser) toWinner.add(n);
    }
  }
  const transferred = [];
  const neutralized = [];
  for (const t of state.territories) {
    if (t.owner !== loser) continue;
    if (toWinner.has(t.id)) { t.owner = winner; transferred.push(t.id); }
    else { t.owner = null; neutralized.push(t.id); } // Truppen bleiben stehen
  }
  events.push({ type: 'eliminated', player: loser, by: winner, transferred, neutralized });
}

function checkVictory(state, events, config) {
  const alive = state.players.filter((p) => p.alive);
  if (alive.length === 1) {
    state.winner = alive[0].id;
    state.phase = 'over';
    events.push({ type: 'victory', winner: state.winner, reason: 'lastStanding' });
    return;
  }
  if (state.round >= config.maxRounds) {
    // Sicherheitsgrenze: meiste Gebiete gewinnt
    const count = (pid) => state.territories.filter((t) => t.owner === pid).length;
    const best = alive.sort((a, b) => count(b.id) - count(a.id))[0];
    state.winner = best.id;
    state.phase = 'over';
    events.push({ type: 'victory', winner: state.winner, reason: 'maxRounds' });
  }
}

/** Einen Befehl ausführen (verändert den übergebenen Arbeits-Zustand). */
function executeOrder(state, order, rng, config, events) {
  const { orderSeq, playerId, from, to } = order;
  const player = getPlayer(state, playerId);
  const src = state.territories[from];
  const dst = state.territories[to];
  const voidOrder = (reason) => events.push({ type: 'void', orderSeq, playerId, from, to, reason });

  if (!player || !player.alive) return voidOrder('Spieler ist ausgeschieden.');
  if (src.owner !== playerId) return voidOrder('Startgebiet gehört nicht mehr dem Spieler.');
  // Ruhende Truppen (in dieser Runde angekommen) dürfen nicht weiterziehen
  const movable = Math.max(0, src.troops - src.resting);
  const sent = Math.min(order.troops, movable);
  if (sent < 1) return voidOrder('Keine bewegbaren Truppen mehr vorhanden.');

  src.troops -= sent;

  // Route: nach friedlicher Ankunft läuft der Rest nächste Runde weiter (1 Feld je Runde)
  const rest = order.route && order.route.length > 1 ? order.route : null;
  const continueRoute = (troops) => {
    if (rest && troops > 0) state.routes.push({ playerId, at: to, troops, path: rest });
  };

  if (dst.owner === playerId) {
    dst.troops += sent;
    dst.resting += sent;
    events.push({ type: 'move', orderSeq, playerId, from, to, troops: sent, routeLeft: rest ? rest.length - 1 : 0 });
    continueRoute(sent);
    return;
  }

  const previousOwner = dst.owner;
  const isCapital = state.map.territories[to].capitalOf !== null && state.map.territories[to].capitalOf === previousOwner;
  // Feste Grundstärke: Hauptstadt-Mauern (20) oder Fort (15) – fällt zuerst, erholt sich danach.
  // Ruhende Verteidiger (Zzz) kämpfen nur mit restingDefenseMultiplier (kleiner Malus).
  const def = defenseOf(state, to, config);
  const { walls } = def;

  if (dst.troops === 0 && walls === 0) {
    // Leeres Gebiet: Einnahme ohne Kampf
    dst.owner = playerId;
    dst.troops = sent;
    dst.resting = sent;
    events.push({ type: 'conquer', orderSeq, playerId, from, to, troops: sent, previousOwner, fought: false,
      routeLeft: rest ? rest.length - 1 : 0 });
    continueRoute(sent);
  } else {
    // Übermacht-Regel: Wer mit Übermacht angreift (sent > Verteidigungsstärke) und trotzdem
    // Pech hat, verliert höchstens overwhelmLossMultiplier × Verteidigungsstärke und zieht sich zurück.
    const overwhelm = sent > def.total;
    const result = fight(sent, def.effective, walls, config.combatExponent, rng, {
      chanceMin: config.combatChanceMin ?? 0,
      chanceMax: config.combatChanceMax ?? 1,
      maxAttackerLosses: overwhelm ? (config.overwhelmLossMultiplier ?? Infinity) * def.total : Infinity,
    });
    // Verluste treffen die echten Truppen (der Malus macht ruhende Verteidiger nur schwächer)
    const defendersLeft = result.attackerWon ? 0 : Math.max(0, dst.troops - result.defenderLosses);
    events.push({
      type: 'battle', orderSeq, playerId, defender: previousOwner, from, to, sent, walls,
      defenders: dst.troops, restingDefenders: def.resting, effectiveDefenders: def.effective, overwhelm,
      ...result, defendersLeft,
      routeStopped: !!rest, // Kampf-Stopp: eine Route endet nach einem Kampf immer
    });
    if (result.attackerWon) {
      dst.owner = playerId;
      dst.troops = result.attackersLeft;
      dst.resting = result.attackersLeft;
      events.push({ type: 'conquer', orderSeq, playerId, from, to, troops: result.attackersLeft, previousOwner, fought: true });
    } else {
      dst.troops = defendersLeft;
      dst.resting = Math.min(dst.resting, dst.troops);
      if (result.retreated && result.attackersLeft > 0) {
        // Rückzug ins Herkunftsgebiet; die Rückkehrer ruhen für den Rest der Runde
        src.troops += result.attackersLeft;
        src.resting += result.attackersLeft;
        events.push({ type: 'retreat', orderSeq, playerId, from, to, troops: result.attackersLeft, reason: 'overwhelm' });
      }
    }
  }

  // Hauptstadt gefallen → Besitzer scheidet sofort aus
  if (dst.owner === playerId && isCapital && previousOwner) {
    eliminate(state, previousOwner, playerId, events);
    checkVictory(state, events, config);
  }
}

/**
 * Löst eine Runde auf.
 * @param {object} state  Zustand in phase 'planning'
 * @param {Array} orders  Befehle aller Spieler (werden nach Zeitpunkt sortiert)
 * @param {number} seed   Zufalls-Seed dieser Runde (gleich → gleiches Ergebnis)
 */
export function resolveRound(state, orders, seed, config) {
  if (state.phase !== 'planning') throw new Error('resolveRound: falsche Phase ' + state.phase);
  const next = cloneState(state);
  next.routes = []; // laufende Routen wurden zu Rundenbeginn zu Befehlen; neue entstehen bei Ankunft
  const events = [];
  const rng = mulberry32(seed);

  for (const order of sequenceOrders(orders)) {
    if (next.phase === 'over') break;
    executeOrder(next, order, rng, config, events);
  }

  if (next.phase !== 'over') {
    // Produktion je Gebiet (neutrale Gebiete produzieren nicht)
    const amounts = {};
    for (const t of next.territories) {
      if (!t.owner) continue;
      const add = next.map.territories[t.id].production;
      t.troops += add;
      amounts[t.owner] = (amounts[t.owner] || 0) + add;
    }
    events.push({ type: 'production', amounts });
  }

  for (const t of next.territories) t.resting = 0;
  next.round += 1;
  if (next.phase !== 'over') checkVictory(next, events, config);
  return { state: next, events };
}
