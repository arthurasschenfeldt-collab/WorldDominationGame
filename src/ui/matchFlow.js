/*
 * Ablauf einer Partie (Meilenstein 4): Fort-Platzierung → Planung (30 s) → Ausführung
 * (animiert) → nächste Runde … → Sieg/Niederlage → ggf. Zuschauen.
 *
 * Nur Steuerung und Zeit: Alle Regeln kommen aus src/game/ (planOrder, resolveRound, KI …),
 * alle Bilder aus src/render/ (Pfeile, Animationen). Zeit = Sekunden der Render-Schleife.
 */
import { createInitialState, autoPlaceAllForts, canPlaceFort, placeFort, defenseOf, getPlayer } from '../game/state.js';
import { availableTroops } from '../game/orders.js';
import {
  startPlanning, planOrder, timeLeftMs, markReady, isPlanningOver, resetPlayerOrders,
} from '../game/round.js';
import { resolveRound } from '../game/rules.js';
import { planAllAiOrders } from '../game/ai.js';
import { routeDraft, routeOrders } from '../game/routes.js';
import { applyEvent, battleResultText } from '../game/replay.js';
import { visibleTroopIds } from '../game/visibility.js';
import { getCiv, CIVILIZATIONS } from '../game/civilizations.js';

/**
 * @param {object} d Abhängigkeiten:
 *   config, colors (CIV_COLORS), setState(state), getState(), setViewer(id|null), getViewer(),
 *   select(id|null), arrows, fx, walls, roundBar, picker (troopPicker), endScreen,
 *   pickAt(x, y) → Gebiets-id unter einer Bildschirmstelle, screenOf(id) → { x, y }
 */
