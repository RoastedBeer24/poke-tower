// 불가사의 던전's picture: the floor baked once from the original games' tiles, everybody's own Mystery Dungeon frames, and the turn's events
// played one after another (moves of a turn all together). The rules (game/games/dungeon/engine.ts) are already a turn ahead: the scene keeps
// its own copy of what is on the screen and catches up.
import { ITEMS, PICS, STAIRS_PIC, CARPET_PIC, TRAPS, zoneOf, dmove, isTm, type AnimName } from '../../../game/games/dungeon/data';
import { hero, sees, type DEvent, type Dungeon, type Lying, type Trap, type Unit } from '../../../game/games/dungeon/engine';
import { H, W, type Room } from '../../../game/games/dungeon/floor';
import { koSpecies, species } from '../../../game/dex';
import { itemSrcs } from '../../assets';
import { playCry } from '../../audio';
import { mini } from '../../miniFx';
import type { Playing } from '../../fxKit';

export const T = 24, COLS = 15, ROWS = 10, K = 3; // tiles on the screen; canvas pixels to a game pixel
const BASE = import.meta.env.BASE_URL + 'dungeon/';
const cache = new Map<string, HTMLImageElement>();
export function pic(srcs: string | string[]): HTMLImageElement {
  const l = typeof srcs === 'string' ? [srcs] : srcs, key = l[0]!; let im = cache.get(key);
  if (!im) { im = new Image(); let i = 0; im.onerror = () => { if (++i < l.length) im!.src = l[i]!; }; im.src = key; cache.set(key, im); }
  return im;
}
export const monPic = (sp: string) => pic(`${BASE}mons/${species(sp).num}.png`);
const itemPic = (id: string) => pic(itemSrcs(id === 'coin' ? 'amuletcoin' : isTm(id) ? id : ITEMS[id]!.icon));
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
/** The type's burst (pixelfx) when a move lands. */
const FX: Record<string, string> = { Fire: 'farm_fire', Water: 'farm_water', Grass: 'farm_leaf', Electric: 'farm_spark', Ice: 'farm_frost', Fighting: 'farm_punch', Poison: 'farm_poison', Ground: 'farm_soil', Flying: 'farm_feather', Psychic: 'farm_psy', Bug: 'farm_pollen', Rock: 'dig_rock', Ghost: 'farm_wisp', Dragon: 'farm_aura', Dark: 'farm_wisp', Steel: 'farm_clang', Fairy: 'farm_fairy' };
const hash = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
const DX = [0, 1, 0, -1, 1, 1, -1, -1], DY = [-1, 0, 1, 0, -1, 1, 1, -1]; // up, right, down, left, up-right, down-right, down-left, up-left

/** Which of the 47 pieces a cell takes: which of its neighbours are the same ground (a corner only between two sides that are). */
export function maskOf(cells: string[], x: number, y: number, same: (c: string) => boolean): number {
  const at = (i: number) => { const a = x + DX[i]!, b = y + DY[i]!; return a < 0 || b < 0 || a >= W || b >= H ? same('#') : same(cells[b]![a]!); };
  const [u, r, d, l] = [at(0), at(1), at(2), at(3)]; return (u ? 1 : 0) | (r ? 2 : 0) | (d ? 4 : 0) | (l ? 8 : 0) | (u && r && at(4) ? 16 : 0) | (d && r && at(5) ? 32 : 0) | (d && l && at(6) ? 64 : 0) | (u && l && at(7) ? 128 : 0);
}
function bake(cells: string[], key: string, carpet: Room | null): HTMLCanvasElement | null {
  const im = pic(`${BASE}tiles/${key}.png`), tr = pic(`${BASE}traps.png`); if (!ready(im) || !ready(tr)) return null;
  const c = document.createElement('canvas'); c.width = W * T; c.height = H * T; const g = c.getContext('2d')!, set = PICS.tiles.sets[key]!, masks = PICS.tiles.masks;
  const put = (k: 'w' | 'g' | 'a', x: number, y: number, m: number) => { const i = masks.indexOf(m), rows = set.map((s, r) => ({ s, r })).filter(q => q.s.k === k && (!q.s.m || q.s.m.includes(i))), h = hash(x, y), r = rows.length > 1 && h % 5 === 0 ? rows[1 + (h >>> 4) % (rows.length - 1)]!.r : rows[0]!.r; g.drawImage(im, i * T, r * T, T, T, x * T, y * T, T, T); };
  const ground = (q: string) => q === '.' || q === ',';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = cells[y]![x]!; put('g', x, y, q === '#' || q === '~' ? 255 : maskOf(cells, x, y, z => ground(z) || z === '~')); if (q === '#') put('w', x, y, maskOf(cells, x, y, z => z === '#')); else if (q === '~') put('a', x, y, maskOf(cells, x, y, z => z === '~')); }
  if (carpet) for (let y = carpet.y; y < carpet.y + carpet.h; y++) for (let x = carpet.x; x < carpet.x + carpet.w; x++) g.drawImage(tr, CARPET_PIC * T, 0, T, T, x * T, y * T, T, T);
  return c;
}

