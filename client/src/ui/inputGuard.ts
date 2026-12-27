// A short hold on every new press (owner's call: results and next steps never get taken by the press that ended the
// last one). While held, new key presses, pointer presses and the clicks they would make are swallowed before any
// handler sees them; key-ups and pointer-ups still pass, so whatever was held lets go normally. Imported first in main.tsx,
// so its window listeners run before every other one.
let until = 0;
let eatClick = false;

/** Take no new presses for `ms`. */
export function holdInput(ms: number) {
  until = Math.max(until, performance.now() + ms);
}
export const inputHeld = () => performance.now() < until;

if (typeof window !== 'undefined') {
  const stop = (e: Event) => { e.stopImmediatePropagation(); e.preventDefault(); };
  window.addEventListener('keydown', e => {
    if (!inputHeld()) return;
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    stop(e);
  }, true);
  window.addEventListener('pointerdown', e => { if (inputHeld()) { eatClick = true; stop(e); } else eatClick = false; }, true);
  window.addEventListener('click', e => { if (eatClick || inputHeld()) { eatClick = false; stop(e); } }, true);
  window.addEventListener('contextmenu', e => { if (inputHeld()) stop(e); }, true);
  // The Alt key by itself (and F10) hands the keyboard to the browser's / the PC app's menu on Windows: the game then gets no
  // key until the window is switched away and back (owner's report, 2026-12). Only that default is taken away: handlers still
  // see the key (running can be bound to it), and Alt+Tab / Alt+F4 belong to the system.
  const menuKey = (e: KeyboardEvent) => { if (e.key === 'Alt' || e.key === 'AltGraph' || e.key === 'F10') e.preventDefault(); };
  window.addEventListener('keydown', menuKey, true);
  window.addEventListener('keyup', menuKey, true);
}
