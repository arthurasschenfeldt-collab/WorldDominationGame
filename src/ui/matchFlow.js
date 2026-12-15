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
import { applyEvent, battleResultText } from '../game/replay.js';
import { visibleTroopIds } from '../game/visibility.js';
import { getCiv, CIVILIZATIONS } from '../game/civilizations.js';

/**
 * @param {object} d Abhängigkeiten:
 *   config, colors (CIV_COLORS), setState(state), getState(), setViewer(id|null), getViewer(),
 *   select(id|null), arrows, fx, walls, roundBar, orderCard, endScreen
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
  let target = null;
  let message = '';
  let spectating = false;
  let fast = false;
  let lostShown = false;
  // Ausführphase
  let queue = [];
  let result = null;
  let stepEndsAt = 0;
  let later = [];            // [{ at, run }] verzögerte Teil-Animationen

  const humanAlive = () => !!getPlayer(d.getState(), human)?.alive;
  const ms = () => now * 1000;
  const dur = (sec) => (fast ? sec * A.fastFactor : sec);

  // --- Spielstart ------------------------------------------------------------------
  function newGame() {
    gameNo++;
    d.fx.clear();
    later = [];
    queue = [];
    spectating = false;
    lostShown = false;
    source = target = null;
    d.orderCard.close();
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
    source = target = null;
    message = '';
    d.select(null);
    d.arrows.set([]);
    plan = startPlanning(state, ms());
    // KI-Befehle sofort berechnen; ihre Klickzeiten sind simuliert (A5) → Reihenfolge via orderSeq
    const seed = state.seed * 31 + state.round * 7919;
    plan.orders = planAllAiOrders(state, human, seed, config);
    for (const p of state.players) if (p.id !== human) plan.ready[p.id] = true;
    if (!humanAlive()) {
      plan.ready[human] = true;
      plan.startedAtMs = ms() - config.roundDurationSec * 1000 + A.spectatePause * 1000; // kurze Pause
    }
    refresh();
  }

  function ownArrows() {
    return plan.orders.filter((o) => o.playerId === human)
      .map((o) => ({ from: o.from, to: o.to, troops: o.troops, color: d.colors[human] }));
  }

  function confirmOrder(troops) {
    if (mode !== 'planning' || source === null || target === null) return;
    const res = planOrder(d.getState(), plan, { playerId: human, from: source, to: target, troops }, ms(), config);
    if (!res.ok) { d.orderCard.showError(res.reason); return; }
    plan = res.plan;
    d.arrows.set(ownArrows());
    d.orderCard.close();
    message = `Befehl ${tName(source)} → ${tName(target)} (${troops}) bestätigt.`;
    source = target = null;
    d.select(null);
    refresh();
  }

  function resetOrders() {
    if (mode !== 'planning') return;
    plan = resetPlayerOrders(plan, human);
    d.arrows.set(ownArrows());
    message = 'Alle Befehle dieser Runde zurückgesetzt.';
    refresh();
  }

  function ready() {
    if (mode !== 'planning') return;
    plan = markReady(plan, human);
    d.orderCard.close();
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
    if (mode !== 'planning' || !humanAlive() || plan.ready[human]) { d.select(id); return; }

    d.orderCard.close();
    if (id === null) { source = null; d.select(null); refresh(); return; }
    const isOwn = state.territories[id].owner === human;
    if (source !== null && id !== source && state.map.territories[source].neighbors.includes(id)) {
      // Ziel gewählt → Befehlskarte
      const available = availableTroops(state, plan.orders, human, source);
      if (available < 1) { message = `In ${tName(source)} sind keine Truppen mehr verfügbar.`; refresh(); return; }
      target = id;
      const isAttack = !isOwn;
      d.orderCard.open({
        fromName: tName(source),
        toName: tName(id),
        isAttack,
        available,
        defense: isAttack ? defenseOf(state, id, config) : null,
        wallLabel: state.map.territories[id].capitalOf ? 'Mauer' : 'Fort',
        restingPercent: Math.round(config.restingDefenseMultiplier * 100),
      });
      return;
    }
    if (isOwn && id !== source) {
      source = id;
      d.select(id);
      const available = availableTroops(state, plan.orders, human, id);
      message = available > 0
        ? `${tName(id)}: ${available} Truppe(n) verfügbar – tippe ein Nachbargebiet als Ziel.`
        : `${tName(id)}: keine verfügbaren Truppen (ruhend oder schon verplant).`;
    } else {
      source = null;
      d.select(id === d.getSelected?.() ? null : id);
      message = '';
    }
    refresh();
  }

  // --- Ausführung ---------------------------------------------------------------------
  function resolve() {
    const state = d.getState();
    const seed = state.seed * 17 + state.round * 104729;
    result = resolveRound(state, plan.orders, seed, config);
    queue = [...result.events];
    mode = 'replay';
    source = target = null;
    d.select(null);
    d.orderCard.close();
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
        message = `${civName(e.playerId)} verschiebt ${e.troops} nach ${tName(e.to)}.`;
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
            + (e.attackerWon ? ' – erobert!' : e.retreated ? ' – Rückzug!' : ' – abgewehrt!');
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
        sub: spectating ? 'Die KIs planen …'
          : message || (mine ? `${mine} Befehl(e) geplant. „Fertig“, wenn du bereit bist.`
            : 'Tippe dein Gebiet, dann ein Nachbargebiet.'),
        timeLeftMs: spectating ? null : timeLeftMs(plan, ms(), config),
        totalMs: total,
        canReady: !spectating && humanAlive(),
        canReset: !spectating && mine > 0,
      });
    } else if (mode === 'replay') {
      d.roundBar.show({
        title: `${spectating ? 'Zuschauen · ' : ''}Runde ${round} · Ausführung`,
        sub: message,
        showFast: true,
        fastOn: fast,
      });
    } else {
      d.roundBar.show({ title: 'Spielende', sub: '' });
    }
    d.onRefresh?.();
  }

  return {
    newGame, tap, tick, watch,
    confirmOrder, resetOrders, ready,
    toggleFast() { fast = !fast; refresh(); },
    cancelOrder() { d.orderCard.close(); target = null; refresh(); },
    /** Testhilfe: Planung sofort beenden. */
    finishNow() { if (mode === 'planning') resolve(); },
    get mode() { return mode; },
    get plan() { return plan; },
  };
}
