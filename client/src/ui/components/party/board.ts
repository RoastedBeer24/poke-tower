// The board of 포켓몬 파티 on the screen: plays what the match tells (`m.ev`, game/games/party/match.ts) one after another, each as long as `evMs` says, so the picture ends when the host's clock does; draws the pieces, dice, shop, traps and
// coins. A board's own place, light and moving things are its BoardLook (board/<id>.ts, stage tools/pixtown/party/board_<id>.mjs). All numbers a player sees come from `Shown`, which lags behind the match as the events do.
import { boardOf, BOARDS, type BoardId, type BoardState, type Space } from '../../../game/games/party/boards';
import { evMs, type Match, type MEv } from '../../../game/games/party/match';
import { newMini, type Base, type MiniDef } from '../../../game/games/party/core';
import type { HdSky } from '../../scene/hdSky';
import type { Cam, Stage, View } from './stage';
import type { Look } from '../../../game/games/party/room';

export interface BoardLook {
  /** light and air (hdSky / dimSky, made once) */ light: (b: Shown) => HdSky;
  /** what moves of the place itself: everything that `b.b` (the board's rule) changes, and life round it */ draw: (d: Stage, b: Shown) => void;
  /** its own events as they begin (gate hot lava beam crack broke flow turnflow ash say put): sounds, bursts, shakes */ on?: (d: Stage, e: MEv, b: Shown) => void;
  /** other Pokemon it shows */ mons?: string[]; /** how far the camera looks round the roller, px of ground across and down */ near?: [number, number];
}
interface P3 { x: number; y: number; z: number }
interface Going { k: number; from: P3; to: P3; how: string; ms: number; at: number }
export interface Dice { who: number; n: number; faces: number[]; half: boolean; plus: number; t: number }
const files = import.meta.glob<{ default: BoardLook }>('./board/*.ts');
export const loadLook = async (id: BoardId): Promise<BoardLook> => { const f = files[`./board/${id}.ts`]; if (!f) throw new Error('no board ' + id); return (await f()).default; };
const OFF: [number, number][][] = [[[0, 0]], [[-8, 0], [8, 0]], [[-9, 4], [9, 4], [0, -7]], [[-9, 5], [9, 5], [-9, -6], [9, -6]]];
/** What is shown right now. `b` is the board's rule state as far as it has been told; `since('lava')` = seconds since that was told (a big number: long ago). */
export class Shown {
  m: Match; board: BoardId; pos: P3[]; face: number[]; coins: number[]; rib: number[]; shop: number; next: number[]; traps: Match['traps']; b: BoardState; round: number; /** seconds */ t = 0; dice: Dice | null = null; /** whose turn is shown */ who = -1; left = 0; /** the event that is playing */ cur: MEv | null = null;
  going: Going | null = null; private queue: MEv[] = []; private seen: number; private curT = 0; private told = new Map<string, number>(); private feet: { x: number; y: number; z: number; f: string; t: number; a: number }[] = []; looks: Look[] = []; /** a computer's turn that runs by quickly (match.ts `q`) */ quick = false; pop: { who: number; id: string; t: number } | null = null; says: { who: number; text: string; t: number } | null = null; /** what the screens want to know of (big words, windows) */ onEvent: ((e: MEv) => void) | null = null;
  constructor(m: Match) { this.m = m; this.board = m.board; this.seen = m.en; this.pos = []; this.face = m.p.map(() => Math.PI / 2); this.coins = []; this.rib = []; this.shop = m.shop; this.next = m.next; this.traps = m.traps; this.b = m.b; this.round = m.round; this.settle(); }
  /** everything as the match has it (a reload, a long gap) */ settle() { const m = this.m; this.queue = []; this.cur = null; this.going = null; this.seen = m.en; this.coins = m.p.map(p => p.coins); this.rib = m.p.map(p => p.rib); this.shop = m.shop; this.next = m.next; this.traps = m.traps; this.b = structuredClone(m.b); this.round = m.round; this.at = m.p.map(p => p.at); this.pos = m.p.map((_, k) => this.stand(k)); this.who = m.t?.who ?? -1; this.dice = null; this.quick = !!m.q; }
  at: number[] = [];
  spaces(): Space[] { return BOARDS[this.board].spaces; }
  /** where a piece stands on its space, making room for the others */ stand(k: number, sp = this.at[k]!): P3 { const s = this.spaces()[sp]!, here = this.at.flatMap((a, i) => (a === sp || i === k ? [i] : [])), o = OFF[here.length - 1]![here.indexOf(k)]!; return { x: s.x + o[0], y: s.y + o[1], z: s.z + 5 }; }
  hear(m: Match) { this.m = m; if (m.en < this.seen) { this.settle(); return; } const l = m.ev.filter(e => e[0] > this.seen); if (l.length && l[0]![0] > this.seen + 1) { this.settle(); return; } this.seen = m.en; this.queue.push(...l); }
  /** everything told has been played */ get idle() { return !this.cur && !this.queue.length; }
  since(what: string) { return this.t - (this.told.get(what) ?? -1e6); }
  step(dt: number, d: Stage | null, look: BoardLook | null) {
    this.t += dt; if (this.dice) this.dice.t += dt; const back = this.queue.reduce((a, e) => a + evMs(e, this.quick), 0), pace = back > 9000 ? 4 : back > 5000 ? 1.6 : 1; let left = dt * 1000 * pace;
    while (left > 0) { if (!this.cur) { const e = this.queue.shift(); if (!e) break; this.begin(e, d, look); } const L = evMs(this.cur!, this.quick), u = Math.min(left, L - this.curT); this.curT += u; left -= u; if (this.going) this.going.at = Math.min(1, this.going.at + u / this.going.ms); if (this.curT >= L) this.done(); }
    const g = this.going; if (g) { const k = g.how === 'walk' || g.how === 'slide' ? g.at : g.at * g.at * (3 - 2 * g.at), arc = g.how === 'walk' ? 7 : g.how === 'slide' || g.how === 'drift' ? 0 : g.how === 'zap' || g.how === 'rope' ? 0 : 62; this.pos[g.k] = { x: g.from.x + (g.to.x - g.from.x) * k, y: g.from.y + (g.to.y - g.from.y) * k, z: g.from.z + (g.to.z - g.from.z) * k + Math.sin(k * Math.PI) * arc }; }
    this.pos.forEach((p, k) => { if (g?.k === k) return; const w = this.stand(k), c = Math.min(1, dt * 9); p.x += (w.x - p.x) * c; p.y += (w.y - p.y) * c; p.z += (w.z - p.z) * c; });
    if (this.pop && (this.pop.t += dt) > 1.4) this.pop = null; if (this.says && (this.says.t += dt) > 1.7) this.says = null; this.feet = this.feet.filter(f => (f.t += dt) < 9);
  }
  private go(k: number, sp: number, how: string, ms: number) { const from = { ...this.pos[k]! }; this.at[k] = sp; const s = this.spaces()[sp]!, to = { x: s.x, y: s.y, z: s.z + 5 }; if (Math.hypot(to.x - from.x, to.y - from.y) > 2) this.face[k] = Math.atan2(to.y - from.y, to.x - from.x); this.going = { k, from, to, how, ms, at: 0 }; }
  private done() { const e = this.cur!; this.cur = null; this.curT = 0; if (this.going) { const g = this.going; this.pos[g.k] = g.to; this.going = null; if (e[1] === 'put') this.face[g.k] = Math.PI / 2; } if (e[1] === 'land') this.dice = null; if (e[1] === 'turn') this.quick = !!e[3]; if (e[1] === 'moved') { this.shop = this.m.shop; this.next = this.m.next; } }
  private begin(e: MEv, d: Stage | null, look: BoardLook | null) {
    this.cur = e; this.curT = 0; const [, what, a, b, c] = e as [number, string, number, number, number], p = typeof a === 'number' ? this.pos[a] : undefined; this.told.set(what, this.t); if (what === 'over') this.quick = false; const ms = evMs(e, this.quick);
    switch (what) {
      case 'turn': this.who = a; this.left = 0; this.dice = null; d?.sound('tick', 0.6); break; case 'round': this.round = a; break;
      case 'dice': this.dice = { who: a, n: b, half: !!c, plus: e[5] as number, faces: e.slice(6) as number[], t: 0 }; this.left = b; d?.sound('dice'); break; case 'warp': this.left = c; if (this.dice) this.dice.n = c; if (p) d?.burst('warpin', p.x, p.y, p.z, 0.9); d?.sound('warp', 0.7); break;
      case 'walk': case 'slide': { const f = this.looks[a]?.foot; if (p && f && f !== 'none') this.feet.push({ x: p.x, y: p.y, z: this.spaces()[this.at[a]!]!.z, f, t: 0, a: this.face[a]! }); this.left = c; if (this.dice) this.dice.n = c; this.go(a, b, what, ms); d?.sound(what === 'walk' ? 'step' : 'swing', 0.5); break; }
      case 'put': { const how = String(e[4]); if (how === 'zap' || how === 'rope') { if (p) d?.burst('warpout', p.x, p.y, p.z); d?.sound('warp'); } else d?.sound(how === 'wind' || how === 'fly' || how === 'whirl' ? 'wind' : 'throw', 0.8); this.go(a, b, how, ms); break; }
      case 'coins': { this.coins[a] = c; if (!b || !p) break; d?.word((b > 0 ? '+' : '') + b, p.x, p.y, p.z + 30, b > 0 ? '#ffe27a' : '#ff9a8c', 20, 1.1); d?.burst(b > 0 ? 'coin' : 'lose', p.x, p.y, p.z + 8, 0.9); d?.sound(b > 0 ? (b >= 8 ? 'coins' : 'coin') : 'pay', 0.8); break; }
      case 'ribbon': this.rib[a] = b; if (p) { d?.burst('ribbon', p.x, p.y, p.z + 4, 1.2); d?.burst('confetti', p.x, p.y, p.z, 1.2); } d?.sound('fanfare'); break; case 'moved': d?.sound('warp', 0.6); break;
      case 'gift': d?.sound('ding'); this.pos.forEach(q => d?.burst('heal', q.x, q.y, q.z, 0.8)); break; case 'mart': if (String(e[3])) d?.sound('pay', 0.8); break;
      case 'item': this.pop = { who: a, id: String(e[3]), t: 0 }; if (p) d?.burst('heal', p.x, p.y, p.z, 0.8); d?.sound('item'); if ((e[4] as number) >= 0) { const q = this.pos[e[4] as number]; if (q) d?.burst('curse', q.x, q.y, q.z); } break; case 'got': this.pop = { who: a, id: String(e[3]), t: 0 }; d?.sound('item', 0.8); break;
      case 'block': this.pop = { who: a, id: String(e[3]), t: 0 }; if (p) d?.burst('shield', p.x, p.y, p.z); d?.sound('shield'); break; case 'fx': if (p && ['half', 'last', 'tox'].includes(String(e[3]))) { d?.burst('curse', p.x, p.y, p.z); d?.sound('curse'); } break; case 'sturdy': if (p) d?.burst('shield', p.x, p.y, p.z); d?.sound('shield'); break;
      case 'trap': if (e[5] === 'set') { this.traps = [...this.traps.filter(t => t.sp !== (e[4] as number)), { sp: e[4] as number, by: a, k: e[3] as 'metronome', w: this.m.traps.find(t => t.sp === e[4])?.w ?? 0 }]; d?.sound('throw', 0.7); } else { this.traps = this.m.traps; if (p) d?.burst('bighit', p.x, p.y, p.z); d?.sound('trap'); d?.shake(3); } break;
      case 'say': this.says = { who: a, text: String(e[3]), t: 0 }; d?.sound('ding', 0.6); break; case 'gauge': d?.sound((e[4] as number) > 1 ? 'right' : (e[4] as number) ? 'tick' : 'wrong'); break; case 'land': if (p) d?.burst('puff', p.x, p.y, p.z, 0.7); break; case 'bonus': d?.sound('horn'); break; case 'rank': d?.sound('fanfare'); break;
      case 'gate': this.b = { ...this.b, shut: a }; break; case 'beam': this.b = { ...this.b, on: a }; break; case 'crack': { const l = [...(this.b.crack as number[])]; l[a] = b; this.b = { ...this.b, crack: l }; break; } case 'broke': { const l = [...(this.b.crack as number[])]; l[b] = 0; this.b = { ...this.b, crack: l }; break; } case 'turnflow': this.b = { ...this.b, dir: a }; break; case 'hot': this.b = { ...this.b, hot: 1 }; break; case 'lava': this.b = { ...this.b, hot: 0 }; break;
      default: }
    if (d) look?.on?.(d, e, this); this.onEvent?.(e);
  }
  /** what all boards draw */
  draw(d: Stage, ask: { sel?: number; to?: number[]; ahead?: number[] } | null) {
    const S = this.spaces(), sway = Math.sin(this.t * 2) * 1.2, B = boardOf(this.m);
    const s = S[this.shop]; if (s?.at) { d.thing2('shop', s.at[0], s.at[1], s.z); d.common('ribbon', s.x, s.y, s.z + 22 + sway * 1.4, { turn: 0, k: 0.8, glow: 0.2 }); d.lamp(s.at[0], s.at[1] + 6, s.z + 24, 60, 0.5); }
    const mt = S[this.m.mart ?? -1]; if (mt?.at) { d.thing2('mart', mt.at[0], mt.at[1], mt.z); d.lamp(mt.at[0], mt.at[1] + 6, mt.z + 20, 54, 0.4); }
    const eye = this.m.p.some(p => p.spec === 'eye' && p.id === this.meId); this.next.slice(0, eye ? 3 : 2).forEach((n, i) => { const q = S[n]; if (q?.at) d.thing2('next' + (i + 1), q.at[0], q.at[1], q.z); });
    for (const t of this.traps) { const q = S[t.sp]!; d.thing2(t.k, q.x + 12, q.y - 9, q.z + 1); if (t.k === 'metronome') d.thing2('metrod', q.x + 12, q.y - 3, q.z + 3, { q: about([0, 1, 0], Math.sin(this.t * 5) * 0.5) }); if (t.w) for (const j of [...q.to, ...q.from]) { const w = S[j]!; d.thing2('halo', w.x, w.y, w.z + 5.6, { k: 0.72, glow: 0.2 }); } }
    for (const f of this.feet) d.thing2('foot_' + f.f, f.x, f.y, f.z + 6.2, { turn: f.a - Math.PI / 2, k: Math.min(1, (9 - f.t) / 1.5) });
    if (ask?.ahead) ask.ahead.forEach((j, i) => { const q = S[j]!; if ((this.t * 9 - i) % 8 < 2) d.thing2('halo', q.x, q.y, q.z + 5.5, { k: 0.8, glow: 0.4 }); });
    ask?.to?.forEach((j, i) => { const q = S[j]!, on = ask.sel === i; d.thing2('halo', q.x, q.y, q.z + 5.7, { k: on ? 1 + Math.sin(this.t * 6) * 0.05 : 0.82, glow: on ? 0.8 : 0.2 }); if (on) d.common('point', q.x, q.y, q.z + 26 + Math.sin(this.t * 5) * 3, { glow: 0.4 }); });
    const D = this.dice, w = D && this.pos[D.who]; if (D && w) { const n = D.faces.length, L = this.looks[D.who]?.dice ?? 'dice'; if (D.t < 1.7) D.faces.forEach((v, i) => { const u = Math.max(0, 1 - D.t / 0.95), x = w.x + (i - (n - 1) / 2) * 22, up = 44 + Math.abs(Math.sin(D.t * 7 + i)) * 20 * u; d.common(L, x, w.y + 2, w.z + up, die(v, i, u)); }); }
    void B;
  }
  meId = '';
}
type Q = [number, number, number, number];
const about = (a: [number, number, number], t: number): Q => { const l = Math.hypot(...a) || 1, s = Math.sin(t / 2) / l; return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; };
const mul = (a: Q, b: Q): Q => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** how a die lies: the face v looks at the camera (faces as in tools/pixtown/party/common.mjs), still turning while u > 0 */
const LOOK: Record<number, Q> = { 2: about([1, 0, 0], 0), 5: about([0, 0, 1], Math.PI), 3: about([0, 0, 1], Math.PI / 2), 4: about([0, 0, 1], -Math.PI / 2), 1: about([1, 0, 0], -Math.PI / 2), 6: about([1, 0, 0], Math.PI / 2) }, TILT_UP = about([1, 0, 0], 0.42);
function die(v: number, i: number, u: number) { const q = mul(TILT_UP, mul(about([0, 0, 1], 0.22 - i * 0.44), LOOK[v] ?? LOOK[2]!)); return { q: u > 0.001 ? mul(about([1, 0.7 + i, 0.5 - i * 0.6], u * u * 15), q) : q, k: 1, glow: 0.15 }; }
/** a state for the stage (names, rings, bubbles): the pieces as `Guy`s that never move by themselves */
const STILL = { id: 'board', name: '', kind: 'ffa', secs: 1e6, init: (s: Base) => s } as unknown as MiniDef;
export function boardState(): Base { const s = newMini(STILL, { seed: 1, seats: 4 }); s.n = 60; return s; }
export function boardView(id: BoardId, look: BoardLook, sh: Shown, ask: () => Parameters<Shown['draw']>[1], whole: () => boolean): View {
  const B = BOARDS[id]; return { stage: 'board_' + id, mons: look.mons, calm: true, light: () => look.light(sh),
    cam: (): Cam => { if (whole()) return { x: B.cam[0], y: B.cam[1], w: B.cam[2], h: B.cam[3] + 90, z: id === 'pillar' ? 60 : 0 }; const p = sh.pos[Math.max(0, sh.who)]!, [w, h] = look.near ?? [330, 250], a = ask(), t = a?.to?.length ? a.to.map(j => sh.spaces()[j]!) : null, q = t ? { x: (p.x + t.reduce((s, c) => s + c.x, 0) / t.length) / 2, y: (p.y + t.reduce((s, c) => s + c.y, 0) / t.length) / 2 } : p; const g = sh.going && !['walk', 'slide', 'drift'].includes(sh.going.how) ? sh.going.to : null; return { x: g ? (q.x + g.x) / 2 : q.x, y: (g ? (q.y + g.y) / 2 : q.y) - 8, w: g ? w * 1.35 : w, h: g ? h * 1.35 : h, z: Math.max(0, p.z - 5) }; },
    draw: (d, s) => { s.g.forEach((g, k) => { const p = sh.pos[k]!; g.x = p.x; g.y = p.y; g.z = p.z; g.vx = g.vy = g.vz = 0; g.f = sh.face[k]!; const go = sh.going?.k === k; const an = go ? (sh.going!.how === 'walk' || sh.going!.how === 'slide' ? 'walk' : 'hop') : 'idle'; if (g.an !== an) { g.an = an; g.a0 = s.n; } }); look.draw(d, sh); sh.draw(d, ask()); [0, 1, 2, 3].forEach(k => { const sp = sh.spaces()[sh.at[k]!]!; const fl = sh.going?.k === k ? sh.pos[k]!.z : sp.z + 5; d.guy(s, k, { floor: fl, alpha: 1 }); }); },
    on: () => true };
}
