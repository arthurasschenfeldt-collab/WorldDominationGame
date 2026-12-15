/*
 * Truppen-Auswahl in 2 Schritten (ersetzt die alte Befehlskarte):
 *   1. Regler (Slider) in der Bildschirmmitte: Anzahl der Truppen festlegen → „Weiter“
 *   2. Drag & Drop: Die Truppen-Marke mit dem Finger auf das Ziel ziehen (auch weiter
 *      entfernte Ziele – dann wird eine Route geplant). Antippen des Ziels geht ebenfalls.
 * Das Kreuz (×) bricht in jedem Schritt ab und kehrt sauber zum Normalzustand zurück.
 *
 * Die Komponente ändert keinen Spielzustand. Sie fragt den Ablauf:
 *   onHover(x, y) → Hinweistext für das Gebiet unter dem Finger (oder '')
 *   onDrop(x, y)  → { ok, reason }   (ok = Befehl gesetzt, Auswahl schließt sich)
 *   onCancel()
 */
const ICON = {
  next: '<path d="M5 12h12M13 7l5 5-5 5"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M6 12h12M12 6v12"/>',
};
const svg = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

export function createTroopPicker(root, actions) {
  // --- Schritt 1: Regler in der Mitte ---------------------------------------------
  const panel = document.createElement('section');
  panel.id = 'troop-picker';
  panel.className = 'panel';
  panel.hidden = true;

  const closeBtn = () => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'panel__close';
    b.setAttribute('aria-label', 'Abbrechen');
    b.textContent = '×';
    b.addEventListener('click', () => cancel());
    return b;
  };
  const title = document.createElement('div');
  title.className = 'troop-picker__title';
  const sub = document.createElement('div');
  sub.className = 'troop-picker__sub';
  const value = document.createElement('div');
  value.className = 'troop-picker__value';
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.className = 'troop-picker__slider';
  slider.min = '1';
  slider.step = '1';
  slider.setAttribute('aria-label', 'Anzahl der Truppen');
  slider.addEventListener('input', () => setTroops(Number(slider.value)));

  const mk = (cls, html, label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'troop-picker__btn ' + cls;
    b.innerHTML = html; // feste eigene Inhalte
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  };
  const minus = mk('', svg('minus'), 'Eine Truppe weniger', () => setTroops(troops - 1));
  const plus = mk('', svg('plus'), 'Eine Truppe mehr', () => setTroops(troops + 1));
  const half = mk('is-text', 'Hälfte', 'Hälfte der Truppen', () => setTroops(Math.ceil(max / 2)));
  const all = mk('is-text', 'Alle', 'Alle Truppen', () => setTroops(max));
  const next = mk('is-next', svg('next') + '<span>Weiter: aufs Ziel ziehen</span>', 'Weiter zum Ziehen', () => startDrag());

  const sliderRow = document.createElement('div');
  sliderRow.className = 'troop-picker__row';
  sliderRow.append(minus, slider, plus);
  const quickRow = document.createElement('div');
  quickRow.className = 'troop-picker__row';
  quickRow.append(half, all);
  panel.append(closeBtn(), title, sub, value, sliderRow, quickRow, next);

  // --- Schritt 2: Drag & Drop ------------------------------------------------------
  const overlay = document.createElement('div');
  overlay.id = 'drag-layer';
  overlay.hidden = true;
  const banner = document.createElement('section');
  banner.id = 'drag-banner';
  banner.className = 'panel';
  const bannerText = document.createElement('div');
  bannerText.className = 'drag-banner__text';
  const bannerHint = document.createElement('div');
  bannerHint.className = 'drag-banner__hint';
  banner.append(closeBtn(), bannerText, bannerHint);
  const token = document.createElement('div');
  token.className = 'drag-token';
  overlay.append(token);
  root.append(panel, overlay, banner);
  banner.hidden = true;

  let stage = 'closed'; // 'closed' | 'slider' | 'drag'
  let troops = 1;
  let max = 1;
  let home = { x: 0, y: 0 };
  let dragging = null; // pointerId
  let getHome = () => home;

  function setTroops(n) {
    troops = Math.max(1, Math.min(max, Math.round(n)));
    slider.value = String(troops);
    value.textContent = String(troops);
    minus.disabled = troops <= 1;
    plus.disabled = troops >= max;
    token.textContent = String(troops);
  }

  function placeToken(x, y) {
    token.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  /**
   * Regler öffnen.
   * @param {{ name: string, available: number, homeScreen: () => {x, y} }} o
   */
  function open(o) {
    max = Math.max(1, o.available);
    getHome = o.homeScreen;
    title.textContent = o.name;
    sub.textContent = `${o.available} Truppe(n) verfügbar – wie viele sollen ziehen?`;
    slider.max = String(max);
    setTroops(max);
    stage = 'slider';
    panel.hidden = false;
    overlay.hidden = true;
    banner.hidden = true;
  }

  function startDrag() {
    if (stage !== 'slider') return;
    stage = 'drag';
    panel.hidden = true;
    overlay.hidden = false;
    banner.hidden = false;
    bannerText.textContent = `${troops} Truppe(n) ausgewählt`;
    bannerHint.textContent = 'Ziehe die Marke auf das Ziel (auch weiter weg = Route) – oder tippe das Ziel an.';
    home = getHome();
    placeToken(home.x, home.y);
    token.classList.remove('is-dragging');
  }

  function close() {
    stage = 'closed';
    dragging = null;
    panel.hidden = true;
    overlay.hidden = true;
    banner.hidden = true;
  }

  function cancel() {
    close();
    actions.onCancel();
  }

  // Ziehen: Marke folgt dem Finger, Loslassen setzt den Befehl
  overlay.addEventListener('pointerdown', (e) => {
    if (stage !== 'drag' || dragging !== null) return;
    dragging = e.pointerId;
    overlay.setPointerCapture?.(e.pointerId);
    token.classList.add('is-dragging');
    placeToken(e.clientX, e.clientY);
    bannerHint.textContent = actions.onHover(e.clientX, e.clientY) || 'Ziehe auf ein Gebiet …';
  });
  overlay.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragging) return;
    placeToken(e.clientX, e.clientY);
    bannerHint.textContent = actions.onHover(e.clientX, e.clientY) || 'Ziehe auf ein Gebiet …';
  });
  const release = (e, cancelled) => {
    if (e.pointerId !== dragging) return;
    dragging = null;
    token.classList.remove('is-dragging');
    const res = cancelled ? { ok: false, reason: '' } : actions.onDrop(e.clientX, e.clientY, troops);
    if (res.ok) { close(); return; }
    placeToken(home.x, home.y);
    bannerHint.textContent = res.reason || 'Ziehe die Marke auf das Ziel.';
  };
  overlay.addEventListener('pointerup', (e) => release(e, false));
  overlay.addEventListener('pointercancel', (e) => release(e, true));

  return {
    open,
    close,
    cancel,
    startDrag,
    setTroops,
    get stage() { return stage; },
    get troops() { return troops; },
    get max() { return max; },
    /** Für Tests: Ablegen an einer Bildschirmstelle simulieren. */
    dropAt(x, y) {
      if (stage !== 'drag') return { ok: false };
      const res = actions.onDrop(x, y, troops);
      if (res.ok) close();
      return res;
    },
  };
}
