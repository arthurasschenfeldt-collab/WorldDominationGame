/*
 * Popup nach dem Helm-Ziehen: „Alle X Truppen bewegen?“
 *   Ja         → Befehl mit allen verfügbaren Truppen
 *   Anpassen   → Regler (Slider, − / +, Hälfte, Alle) → „Bestätigen“
 *   ×          → abbrechen, nichts passiert
 * Die Komponente ändert keinen Spielzustand; sie meldet onConfirm(troops) bzw. onCancel().
 */
const ICON = {
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M6 12h12M12 6v12"/>',
  tune: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
};
const svg = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

export function createTroopPicker(root, actions) {
  const panel = document.createElement('section');
  panel.id = 'troop-picker';
  panel.className = 'panel';
  panel.hidden = true;

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'panel__close';
  close.setAttribute('aria-label', 'Abbrechen');
  close.textContent = '×';
  close.addEventListener('click', () => cancel());

  const title = document.createElement('div');
  title.className = 'troop-picker__title';
  const sub = document.createElement('div');
  sub.className = 'troop-picker__sub';
  const question = document.createElement('div');
  question.className = 'troop-picker__question';

  const mk = (cls, html, label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'troop-picker__btn ' + cls;
    b.innerHTML = html; // feste eigene Inhalte
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  };

  // Stufe 1: Frage „Alle bewegen?“
  const yes = mk('is-primary', svg('ok') + '<span>Ja</span>', 'Ja, alle bewegen', () => actions.onConfirm(max));
  const adjust = mk('is-text', svg('tune') + '<span>Anpassen</span>', 'Truppenzahl anpassen', () => showAdjust());
  const askRow = document.createElement('div');
  askRow.className = 'troop-picker__row';
  askRow.append(adjust, yes);

  // Stufe 2: Regler
  const value = document.createElement('div');
  value.className = 'troop-picker__value';
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.className = 'troop-picker__slider';
  slider.min = '1';
  slider.step = '1';
  slider.setAttribute('aria-label', 'Anzahl der Truppen');
  slider.addEventListener('input', () => setTroops(Number(slider.value)));
  const minus = mk('', svg('minus'), 'Eine Truppe weniger', () => setTroops(troops - 1));
  const plus = mk('', svg('plus'), 'Eine Truppe mehr', () => setTroops(troops + 1));
  const half = mk('is-text', 'Hälfte', 'Hälfte der Truppen', () => setTroops(Math.ceil(max / 2)));
  const all = mk('is-text', 'Alle', 'Alle Truppen', () => setTroops(max));
  const confirm = mk('is-primary is-wide', svg('ok') + '<span>Bestätigen</span>', 'Befehl bestätigen', () => actions.onConfirm(troops));
  const sliderRow = document.createElement('div');
  sliderRow.className = 'troop-picker__row';
  sliderRow.append(minus, slider, plus);
  const quickRow = document.createElement('div');
  quickRow.className = 'troop-picker__row';
  quickRow.append(half, all);
  const adjustBox = document.createElement('div');
  adjustBox.append(value, sliderRow, quickRow, confirm);

  const error = document.createElement('div');
  error.className = 'troop-picker__error';

  panel.append(close, title, sub, question, askRow, adjustBox, error);
  root.appendChild(panel);

  let stage = 'closed'; // 'closed' | 'ask' | 'adjust'
  let troops = 1;
  let max = 1;

  function setTroops(n) {
    troops = Math.max(1, Math.min(max, Math.round(n)));
    slider.value = String(troops);
    value.textContent = String(troops);
    minus.disabled = troops <= 1;
    plus.disabled = troops >= max;
  }

  /**
   * Popup öffnen.
   * @param {{ title: string, detail?: string, available: number }} o
   */
  function open(o) {
    max = Math.max(1, o.available);
    slider.max = String(max);
    setTroops(max);
    title.textContent = o.title;
    sub.textContent = o.detail || '';
    question.textContent = `Alle ${max} Truppe(n) bewegen?`;
    error.textContent = '';
    stage = 'ask';
    question.hidden = false;
    askRow.hidden = false;
    adjustBox.hidden = true;
    panel.hidden = false;
  }

  function showAdjust() {
    if (stage !== 'ask') return;
    stage = 'adjust';
    question.hidden = true;
    askRow.hidden = true;
    adjustBox.hidden = false;
  }

  function closePanel() {
    stage = 'closed';
    panel.hidden = true;
  }

  function cancel() {
    closePanel();
    actions.onCancel();
  }

  return {
    open,
    close: closePanel,
    cancel,
    showAdjust,
    setTroops,
    showError(text) { error.textContent = text; },
    /** Testhilfe: „Ja“ bzw. „Bestätigen“ drücken. */
    confirm() { actions.onConfirm(stage === 'adjust' ? troops : max); },
    get stage() { return stage; },
    get troops() { return troops; },
    get max() { return max; },
  };
}
