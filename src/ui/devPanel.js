/*
 * Vorschau-Panel (nur zum Testen). Öffnet sich über den 🧪-Knopf oben rechts.
 * Alle Aktionen werden als Callbacks nach main.js gemeldet – das Panel
 * selbst verändert keinen Spielzustand.
 */

/**
 * @param {HTMLElement} root
 * @param {{ onCycleViewer, onTestRound, onToggleSleepDemo, onToggleSleepSelected,
 *           onTroops(delta), onNewGame }} actions
 */
export function createDevPanel(root, actions) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'btn-dev';
  toggle.className = 'hud-button';
  toggle.setAttribute('aria-label', 'Vorschau-Panel öffnen');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.textContent = '🧪';

  const panel = document.createElement('section');
  panel.id = 'dev-panel';
  panel.className = 'panel';
  panel.hidden = true;

  const heading = document.createElement('div');
  heading.className = 'panel__heading';
  heading.textContent = 'Vorschau (Test)';

  const info = document.createElement('div');
  info.className = 'panel__hint';

  const btn = (label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'panel__button';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };

  const viewer = btn('👁 Ansicht als: Rom', actions.onCycleViewer);
  const testRound = btn('🎲 Testrunde (Zufallszüge)', actions.onTestRound);
  const sleepDemo = btn('💤 Schlaf-Demo: AN', actions.onToggleSleepDemo);
  const sleepSel = btn('💤 Gewähltes Gebiet schlafen lassen', actions.onToggleSleepSelected);
  const plus = btn('+1 Truppe', () => actions.onTroops(1));
  const minus = btn('−1 Truppe', () => actions.onTroops(-1));
  const newGame = btn('↺ Neues Spiel', actions.onNewGame);

  const troopRow = document.createElement('div');
  troopRow.className = 'panel__row';
  troopRow.append(minus, plus);

  panel.append(heading, viewer, testRound, sleepDemo, sleepSel, troopRow, newGame, info);
  root.append(toggle, panel);

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });

  /** Beschriftungen an den aktuellen Zustand anpassen. */
  function refresh({ viewerName, sleepDemoOn, selected, lastRound }) {
    viewer.textContent = `👁 Ansicht als: ${viewerName}`;
    sleepDemo.textContent = `💤 Schlaf-Demo: ${sleepDemoOn ? 'AN' : 'AUS'}`;
    const hasSel = !!selected;
    sleepSel.disabled = !hasSel;
    plus.disabled = !hasSel;
    minus.disabled = !hasSel;
    sleepSel.textContent = hasSel && selected.resting > 0
      ? '☀️ Gewähltes Gebiet aufwecken'
      : '💤 Gewähltes Gebiet schlafen lassen';
    info.textContent = lastRound || (hasSel
      ? 'Tipp: Schlaf zeigt sich nur bei mindestens 1 sichtbaren Truppe.'
      : 'Tippe ein Gebiet an, um es hier zu verändern.');
  }

  return { refresh };
}