export function createMatchFlow(d) {
  const { config } = d;
  const A = config.view.anim;
  const human = config.humanPlayer;
  const hex = (civ) => '#' + d.colors[civ || 'neutral'].toString(16).padStart(6, '0');
  const tName = (id) => d.getState().map.territories[id].name;
  const civName = (id) => (id ? getCiv(id).name : 'Neutral');

  let mode = 'setup';        // 'setup' | 'planning' | 'replay' | 'over'
  let gameNo = 0;
  let now = 0;               // Sekunden (Render-Schleife)
  let plan = null;
  let source = null;         // gewähltes eigenes Startgebiet
  let message = '';
  let spectating = false;
  let fast = false;
  let lostShown = false;
  let paused = false;        // Pause: Uhr steht (main hält die Spielzeit an), keine Befehle
  // Ausführphase
  let queue = [];
  let result = null;
  let stepEndsAt = 0;
  let later = [];            // [{ at, run }] verzögerte Teil-Animationen

  const humanAlive = () => !!getPlayer(d.getState(), human)?.alive;
  const ms = () => Math.floor(now * 1000);
  const dur = (sec) => (fast ? sec * A.fastFactor : sec);

  // --- Spielstart ------------------------------------------------------------------
  function newGame() {
    gameNo++;
    d.fx.clear();
    later = [];
    queue = [];
    spectating = false;
    lostShown = false;
    paused = false;
    d.onPause?.(false);
    source = null;
    d.picker.close();
    d.endScreen.show(null);
    d.arrows.set([]);
    d.select(null);
    d.setViewer(human);
    const seed = config.defaultSeed + gameNo * 101;
    const aiIds = CIVILIZATIONS.map((c) => c.id).filter((id) => id !== human);
    const state = autoPlaceAllForts(createInitialState(config, seed), config, aiIds); // KIs setzen sofort
    d.setState(state);
    mode = 'setup';
    message = '';
    refresh();
  }

  // --- Planung -----------------------------------------------------------------------
  function startRound() {
    const state = d.getState();
    mode = 'planning';
    source = null;
    message = '';
    d.select(null);
    plan = startPlanning(state, ms());
    // KI-Befehle sofort berechnen; ihre Klickzeiten sind simuliert (A5) → Reihenfolge via orderSeq
    const seed = state.seed * 31 + state.round * 7919;
    plan.orders = planAllAiOrders(state, human, seed, config);
    // laufende Routen des Menschen gehen automatisch 1 Feld weiter (abbrechen: „Zurücksetzen“)
    const before = plan.orders.length;
    if (humanAlive()) plan.orders = routeOrders(state, human, plan.orders, config);
    if (plan.orders.length > before) message = `${plan.orders.length - before} Route(n) laufen weiter (1 Feld je Runde).`;
    showPlanned();
    for (const p of state.players) if (p.id !== human) plan.ready[p.id] = true;
    if (!humanAlive()) {
      plan.ready[human] = true;
      plan.startedAtMs = ms() - config.roundDurationSec * 1000 + A.spectatePause * 1000; // kurze Pause
    }
    refresh();
  }

  /** Pfeile der eigenen Befehle (mit Helm in der Mitte); Routen zeigen den Rest des Weges blass. */
  function ownArrows(extra = []) {
    const color = d.colors[human];
    const list = [];
    for (const o of [...plan.orders.filter((x) => x.playerId === human), ...extra]) {
      list.push({ from: o.from, to: o.to, troops: o.troops, color, civ: human });
      const rest = o.route ?? [];
      for (let i = 1; i < rest.length; i++) list.push({ from: rest[i - 1], to: rest[i], color, ghost: true });
    }
    return list;
  }

  /** Geplante eigene Befehle anzeigen: Pfeile + am Start nur noch die Rest-Truppen. */
  function showPlanned(extra = []) {
    d.arrows.set(ownArrows(extra));
    d.setPlanned?.(plan ? plan.orders.filter((o) => o.playerId === human) : []);
  }

  const canOrder = () => mode === 'planning' && !paused && humanAlive() && !plan.ready[human]
    && d.picker.stage === 'closed';

  /**
   * Liegt unter dem Finger ein eigener Helm mit verfügbaren Truppen? (Start eines Helm-Zugs)
   * Gesucht wird der nächste eigene Helm innerhalb von view.touch.helmetGrabPx.
   */
  function dragStartAt(x, y) {
    if (!canOrder()) return null;
    const state = d.getState();
    let best = null;
    for (const t of state.territories) {
      if (t.owner !== human) continue;
      const available = availableTroops(state, plan.orders, human, t.id);
      if (available < 1) continue;
      const p = d.screenOf(t.id);
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist <= config.view.touch.helmetGrabPx && (!best || dist < best.dist)) best = { id: t.id, available, dist };
    }
    if (!best) return null;
    source = best.id;
    d.select(best.id);
    message = `${tName(best.id)}: ${best.available} Truppe(n) – ziehe den Helm auf das Ziel.`;
    refresh();
    return { id: best.id, troops: best.available, color: '#' + d.colors[human].toString(16).padStart(6, '0') };
  }

  /** Gebiet unter dem Finger beim Ziehen → Hinweistext + Vorschau-Pfeile. */
  function hoverAt(x, y) {
    if (mode !== 'planning' || source === null) return '';
    const state = d.getState();
    const id = d.pickAt(x, y);
    if (id === null || id === source) { showPlanned(); d.select(source); return ''; }
    const draft = routeDraft(state, human, source, id, config);
    if (!draft) return `${tName(id)}: kein Weg dorthin.`;
    d.select(id);
    const available = availableTroops(state, plan.orders, human, source);
    showPlanned([{ from: source, to: draft.to, troops: available, route: draft.route }]);
    return describe(draft, id);
  }

  /** Kurzbeschreibung eines Ziels: Felder, Verteidigung des 1. Schritts, Kampf-Stopp. */
  function describe(draft, id) {
    const state = d.getState();
    const steps = draft.path.length - 1;
    let text = `→ ${tName(id)}`;
    if (steps > 1) text += ` · ${steps} Felder (1 je Runde)`;
    if (state.territories[draft.to].owner !== human) {
      const def = defenseOf(state, draft.to, config);
      text += ` · ${steps > 1 ? `1. Schritt ${tName(draft.to)}: ` : ''}Verteidigung ${def.total}`;
      if (def.walls) text += ` (${def.walls} ${state.map.territories[draft.to].capitalOf ? 'Mauer' : 'Fort'})`;
      if (def.resting) text += `, ${def.resting} ruhen`;
      if (steps > 1) text += ' – nach einem Kampf endet die Route';
    }
    return text;
  }

  let pending = null; // { draft, target } – wartet auf „Alle bewegen?“

  /** Helm losgelassen → Ziel prüfen und das Popup „Alle bewegen?“ öffnen. */
  function dropAt(x, y) {
    if (mode !== 'planning' || source === null) return { ok: false, reason: '' };
    const state = d.getState();
    const id = d.pickAt(x, y);
    if (id === null || id === source) return { ok: false, reason: '' };
    const draft = routeDraft(state, human, source, id, config);
    if (!draft) return { ok: false, reason: `${tName(id)}: kein Weg dorthin.` };
    const available = availableTroops(state, plan.orders, human, source);
    pending = { draft, target: id };
    showPlanned([{ from: source, to: draft.to, troops: available, route: draft.route }]);
    d.picker.open({ title: `${tName(source)} → ${tName(id)}`, detail: describe(draft, id), available });
    return { ok: true };
  }

  /** „Ja“ bzw. „Bestätigen“ im Popup → Befehl (1. Schritt + Route) setzen. */
  function confirmOrder(troops) {
    if (mode !== 'planning' || source === null || !pending || paused) return;
    const { draft, target } = pending;
    const res = planOrder(d.getState(), plan,
      { playerId: human, from: source, to: draft.to, troops, route: draft.route }, ms(), config);
    if (!res.ok) { d.picker.showError(res.reason); return; }
    plan = res.plan;
    message = draft.route
      ? `Route ${tName(source)} → ${tName(target)} (${troops}): ${draft.path.length - 1} Felder, 1 je Runde.`
      : `Befehl ${tName(source)} → ${tName(target)} (${troops}) bestätigt.`;
    d.picker.close();
    pending = null;
    source = null;
    d.select(null);
    showPlanned();
    refresh();
  }

  function cancelPick(reason = '') {
    pending = null;
    source = null;
    d.select(null);
    if (plan) showPlanned();
    message = reason;
    refresh();
  }

  function resetOrders() {
    if (mode !== 'planning' || paused) return;
    plan = resetPlayerOrders(plan, human);
    showPlanned();
    message = 'Alle Befehle dieser Runde zurückgesetzt.';
    refresh();
  }

  function ready() {
    if (mode !== 'planning' || paused) return;
    plan = markReady(plan, human);
    d.picker.close();
    resolve();
  }

  // --- Antippen ------------------------------------------------------------------------
  function tap(id) {
    const state = d.getState();
    if (mode === 'setup') {
      if (id === null) return;
      const check = canPlaceFort(state, human, id);
      if (!check.ok) { message = check.reason; d.select(id); refresh(); return; } // Info zeigen
      const next = placeFort(state, human, id, config);
      d.setState(next);
      message = `Fort in ${tName(id)} gebaut.`;
      if (next.phase === 'planning') startRound(); else refresh();
      return;
    }
    if (mode !== 'planning' || !humanAlive() || plan.ready[human] || paused) { d.select(id); return; }

    if (paused || d.picker.stage !== 'closed') return; // Pause oder Popup offen: keine Eingaben
    // Antippen zeigt nur die Info-Karte; Befehle entstehen durch Ziehen des Helms
    source = null;
    d.select(id === d.getSelected?.() ? null : id);
    if (id !== null && state.territories[id].owner === human) {
      const available = availableTroops(state, plan.orders, human, id);
      message = available > 0 ? `${tName(id)}: ${available} Truppe(n) – ziehe den Helm auf ein Ziel.`
        : `${tName(id)}: keine verfügbaren Truppen (ruhend oder schon verplant).`;
    } else message = '';
    refresh();
  }

  // --- Ausführung ---------------------------------------------------------------------
  function resolve() {
    const state = d.getState();
    const seed = state.seed * 17 + state.round * 104729;
    result = resolveRound(state, plan.orders, seed, config);
    queue = [...result.events];
    mode = 'replay';
    d.setPlanned?.([]);
    source = null;
    d.select(null);
    d.picker.close();
    d.arrows.set([]);
    message = '';
    stepEndsAt = now;
    refresh();
  }

  /** Nächstes Ereignis abspielen; gibt seine Dauer zurück (0 = sofort). */
  function play(e) {
    const shown = d.getState();
    const viewer = d.getViewer();
    const visible = visibleTroopIds(shown, viewer);
    const seen = e.from === undefined || visible.has(e.from) || visible.has(e.to);
    const apply = () => d.setState(applyEvent(d.getState(), e));
    const at = (sec, run) => later.push({ at: now + sec, run });
    const color = d.colors[e.playerId] ?? 0xffffff;

    switch (e.type) {
      case 'move': {
        if (!seen) { apply(); return 0; }
        const m = dur(A.march);
        d.arrows.set([{ from: e.from, to: e.to, troops: e.troops, color }]);
        d.fx.march(e.from, e.to, e.playerId, e.troops, m);
        message = `${civName(e.playerId)} verschiebt ${e.troops} nach ${tName(e.to)}.`
          + (e.routeLeft ? ` Route: noch ${e.routeLeft} Feld(er).` : '');
        at(m, apply);
        return m;
      }
      case 'battle': {
        if (!seen) { apply(); return 0; }
        const m = dur(A.march);
        const b = dur(A.battle);
        d.arrows.set([{ from: e.from, to: e.to, troops: e.sent, color }]);
        d.fx.march(e.from, e.to, e.playerId, e.sent, m);
        message = `${civName(e.playerId)} greift ${tName(e.to)} an (${e.sent} gegen ${e.walls ? e.walls + ' + ' : ''}${e.defenders}).`;
        at(m, () => {
          if (e.walls > 0) d.walls.onAttack(e.to);
          d.fx.battle(e.from, e.to, e.playerId, e.defender, battleResultText(e), b);
          message = `Kampf um ${tName(e.to)}: ${battleResultText(e)}`
            + (e.attackerWon ? ' – erobert!' : e.retreated ? ' – Rückzug!' : ' – abgewehrt!')
            + (e.routeStopped ? ' Die Route endet hier.' : '');
          refresh();
        });
        at(m + b * 0.6, apply);
        return m + b;
      }
      case 'conquer': {
        if (!seen) { apply(); return 0; }
        const f = dur(A.flash);
        if (e.fought) {
          apply();
          d.fx.flash(e.to, color, f);
          return f;
        }
        const m = dur(A.march);
        d.arrows.set([{ from: e.from, to: e.to, troops: e.troops, color }]);
        d.fx.march(e.from, e.to, e.playerId, e.troops, m);
        message = `${civName(e.playerId)} besetzt ${tName(e.to)}.`;
        at(m, () => { apply(); d.fx.flash(e.to, color, f); });
        return m + f;
      }
      case 'retreat': {
        if (!seen) { apply(); return 0; }
        const r = dur(A.retreat);
        d.fx.march(e.to, e.from, e.playerId, e.troops, r);
        d.fx.toast(e.from, 'Rückzug', '#5a3a1a', r);
        at(r, apply);
        return r;
      }
      case 'eliminated': {
        const cap = shown.map.territories.find((t) => t.capitalOf === e.player).id;
        message = `${civName(e.player)} ist gefallen! ${civName(e.by)} übernimmt.`;
        apply();
        d.fx.toast(cap, `${getCiv(e.player).shortName} fällt!`, hex(e.by), dur(A.eliminated));
        return dur(A.eliminated);
      }
      default:
        apply();
        return 0;
    }
  }

  function finishReplay() {
    d.fx.clear();
    later = [];
    d.arrows.set([]);
    d.setState(result.state); // echter Endzustand inkl. Produktion
    result = null;
    const state = d.getState();
    if (state.phase === 'over') {
      mode = 'over';
      const win = state.winner === human;
      d.endScreen.show({
        title: win ? 'Sieg!' : 'Niederlage',
        text: win ? `${civName(human)} beherrscht die Welt nach ${state.round - 1} Runden.`
          : `${civName(state.winner)} hat die Welt erobert.`,
        canWatch: false,
        win,
      });
      refresh();
      return;
    }
    if (!humanAlive() && !spectating && !lostShown) {
      lostShown = true;
      mode = 'over';
      const by = state.eliminated.find((e) => e.player === human)?.by;
      d.endScreen.show({
        title: 'Niederlage',
        text: `Deine Hauptstadt ist gefallen${by ? ` – ${civName(by)} hat sie erobert` : ''}.`,
        canWatch: true,
        win: false,
      });
      refresh();
      return;
    }
    startRound();
  }

  function watch() {
    spectating = true;
    d.endScreen.show(null);
    d.setViewer(null);
    startRound();
  }

  // --- Pro Bild ---------------------------------------------------------------------
  let lastShownSecond = -1;
  function tick(tSec) {
    now = tSec;
    if (later.length) {
      const due = later.filter((l) => l.at <= now);
      later = later.filter((l) => l.at > now);
      for (const l of due) l.run();
    }
    if (mode === 'planning') {
      if (isPlanningOver(d.getState(), plan, ms(), config)) { resolve(); return; }
      const sec = Math.ceil(timeLeftMs(plan, ms(), config) / 1000);
      if (sec !== lastShownSecond) { lastShownSecond = sec; refresh(); }
    } else if (mode === 'replay' && now >= stepEndsAt && !later.length) {
      if (!queue.length) { finishReplay(); return; }
      let step = 0;
      while (queue.length && step === 0) step = play(queue.shift()); // Unsichtbares sofort
      stepEndsAt = now + step + (step ? dur(A.gap) : 0);
      refresh();
    }
  }

  // --- Anzeige der Rundenleiste ---------------------------------------------------------
  function refresh() {
    const state = d.getState();
    const round = state.round;
    if (mode === 'setup') {
      const left = getPlayer(state, human).fortsToPlace;
      d.roundBar.show({
        title: `Forts setzen · noch ${left}`,
        sub: message || 'Tippe ein eigenes Gebiet (nicht die Hauptstadt), um dort ein Fort zu bauen.',
      });
    } else if (mode === 'planning') {
      const mine = plan.orders.filter((o) => o.playerId === human).length;
      const total = config.roundDurationSec * 1000;
      d.roundBar.show({
        title: spectating ? `Zuschauen · Runde ${round}` : `Runde ${round} · Planung`,
        sub: paused ? 'Pausiert – die Uhr steht. Drücke „Weiter“, um fortzufahren.'
          : spectating ? 'Die KIs planen …'
            : message || (mine ? `${mine} Befehl(e) geplant. „Fertig“, wenn du bereit bist.`
              : 'Ziehe einen deiner Helme auf ein Ziel.'),
        timeLeftMs: spectating ? null : timeLeftMs(plan, ms(), config),
        totalMs: total,
        canReady: !spectating && humanAlive() && !paused,
        canReset: !spectating && mine > 0 && !paused,
        canPause: true,
        paused,
      });
    } else if (mode === 'replay') {
      d.roundBar.show({
        title: `${spectating ? 'Zuschauen · ' : ''}Runde ${round} · Ausführung`,
        sub: paused ? 'Pausiert – die Ausführung steht.' : message,
        showFast: !paused,
        fastOn: fast,
        canPause: true,
        paused,
      });
    } else {
      d.roundBar.show({ title: 'Spielende', sub: '' });
    }
    d.onRefresh?.();
  }

  return {
    newGame, tap, tick, watch,
    resetOrders, ready, hoverAt, dropAt, cancelPick, dragStartAt, confirmOrder,
    /** Pause an/aus: Uhr und Animationen stehen (Spielzeit in main.js), Befehle gesperrt. */
    togglePause() {
      if (mode !== 'planning' && mode !== 'replay') return;
      paused = !paused;
      if (paused) { d.picker.close(); pending = null; source = null; d.select(null); if (plan && mode === 'planning') showPlanned(); }
      d.onPause?.(paused);
      refresh();
    },
    get paused() { return paused; },
    toggleFast() { fast = !fast; refresh(); },
    /** Testhilfe: Planung sofort beenden. */
    finishNow() { if (mode === 'planning') resolve(); },
    get mode() { return mode; },
    get plan() { return plan; },
  };
}
