import { getState } from './store';
// One floating tooltip for every element with a data-tip attribute.
// Shows on mouse hover, or on touch after a long press; it is never clipped by panels.
let box: HTMLDivElement | null = null;
let owner: Element | null = null;

let touchTip = false; // shown by a long press: keep it at the top of the screen, clear of the finger and the buttons
function show(el: Element) {
  const text = el.getAttribute('data-tip');
  if (!text) return hide();
  box ??= Object.assign(document.createElement('div'), { className: 'float-tip', role: 'tooltip' });
  if (!box.isConnected) document.body.appendChild(box);
  owner = el;
  box.textContent = text;
  box.style.visibility = 'hidden';
  box.style.display = 'block';
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const x = Math.max(8, Math.min(window.innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2));
  const y = touchTip ? 8 : r.top - b.height - 8 >= 8 ? r.top - b.height - 8 : r.bottom + 8;
  box.style.left = `${x}px`;
  box.style.top = `${y}px`;
  box.style.visibility = 'visible';
}
function hide() {
  owner = null;
  if (box) box.style.display = 'none';
}

// Mouse: show on hover. Touch: hold for 0.4s to show; the tap that ends a hold does not click.
let holdTimer: ReturnType<typeof setTimeout> | undefined;
let swallowClick = false;
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  touchTip = false;
  const el = (e.target as Element | null)?.closest?.('[data-tip]');
  if (el && el !== owner) show(el);
  else if (!el) hide();
});
document.addEventListener('pointerdown', e => {
  clearTimeout(holdTimer);
  const el = (e.target as Element | null)?.closest?.('[data-tip]');
  touchTip = e.pointerType !== 'mouse';
  // A click acts on the button: the tooltip gets out of the way (hovering again shows it).
  if (e.pointerType === 'mouse') return void hide();
  hide();
  if (el) holdTimer = setTimeout(() => { show(el); swallowClick = true; if (getState().settings.vibration !== false) navigator.vibrate?.(15); }, 400);
}, true);
const cancelHold = () => clearTimeout(holdTimer);
document.addEventListener('pointerup', cancelHold, true);
document.addEventListener('pointercancel', cancelHold, true);
document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) cancelHold(); }, true);
document.addEventListener('click', e => {
  if (swallowClick) { swallowClick = false; e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('contextmenu', e => { if ((e.target as Element | null)?.closest?.('[data-tip]')) e.preventDefault(); });
document.addEventListener('scroll', hide, true);
// Hide when the element under the tooltip goes away (screen changes).
setInterval(() => { if (owner && !owner.isConnected) hide(); }, 500);
