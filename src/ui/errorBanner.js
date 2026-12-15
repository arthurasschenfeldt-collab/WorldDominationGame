/*
 * Fehler-Banner für Mobilgeräte (ohne Desktop-Konsole).
 *
 * Bewusst ein KLASSISCHES Skript (kein ES-Modul): Es wird vor allen Modulen
 * geladen und kann deshalb auch anzeigen, wenn Three.js oder ein eigenes
 * Modul gar nicht erst geladen werden konnte.
 *
 * Stellt global bereit:
 *   window.showGameError(text)  – Meldung manuell anzeigen
 *   window.__gameStarted = true – setzt main.js, sobald das Spiel läuft
 */
(function () {
  'use strict';

  var START_TIMEOUT_MS = 12000; // so lange darf der Start dauern
  var MAX_LINES = 6;            // ältere Meldungen werden abgeschnitten
  var banner = null;
  var list = null;
  var seen = {};

  function ensureBanner() {
    if (banner) return;
    banner = document.createElement('div');
    banner.id = 'error-banner';
    banner.setAttribute('role', 'alert');

    var title = document.createElement('div');
    title.className = 'error-banner__title';
    title.textContent = 'Hoppla, da ist ein Fehler aufgetreten';
    banner.appendChild(title);

    list = document.createElement('div');
    banner.appendChild(list);

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'error-banner__close';
    close.setAttribute('aria-label', 'Fehlermeldung schließen');
    close.textContent = '×';
    close.addEventListener('click', function () {
      banner.remove();
      banner = null;
      list = null;
    });
    banner.appendChild(close);

    (document.body || document.documentElement).appendChild(banner);
  }

  function show(text) {
    text = String(text || 'Unbekannter Fehler');
    if (seen[text]) return; // gleiche Meldung nicht doppelt anzeigen
    seen[text] = true;

    var render = function () {
      ensureBanner();
      var line = document.createElement('div');
      line.className = 'error-banner__line';
      line.textContent = text;
      list.appendChild(line);
      while (list.childNodes.length > MAX_LINES) list.removeChild(list.firstChild);
    };
    if (document.body) render();
    else document.addEventListener('DOMContentLoaded', render);
  }

  // Dateiname kürzen: "https://…/src/main.js" -> "src/main.js"
  function shortFile(url) {
    if (!url) return '';
    var i = url.indexOf('/src/');
    return i >= 0 ? url.slice(i + 1) : url.split('/').pop();
  }

  // Capture-Phase (true): fängt auch Lade-Fehler von <script>/<link>-Elementen
  window.addEventListener('error', function (event) {
    var target = event.target;
    if (target && target !== window && (target.src || target.href)) {
      show('Datei konnte nicht geladen werden: ' + (target.src || target.href) +
        ' – Internetverbindung prüfen und Seite neu laden.');
      return;
    }
    var where = event.filename
      ? ' (' + shortFile(event.filename) + ', Zeile ' + event.lineno + ')'
      : '';
    show('JavaScript-Fehler: ' + (event.message || 'unbekannt') + where);
  }, true);

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    var msg = reason && reason.message ? reason.message : String(reason);
    show('Unbehandelter Fehler: ' + msg);
  });

  // Wächter: Falls ein Modul still scheitert (z. B. CDN nicht erreichbar)
  setTimeout(function () {
    if (!window.__gameStarted) {
      show('Das Spiel ist nach ' + START_TIMEOUT_MS / 1000 + ' Sekunden noch nicht gestartet. ' +
        'Bitte Internetverbindung prüfen und neu laden. ' +
        'Benötigt wird ein aktueller Browser (iPad/iPhone: iOS 16.4 oder neuer).');
    }
  }, START_TIMEOUT_MS);

  window.showGameError = show;
})();