interface Actor { id: number; sp: string; side: 0 | 1 | 2; x: number; y: number; fx: number; fy: number; t0: number; t1: number; dir: number; hp: number; max: number; lv: number; boss?: boolean; nap?: boolean; c: Unit['c']; anim: AnimName; a0: number; once?: number; hop?: number; gone?: number; born?: number; flash?: number }
interface View { floor: number; cells: string[]; rooms: Room[]; seen: string[]; stairs: [number, number] | null; items: Lying[]; traps: Trap[]; units: Map<number, Actor>; carpet: Room | null; bossFloor: boolean }
interface Float { t: number; x: number; y: number; s: string; c: string; big?: boolean }

export class Scene {
  v!: View; map: HTMLCanvasElement | null = null; busy = 0; log: { t: string; hot?: boolean }[] = []; onLog = () => {}; dim = 0;
  private q: { at: number; run: () => void }[] = []; private floats: Float[] = []; private fxs: Playing[] = []; private fly: { t0: number; t1: number; a: [number, number]; b: [number, number]; id: string }[] = []; private card: { t: number; a: string; b: string } | null = null; private ix: Record<string, { layers: Playing['layers'] }> = {}; private red = 0;
  constructor(g: Dungeon, public lite = false) { void mini.fxIndex().then(x => { this.ix = x ?? {}; }); void mini.preload(); this.sync(g); }
  private actor(u: Unit): Actor { return { id: u.id, sp: u.sp, side: u.side, x: u.x, y: u.y, fx: u.x, fy: u.y, t0: 0, t1: 0, dir: u.dir, hp: u.hp, max: u.max, lv: u.lv, boss: u.boss, nap: u.nap, c: { ...u.c }, anim: 'idle', a0: -(u.id * 331) }; }
  /** What is on the screen = what the rules say, now. */
  sync(g: Dungeon) {
    if (!g.cells.length) return; const old = this.v, same = old && old.floor === g.floor, units = new Map<number, Actor>();
    for (const u of g.units) { const a = this.actor(u), o = same ? old.units.get(u.id) : undefined; if (o) { a.a0 = o.a0; a.anim = o.anim; a.once = o.once; a.flash = o.flash; a.born = o.born; if (o.x === u.x && o.y === u.y) { a.fx = o.fx; a.fy = o.fy; a.t0 = o.t0; a.t1 = o.t1; } } units.set(u.id, a); }
    const r = g.shop ? g.rooms[g.shop.room]! : null, carpet = same ? old.carpet : r ? { x: r.x + (r.w >> 1) - 1, y: r.y + (r.h >> 1) - 1, w: 3, h: 3 } : null;
    if (!same) { this.map = null; for (const m of zoneOf(g.floor).mons) monPic(m[0]); }
    this.v = { floor: g.floor, cells: g.cells, rooms: g.rooms, seen: g.seen, stairs: g.stairs ? [...g.stairs] : null, items: g.items.map(i => ({ ...i })), traps: g.traps.map(t => ({ ...t })), units, carpet, bossFloor: g.units.some(u => u.boss) || (same && old.bossFloor) };
  }
  say(t: string, hot?: boolean) { this.log.push({ t, hot }); if (this.log.length > 40) this.log.shift(); this.onLog(); }
  private burst(name: string, x: number, y: number, k = 1) { const e = this.ix[name]; if (e && !this.lite) this.fxs.push({ layers: e.layers, start: performance.now(), x, y, k }); }
  private act(a: Actor | undefined, n: AnimName, now: number, ms?: number) { if (!a) return; const i = PICS.mons[species(a.sp).num]?.[n]; if (!i) return; a.anim = n; a.a0 = now; a.once = now + (ms ?? (i.d.reduce((p, q) => p + q, 0) * 1000) / 60); }
  private shown(a?: Actor) { if (!a) return false; const h = this.v.units.get(1); return a.side === 0 || this.v.bossFloor || !h || sees(this.v as unknown as Dungeon, h, a.x, a.y); }
  /** Lay out a turn's events in time; `pace` 1 = as usual, 0.5 = twice as fast. */
  play(g: Dungeon, ev: DEvent[], pace: number, done: () => void) {
    const now = performance.now(); let t = Math.max(now, this.busy), group = 0, moved = new Set<number>(); const at = (when: number, run: () => void) => this.q.push({ at: when, run }), U = (id: number) => this.v.units.get(id), step = 130 * pace;
    const settle = () => { if (group) { t = group; group = 0; moved = new Set(); } };
    if (!ev.some(e => e.k === 'floor')) this.v.seen = g.seen;
    const spot = new Map<number, [number, number]>([...this.v.units].map(([k, a]) => [k, [a.x, a.y]])), visible = (id: number) => this.shown(U(id)) || (() => { const p = spot.get(id), h = spot.get(1); return !!p && !!h && sees(this.v as unknown as Dungeon, { x: h[0], y: h[1] }, p[0], p[1]); })();
    for (const e of ev) switch (e.k) {
      case 'move': {
        if (moved.has(e.id)) settle(); moved.add(e.id); const when = t, saw = visible(e.id); spot.set(e.id, [e.x, e.y]); if (saw || visible(e.id)) group = Math.max(group, t + step);
        at(when, () => { const a = U(e.id); if (!a) return; a.fx = a.x; a.fy = a.y; a.x = e.x; a.y = e.y; a.dir = e.dir; a.t0 = performance.now(); a.t1 = a.t0 + step; a.nap = false; if (a.anim !== 'walk' || a.once) { a.anim = 'walk'; a.once = undefined; a.a0 = a.t0; } }); break;
      }
      case 'warp': settle(); at(t, () => { const a = U(e.id); if (!a) return; this.pop(a, 'catch_open'); mini.sound('shine', 0.6); }); t += 260 * pace; spot.set(e.id, [e.x, e.y]); at(t, () => { const a = U(e.id); if (!a) return; Object.assign(a, { x: e.x, y: e.y, fx: e.x, fy: e.y, t1: 0 }); this.v.seen = g.seen; this.pop(a, 'catch_open'); }); t += 200 * pace; break;
      case 'use': {
        settle(); if (!visible(e.id)) break; const m = e.move ? dmove(e.move) : null, far = m && m.reach !== 'front' && !m.contact, name: AnimName = m?.reach === 'self' || far ? 'shoot' : 'attack', sp = U(e.id)?.sp, i = sp ? PICS.mons[species(sp).num]?.[name] ?? PICS.mons[species(sp).num]?.attack : undefined, wind = Math.min(260, i ? (i.d.slice(0, (i.hit ?? 2) + 1).reduce((p, q) => p + q, 0) * 1000) / 60 : 160) * pace;
        at(t, () => { const a = U(e.id); if (!a) return; a.dir = e.dir; a.nap = false; this.act(a, PICS.mons[species(a.sp).num]?.[name] ? name : 'attack', performance.now()); mini.sound('snap', 0.3); });
        t += wind; if (m && (far || m.reach !== 'front')) { const fx = m.reach === 'self' ? 'farm_aura' : FX[m.type]; if (fx) { const l = m.reach === 'line' ? e.at.slice(0, -1) : m.reach === 'around' ? e.at : []; l.forEach(([x, y], n) => at(t + (m.reach === 'line' ? n * 34 * pace : 0), () => this.burst(fx, x, y, 0.62))); if (m.reach === 'self') at(t, () => { const a = U(e.id); if (a) this.pop(a, fx); }); if (m.reach === 'line') t += l.length * 34 * pace; } }
        t += 40 * pace; break;
      }
      case 'hit': {
        settle(); if (!visible(e.id) && e.id !== 1) { at(t, () => { const a = U(e.id); if (a) a.hp = Math.max(0, a.hp - e.dmg); }); break; }
        at(t, () => { const a = U(e.id); if (!a) return; const n = performance.now(); a.hp = Math.max(0, a.hp - e.dmg); a.nap = false; a.flash = n + 160; if (e.dmg) { this.act(a, 'hurt', n, 260); this.burst(FX[e.type] ?? 'farm_punch', a.x, a.y); mini.sound(e.mult > 1 ? 'hammer' : 'pick', e.mult > 1 ? 0.55 : 0.5); if (e.id === 1) this.red = n + 220; }
          this.floats.push({ t: n, x: a.x, y: a.y, s: e.mult === 0 ? '효과 없음' : String(e.dmg), c: e.mult === 0 ? '#c8d0dc' : a.side === 0 ? '#ff8d7a' : e.mult > 1 ? '#ffd23e' : '#fff', big: e.mult > 1 || e.crit }); if (e.crit) this.floats.push({ t: n + 60, x: a.x, y: a.y - 0.5, s: '급소!', c: '#ffb03a' }); else if (e.mult > 1) this.floats.push({ t: n + 60, x: a.x, y: a.y - 0.5, s: '굉장했다!', c: '#ffd23e' }); });
        t += 190 * pace; break;
      }
      case 'miss': settle(); if (visible(e.id)) { at(t, () => { const a = U(e.id); if (a) this.floats.push({ t: performance.now(), x: a.x, y: a.y, s: '빗나감', c: '#c8d0dc' }); }); t += 150 * pace; } break;
      case 'heal': settle(); at(t, () => { const a = U(e.id); if (!a) return; a.hp = Math.min(a.max, a.hp + e.n); if (this.shown(a)) { this.floats.push({ t: performance.now(), x: a.x, y: a.y, s: `+${e.n}`, c: '#7df08c' }); this.pop(a, 'farm_heart'); } }); t += (visible(e.id) ? 120 : 0) * pace; break;
      case 'ko': settle(); at(t, () => { const a = U(e.id); if (!a) return; a.gone = performance.now(); if (this.shown(a)) { mini.sound('rock', 0.5); if (a.side === 0 || a.boss) playCry(a.sp); } }); t += (visible(e.id) ? 170 : 0) * pace; at(t, () => { if (e.id !== 1) this.v.units.delete(e.id); }); break;
      case 'say': settle(); at(t, () => this.say(e.t, e.hot)); if (e.hot) t += 260 * pace; break;
      case 'throw': { settle(); const d = Math.max(Math.abs(e.to[0] - e.from[0]), Math.abs(e.to[1] - e.from[1])) * 38 * pace; at(t, () => { const n = performance.now(); this.fly.push({ t0: n, t1: n + d, a: e.from, b: e.to, id: e.item }); this.act(U(1), 'attack', n); mini.sound('snap', 0.5); }); t += d + 40; break; }
      case 'take': settle(); at(t, () => { const h = U(1); if (h) this.v.items = this.v.items.filter(i => i.x !== h.x || i.y !== h.y || !g.items.every(k => k.x !== i.x || k.y !== i.y)); mini.sound(e.item === 'coin' ? 'coin' : 'card', 0.6); }); break;
      case 'trap': settle(); at(t, () => { const k = this.v.traps.find(q => q.x === e.x && q.y === e.y); if (k) k.seen = true; else this.v.traps.push({ x: e.x, y: e.y, k: e.t, seen: true }); mini.sound('collapse', 0.6); if (e.t === 'blast') this.burst('dig_collapse', e.x, e.y, 1.3); }); t += 340 * pace; break;
      case 'cond': at(t, () => { const a = U(e.id); if (!a) return; if (e.c === 'wake') { a.nap = false; this.floats.push({ t: performance.now(), x: a.x, y: a.y, s: '!', c: '#ffd23e', big: true }); } else if (e.c[0] === '-') delete a.c[e.c.slice(1) as 'slp']; else a.c[e.c as 'slp'] = 9; }); break;
      case 'level': settle(); at(t, () => { const a = U(e.id); if (!a) return; a.lv = e.lv; this.floats.push({ t: performance.now(), x: a.x, y: a.y, s: 'Lv 업!', c: '#8fe3ff', big: true }); this.pop(a, 'catch_star'); mini.sound('shine', e.id === 1 ? 0.8 : 0.35); }); t += (e.id === 1 ? 260 : 60) * pace; break;
      case 'evolve': settle(); at(t, () => { const a = U(e.id); if (!a) return; this.pop(a, 'special', 1.4); mini.sound('jackpot', 0.7); a.flash = performance.now() + 600; }); t += 420; monPic(e.to); at(t, () => { const a = U(e.id); if (a) { a.sp = e.to; playCry(e.to); } }); t += 420; break;
      case 'house': case 'thief': settle(); at(t, () => { this.red = performance.now() + 700; mini.sound('collapse', 0.9); }); t += 420; break;
      case 'spawn': { settle(); const u = g.units.find(q => q.id === e.id); if (u) at(t, () => { const a = this.actor(u); a.born = performance.now(); this.v.units.set(u.id, a); }); t += 70 * pace; break; }
      case 'floor': settle(); at(t, () => { this.sync(g); this.fxs = []; this.floats = []; this.card = { t: performance.now(), a: `${e.n}층`, b: zoneOf(e.n).name }; mini.sound('sign', 0.6); }); t += 900; break;
      case 'end': settle(); t += 700; break;
    }
    settle(); this.busy = t; at(t, () => { this.sync(g); done(); }); this.q.sort((p, q) => p.at - q.at);
    if (t <= now) this.pump(now);
  }
  private pop(a: Actor, name: string, k = 1) { this.burst(name, a.x, a.y, k); }
  private pump(now: number) { while (this.q.length && this.q[0]!.at <= now) this.q.shift()!.run(); }
  private at(a: Actor, now: number): [number, number] { const k = a.t1 > now ? Math.max(0, (now - a.t0) / (a.t1 - a.t0)) : 1; return [a.fx + (a.x - a.fx) * k, a.fy + (a.y - a.fy) * k]; }
  cam(now: number): [number, number] { const h = this.v.units.get(1), [x, y] = h ? this.at(h, now) : [W / 2, H / 2]; return [Math.max(0, Math.min((W - COLS) * T, (x + 0.5) * T - (COLS * T) / 2)), Math.max(0, Math.min((H - ROWS) * T, (y + 0.5) * T - (ROWS * T) / 2))].map(Math.round) as [number, number]; }

