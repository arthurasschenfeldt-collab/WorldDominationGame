/*
 * Befehlskarte (unten in der Mitte): Truppenzahl wählen (− / + / Alle) und mit ✓ bestätigen.
 * Bei einem Angriff zeigt sie die Verteidigung des Ziels (Mauer/Fort + Truppen, Zzz-Malus).
 * Die Karte selbst ändert keinen Zustand: ✓ meldet { troops } an den Ablauf.
 */
const ICON = {
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M6 12h12M12 6v12"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

/**
 * @param {HTMLElement} root
 * @param {{ onConfirm(troops: number), onCancel() }} actions
 */
export function createOrderCard(root, actions) {
  const card = document.createElement('section');
  card.id = 'order-card';
  card.className = 'panel';
  card.hidden = true;

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'panel__close';
  close.setAttribute('aria-label', 'Befehl abbrechen');
  close.textContent = '×';
  close.addEventListener('click', () => actions.onCancel());

  const title = document.createElement('div');
  title.className = 'order-card__title';
  const kind = document.createElement('div');
  kind.className = 'order-card__kind';
  const enemy = document.createElement('div');
  enemy.className = 'order-card__enemy';

  const row = document.createElement('div');
  row.className = 'order-card__row';
  const mk = (cls, html, label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'order-card__btn ' + cls;
    b.innerHTML = html;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  };
  const value = document.createElement('div');
  value.className = 'order-card__value';
  const minus = mk('', svg('minus'), 'Eine Truppe weniger', () => setTroops(troops - 1));
  const plus = mk('', svg('plus'), 'Eine Truppe mehr', () => setTroops(troops + 1));
  const all = mk('is-all', 'Alle', 'Alle Truppen', () => setTroops(max));
  const ok = mk('is-ok', svg('ok'), 'Befehl bestätigen', () => actions.onConfirm(troops));
  row.append(minus, value, plus, all, ok);

  const error = document.createElement('div');
  error.className = 'order-card__error';

  card.append(close, title, kind, enemy, row, error);
  root.appendChild(card);

  let troops = 1;
  let max = 1;
  function setTroops(n) {
    troops = Math.max(1, Math.min(max, n));
    value.textContent = String(troops);
    minus.disabled = troops <= 1;
    plus.disabled = troops >= max;
  }

  /**
   * @param {{ fromName, toName, isAttack: boolean, available: number,
   *           defense: {walls, troops, resting, effective, total}|null, wallLabel: string,
   *           restingPercent: number }} o
   */
  function open(o) {
    title.textContent = `${o.fromName} → ${o.toName}`;
    kind.textContent = o.isAttack ? `Angriff · ${o.available} verfügbar` : `Verschieben · ${o.available} verfügbar`;
    kind.classList.toggle('is-attack', o.isAttack);
    if (o.isAttack && o.defense) {
      const d = o.defense;
      const parts = [];
      if (d.walls) parts.push(`${d.walls} ${o.wallLabel}`);
      parts.push(`${d.troops} Truppen`);
      let text = `Verteidigung: ${parts.join(' + ')}`;
      if (d.resting > 0) text += ` (${d.resting} ruhen → zählen ${o.restingPercent} %)`;
      text += ` = Stärke ${d.total}`;
      enemy.textContent = text;
      enemy.hidden = false;
    } else {
      enemy.hidden = true;
    }
    max = Math.max(1, o.available);
    setTroops(o.isAttack ? Math.min(max, (o.defense?.total ?? 0) + 1) : max);
    error.textContent = '';
    card.hidden = false;
  }

  return {
    open,
    close() { card.hidden = true; },
    showError(text) { error.textContent = text; },
    get isOpen() { return !card.hidden; },
  };
}
