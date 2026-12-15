/*
 * Info-Karte zum angetippten Gebiet (unten links).
 * Zeigt: Name, Besitzer, Truppen (oder „?“ im Nebel), Ruhe, Produktion,
 * Hauptstadt-/Fort-Infos und Zahl der Nachbarn.
 */
import { getCiv } from '../game/civilizations.js';
import { CIV_COLORS } from '../render/palette.js';

/** Kleine Linien-Icons (24er-Raster) im Kartenstil, eines je Zeile. */
const ICONS = {
  owner: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>',                     // Wappenschild
  troops: '<path d="M5 14a7 7 0 0 1 14 0v2H5z"/><path d="M12 7V4M9 4h6"/>',              // Helm
  rest: '<path d="M16 15.5A7 7 0 0 1 9.5 6a7 7 0 1 0 6.5 9.5z"/>',                       // Mond
  production: '<path d="M12 21V8M12 8c-3-1-4-3-4-5 2 0 4 1 4 3 0-2 2-3 4-3 0 2-1 4-4 5M12 13c-3-1-4-3-4-5M12 13c3-1 4-3 4-5"/>', // Ähre
  capital: '<path d="M4 18h16l-1.5-9-4.5 4-2-6-2 6-4.5-4z"/>',                          // Krone
  fort: '<path d="M6 21V9h12v12M6 9V5h2v2h2V5h4v2h2V5h2v4M10 21v-4h4v4"/>',             // Turm
  move: '<path d="M4 12h14M14 7l5 5-5 5"/>',                                             // Pfeil
  base: '<path d="M5 21V4M5 4h11l-2 3.5L16 11H5"/>',                                     // Fahne
  neighbors: '<circle cx="12" cy="12" r="2.5"/><path d="M12 4v4M12 16v4M4 12h4M16 12h4"/>', // Verbindungen
};
const icon = (name) => `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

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

  function row(label, value, iconName) {
    const dt = document.createElement('dt');
    if (iconName) {
      const i = document.createElement('span');
      i.className = 'tile-info__icon';
      i.innerHTML = icon(iconName); // feste, eigene SVG-Daten (kein Nutzertext)
      dt.appendChild(i);
    }
    dt.appendChild(document.createTextNode(label));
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
    row('Besitzer', civ ? civ.name : 'Neutral', 'owner');
    if (visible) {
      if (t.fort) row('Verteidigung', `${config.fortBaseStrength} + ${t.troops}`, 'troops');
      else row('Truppen', t.troops === 0 ? '0 (kein Helm)' : String(t.troops), 'troops');
      if (t.resting > 0) row('Ruhend', `${t.resting} (ziehen nicht weiter, verteidigen mit ${Math.round(config.restingDefenseMultiplier * 100)} %)`, 'rest');
    } else {
      row('Truppen', 'verborgen (grenzt nicht an dein Gebiet)', 'troops');
    }
    row('Produktion', `+${info.production} pro Runde`, 'production');
    if (info.capitalOf) {
      row('Hauptstadt', `${getCiv(info.capitalOf).name} · Mauer mit ${config.capitalWallStrength} Soldaten`, 'capital');
    }
    if (t.fort) {
      row('Fort', `Grundstärke ${config.fortBaseStrength} (statisch, erholt sich nach jedem Kampf)`, 'fort');
      if (visible) row('Beweglich', `${t.troops} Truppe(n) über der Grundstärke`, 'move');
    }
    if (info.homeOf && info.homeOf !== t.owner) row('Start-Base von', getCiv(info.homeOf).name, 'base');
    row('Nachbarn', `${info.neighbors.length} Gebiete`, 'neighbors');
    panel.hidden = false;
  }

  return { show };
}
