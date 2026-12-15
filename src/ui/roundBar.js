/*
 * Rundenleiste (oben in der Mitte): Phase, Hinweis, Countdown (m:ss, Standard 1:30) und die Knöpfe
 * „Fertig“, „Runde zurücksetzen“ und „Zeitraffer“ (Ausführphase).
 * Die Leiste verändert keinen Spielzustand, sie meldet nur Klicks an den Ablauf.
 */

const ICON = {
  ready: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  reset: '<path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M5 4v4h4"/>',
  fast: '<path d="M4 6l7 6-7 6zM12 6l7 6-7 6z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
};
/** Millisekunden → „m:ss“ (aufgerundet auf ganze Sekunden), z. B. 90000 → „1:30“. */
export function formatClock(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

const svg = (name) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

/**
 * @param {HTMLElement} root
 * @param {{ onReady(), onReset(), onFast(), onPause() }} actions
 */
export function createRoundBar(root, actions) {
  const bar = document.createElement('section');
  bar.id = 'round-bar';
  bar.className = 'panel';

  // Countdown als klare Uhr „1:30“ mit dünnem Fortschrittsbalken darunter
  const timer = document.createElement('div');
  timer.className = 'round-bar__timer';
  const timerText = document.createElement('span');
  timerText.className = 'round-bar__clock';
  const timerTrack = document.createElement('i');
  timerTrack.className = 'round-bar__track';
  timer.append(timerText, timerTrack);

  const texts = document.createElement('div');
  texts.className = 'round-bar__texts';
  const title = document.createElement('div');
  title.className = 'round-bar__title';
  const sub = document.createElement('div');
  sub.className = 'round-bar__sub';
  texts.append(title, sub);

  const button = (cls, icon, label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'round-bar__button ' + cls;
    b.innerHTML = svg(icon) + `<span>${label}</span>`; // feste eigene Texte
    b.addEventListener('click', onClick);
    return b;
  };
  const reset = button('is-secondary', 'reset', 'Zurücksetzen', actions.onReset);
  const ready = button('is-primary', 'ready', 'Fertig', actions.onReady);
  const fast = button('is-secondary', 'fast', 'Zeitraffer', actions.onFast);
  const pause = button('is-secondary is-pause', 'pause', 'Pause', actions.onPause);

  bar.append(timer, texts, reset, ready, fast, pause);
  root.appendChild(bar);

  /**
   * @param {{ title: string, sub?: string, timeLeftMs?: number|null, totalMs?: number,
   *           canReady?: boolean, canReset?: boolean, showFast?: boolean, fastOn?: boolean,
   *           urgent?: boolean }} s
   */
  function show(s) {
    title.textContent = s.title;
    sub.textContent = s.sub || '';
    const hasTimer = s.timeLeftMs !== null && s.timeLeftMs !== undefined;
    timer.hidden = !hasTimer;
    if (hasTimer) {
      timerText.textContent = formatClock(s.timeLeftMs);
      timer.style.setProperty('--left', String(Math.max(0, s.timeLeftMs / s.totalMs)));
      timer.classList.toggle('is-urgent', s.timeLeftMs < 10000);
    }
    ready.hidden = !s.canReady;
    reset.hidden = !s.canReset;
    fast.hidden = !s.showFast;
    fast.classList.toggle('is-on', !!s.fastOn);
    pause.hidden = !s.canPause;
    pause.classList.toggle('is-on', !!s.paused);
    pause.innerHTML = svg(s.paused ? 'play' : 'pause') + `<span>${s.paused ? 'Weiter' : 'Pause'}</span>`;
    bar.classList.toggle('is-paused', !!s.paused);
  }

  return { show, element: bar };
}
