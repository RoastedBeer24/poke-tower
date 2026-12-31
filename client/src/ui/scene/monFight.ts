// Pokemon as bodies of boxes in the fights (전설 보스전, 레이드; owner's call of 2026-12-30: there and on the maps, never in ordinary battles). A fight's picture is flat and drawn from the back to the front (scene/pen.ts), so every body is drawn
// by itself, with a depth of its own, into a small picture as fine as the scene's, and that picture is laid where the sprite would lie. What a gesture of the sprite sheets (attack, shoot, charge...) looks like on a body is decided here.
import { FLOATS, heldUp, layersOf, modelOf, monId, pose, type Beast, type Layer, type Model } from './mon3d';
import { newBody, type Body } from './monBody';
import type { Pen } from './pen';

export interface MonLook { /** whoever it is: keeps the way it is turned and its step from picture to picture (none = an afterimage) */ who?: object; k?: number; a?: number; tint?: number; flash?: boolean; loop?: boolean; shiny?: boolean; boss?: boolean; /** only so much of it, up from its feet, is above the ground */ clip?: number }
interface St { b: Body; x: number; y: number; t: number; anim: string; at: number }
const TAU = Math.PI * 2, wrap = (a: number) => a - TAU * Math.round(a / TAU), bell = (u: number) => (u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI)), up = (t: number, d: number) => Math.min(1, Math.max(0, t / d));
/** gestures that are blows of the body, and those that send something out */
const BLOW = /^(attack|swing|stomp)$/, SEND = /^(shoot|emit)$/, GATHER = /^(charge|rumble|swell)$/;
export class FightMons {
  private who = new WeakMap<object, St>(); private buf = new Float32Array(FLOATS * 1200);
  /** draws it; false = no body for it (yet), or a pen that can't: the sprite then. `now` = the scene's clock (s), `time` = how long the gesture has been going, (X, Y) = its feet on the picture, (x, y) = on the ground */
  draw(g: Pen, form: string, anim: string, time: number, now: number, face: number, x: number, y: number, X: number, Y: number, o: MonLook): number {
    if (!g.body) return 0; const m = modelOf(monId(form)); if (!m) return 0; const k = m.k * (o.k ?? 1), h = face - Math.PI / 2; /* (a heading as monBody.ts counts it: 0 = down the picture, growing towards the left) */
    let s = o.who && this.who.get(o.who); if (!s) { s = { b: newBody(x / 16, y / 16, h, 0, Math.random), x, y, t: now, anim, at: now }; if (o.who) this.who.set(o.who, s); }
    const b = s.b, dt = Math.min(0.1, Math.max(0, now - s.t)); if (dt > 0) {
      const v = Math.hypot(x - s.x, y - s.y) / dt, jump = v > 700, go = jump ? 0 : v, fast = go > 95 && !!m.anims.run, want = go > 7 ? 1 : 0, q = 1 - Math.exp(-dt * 12); b.walk += ((fast ? 0 : want) - b.walk) * q; b.run += ((fast ? want : 0) - b.run) * q;
      b.step += dt * Math.min(2.4, Math.max(0.5, go / Math.max(8, (fast ? m.pace[1] || 60 : m.pace[0] || 17) * k))); b.t += dt; b.h += wrap(h - b.h) * (1 - Math.exp(-dt * (o.boss ? 11 : 16))); s.x = x; s.y = y; s.t = now;
      if (b.blink >= 0) { if ((b.blink += dt) > 0.17) { b.blink = -1; b.blinkAt = now + 1.4 + Math.random() * 3.5; } } else if (m.anims.blink && now > b.blinkAt) b.blink = 0;
    }
    if (s.anim !== anim) { s.anim = anim; s.at = now; }
    // the gesture, laid over its standing or walking
    const A = m.anims, l: Layer[] = []; let lean = 0, squash = 0, turn = 0, hop = 0, fwd = 0, roll = 0, w = 0; const one = (n: string | undefined, secs: number) => { if (!n || !A[n]) return; w = up(time, 0.07) * up(secs - time, 0.12); if (w > 0) l.push([n, Math.min(1, time / secs) * A[n]!.len, w]); };
    if (BLOW.test(anim)) { const T = 0.62; one(A.hit ? 'hit' : A.cast ? 'cast' : undefined, T); const u = bell(time / 0.42); lean = u * 0.32; fwd = u * (anim === 'stomp' ? 0 : 5); if (anim === 'stomp') { hop = bell(time / 0.3) * 9; squash = bell((time - 0.28) / 0.25) * 0.16; } if (anim === 'swing') turn = Math.sin(up(time, 0.45) * Math.PI) * 0.7; }
    else if (SEND.test(anim)) { one(A.cast ? 'cast' : A.hit ? 'hit' : undefined, 0.75); lean = -bell(time / 0.22) * 0.16 + bell((time - 0.16) / 0.4) * 0.2; }
    else if (GATHER.test(anim)) { const u = up(time, 0.25); lean = u * 0.13; squash = u * 0.05 + Math.sin(now * 11) * 0.018; roll = Math.sin(now * 47) * 0.02 * u; if (anim === 'swell') squash -= u * 0.12; }
    else if (anim === 'roar') { one(A.cry ? 'cry' : undefined, Math.min(1.6, A.cry?.len ?? 1)); lean = -bell(time / 0.9) * 0.2; }
    else if (anim === 'hurt') { one(A.hurt ? 'hurt' : undefined, 0.45); lean = -bell(time / 0.4) * 0.3; squash = bell(time / 0.3) * 0.08; }
    else if (anim === 'down') { const v = now - s.at, L = A.faint?.len ?? 0; if (L) { w = up(v, 0.1); l.push(['faint', Math.min(v, L * 0.98), w]); } else { const u = 1 - (1 - up(v, 0.7)) ** 2; lean = -u * 0.5; squash = u * 0.32 + bell((v - 0.6) / 0.25) * 0.08; } }
    else if (anim === 'rotate') turn = (o.loop === false ? Math.min(1, time / 0.5) : time * 1.9) * TAU; else if (anim === 'hop') { hop = o.boss ? 0 : Math.abs(Math.sin(time * 6)) * 6; squash = bell(time / 0.16) * 0.14; } else if (anim === 'hover') hop = 4 + Math.sin(now * 3) * 2;
    const base = layersOf(m, b, false).map(q => (q[0] === 'idle' && A.battle ? (['battle', q[1], q[2]] as Layer) : q)); const over = anim === 'roar' || anim === 'hurt'; /* (its cry and its start back lie over its standing, the others are played instead of it) */ for (const q of base) l.push([q[0], q[1], q[0] === 'blink' || over ? q[2] : q[2] * (1 - w)]);
    const beast: Beast = { m, x: Math.cos(face) * fwd, y: Math.sin(face) * fwd, z: 0, turn: b.h + turn, layers: l, yaw: 0, pitch: 0, roll, lean, squash, k, shiny: !!o.shiny, wet: false, face: 0, up: heldUp(m, b, k) + hop };
    const n = m.fb.length; if (this.buf.length < n * FLOATS) this.buf = new Float32Array(Math.ceil(n * FLOATS * 1.2)); pose(beast, this.buf, 0); return g.body(m, this.buf, n, X, Y, o.a ?? 1, o.flash ? 0xffffff : o.tint === undefined ? -1 : o.tint & 0xffffff, o.clip);
  }
}
/** how large a boss's body is beside the maps' size: it is to fill about as much of the picture as `tall` px say */
export const bossSize = (m: Model | null, tall: number): number => {
  if (!m) return 1; const high = (m.top - Math.min(0, m.low)) * m.k, wide = Math.min(m.wide, m.long * 1.2) * m.k;
  return Math.max(1.4, Math.min(3.4, tall / Math.max(8, high * 0.62 + wide * 0.42), (tall * 1.05) / Math.max(8, m.wide * m.k)), Math.min(1.8, tall / Math.max(8, high), (tall * 1.3) / Math.max(8, m.wide * m.k)));
};
