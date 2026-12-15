/*
 * Sieg-/Niederlage-Anzeige mit „Weiter zuschauen“ und „Neues Spiel“.
 */
export function createEndScreen(root, actions) {
  const box = document.createElement('section');
  box.id = 'end-screen';
  box.className = 'panel';
  box.hidden = true;

  const title = document.createElement('div');
  title.className = 'end-screen__title';
  const text = document.createElement('div');
  text.className = 'end-screen__text';
  const row = document.createElement('div');
  row.className = 'end-screen__row';
  const mk = (label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'panel__button end-screen__button';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };
  const watch = mk('Weiter zuschauen', () => actions.onWatch());
  const again = mk('Neues Spiel', () => actions.onNewGame());
  row.append(watch, again);
  box.append(title, text, row);
  root.appendChild(box);

  /** @param {{ title, text, canWatch: boolean, win: boolean }|null} s  null = ausblenden */
  function show(s) {
    if (!s) { box.hidden = true; return; }
    title.textContent = s.title;
    text.textContent = s.text;
    watch.hidden = !s.canWatch;
    box.classList.toggle('is-win', !!s.win);
    box.hidden = false;
  }
  return { show };
}
