// How a trainer is steered in real time (전설 보스전 and 레이드): the keyboard, a gamepad, and what the touch controls ask for, put together into the rules' `Input`.
import { howtoOpen } from '../bits';
import { keyFor } from '../../keymap';
import type { Fight, Input } from '../../../game/legend/engine';

export const MOVE_KEYS = ['U', 'I', 'O', 'P'], CHEER_KEYS = ['Z', 'X', 'C'];
const CODES: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
export interface Wants { roll: number; order: { i: number; until: number; aim?: { x: number; y: number } | null } | null; swap: number | null; mega: boolean; heal: boolean; cheer: number | null }
/** WASD or whatever the player bound for walking (by the key's place, so a Korean keyboard state doesn't matter). */
function dirOf(code: string): [number, number] | null {
  const k = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  return k === keyFor('up') ? [0, -1] : k === keyFor('down') ? [0, 1] : k === keyFor('left') ? [-1, 0] : k === keyFor('right') ? [1, 0] : null;
}
export interface Hands {
  want: Wants; held: Set<string>; joy: { x: number; y: number };
  input: () => Input; order: (i: number, aim?: { x: number; y: number } | null) => void; next: (d: number) => void; roll: () => void;
  /** Whom a pulled button points at, seen from the trainer: what stands about, the copies or the boss, whoever lies nearest to that way. */
  toward: (a: number) => { x: number; y: number } | null;
  /** Hears the keys until the returned function is called. */
  listen: () => () => void; letGo: () => void;
}
/** `g()` = the fight as the player sees it (their own trainer in `hero`, `mon`...), `off()` = nothing is to be done now, `pause` = Esc / Start, `aim()` = where the mouse points, `cheers` = a raid: Z X C and no potions. */
export function hands(o: { g: () => Fight; off: () => boolean; over: () => boolean; pause: () => void; aim: () => { x: number; y: number } | null; hidden: () => void; cheers?: boolean }): Hands {
  const want: Wants = { roll: 0, order: null, swap: null, mega: false, heal: false, cheer: null }, held = new Set<string>(), joy = { x: 0, y: 0 }, pad = new Set<number>();
  const H: Hands = {
    want, held, joy,
    roll: () => { want.roll = o.g().t + 0.16; },
    order: (i, aim = null) => { want.order = { i, until: o.g().t + 0.35, aim }; },
    next: d => { const g = o.g(); for (let k = 1; k < 3; k++) { const i = (((g.act + d * k) % g.team.length) + g.team.length) % g.team.length; if (i !== g.act && g.team[i]!.hp > 0) { want.swap = i; return; } } },
    toward: a => { const g = o.g(), h = g.hero, off = g.boss.gone || g.boss.air > 0.4, l: { x: number; y: number }[] = g.clones.length ? g.clones : [...g.things, ...(off ? [] : [g.boss])]; let best: { x: number; y: number } | null = null, d = 9; for (const q of l) { const v = Math.abs(Math.atan2(Math.sin(Math.atan2(q.y - h.y, q.x - h.x) - a), Math.cos(Math.atan2(q.y - h.y, q.x - h.x) - a))); if (v < d) { d = v; best = { x: q.x, y: q.y }; } } return best; },
    input: () => {
      const g = o.g(), q = want, i: Input = { mx: joy.x, my: joy.y };
      for (const c of held) { const d = CODES[c] ?? dirOf(c); if (d) { i.mx += d[0]; i.my += d[1]; } }
      const gp = navigator.getGamepads?.().find(Boolean);
      if (gp) {
        const [ax = 0, ay = 0] = gp.axes; if (Math.hypot(ax, ay) > 0.25) { i.mx += ax; i.my += ay; } const b = (k: number) => gp.buttons[k]?.pressed; if (b(12) && !o.cheers) i.my -= 1; if (b(13)) i.my += 1; if (b(14) && !o.cheers) i.mx -= 1; if (b(15) && !o.cheers) i.mx += 1;
        const hit = (k: number, fn: () => void) => { if (b(k)) { if (!pad.has(k)) { pad.add(k); fn(); } } else pad.delete(k); };
        hit(0, () => H.roll()); [2, 3, 1, 5].forEach((k, m) => hit(k, () => H.order(m))); hit(4, () => H.next(1)); hit(7, () => { q.mega = true; }); hit(6, () => { q.heal = true; }); hit(9, () => o.pause());
        if (o.cheers) [14, 12, 15].forEach((k, c) => hit(k, () => { q.cheer = c; }));
      }
      if (q.roll > g.t) { i.roll = true; if (g.hero.rcd <= 0) q.roll = 0; }
      if (q.order) { const m = g.mon; if (q.order.until < g.t) q.order = null; else if (!m.order && (m.cds[q.order.i] ?? 9) <= 0) { i.order = q.order.i; i.aim = q.order.aim; q.order = null; } }
      i.swap = q.swap; i.mega = q.mega; i.heal = q.heal; if (q.cheer !== null) i.cheer = q.cheer; q.swap = q.cheer = null; q.mega = q.heal = false; i.aim ??= o.aim(); return i;
    },
    letGo: () => { held.clear(); joy.x = joy.y = 0; },
    listen: () => {
      const down = (e: KeyboardEvent) => {
        if (o.over() || e.ctrlKey || e.metaKey || e.altKey || howtoOpen()) return; const c = e.code, eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
        if (c === 'Escape') { eat(); if (!e.repeat) o.pause(); return; }
        if (o.off()) return;
        if (CODES[c] || dirOf(c)) { eat(); held.add(c); return; }
        const m = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(c) >= 0 ? Number(c[5]) - 1 : ['KeyU', 'KeyI', 'KeyO', 'KeyP'].indexOf(c);
        if (m >= 0) { eat(); if (!e.repeat) H.order(m); return; }
        const z = o.cheers ? ['KeyZ', 'KeyX', 'KeyC'].indexOf(c) : -1; if (z >= 0) { eat(); if (!e.repeat) want.cheer = z; return; }
        if (e.repeat) { if (['Space', 'KeyQ', 'KeyE', 'KeyG', 'KeyR', 'Tab'].includes(c)) eat(); return; }
        if (c === 'Space' || c.startsWith('Shift')) { eat(); H.roll(); } else if (c === 'KeyQ') { eat(); H.next(-1); } else if (c === 'KeyE' || c === 'Tab') { eat(); H.next(1); } else if (c === 'KeyG') { eat(); want.mega = true; } else if (c === 'KeyR') { eat(); want.heal = true; } else if (c === 'Enter') eat();
      }, up = (e: KeyboardEvent) => { held.delete(e.code); }, away = () => { H.letGo(); if (!o.over() && document.hidden) o.hidden(); };
      window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', away); document.addEventListener('visibilitychange', away);
      return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', away); document.removeEventListener('visibilitychange', away); };
    },
  };
  return H;
}
