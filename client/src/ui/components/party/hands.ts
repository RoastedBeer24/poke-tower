// A player's hands in 포켓몬 파티: move keys / arrows + A (U, Space, Enter) and B (I) on a PC, the stick and A · B of a pad, the stick and two round buttons of a phone, the mouse or a finger where a game is played by pointing.
import { HZ, NONE, type Input } from '../../../game/games/party/core';
import { actionOf, keyOf } from '../../keymap';
import { howtoOpen } from '../bits';
void HZ;
export class Hands {
  private keys = new Set<string>(); /** a phone's stick and buttons (PartyPad) */ stick = { x: 0, y: 0 }; a = false; b = false; /** a press between two ticks still counts for one */ private once = { a: false, b: false };
  point: { x: number; y: number; on: boolean } | null = null; private pointOnce = false; private off: () => void; /** the last thing used: what the hints show */ kind: 'keys' | 'pad' | 'touch' = 'keys';
  constructor() {
    const act = (e: KeyboardEvent): string | null => { const k = keyOf(e); return k === 'ArrowUp' ? 'up' : k === 'ArrowDown' ? 'down' : k === 'ArrowLeft' ? 'left' : k === 'ArrowRight' ? 'right' : k === ' ' || k === 'Enter' ? 'A' : ['up', 'down', 'left', 'right', 'A', 'B'].includes(actionOf(k) ?? '') ? actionOf(k)! : null; };
    const down = (e: KeyboardEvent) => { if (howtoOpen() || (e.target as HTMLElement)?.tagName === 'INPUT') return; const k = act(e); if (!k) return; if (document.activeElement instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return; e.preventDefault(); if (e.repeat) return; this.kind = 'keys'; this.keys.add(k); if (k === 'A') this.once.a = true; if (k === 'B') this.once.b = true; };
    const up = (e: KeyboardEvent) => { const k = act(e); if (k) this.keys.delete(k); }, blur = () => { this.keys.clear(); this.stick = { x: 0, y: 0 }; this.a = this.b = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); this.off = () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }
  press(k: 'a' | 'b', on: boolean) { this.kind = 'touch'; this[k] = on; if (on) this.once[k] = true; }
  tap(x: number, y: number, on: boolean) { this.point = { x, y, on }; if (on) this.pointOnce = true; }
  /** what is held now (called once a tick) */
  read(): Input {
    const k = this.keys; let x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), y = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0); if (x && y) { x *= 0.7071; y *= 0.7071; } let a = k.has('A') || this.a || this.once.a, b = k.has('B') || this.b || this.once.b; this.once = { a: false, b: false };
    if (Math.hypot(this.stick.x, this.stick.y) > 0.01) { x = this.stick.x; y = this.stick.y; }
    const g = navigator.getGamepads?.().find(Boolean); if (g) { const p = (i: number) => !!g.buttons[i]?.pressed, ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0, dx = (p(15) ? 1 : 0) - (p(14) ? 1 : 0), dy = (p(13) ? 1 : 0) - (p(12) ? 1 : 0); if (Math.hypot(ax, ay) > 0.25) { x = ax; y = ay; this.kind = 'pad'; } else if (dx || dy) { x = dx; y = dy; this.kind = 'pad'; } if (p(0) || p(3)) { a = true; this.kind = 'pad'; } if (p(1) || p(2)) { b = true; this.kind = 'pad'; } }
    const q = this.point, tap = this.pointOnce; this.pointOnce = false; return q ? { x, y, a: a || q.on || tap, b, px: q.x, py: q.y } : { x, y, a, b };
  }
  still(): Input { this.once = { a: false, b: false }; this.pointOnce = false; return NONE; }
  free() { this.off(); }
}
