// 시공의 미궁: the 최종 보스 (owner's call, 2026-12: 초전설 / 준전설 / 환상 / 희귀 개체, one of them at random at the end of a run). It is one of the boss fights' Pokemon (game/legend) with its
// own attacks exactly as they are there: that fight's engine runs as the boss's brain (`Fight.brainStep`), on a ground in that fight's own lengths (rooms.ts `FINAL`: an ellipse round (0, 0)), and this
// file joins the two. What the brain lays is judged by the room (so it hurts whoever is there, two heroes too); the boss, its copies and what it sets up are foes of the room, struck with the heroes' own
// four moves. Nothing of a boss is written here: a new boss of game/legend is a new 최종 보스 by itself.
import { EXPOSED, Fight, TUNE, wrap, type BossDef, type LEvent } from '../../legend/engine';
import { LEGEND_BOSSES } from '../../legend/list';
import { Dex, koSpecies, species } from '../../dex';
import { Rng } from '../../rng';
import type { Mon } from '../../types';
import type { Foe, FoeDef, Hero, Mz, World } from './engine';
import { ELEMENT } from './moves';
import FTUNE from './finaltune.json';

let BOSS: Record<string, BossDef> | null = null, wait: Promise<void> | null = null;
/** The bosses' own scripts are a big file of their own: fetched while a run goes on (a room whose boss is not there yet waits for it). */
export const loadFinals = (): Promise<void> => (wait ??= import('../../legend/index').then(m => { BOSS = m.BOSSES; }));
export const finalsLoaded = () => !!BOSS;

const tags = (sp: string) => (species(sp) as unknown as { tags?: string[] }).tags ?? [];
/** 준전설 · 울트라비스트 · 패러독스 · 희귀 개체 / 환상 / 초전설. */
export const FINAL_TIERS: readonly [string[], string[], string[]] = (() => { const l: [string[], string[], string[]] = [[], [], []]; for (const sp of LEGEND_BOSSES) { const t = tags(sp); l[t.includes('Restricted Legendary') ? 2 : t.includes('Mythical') ? 1 : 0].push(sp); } return l; })();
export const finalTier = (sp: string) => FINAL_TIERS.findIndex(l => l.includes(sp));
/** Who waits at the end of a run. By its difficulty: 0-1 = the first group only, 2-3 = 환상 too (every other time), 4-5 = 초전설 too (every other time, 환상 one in four). */
export function finalOf(id: number, asc: number): string { const x = new Rng(id * 7 + 4242), u = x.next(), tier = asc >= 4 ? (u < 0.5 ? 2 : u < 0.75 ? 1 : 0) : asc >= 2 ? (u < 0.5 ? 1 : 0) : 0, l = FINAL_TIERS[tier]; return l[Math.floor(x.next() * l.length)]!; }

/** Its HP and strength as a 최종 보스 (before the run's own factors): the same for all of them, times what playing each of them showed (`finaltune.json`, made by `MAZEFINAL=1`). */
export const FINAL_HP = 22000, FINAL_POW = 0.55;
/** A thing it sets up (a totem, a crystal): this share of the boss's HP for each point the boss fights give it. */
export const FINAL_THING = 0.0175;
const bodyOf = (sp: string) => { const s = species(sp).heightm; return s < 0.9 ? 11 : s < 1.9 ? 15 : s < 3.4 ? 20 : 25; };
const elOf = (sp: string) => BOSS?.[sp]?.look ?? ELEMENT[species(sp).types[0]!] ?? 'normal';
export function finalDef(sp: string): FoeDef { const d = BOSS?.[sp]; return { sp, hp: 1, body: d?.body ?? bodyOf(sp), walk: 0, mode: 'still', ...(d?.float ? { float: true } : {}), el: elOf(sp), cost: 0, acts: [], title: d?.title ?? koSpecies(sp) }; }
/** What playing each of them as a 최종 보스 showed: [HP, strength] factors (finaltune.json; none = 1, 1). */
const FT = FTUNE as unknown as Record<string, [number, number]>;
export const finalTune = (sp: string): [number, number] => FT[sp] ?? [1, 1];
/** For the tool that measures them (tests/mazeFinal.test.ts): try other factors. */
export const setFinalTune = (sp: string, k: [number, number]) => { FT[sp] = k; };
/** How strong its attacks are next to the others' (the boss fights' own measure). */
export const finalSting = (sp: string) => TUNE[sp]?.[1] ?? 1;

