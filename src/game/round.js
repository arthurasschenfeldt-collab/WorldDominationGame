/*
 * Planungsphase (30 s) – reine Zeit- und „Fertig“-Logik, ohne Uhr/DOM.
 * Die aktuelle Zeit (nowMs) wird immer von außen übergeben.
 *
 * plan = { round, startedAtMs, ready: { playerId: true }, orders: [] }
 */
import { addOrder } from './orders.js';

export function startPlanning(state, nowMs) {
  return { round: state.round, startedAtMs: nowMs, ready: {}, orders: [] };
}

/** Verbleibende Planungszeit in Millisekunden (nie negativ). */
export function timeLeftMs(plan, nowMs, config) {
  return Math.max(0, config.roundDurationSec * 1000 - (nowMs - plan.startedAtMs));
}

/** Befehl während der Planung setzen: Zeitpunkt = Abstand zum Rundenstart. */
export function planOrder(state, plan, draft, nowMs, config) {
  if (timeLeftMs(plan, nowMs, config) <= 0) return { ok: false, reason: 'Die Planungszeit ist abgelaufen.', plan };
  if (plan.ready[draft.playerId]) return { ok: false, reason: 'Du hast schon „Fertig“ gedrückt.', plan };
  const res = addOrder(state, plan.orders, { ...draft, placedAtMs: nowMs - plan.startedAtMs }, config);
  if (!res.ok) return { ok: false, reason: res.reason, plan };
  return { ok: true, order: res.order, plan: { ...plan, orders: res.orders } };
}

/** „Fertig“-Button. */
export function markReady(plan, playerId) {
  return { ...plan, ready: { ...plan.ready, [playerId]: true } };
}

/**
 * Alle Befehle dieser Runde eines Spielers zurücksetzen (Annahme A4: nur alle auf einmal,
 * nur vor „Fertig“). Einzelne Befehle bleiben unwiderruflich.
 */
export function resetPlayerOrders(plan, playerId) {
  if (plan.ready[playerId]) return plan;
  return { ...plan, orders: plan.orders.filter((o) => o.playerId !== playerId) };
}

/** Ist die Planung vorbei? (Zeit abgelaufen oder alle lebenden Spieler fertig) */
export function isPlanningOver(state, plan, nowMs, config) {
  if (timeLeftMs(plan, nowMs, config) <= 0) return true;
  return state.players.filter((p) => p.alive).every((p) => plan.ready[p.id]);
}
