/*
 * Info-Karte zum angetippten Gebiet (unten links).
 * Zeigt: Name, Besitzer, Truppen (oder „?“ im Nebel), Ruhe, Produktion,
 * Hauptstadt-/Fort-Infos und Zahl der Nachbarn.
 */
import { getCiv } from '../game/civilizations.js';
import { CIV_COLORS } from '../render/palette.js';

export function createTileInfo(root, config, onClose) {
  const panel = document.createElement('section');
  panel.id = 'tile-info';
  panel.className = 'panel';
  panel.hidden = true;
  panel.setAttribute('aria-live', 'polite');

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'panel__close';
  close.setAttribute('aria-label', 'Info schließen');
  close.textContent = '×';
  close.addEventListener('click', onClose);

  const title = document.createElement('div');
  title.className = 'tile-info__title';
  const list = document.createElement('dl');
  list.className = 'tile-info__list';

  panel.append(close, title, list);
  root.appendChild(panel);

  function row(label, value) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    list.append(dt, dd);
  }

  /**
   * @param {object|null} state  Spielzustand (null = ausblenden)
   * @param {number|null} id     Gebiets-id
   * @param {boolean} visible    darf der Betrachter die Truppenzahl sehen?
   */
  function show(state, id, visible) {
    if (!state || id === null) {
      panel.hidden = true;
      return;
    }
    const t = state.territories[id];
    const info = state.map.territories[id];
    const civ = getCiv(t.owner);
    title.textContent = info.name;
    title.style.setProperty('--civ-color', '#' + CIV_COLORS[t.owner || 'neutral'].toString(16).padStart(6, '0'));

    list.replaceChildren();
    row('Besitzer', civ ? civ.name : 'Neutral');
    if (visible) {
      if (t.fort) row('Verteidigung', `${config.fortBaseStrength} + ${t.troops}`);
      else row('Truppen', t.troops === 0 ? '0 (kein Helm)' : String(t.troops));
      if (t.resting > 0) row('Ruhend', `${t.resting} 💤 (dürfen diese Runde nicht weiterziehen)`);
    } else {
      row('Truppen', '? (im Nebel – grenzt nicht an dein Gebiet)');
    }
    row('Produktion', `+${info.production} pro Runde`);
    if (info.capitalOf) {
      row('Hauptstadt', `${getCiv(info.capitalOf).name} · +${config.capitalDefenseBonus} Mauer-Verteidiger`);
    }
    if (t.fort) {
      row('Fort', `Grundstärke ${config.fortBaseStrength} (statisch, erholt sich nach jedem Kampf)`);
      if (visible) row('Beweglich', `${t.troops} Truppe(n) über der Grundstärke`);
    }
    if (info.homeOf && info.homeOf !== t.owner) row('Start-Base von', getCiv(info.homeOf).name);
    row('Nachbarn', `${info.neighbors.length} Gebiete`);
    panel.hidden = false;
  }

  return { show };
}
