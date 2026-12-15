/*
 * Info-Karte zum angetippten Feld (unten links).
 * Zeigt: Feldname, Besitzer, Truppen, Ruhe-Zustand, Hauptstadt/Fort-Bonus.
 */
import { getCiv } from '../game/civilizations.js';
import { tileName } from '../game/map.js';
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

  /** Info zu einem Feld zeigen (tile = Eintrag aus state.tiles) oder ausblenden (null). */
  function show(tile) {
    if (!tile) {
      panel.hidden = true;
      return;
    }
    const civ = getCiv(tile.owner);
    title.textContent = 'Feld ' + tileName(tile.x, tile.y);
    title.style.setProperty('--civ-color', '#' + CIV_COLORS[tile.owner || 'neutral'].toString(16).padStart(6, '0'));

    list.replaceChildren();
    row('Besitzer', civ ? civ.name : 'Neutral');
    row('Truppen', String(tile.troops));
    row('Ruhend', tile.resting > 0 ? `${tile.resting} 💤 (dürfen diese Runde nicht weiterziehen)` : 'nein');
    if (tile.capital) row('Hauptstadt', `+${config.capitalDefenseBonus} Verteidigung`);
    if (tile.fort) row('Fort', `+${config.fortStrength} Verteidigung`);
    if (tile.region !== 'neutral' && tile.region !== tile.owner) {
      row('Startgebiet von', getCiv(tile.region).name);
    }
    panel.hidden = false;
  }

  return { show };
}