/** What a 최종 보스 sets up, or a copy of it, as a foe of the room: it stands to be struck, nothing else. */
export const standDef = (sp: string, body: number, el: string): FoeDef => ({ sp, hp: 1, body, walk: 0, mode: 'still', el, cost: 0, acts: [] });
export class Final {
  f: Fight; def: BossDef; over = false; private things = new Map<number, Foe>(); private clones = new Map<number, Foe>(); private tg = 0; private tgT = 0; private known = new Set<number>();
  constructor(w: World, public boss: Foe, sp: string) {
    const d = this.def = BOSS![sp]!, f = this.f = new Fight(d, [], { species: sp, level: 70, moves: [] } as unknown as Mon, w.o.seed + 9); f.brain = true; f.bigK = 0.3; /* a fight here is half as long: the great attack comes about 10 s into the last phase, and again half a minute later */ f.ids = 500000;
    boss.d = { ...boss.d, body: d.body, title: d.title, el: d.look ?? boss.d.el, ...(d.float ? { float: true } : {}) }; boss.mem.ext = 1; boss.x = f.boss.x; boss.y = f.boss.y; f.boss.rest = 1.5; f.pose('roar', 1.3, Math.PI / 2);
    w.ev.push({ k: 'say', id: boss.id, text: d.intro });
  }
  /** One step of the room: what the heroes did goes in, the boss as it is now comes out. */
  step(w: World) {
    const f = this.f, b = f.boss, B = this.boss; if (this.over) return; if (B.hp <= 0) { this.end(w); return; }
    // whom it is after: the nearer one, and it stays with that one for a while
    const L = w.alive.filter(h => !(h.m.hide! > w.t)), cur = w.heroes[this.tg]; if (!L.length) return;
    if (!cur || cur.gone || cur.down > 0 || (w.t >= this.tgT && !f.cur)) { let best = L[0]!, bd = 1e9; for (const h of L) { const d = Math.hypot(h.x - b.x, h.y - b.y) * (h.i === this.tg ? 0.8 : 1); if (d < bd) { bd = d; best = h; } } this.tg = best.i; this.tgT = w.t + 4; }
    const h = w.heroes[this.tg]!, p = f.hero; p.x = h.x; p.y = h.y; p.vx = h.vx; p.vy = h.vy; p.face = h.face; p.roll = Math.max(0, h.roll); B.tg = this.tg;
    // what the heroes did to it and to what it set up
    b.hp = Math.max(0.0005, B.hp / B.max); f.ev = [];
    for (const [id, q] of this.things) if (q.hp <= 0) { this.things.delete(id); f.breakThing(id); } for (const [id, q] of this.clones) if (q.hp <= 0) { this.clones.delete(id); f.hitClone(id); }
    const early = f.ev, s = B.st, was = b.phase; f.rateK = (s.par > 0 ? 0.86 : 1) * (s.slow > 0 ? 0.9 : 1) * (1 - Math.min(5, s.chill) * 0.02);
    f.brainStep(); if (b.phase !== was) { B.hp = b.hp * B.max; B.phase = b.phase; }
    // the boss as the room sees it
    B.x = b.x; B.y = b.y; B.face = b.face; B.anim = b.anim; B.a0 = w.t - (f.t - b.a0); B.loop = b.loop; B.air = b.air; B.airTo = b.airTo; B.safe = Math.max(b.safe, 0); B.mem.hid = b.gone || f.clones.length ? 1 : 0; B.sp = b.form;
    for (const t of f.things) { let q = this.things.get(t.id); if (!q) { q = this.stand(w, t.x, t.y, 12, t.max * FINAL_THING * B.max); q.mem.thing = t.id; this.things.set(t.id, q); } q.x = t.x; q.y = t.y; }
    for (const [id, q] of this.things) if (!f.things.some(t => t.id === id)) { this.things.delete(id); this.drop(q); }
    for (const c of f.clones) { let q = this.clones.get(c.id); if (!q) { q = this.stand(w, c.x, c.y, this.def.body, 1); q.mem.clone = c.id; this.clones.set(c.id, q); } q.x = c.x; q.y = c.y; }
    for (const [id, q] of this.clones) if (!f.clones.some(c => c.id === id)) { this.clones.delete(id); this.drop(q); }
    // its attacks: the brain moves them, the room judges them (engine.ts `ext`)
    for (const z of f.haz) if (!this.known.has(z.id)) { this.known.add(z.id); Object.assign(z, { own: -1, src: B.id, slot: -1, pw: 1, kb: z.tick ? 0 : 60, type: Dex.moves.get(z.move).type, who: this.tg, fin: true, ext: true }); }
    if (this.known.size > 600) { const on = new Set(f.haz.map(z => z.id)); for (const id of this.known) if (!on.has(id)) this.known.delete(id); }
    w.haz = w.haz.filter(z => !z.ext).concat(f.haz as Mz[]);
    for (const e of [...early, ...f.ev]) this.tell(w, e);
    this.note(w);
  }
  /** The ground and the boss as the room (and a guest, and the picture) need them. */
  private note(w: World) {
    const f = this.f, b = f.boss, t = f.t, wd = !this.over && f.wind && t < f.wind.until ? f.wind : null;
    w.arena = { sp: this.def.sp, rx: this.def.rx, ry: this.def.ry, shrink: f.shrink, wind: wd ? [wd.x, wd.y] : [0, 0], heavy: f.heavy > t, water: f.water, isles: f.isles, dark: f.dark > t ? 1 : 0, weather: f.weather, boss: this.boss.id, hid: b.gone || f.clones.length > 0, open: b.exposed,
      ward: b.ward && t < b.ward.until ? b.ward.half : 0, dr: b.dr && t < b.dr.until ? b.dr.k : 1, look: b.look, things: f.things.map(q => [this.things.get(q.id)?.id ?? -1, q.look, Math.round((t - q.born) * 100) / 100, Math.round((q.until - t) * 100) / 100]), clones: f.clones.map(c => [this.clones.get(c.id)?.id ?? -1, c.real ? 1 : 0]) };
  }
  /** Something that stands there to be struck (it never moves or acts by itself, and gives nothing). */
  private stand(w: World, x: number, y: number, body: number, hp: number): Foe { const B = this.boss, q = w.spawn(B.sp, '', x, y, 0, standDef(B.sp, body, B.d.el), true); q.hp = q.max = hp; q.mem.ext = 1; q.mem.kid = 1; return q; }
  private drop(q: Foe) { q.hp = 0; q.mem.dead = 1; }
  private tell(w: World, e: LEvent) {
    const B = this.boss;
    if (e.k === 'live') w.ev.push({ k: 'live', h: e.h as Mz }); else if (e.k === 'end') w.ev.push({ k: 'end', h: e.h as Mz }); else if (e.k === 'cast') w.ev.push({ k: 'foecast', id: B.id, move: e.move, ...(e.big ? { big: true } : {}) });
    else if (e.k === 'say') w.ev.push({ k: 'say', id: B.id, text: e.text }); else if (e.k === 'phase') { w.ev.push({ k: 'phase', id: B.id }); const l = this.def.lines[e.n]; if (l) w.ev.push({ k: 'say', id: B.id, text: l }); }
    else if (e.k === 'boom' || e.k === 'blink' || e.k === 'pop' || e.k === 'crack' || e.k === 'expose') w.ev.push({ k: 'legend', e });
  }
  /** It is beaten: nothing of it stays. */
  private end(w: World) { const f = this.f; this.over = true; f.haz = []; f.things = []; f.clones = []; f.wind = null; f.dark = 0; f.heavy = 0; for (const q of [...this.things.values(), ...this.clones.values()]) this.drop(q); this.things.clear(); this.clones.clear(); w.haz = w.haz.filter(z => !z.ext); this.note(w); }
  // ---- what the room asks
  /** How much of a blow on it counts (0 = none: it wards that side off). */
  takes(q: Foe, h: Hero): number { if (q !== this.boss) return 1; const b = this.f.boss, t = this.f.t; if (b.ward && t < b.ward.until && Math.abs(wrap(Math.atan2(h.y - b.y, h.x - b.x) - b.face)) < b.ward.half) return 0; return (b.exposed > 0 ? EXPOSED : 1) * (b.dr && t < b.dr.until ? b.dr.k : 1); }
}
