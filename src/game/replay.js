/*
 * Ereignis-Wiedergabe für die Ausführphase (reine Logik).
 *
 * resolveRound liefert den Endzustand und die Ereignisliste. Die Animation zeigt die
 * Ereignisse nacheinander. Damit die Karte dabei Schritt für Schritt stimmt (Truppen
 * ziehen ab, Gebiete wechseln die Farbe), wendet applyEvent jedes Ereignis auf einen
 * Anzeige-Zustand an. Am Ende übernimmt main.js immer den echten Endzustand.
 */
import { cloneState } from './state.js';

/**
 * Ein Ereignis auf den Anzeige-Zustand anwenden → neuer Zustand (der alte bleibt unverändert).
 * Ereignis 'production' und unbekannte Ereignisse ändern hier nichts
 * (die Produktion steckt im Endzustand).
 */
export function applyEvent(state, e) {
  const next = cloneState(state);
  const T = next.territories;
  switch (e.type) {
    case 'move':
      T[e.from].troops -= e.troops;
      T[e.to].troops += e.troops;
      T[e.to].resting += e.troops;
      break;
    case 'battle':
      T[e.from].troops -= e.sent;
      if (!e.attackerWon) {
        T[e.to].troops = e.defendersLeft;
        T[e.to].resting = Math.min(T[e.to].resting, T[e.to].troops);
      }
      break;
    case 'conquer':
      if (!e.fought) T[e.from].troops -= e.troops; // kampflose Einnahme: Abzug hier
      T[e.to].owner = e.playerId;
      T[e.to].troops = e.troops;
      T[e.to].resting = e.troops;
      break;
    case 'retreat':
      T[e.from].troops += e.troops;
      T[e.from].resting += e.troops;
      break;
    case 'eliminated': {
      for (const id of e.transferred) T[id].owner = e.by;
      for (const id of e.neutralized) T[id].owner = null;
      const p = next.players.find((pl) => pl.id === e.player);
      if (p) p.alive = false;
      break;
    }
    default:
      break;
  }
  return next;
}

/** Kurztext für ein Kampfergebnis aus Sicht „Angreifer / Verteidiger“, z. B. „−4 / −2“. */
export function battleResultText(e) {
  return `−${e.attackerLosses} / −${e.defenderLosses + e.wallLosses}`;
}
