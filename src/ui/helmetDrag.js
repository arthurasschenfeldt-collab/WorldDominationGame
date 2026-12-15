/*
 * Helm ziehen (Befehl geben): Finger auf den eigenen Helm legen und auf das Ziel ziehen.
 * Finger irgendwo anders = Karte schieben wie bisher (die Kamera bekommt diese Finger).
 *
 * Technik: Lauscht in der Capture-Phase am Canvas. Startet ein Zug am Helm, werden die
 * Zeiger-Ereignisse dieses Fingers für Kamera und Antippen gestoppt.
 *
 * Fragt den Ablauf (matchFlow):
 *   canStart(x, y) → { id, troops, color } | null   (Helm unter dem Finger?)
 *   onMove(x, y)   → Hinweistext für das Gebiet unter dem Finger
 *   onDrop(x, y)   → { ok, reason }  (ok = Ziel angenommen, das Popup „Alle bewegen?“ öffnet sich)
 *   onCancel()
 */
const HELMET_SVG = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M4 15a8 8 0 0 1 16 0v2.5H4z" fill="currentColor"/><path d="M12 7V3.5M8.5 3.5h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="3" y="17" width="18" height="2.6" rx="1.3" fill="#d9b46a"/></svg>';

export function createHelmetDrag(canvas, root, actions) {
  const token = document.createElement('div');
  token.className = 'helmet-token';
  token.hidden = true;
  const icon = document.createElement('span');
  icon.className = 'helmet-token__icon';
  icon.innerHTML = HELMET_SVG; // feste eigene Grafik
  const count = document.createElement('span');
  count.className = 'helmet-token__count';
  token.append(icon, count);

  const hint = document.createElement('div');
  hint.id = 'drag-hint';
  hint.className = 'panel';
  hint.hidden = true;
  root.append(token, hint);

  let drag = null; // { pointerId, id }

  const place = (x, y) => { token.style.transform = `translate(${x}px, ${y}px) translate(-50%, -60%)`; };
  const stop = (e) => { e.stopImmediatePropagation(); e.preventDefault(); };

  canvas.addEventListener('pointerdown', (e) => {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const start = actions.canStart(e.clientX, e.clientY);
    if (!start) return;                       // kein Helm → Kamera/Antippen wie bisher
    stop(e);
    drag = { pointerId: e.pointerId, id: start.id };
    canvas.setPointerCapture?.(e.pointerId);
    token.style.setProperty('--civ', start.color);
    count.textContent = String(start.troops);
    token.hidden = false;
    hint.hidden = false;
    hint.textContent = 'Ziehe den Helm auf das Ziel …';
    place(e.clientX, e.clientY);
  }, { capture: true });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    stop(e);
    place(e.clientX, e.clientY);
    hint.textContent = actions.onMove(e.clientX, e.clientY) || 'Ziehe den Helm auf das Ziel …';
  }, { capture: true });

  const end = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    stop(e);
    drag = null;
    token.hidden = true;
    hint.hidden = true;
    if (cancelled) { actions.onCancel(); return; }
    const res = actions.onDrop(e.clientX, e.clientY);
    if (!res.ok) actions.onCancel(res.reason);
  };
  canvas.addEventListener('pointerup', (e) => end(e, false), { capture: true });
  canvas.addEventListener('pointercancel', (e) => end(e, true), { capture: true });

  // Ein zweiter Finger während des Ziehens wird ignoriert (keine Kamera-Bewegung)
  canvas.addEventListener('pointerdown', (e) => { if (drag) stop(e); }, { capture: true });

  return { get active() { return !!drag; } };
}
