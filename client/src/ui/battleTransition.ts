import { getState } from './store';

let running = false;

/** Field -> battle, like Emerald: the screen flashes twice, then closes in black bands (wild Pokemon: from the
 * left; trainers: alternating from both sides; bosses: slower, from the middle). Calls `then` once covered and
 * lifts the cover a moment later, over the battle screen. Skipped when battle animations are off. */
export function battleTransition(kind: 'wild' | 'trainer' | 'boss', then: () => void) {
  if (running) return;
  if (!getState().settings.battleAnim || typeof document === 'undefined') { then(); return; }
  running = true;
  const el = document.createElement('div');
  el.className = `battle-wipe ${kind}`;
  for (let i = 0; i < 8; i++) {
    const b = document.createElement('i');
    b.style.setProperty('--i', String(i));
    el.appendChild(b);
  }
  document.body.appendChild(el);
  const covered = kind === 'boss' ? 1150 : 900;
  setTimeout(() => {
    running = false;
    // The cover always lifts, even if starting the battle fails (else a black screen stays over everything).
    try { then(); } finally { setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 150); }
  }, covered);
}