  draw(c: CanvasRenderingContext2D, lg: CanvasRenderingContext2D, now: number, hover: [number, number] | null, marks: { at: [number, number][]; red: boolean }) {
    this.pump(now); const v = this.v; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = '#05060c'; c.fillRect(0, 0, COLS * T * K, ROWS * T * K); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, COLS * T * K, ROWS * T * K); if (!v) return;
    this.map ??= bake(v.cells, zoneOf(v.floor).tiles, v.carpet); const [cx, cy] = this.cam(now), h = v.units.get(1);
    c.setTransform(K, 0, 0, K, -cx * K, -cy * K); if (this.map) c.drawImage(this.map, 0, 0);
    const tr = pic(`${BASE}traps.png`), trap = (n: number, x: number, y: number) => ready(tr) && c.drawImage(tr, n * T, 0, T, T, x * T, y * T, T, T);
    if (v.stairs) trap(STAIRS_PIC, ...v.stairs); for (const t of v.traps) if (t.seen) trap(TRAPS[t.k]!.pic, t.x, t.y);
    for (const i of v.items) { const im = itemPic(i.id); if (!ready(im)) continue; c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(i.x * T + 12, i.y * T + 18, 7, 3, 0, 0, 7); c.fill(); c.imageSmoothingEnabled = true; c.drawImage(im, i.x * T + 3, i.y * T + 2, 18, 18); c.imageSmoothingEnabled = false; if (i.price) { c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.lineWidth = 2; c.strokeStyle = '#101828'; c.strokeText(String(i.price), i.x * T + 12, i.y * T + 24); c.fillStyle = '#ffe38a'; c.fillText(String(i.price), i.x * T + 12, i.y * T + 24); } }
    for (const [x, y] of marks.at) { c.fillStyle = marks.red ? 'rgba(255,90,70,0.26)' : 'rgba(255,255,255,0.16)'; c.fillRect(x * T + 1, y * T + 1, T - 2, T - 2); }
    if (hover && v.seen[hover[1]]?.[hover[0]] === '1') { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1; c.strokeRect(hover[0] * T + 0.5, hover[1] * T + 0.5, T - 1, T - 1); }
    const all = [...v.units.values()].filter(a => this.shown(a) || a.gone).map(a => ({ a, p: this.at(a, now) })).sort((p, q) => p.p[1] - q.p[1] || p.a.id - q.a.id);
    for (const { a, p } of all) this.mon(c, a, p, now);
    for (const f of this.fly) { const k = Math.min(1, (now - f.t0) / Math.max(1, f.t1 - f.t0)), im = itemPic(f.id); if (ready(im)) { c.imageSmoothingEnabled = true; c.drawImage(im, (f.a[0] + (f.b[0] - f.a[0]) * k) * T + 4, (f.a[1] + (f.b[1] - f.a[1]) * k) * T + 2 - Math.sin(k * Math.PI) * 8, 16, 16); c.imageSmoothingEnabled = false; } } this.fly = this.fly.filter(f => f.t1 > now);
    // what is not known is dark, what is out of sight is dim
    const x0 = Math.floor(cx / T), y0 = Math.floor(cy / T); for (let y = y0; y <= y0 + ROWS; y++) for (let x = x0; x <= x0 + COLS; x++) { if (y >= H || x >= W) continue; if (v.seen[y]![x] !== '1') { c.fillStyle = '#05060c'; c.fillRect(x * T, y * T, T, T); } else if (h && !v.bossFloor && !sees(v as unknown as Dungeon, h, x, y)) { c.fillStyle = 'rgba(5,6,20,0.45)'; c.fillRect(x * T, y * T, T, T); } }
    // bursts, in the canvas's own pixels (kept in cells so they stay on the ground as the view moves)
    c.setTransform(1, 0, 0, 1, 0, 0); const put = this.fxs.map(f => ({ ...f, x: ((f.x + 0.5) * T - cx) * K, y: ((f.y + 0.55) * T - cy) * K, k: f.k * 1.15 })), left = new Set(mini.draw(c, lg, put, now)); this.fxs = this.fxs.filter((_, i) => left.has(put[i]!));
    c.textAlign = 'center'; for (const f of this.floats) { const k = (now - f.t) / 850; if (k < 0 || k > 1) continue; c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; c.font = `900 ${f.big ? 25 : 20}px sans-serif`; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = '#141824'; const x = ((f.x + 0.5) * T - cx) * K, y = ((f.y - 0.05) * T - cy) * K - Math.min(1, k * 3) * 16 - k * 10; c.strokeText(f.s, x, y); c.fillStyle = f.c; c.fillText(f.s, x, y); } c.globalAlpha = 1; this.floats = this.floats.filter(f => now - f.t < 850);
    if (this.red > now) { c.fillStyle = `rgba(210,30,20,${Math.min(0.32, (this.red - now) / 900)})`; c.fillRect(0, 0, COLS * T * K, ROWS * T * K); }
    if (this.card) { const k = (now - this.card.t) / 1100; if (k >= 1) this.card = null; else { c.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1; c.fillStyle = '#05060c'; c.fillRect(0, 0, COLS * T * K, ROWS * T * K); c.fillStyle = '#fff'; c.font = '900 58px sans-serif'; c.fillText(this.card.a, (COLS * T * K) / 2, (ROWS * T * K) / 2 - 4); c.font = '700 26px sans-serif'; c.fillStyle = '#ffe38a'; c.fillText(this.card.b, (COLS * T * K) / 2, (ROWS * T * K) / 2 + 40); c.globalAlpha = 1; } }
  }
  private mon(c: CanvasRenderingContext2D, a: Actor, [px, py]: [number, number], now: number) {
    const pics = PICS.mons[species(a.sp).num], im = monPic(a.sp); if (!pics || !ready(im)) return; const down = a.nap || !!a.c.slp, moving = a.t1 > now - 60;
    if (a.once && now >= a.once) a.once = undefined;
    const want: AnimName = a.once ? a.anim : down ? 'sleep' : moving ? 'walk' : 'idle', n: AnimName = pics[want] ? want : 'walk'; if (!a.once && a.anim !== want) { a.anim = want; if (want !== 'walk') a.a0 = now; }
    const i = pics[n]!, total = i.d.reduce((p, q) => p + q, 0), tick = ((now - a.a0) * 60) / 1000; let t = a.once ? Math.min(total - 0.1, tick) : n === 'walk' && want === 'idle' ? 0 : ((tick % total) + total) % total, f = 0; while (f < i.d.length - 1 && t >= i.d[f]!) t -= i.d[f++]!;
    const x = Math.round(px * T + 12 - i.x), up = a.born && now - a.born < 260 ? -Math.sin(((now - a.born) / 260) * Math.PI) * 10 : 0, y = Math.round(py * T + 13 - i.y + up); c.globalAlpha = a.gone ? Math.max(0, 1 - (now - a.gone) / 170) : 1;
    if (a.flash && a.flash > now && Math.floor(now / 45) % 2) c.filter = 'brightness(2.2)'; c.drawImage(im, f * i.w, i.t + (i.r === 8 ? a.dir : 0) * i.h, i.w, i.h, x, y, i.w, i.h); c.filter = 'none';
    if (a.hp < a.max && !a.gone && a.max > 0) { const w = a.boss ? 34 : 18, bx = px * T + 12 - w / 2, by = Math.min(py * T - 3, y - 2), k = a.hp / a.max; c.fillStyle = '#141824'; c.fillRect(bx - 1, by - 1, w + 2, 4); c.fillStyle = k > 0.5 ? '#5bd66a' : k > 0.2 ? '#f0c23a' : '#e8503c'; c.fillRect(bx, by, Math.max(1, Math.round(w * k)), 2); }
    const s = down ? ['z', 'zz', 'zzz'][Math.floor(now / 500) % 3]! : ([['par', '마비'], ['brn', '화상'], ['psn', '독'], ['conf', '혼란'], ['bind', '속박']] as const).filter(q => a.c[q[0]]).map(q => q[1])[0]; if (s && !a.gone) { c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.lineWidth = 2; c.strokeStyle = '#141824'; const yy = Math.min(py * T - 5, y - 4); c.strokeText(s, px * T + 13, yy); c.fillStyle = down ? '#bcd4ff' : '#ffb5d8'; c.fillText(s, px * T + 13, yy); }
    c.globalAlpha = 1;
  }
}
/** The floor from above, as far as it is known. */
export function drawMini(c: CanvasRenderingContext2D, g: Dungeon, k: number) {
  c.clearRect(0, 0, W * k, H * k); if (!g.cells.length) return; const h = hero(g), all = g.perks.includes('radar');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g.seen[y]![x] === '1' && g.cells[y]![x] !== '#') { c.fillStyle = g.cells[y]![x] === '~' ? '#3c78c8' : g.shop && !g.shop.angry && g.rooms[g.shop.room] && x >= g.rooms[g.shop.room]!.x && y >= g.rooms[g.shop.room]!.y && x < g.rooms[g.shop.room]!.x + g.rooms[g.shop.room]!.w && y < g.rooms[g.shop.room]!.y + g.rooms[g.shop.room]!.h ? '#9a78d0' : '#7f8db0'; c.fillRect(x * k, y * k, k, k); }
  const dot = (x: number, y: number, s: string, r = 0) => { c.fillStyle = s; c.fillRect(x * k - r, y * k - r, k + r * 2, k + r * 2); };
  for (const t of g.traps) if (t.seen) dot(t.x, t.y, '#c04a7a'); for (const i of g.items) if (g.seen[i.y]![i.x] === '1') dot(i.x, i.y, '#7fe0ff'); if (g.stairs && g.seen[g.stairs[1]]![g.stairs[0]] === '1') dot(...g.stairs, '#58e070', 1);
  for (const u of g.units) if (u.side === 0 ? u.id !== 1 : all || sees(g, h, u.x, u.y)) dot(u.x, u.y, u.side === 0 ? '#ffe04a' : u.side === 2 ? '#d8a0ff' : '#ff5a4a'); dot(h.x, h.y, '#fff', 1);
}
export const label = (u: { sp: string; lv: number }) => `${koSpecies(u.sp)} Lv.${u.lv}`;
