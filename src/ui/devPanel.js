/*
 * Vorschau-Panel (nur zum Testen in Meilenstein 2).
 * Öffnet sich über den kleinen 🧪-Knopf oben rechts.
 *
 * Alle Aktionen werden als Callbacks nach main.js gemeldet – das Panel
 * selbst verändert keinen Spielzustand.
 */

/**
 * @param {HTMLElement} root
 * @param {{ onToggleSleepDemo, onToggleSleepSelected, onTroops(delta), onReroll }} actions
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

  const hint = document.createElement('div');
  hint.className = 'panel__hint';

  const btn = (label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'panel__button';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };

  const sleepDemo = btn('💤 Schlaf auf Testfeldern: AN', actions.onToggleSleepDemo);
  const sleepSel = btn('💤 Gewähltes Feld schlafen lassen', actions.onToggleSleepSelected);
  const plus = btn('+1 Truppe', () => actions.onTroops(1));
  const minus = btn('−1 Truppe', () => actions.onTroops(-1));
  const reroll = btn('🎲 Neue Truppenzahlen', actions.onReroll);

  const troopRow = document.createElement('div');
  troopRow.className = 'panel__row';
  troopRow.append(minus, plus);

  panel.append(heading, sleepDemo, sleepSel, troopRow, reroll, hint);
  root.append(toggle, panel);

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });

  /** Beschriftungen an den aktuellen Zustand anpassen. */
  function refresh({ sleepDemoOn, selectedTile }) {
    sleepDemo.textContent = `💤 Schlaf auf Testfeldern: ${sleepDemoOn ? 'AN' : 'AUS'}`;
    const hasSel = !!selectedTile;
    sleepSel.disabled = !hasSel;
    plus.disabled = !hasSel;
    minus.disabled = !hasSel;
    sleepSel.textContent = hasSel && selectedTile.resting > 0
      ? '☀️ Gewähltes Feld aufwecken'
      : '💤 Gewähltes Feld schlafen lassen';
    hint.textContent = hasSel
      ? 'Tipp: Schlaf zeigt sich nur, wenn mindestens 1 Truppe auf dem Feld steht.'
      : 'Tippe ein Feld an, um es hier zu verändern.';
  }

  return { refresh };
}
