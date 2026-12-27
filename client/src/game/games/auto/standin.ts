// The stand-in fight (see arena.ts): a road, foes walking it, Pokemon standing on and beside it. Pokemon on the road stop as many foes
// as their position blocks; everybody attacks what is in their reach (cells in front of where they face); skills go off by
// themselves when the gauge is full. 20 steps a second, seeded, no UI. This file goes when the shared battle core is merged.
import { Dex, species } from '../../dex';
import { Rng } from '../../rng';
import type { Dir, Ev, FieldUnit, Kill, Result, Setup } from './arena';
import { held } from './items';
import { formOf, lineOf, marksOf, typesOf, type Pos } from './roster';
import { bossOf, foeAtk, foeHp, LEAK, type FoeKind } from './waves';

export const STEP = 20;
const DT = 1 / STEP;
export interface MapDef { id: string; name: string; w: number; h: number; rows: string[]; lanes: [number, number][][] }
const mk = (id: string, name: string, rows: string[]): MapDef => {
  const w = rows[0]!.length, h = rows.length, at = (x: number, y: number) => rows[y]?.[x] ?? '#', road = (x: number, y: number) => 'rABZ'.includes(at(x, y));
  const lanes: [number, number][][] = [];
  for (const s of 'AB') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === s) { // the shortest way along the road to Z
    const from = new Map<number, number>([[y * w + x, -1]]), q: [number, number][] = [[x, y]];
    while (q.length) { const [a, b] = q.shift()!; if (at(a, b) === 'Z') { const way: [number, number][] = []; for (let c = b * w + a; c >= 0; c = from.get(c)!) way.unshift([c % w, Math.floor(c / w)]); lanes.push(way); break; }
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) { const c = (b + dy) * w + a + dx; if (road(a + dx, b + dy) && !from.has(c)) { from.set(c, b * w + a); q.push([a + dx, b + dy]); } } }
  }
  return { id, name, w, h, rows, lanes };
};
export const MAPS: MapDef[] = [
  mk('bend', '굽잇길', ['#.........#', 'Arrrrr....#', '#....r....#', '#....rrrrr#', '#........r#', '#........rZ', '#.........#']),
  mk('fork', '두 갈래 길', ['#.........#', 'Arrrr.....#', '#...r.....#', '#...rrrrrrZ', '#...r.....#', 'Brrrr.....#', '#.........#']),
  mk('coil', '꼬부랑길', ['#Arrrrrrr.#', '#.......r.#', '#.rrrrrrr.#', '#.r.......#', '#.rrrrrrr.#', '#.......r.#', '#.......rZ#']),
  mk('cross', '만나는 길', ['#...A.....#', '#...r.....#', '#...r.....#', 'Brrrrrrrr.#', '#.......r.#', '#.......rrZ', '#.........#']),
];
export const mapOf = (id: string) => MAPS.find(m => m.id === id) ?? MAPS[0]!;
const cell = (m: MapDef, x: number, y: number) => m.rows[y]?.[x] ?? '#';
export const canStand = (m: MapDef, x: number, y: number) => cell(m, x, y) === '.' || cell(m, x, y) === 'r';
export const isRoad = (m: MapDef, x: number, y: number) => 'rABZ'.includes(cell(m, x, y));

/** What a position is on the field: how it fights and the cells it reaches when facing right ([forward, sideways]). */
const KIT: Record<Pos, { hp: number; atk: number; def: number; res: number; ivl: number; block: number; gain: number; spec?: true; cells: [number, number][] }> = {
  van: { hp: 1, atk: 0.9, def: 1, res: 0, ivl: 1, block: 2, gain: 7, cells: [[0, 0], [1, 0]] },
  grd: { hp: 1.1, atk: 1.25, def: 0.9, res: 0, ivl: 1.25, block: 2, gain: 5, cells: [[0, 0], [1, 0]] },
  def: { hp: 1.5, atk: 0.6, def: 1.6, res: 10, ivl: 1.2, block: 3, gain: 5, cells: [[0, 0], [1, 0]] },
  snp: { hp: 0.7, atk: 0.85, def: 0.5, res: 0, ivl: 1, block: 1, gain: 5, cells: [[1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1], [4, 0], [0, 0]] },
  cst: { hp: 0.7, atk: 1.3, def: 0.4, res: 15, ivl: 1.6, block: 1, gain: 5, spec: true, cells: [[0, 0], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, 0]] },
  med: { hp: 0.75, atk: 0.8, def: 0.4, res: 10, ivl: 1.8, block: 1, gain: 5, spec: true, cells: [[0, 0], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, 0]] },
  sup: { hp: 0.75, atk: 0.7, def: 0.4, res: 15, ivl: 1.6, block: 1, gain: 5, spec: true, cells: [[0, 0], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1]] },
  spc: { hp: 0.85, atk: 1, def: 0.6, res: 0, ivl: 0.8, block: 1, gain: 5, cells: [[0, 0], [1, 0], [2, 0]] },
};
const GRADE = [0, 1, 1.25, 1.55, 1.9, 2.4, 3], UP = 1.85;
const turn = (dx: number, dy: number, d: Dir): [number, number] => (d === 0 ? [dx, dy] : d === 1 ? [-dy, dx] : d === 2 ? [-dx, -dy] : [dy, -dx]);
export function reach(m: MapDef, pos: Pos, x: number, y: number, d: Dir, longer = false): [number, number][] {
  const cells = [...KIT[pos].cells]; if (longer) { const far = Math.max(...cells.map(c => c[0])); for (const [a, b] of KIT[pos].cells) if (a === far) cells.push([a + 1, b]); }
  return cells.map(([a, b]) => { const [dx, dy] = turn(a, b, d); return [x + dx, y + dy] as [number, number]; }).filter(([a, b]) => a >= 0 && b >= 0 && a < m.w && b < m.h);
}
/** A Pokemon's own numbers before any 유대 or 도구: the grade sets how much, the species how it is shared out. */
export function baseStats(id: string, up: boolean) {
  const l = lineOf(id), k = KIT[l.pos], b = species(l.top).baseStats, avg = (b.hp + b.atk + b.def + b.spa + b.spd + b.spe) / 6, f = (n: number) => Math.max(0.8, Math.min(1.25, n / avg));
  const p = GRADE[l.grade]! * (up ? UP : 1), spec = k.spec ?? b.spa > b.atk;
  return { hp: Math.round(300 * p * k.hp * f(b.hp)), atk: Math.round(30 * p * k.atk * f(Math.max(b.atk, b.spa))), def: Math.round(9 * p * k.def * f(b.def)), res: Math.round(k.res + 10 * (f(b.spd) - 1) * 4), ivl: k.ivl / Math.max(0.85, Math.min(1.2, 0.9 + (b.spe - 70) / 400)), block: k.block, spec, type: typesOf(id)[0]! };
}
const SKILL: Record<Pos, [string, string]> = {
  van: ['6초 동안 공격 +50%', '6초 동안 공격 +80%'], grd: ['노린 적에게 250%의 피해, 그 둘레에도 조금', '노린 적에게 350%의 피해, 그 둘레에도 조금'], def: ['6초 동안 받는 피해 -50%, HP 15% 회복', '6초 동안 받는 피해 -65%, HP 15% 회복'],
  snp: ['5초 동안 공격 속도 2배', '7초 동안 공격 속도 2배'], cst: ['범위 안의 모든 적에게 180%의 특수 피해', '범위 안의 모든 적에게 260%의 특수 피해'], med: ['범위 안의 모든 포켓몬이 HP 25% 회복', '범위 안의 모든 포켓몬이 HP 40% 회복'],
  sup: ['범위 안의 모든 적을 2초 동안 멈춰 세우고 80%의 피해', '범위 안의 모든 적을 3초 동안 멈춰 세우고 80%의 피해'], spc: ['노린 적에게 320%의 피해. 쓰러뜨리면 게이지 절반을 돌려받음', '노린 적에게 450%의 피해. 쓰러뜨리면 게이지 절반을 돌려받음'],
};
export const skillText = (pos: Pos, up: boolean) => SKILL[pos][up ? 1 : 0];

const chartCache = new Map<string, number>();
/** The weak type chart: x4 1.2, x2 1.1, x0.5 0.9, x0.25 0.8, no effect 0.7. */
export function chart(type: string, foe: string[]): number {
  const key = type + '>' + foe.join('/'); let v = chartCache.get(key);
  if (v === undefined) { v = !type || !foe.length ? 1 : !Dex.getImmunity(type, foe) ? 0.7 : [0.8, 0.9, 1, 1.1, 1.2][Math.max(-2, Math.min(2, Dex.getEffectiveness(type, foe))) + 2]!; chartCache.set(key, v); }
  return v;
}

interface U {
  key: number; id: string; sp: string; up: boolean; x: number; y: number; d: Dir; pos: Pos; types: string[]; f: FieldUnit;
  max: number; hp: number; atk: number; def: number; res: number; spec: boolean; type: string; ivl: number; cd: number; g: number; gr: number; gain: number; block: number; used: number;
  cells: Set<number>; sh: number; shMax: number; down: boolean; spirit: number; aspd: number; crit: number; pierce: number; dmg: number; taken: number; regen: number;
  buffAtk: number; buffT: number; guardT: number; guardK: number; hasteT: number; frenzyT: number; undying: number; sash: boolean; revives: number; grit: boolean; endure: boolean;
  quiet: number; later: number; psn: number; psnT: number; near: number[]; inMed: boolean; policy: boolean;
}
interface F {
  k: number; sp: string; kind: FoeKind; types: string[]; max: number; hp: number; atk: number; def: number; res: number; spec: boolean; spd: number; lane: number; d: number; by: number;
  cd: number; ivl: number; rng: number; fly: boolean; wt: number; cost: number; slowT: number; slowP: number; stunT: number; burnT: number; burn: number; psn: number; psnT: number; psnDps: number; cut: number;
  boss?: string; phase: number; t1: number; sh: number; gone: boolean; x: number; y: number;
}
export interface Fight {
  s: Setup; m: MapDef; rng: Rng; t: number; n: number; units: U[]; foes: F[]; next: number; done: boolean;
  leaks: number; cost: number; kills: Kill[]; casts: Record<number, number>; downs: number[]; blocks: Record<number, number>; shieldBreaks: number; healed: number; dealt: Record<number, number>;
  haste: number[]; waterUps: number; blown: number; temp: number; windT: number; quakeT: number;
}
const B = (f: Fight, id: string) => f.s.bonds[id];
const has = (f: Fight, id: string, step = 1) => (f.s.bonds[id]?.step ?? 0) >= step;

export function open(s: Setup): Fight {
  const m = mapOf(s.map), f: Fight = { s, m, rng: new Rng((s.seed ^ Math.imul(s.wave.round, 0x85ebca6b)) >>> 0), t: 0, n: 0, units: [], foes: [], next: 0, done: false, leaks: 0, cost: 0, kills: [], casts: {}, downs: [], blocks: {}, shieldBreaks: 0, healed: 0, dealt: {}, haste: [], waterUps: 3, blown: 2, temp: 0, windT: 25, quakeT: 8 };
  const nb = Object.keys(s.bonds).length, mix = s.plan === 'mix' ? (nb >= 5 ? 22 : nb >= 4 ? 16 : nb >= 3 ? 10 : 0) : 0, fog = s.rules.includes('fog');
  const guards = has(f, 'grd') ? s.units.filter(u => lineOf(u.id).pos === 'grd') : [];
  for (const fu of s.units) {
    const l = lineOf(fu.id), st = baseStats(fu.id, fu.up), ts = typesOf(fu.id), is = (t: string) => ts.includes(t) && has(f, t), it = (id: string) => held(fu.items, id);
    const alone = marksOf(fu.id).includes('loner') && has(f, 'loner') && !s.units.some(o => o !== fu && Math.abs(o.x - fu.x) <= 1 && Math.abs(o.y - fu.y) <= 1);
    let atk = 100 + mix + it('muscleband') + it('lifeorb') + it('focussash') + it('choiceband') + (alone ? B(f, 'loner')!.v : 0), hp = 100 + mix + (alone ? B(f, 'loner')!.v : 0), def = 100, aspd = fog ? -8 : 0;
    if (is('Fire')) atk += B(f, 'Fire')!.v; if (is('Dragon')) { atk += B(f, 'Dragon')!.v; hp += B(f, 'Dragon')!.w; } if (has(f, 'Normal')) atk += B(f, 'Normal')!.v * nb;
    if (l.pos === 'snp' && has(f, 'snp')) atk += B(f, 'snp')!.v; if (ts.includes('Steel') && has(f, 'Steel', 2)) atk += fu.items.reduce((a, h) => a + (h.plus ? 80 : 40), 0);
    if (is('Water')) hp += B(f, 'Water')!.v; if (has(f, 'def')) hp += B(f, 'def')!.v; if (!fu.up) { hp += it('eviolite'); def += it('eviolite'); }
    if (is('Ground')) def += B(f, 'Ground')!.v; if (has(f, 'sup')) def += B(f, 'sup')!.v;
    if (is('Bug')) aspd += B(f, 'Bug')!.v; aspd += it('quickclaw');
    if (guards.some(g => Math.abs(g.x - fu.x) + Math.abs(g.y - fu.y) <= 1)) aspd += B(f, 'grd')!.v;
    let gr = 1 + it('powerherb') / 100; if (has(f, 'Psychic')) gr += B(f, 'Psychic')!.v / 100; if (fu.up && is('Normal') && has(f, 'Normal', 2)) gr *= 2; if (it('choiceband')) gr = 0;
    const max = Math.round((st.hp * hp) / 100), u: U = {
      key: fu.key, id: fu.id, sp: formOf(fu.id, fu.up), up: fu.up, x: fu.x, y: fu.y, d: fu.d, pos: l.pos, types: ts, f: fu, max, hp: max, atk: (st.atk * atk) / 100, def: (st.def * def) / 100, res: Math.min(80, st.res + it('assaultvest')), spec: st.spec, type: st.type,
      ivl: st.ivl, cd: 0.3 + (fu.key % 5) * 0.07, g: 0, gr, gain: KIT[l.pos].gain, block: st.block + (is('Ground') ? 1 : 0), used: 0, cells: new Set(reach(m, l.pos, fu.x, fu.y, fu.d, l.pos === 'snp' && has(f, 'snp', 2)).map(([a, b]) => b * m.w + a)),
      sh: 0, shMax: 0, down: false, spirit: 0, aspd, crit: (l.pos === 'spc' ? 20 : 0) + (is('Dark') ? B(f, 'Dark')!.v : 0) + it('scopelens'), pierce: Math.min(90, (is('Ghost') ? B(f, 'Ghost')!.v : 0) + (l.pos === 'snp' && has(f, 'snp', 2) ? 30 : 0)),
      dmg: 1 + (fu.items.length && has(f, 'Steel') ? B(f, 'Steel')!.v / 100 : 0), taken: 1, regen: (has(f, 'Grass') ? B(f, 'Grass')!.v : 0) + it('leftovers') - (it('lifeorb') ? 1.5 : 0),
      buffAtk: 0, buffT: 0, guardT: 0, guardK: 0, hasteT: 0, frenzyT: 0, undying: 0, sash: it('focussash') > 0, revives: it('maxrevive'), grit: marksOf(fu.id).includes('grit') && has(f, 'grit'), endure: is('Fairy') && has(f, 'Fairy', 2),
      quiet: 0, later: 0, psn: 0, psnT: 0, near: [], inMed: false, policy: false,
    };
    if (is('Rock')) u.sh = u.shMax = Math.round((max * B(f, 'Rock')!.v) / 100);
    f.units.push(u);
  }
  if (has(f, 'med')) for (const u of f.units) u.inMed = f.units.some(o => o.pos === 'med' && o.cells.has(u.y * m.w + u.x));
  return f;
}

const at = (f: Fight, e: F): [number, number] => { const way = f.m.lanes[e.lane]!, i = Math.min(way.length - 1, Math.floor(e.d)), a = way[i]!, b = way[Math.min(way.length - 1, i + 1)]!, k = Math.min(1, e.d - i); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
const foeCell = (f: Fight, e: F) => Math.round(e.y) * f.m.w + Math.round(e.x);
const alive = (f: Fight) => f.foes.filter(e => !e.gone);
const up = (u: U) => !u.down || u.spirit > 0;

function spawn(f: Fight, kind: FoeKind, sp: string, lane: number, ev: Ev[], d = 0): F {
  const r = f.s.wave.round, lv = f.s.level, h = foeHp(r, lv), a = foeAtk(r, lv), types = species(sp).types as string[], sd = f.s.rules.includes('fog') ? 0.85 : 1;
  const K: Record<FoeKind, [number, number, number, number, number, number]> = { grunt: [1, 1, 0.9, 0.12, 0, 1], runner: [0.55, 0.6, 1.7, 0.05, 0, 1], brute: [2.8, 1.8, 0.55, 0.3, 0, 1], shooter: [0.8, 0.9, 0.75, 0.08, 2.6, 1], flyer: [0.7, 0.7, 1.2, 0.05, 1.3, 1], elite: [7, 2.2, 0.6, 0.3, 0, 2], boss: [r >= 12 ? 46 : 38, 3, 0.36, 0.35, 0, 3] };
  const [kh, ka, ks, kd, rng, wt] = K[kind], b = kind === 'boss' ? bossOf(sp) : undefined, st = species(sp).baseStats;
  const e: F = { k: f.foes.length, sp, kind, types, max: Math.round(h * kh * (b?.twist === 'bulk' ? 1.5 : b?.twist === 'soar' ? 0.6 : 1) * (b?.legend ? 1.25 : 1)), hp: 0, atk: a * ka, def: a * kd * 2.2, res: kind === 'boss' || kind === 'elite' ? 20 : kind === 'brute' ? 10 : 0, spec: st.spa > st.atk, spd: ks * sd, lane, d, by: -1,
    cd: 1, ivl: kind === 'boss' ? 2 : 1.5, rng, fly: kind === 'flyer' || b?.twist === 'soar', wt, cost: LEAK[kind], slowT: 0, slowP: 0, stunT: 0, burnT: 0, burn: 0, psn: 0, psnT: 0, psnDps: 0, cut: 0, boss: b?.twist, phase: 0, t1: 6, sh: 0, gone: false, x: 0, y: 0 };
  e.hp = e.max; [e.x, e.y] = at(f, e); f.foes.push(e); ev.push({ k: 'spawn', f: e.k }); return e;
}
function heal(f: Fight, u: U, n: number, ev: Ev[]) {
  if (u.down || n <= 0) return; const room = u.max - u.hp, got = Math.min(room, n); u.hp += got; f.healed += got / u.max;
  if (n > got && has(f, 'Grass', 2)) u.sh = Math.min(Math.max(u.sh, u.max * 0.3), u.sh + (n - got));
  if (got >= 1) ev.push({ k: 'heal', u: u.key, n: Math.round(got) });
}
/** A Pokemon takes damage (already worked out against its defence): shields, shared and spread damage, what happens when it would fall. */
function hurt(f: Fight, u: U, n: number, ev: Ev[], from?: F, shared = false) {
  if (u.down || n <= 0) return;
  if (u.guardT > 0) n *= 1 - u.guardK; if (u.inMed && has(f, 'med', 2)) n *= 0.85;
  if (!shared && u.pos !== 'def' && has(f, 'def', 2)) { const d = f.units.filter(o => o.pos === 'def' && !o.down).sort((a, b) => b.hp - a.hp)[0]; if (d) { hurt(f, d, n * 0.4, ev, undefined, true); n *= 0.6; } }
  if (u.types.includes('Dragon') && has(f, 'Dragon', 2)) { u.later += n * 0.4; n *= 0.6; }
  if (u.sh > 0) { const a = Math.min(u.sh, n); u.sh -= a; n -= a; if (from && has(f, 'Rock', 2) && u.types.includes('Rock')) strike(f, null, from, a * 0.3, ev, { flat: true }); if (u.sh <= 0 && u.shMax > 0) { f.shieldBreaks++; u.shMax = 0; } }
  if (n <= 0) return;
  if (u.undying > 0) { u.hp = Math.max(1, u.hp - n); return; }
  u.hp -= n; ev.push({ k: 'hurt', u: u.key, n: Math.round(n) });
  if (u.hp > 0) return;
  if (u.sash) { u.sash = false; u.hp = 1; u.undying = 8; return; }
  if (u.endure) { u.endure = false; u.hp = 1; u.undying = 2; return; }
  fall(f, u, ev);
}
function fall(f: Fight, u: U, ev: Ev[]) {
  f.downs.push(u.key);
  const rise = (k: number) => { u.hp = Math.round(u.max * k); ev.push({ k: 'up', u: u.key }); };
  if (has(f, 'grit', 2)) for (const o of f.units) if (!o.down && o !== u) o.g = Math.min(100, o.g + 15);
  if (u.revives > 0) { u.revives--; return rise(0.5); }
  if (u.types.includes('Water') && has(f, 'Water', 2) && f.waterUps > 0) { f.waterUps--; return rise(0.5); }
  if (u.grit) { u.grit = false; if (f.rng.next() * 100 < B(f, 'grit')!.v) return rise(0.4); }
  u.hp = 0; u.down = true; u.used = 0; for (const e of f.foes) if (e.by === u.key) e.by = -1;
  if (u.types.includes('Ghost') && has(f, 'Ghost', 2)) u.spirit = 6;
  ev.push({ k: 'down', u: u.key });
}
/** Damage to a foe. `by` = the Pokemon (null = nobody's: reflected or field damage); `n` = attack power before defence unless `flat`. */
function strike(f: Fight, by: U | null, e: F, n: number, ev: Ev[], o: { spec?: boolean; skill?: boolean; flat?: boolean; type?: string; noCrit?: boolean; dot?: boolean } = {}): boolean {
  if (e.gone) return false;
  let crit = false, type = o.type ?? by?.type ?? '';
  if (!o.flat) {
    if (by && !o.dot) {
      const hpBelow = e.hp < e.max / 2;
      if (!o.noCrit && (f.rng.next() * 100 < by.crit || (hpBelow && by.types.includes('Dark') && has(f, 'Dark', 2) ))) { crit = true; n *= 1.8; }
      let k = chart(type, e.types); if (k > 1 && held(by.f.items, 'expertbelt')) k *= 1 + held(by.f.items, 'expertbelt') / 100; n *= k;
      if ((e.slowT > 0 || e.stunT > 0) && by.types.includes('Ice') && has(f, 'Ice')) n *= 1 + B(f, 'Ice')!.v / 100;
      if (e.by < 0 && by.types.includes('Flying') && has(f, 'Flying')) n *= 1 + B(f, 'Flying')!.v / 100;
      if (held(by.f.items, 'widelens') && Math.max(Math.abs(e.x - by.x), Math.abs(e.y - by.y)) > 3) n *= 1 + held(by.f.items, 'widelens') / 100;
      n *= by.dmg;
    }
    const pierce = 1 - (by?.pierce ?? 0) / 100, armor = e.boss === 'armor' && !(o.spec ?? by?.spec) ? 0.55 : 1;
    n = (o.spec ?? by?.spec) ? n * (1 - (Math.max(0, e.res - e.cut) * pierce) / 100) : Math.max(n * 0.08, n - e.def * pierce); n *= armor;
  }
  if (e.sh > 0) { const a = Math.min(e.sh, n); e.sh -= a; n -= a; }
  if (n <= 0) return false;
  e.hp -= n; if (by) f.dealt[by.key] = (f.dealt[by.key] ?? 0) + n;
  if (!o.dot || f.n % STEP === 0) ev.push({ k: 'hit', f: e.k, n: Math.round(n), crit, type, skill: o.skill });
  if (by && !o.dot && !o.flat) { const sb = held(by.f.items, 'shellbell'); if (sb) heal(f, by, (n * sb) / 100, ev); }
  if (e.hp > 0) return false;
  e.gone = true; if (e.by >= 0) { const b = f.units.find(u => u.key === e.by); if (b) b.used = Math.max(0, b.used - e.wt); }
  f.kills.push({ by: by?.key ?? -1, kind: e.kind, ...(o.skill ? { skill: true } : {}), ...(crit ? { crit: true } : {}), ...(e.slowT > 0 || e.stunT > 0 ? { slowed: true } : {}), ...(e.psn > 0 ? { poisoned: true } : {}) });
  f.temp += 2; if (by?.types.includes('Bug') && has(f, 'Bug', 2)) by.frenzyT = 3;
  ev.push({ k: 'dead', f: e.k }); return true;
}
const aspdOf = (f: Fight, u: U) => u.aspd + (u.hasteT > 0 ? 100 : 0) + (u.frenzyT > 0 ? 100 : 0) + Math.min(5, f.haste.length) * 12 + (u.policy ? held(u.f.items, 'weaknesspolicy') : 0);
const atkOf = (f: Fight, u: U) => {
  let k = 1 + u.buffAtk * (u.buffT > 0 ? 1 : 0) + (u.policy ? held(u.f.items, 'weaknesspolicy') / 100 : 0);
  if (u.types.includes('Fighting') && has(f, 'Fighting')) k += Math.min(B(f, 'Fighting')!.v, Math.floor(f.t / 5) * 20) / 100;
  if (u.types.includes('Dragon') && has(f, 'Dragon')) k += (f.temp * 0.75) / 100;
  return u.atk * k;
};
function cast(f: Fight, u: U, target: F | null, inReach: F[], ev: Ev[]) {
  const k = u.up ? 1 : 0, pw = u.types.includes('Psychic') && has(f, 'Psychic', 2) ? 1.5 : 1, a = atkOf(f, u) * pw;
  u.g = 0; f.casts[u.key] = (f.casts[u.key] ?? 0) + 1; ev.push({ k: 'cast', u: u.key, move: lineOf(u.id).move });
  if (u.pos === 'van') { u.buffAtk = [0.5, 0.8][k]! * pw; u.buffT = 6; }
  else if (u.pos === 'grd' && target) { for (const e of alive(f)) if (e !== target && Math.hypot(e.x - target.x, e.y - target.y) < 0.9) strike(f, u, e, a * [2.5, 3.5][k]! * 0.4, ev, { skill: true }); strike(f, u, target, a * [2.5, 3.5][k]!, ev, { skill: true }); }
  else if (u.pos === 'def') { u.guardT = 6; u.guardK = [0.5, 0.65][k]!; heal(f, u, u.max * 0.15 * pw, ev); }
  else if (u.pos === 'snp') u.hasteT = [5, 7][k]!;
  else if (u.pos === 'cst') { for (const e of inReach) strike(f, u, e, a * [1.8, 2.6][k]!, ev, { skill: true, spec: true }); }
  else if (u.pos === 'med') { for (const o of f.units) if (!o.down && u.cells.has(o.y * f.m.w + o.x)) heal(f, o, o.max * [0.25, 0.4][k]! * pw, ev); }
  else if (u.pos === 'sup') { for (const e of inReach) { e.stunT = Math.max(e.stunT, e.kind === 'boss' ? 0.8 : [2, 3][k]!); strike(f, u, e, a * 0.8, ev, { skill: true, spec: true }); } }
  else if (u.pos === 'spc' && target) { if (strike(f, u, target, a * [3.2, 4.5][k]!, ev, { skill: true })) u.g = 50; }
  if (u.pos === 'van' && has(f, 'van')) u.g = Math.max(u.g, B(f, 'van')!.v);
  if (has(f, 'Electric')) { f.haste.push(f.t + B(f, 'Electric')!.v); if (has(f, 'Electric', 2)) for (const e of alive(f)) if (Math.hypot(e.x - u.x, e.y - u.y) <= 1.6) e.stunT = Math.max(e.stunT, e.kind === 'boss' ? 0.4 : 1); }
  if (has(f, 'Fairy')) { const w = f.units.filter(o => !o.down && o.hp < o.max).sort((x, y) => x.hp / x.max - y.hp / y.max)[0]; if (w) heal(f, w, (w.max * B(f, 'Fairy')!.v) / 100, ev); }
}

export function step(f: Fight): Ev[] {
  const ev: Ev[] = []; if (f.done) return ev;
  const w = f.s.wave, m = f.m, sec = f.n % STEP === 0; f.n++; f.t = f.n * DT;
  while (f.next < w.spawns.length && w.spawns[f.next]!.t <= f.t) { const s = w.spawns[f.next++]!; spawn(f, s.kind, s.sp, Math.min(s.lane, m.lanes.length - 1), ev); }
  f.haste = f.haste.filter(t => t > f.t);
  // field effects of the awake bonds
  if (has(f, 'Ice', 2) && f.t >= f.windT) { f.windT += 25; ev.push({ k: 'field', what: 'wind' }); for (const e of alive(f)) e.stunT = Math.max(e.stunT, e.kind === 'boss' ? 0.8 : 2); }
  if (has(f, 'Ground', 2) && f.t >= f.quakeT) { f.quakeT += 8; const g = f.units.filter(u => up(u) && u.types.includes('Ground')).sort((a, b) => b.atk - a.atk)[0]; if (g && alive(f).length) { ev.push({ k: 'field', what: 'quake' }); for (const e of alive(f)) if (!e.fly) { strike(f, g, e, atkOf(f, g) * 0.8, ev, { skill: true, noCrit: true, spec: false }); e.stunT = Math.max(e.stunT, 0.6); } } }
  // foes
  for (const e of f.foes) {
    if (e.gone) continue;
    if (sec) {
      if (e.burnT > 0) strike(f, null, e, e.burn, ev, { flat: true, type: 'Fire', dot: true });
      if (e.psn > 0) { const src = f.units.find(u => u.types.includes('Poison')) ?? null; strike(f, src, e, e.psnDps * e.psn * (has(f, 'Poison', 2) ? 2 : 1), ev, { flat: true, type: 'Poison', dot: true }); }
      if (e.boss === 'bulk' && !e.gone) e.hp = Math.min(e.max, e.hp + e.max * 0.004);
      if (e.gone) continue;
    }
    e.burnT -= DT; e.psnT -= DT; if (e.psnT <= 0) e.psn = 0; e.slowT -= DT; e.cd -= DT;
    if (e.boss) bossAct(f, e, ev);
    if (e.stunT > 0) { e.stunT -= DT; continue; }
    const blocker = e.by >= 0 ? f.units.find(u => u.key === e.by && !u.down) : undefined;
    if (blocker) {
      if (e.cd <= 0) {
        e.cd = e.ivl; const raw = e.atk * chart(e.types[0] ?? '', blocker.types) * (e.boss === 'rage' && e.hp < e.max / 2 ? 1.5 : 1);
        hurt(f, blocker, e.spec ? raw * (1 - blocker.res / 100) : Math.max(raw * 0.08, raw - blocker.def), ev, e);
        const rh = held(blocker.f.items, 'rockyhelmet'); if (rh && !blocker.down) strike(f, null, e, (blocker.max * rh) / 100, ev, { flat: true });
        if (e.boss === 'venom' && !blocker.down) { blocker.psn = blocker.max * 0.03; blocker.psnT = 4; }
      }
      continue;
    }
    e.by = -1;
    if (e.rng > 0 && e.cd <= 0) { // shooters and flyers hit whoever is nearest in their reach as they go
      let best: U | null = null, bd = e.rng; for (const u of f.units) { if (u.down) continue; const d = Math.hypot(u.x - e.x, u.y - e.y); if (d <= bd) { bd = d; best = u; } }
      if (best) { e.cd = e.ivl; const raw = e.atk * chart(e.types[0] ?? '', best.types); hurt(f, best, e.spec ? raw * (1 - best.res / 100) : Math.max(raw * 0.08, raw - best.def), ev, e); }
    }
    const way = m.lanes[e.lane]!, slow = e.slowT > 0 ? e.slowP : 0, psnSlow = has(f, 'Poison', 2) ? Math.min(0.4, e.psn * 0.04) : 0;
    let v = e.spd * (1 - Math.min(0.8, slow + psnSlow)) * (e.boss === 'rage' && e.hp < e.max / 2 ? 1.5 : 1) * (e.boss === 'charge' && f.t % 6 < 2 ? 2.2 : 1);
    const nd = e.d + v * DT, cur = Math.floor(e.d + 0.5), nxt = Math.floor(nd + 0.5);
    if (nxt !== cur && nxt < way.length && !e.fly) { // about to step onto the next cell: is somebody there who can still block?
      const [cx, cy] = way[nxt]!, b = f.units.find(u => !u.down && u.x === cx && u.y === cy && u.used + e.wt <= u.block);
      if (b) { e.by = b.key; b.used += e.wt; f.blocks[b.key] = (f.blocks[b.key] ?? 0) + 1; e.cd = Math.max(e.cd, 0.4); continue; }
    }
    e.d = nd; [e.x, e.y] = at(f, e);
    if (e.d >= way.length - 1) {
      if (has(f, 'Flying', 2) && f.blown > 0 && e.kind !== 'boss') { f.blown--; e.d = 0; [e.x, e.y] = at(f, e); ev.push({ k: 'back', f: e.k }); }
      else { e.gone = true; f.leaks++; f.cost += e.cost; ev.push({ k: 'leak', f: e.k, cost: e.cost }); }
    }
  }
  // Pokemon
  const foes = alive(f), byCell = new Map<number, F[]>();
  for (const e of foes) { const c = foeCell(f, e); let l = byCell.get(c); if (!l) byCell.set(c, (l = [])); l.push(e); }
  for (const u of f.units) {
    if (u.down) { if (u.spirit > 0) { u.spirit -= DT; if (u.spirit <= 0) continue; } else continue; }
    if (sec && !u.down) {
      if (u.regen > 0) heal(f, u, (u.max * u.regen) / 100, ev); else if (u.regen < 0 && u.hp > u.max * 0.1) u.hp = Math.max(u.max * 0.1, u.hp + (u.max * u.regen) / 100);
      if (u.later > 0) { const n = Math.min(u.later, Math.max(1, u.later * 0.2)); u.later -= n; u.hp -= n; if (u.hp <= 0) { u.hp = 1; } }
      if (u.psnT > 0) hurt(f, u, u.psn, ev, undefined, true);
      if (u.inMed && has(f, 'med')) { const md = f.units.filter(o => o.pos === 'med' && !o.down && o.cells.has(u.y * m.w + u.x)).sort((a, b) => b.atk - a.atk)[0]; if (md) heal(f, u, (md.atk * B(f, 'med')!.v) / 100, ev); }
      if (!u.policy && u.hp < u.max / 2 && held(u.f.items, 'weaknesspolicy')) u.policy = true;
      if (u.types.includes('Fighting') && has(f, 'Fighting', 2) && f.n % (STEP * 2) === 0) for (const e of foes) if (e.by === u.key && !e.gone) { strike(f, u, e, atkOf(f, u) * 0.6, ev, { flat: true }); e.stunT = Math.max(e.stunT, 0.3); }
    }
    if (u.down && u.spirit <= 0) continue;
    u.psnT -= DT; u.buffT -= DT; u.guardT -= DT; u.hasteT -= DT; u.frenzyT -= DT; u.undying -= DT; u.cd -= DT;
    u.g = Math.min(100, u.g + u.gain * u.gr * DT);
    // who is in reach
    const inReach: F[] = []; for (const c of u.cells) { const l = byCell.get(c); if (l) for (const e of l) if (!e.gone) inReach.push(e); }
    for (const e of foes) if (e.by === u.key && !e.gone && !inReach.includes(e)) inReach.push(e);
    if (!inReach.length) u.quiet += DT;
    if (u.pos === 'med') {
      if (u.cd > 0) continue;
      const mine = f.units.filter(o => !o.down && u.cells.has(o.y * m.w + o.x) && o.hp < o.max).sort((a, b) => a.hp / a.max - b.hp / b.max);
      if (u.g >= 100 && mine.some(o => o.hp < o.max * 0.8)) { cast(f, u, null, inReach, ev); u.cd = 0.5; continue; }
      if (mine[0]) { heal(f, mine[0], atkOf(f, u), ev); u.g = Math.min(100, u.g + 6 * u.gr); u.cd = u.ivl / Math.max(0.3, 1 + aspdOf(f, u) / 100); }
      continue;
    }
    if (!inReach.length) continue;
    const melee = u.block >= 2 || u.pos === 'spc';
    let target = inReach[0]!; for (const e of inReach) { const a = (melee && e.by === u.key ? 1000 : 0) + e.d - f.m.lanes[e.lane]!.length, b = (melee && target.by === u.key ? 1000 : 0) + target.d - f.m.lanes[target.lane]!.length; if (a > b) target = e; }
    if (u.g >= 100 && u.cd <= 0.2) { cast(f, u, target, inReach, ev); u.cd = Math.max(u.cd, 0.4); u.quiet = 0; continue; }
    if (u.cd > 0) continue;
    u.cd = u.ivl / Math.max(0.3, 1 + aspdOf(f, u) / 100); u.g = Math.min(100, u.g + 6 * u.gr);
    let a = atkOf(f, u); if (u.pos === 'spc' && has(f, 'spc') && u.quiet >= 5) a *= B(f, 'spc')!.v / 100; u.quiet = 0;
    ev.push({ k: 'atk', u: u.key, f: target.k });
    const hit = (e: F, n: number) => {
      strike(f, u, e, n, ev); if (e.gone) return;
      if (u.types.includes('Fire') && has(f, 'Fire', 2)) { e.burnT = 4; e.burn = Math.max(e.burn, atkOf(f, u) * 0.15); }
      if (u.types.includes('Ice') && has(f, 'Ice')) { e.slowT = Math.max(e.slowT, 2); e.slowP = Math.max(e.slowP, 0.25); }
      if (u.types.includes('Poison') && has(f, 'Poison')) { e.psn = Math.min(10, e.psn + 1); e.psnT = 6; e.psnDps = Math.max(e.psnDps, (atkOf(f, u) * B(f, 'Poison')!.v) / 100); }
      if (u.pos === 'sup') { e.slowT = Math.max(e.slowT, 0.8); e.slowP = Math.max(e.slowP, 0.3); }
      if (u.pos === 'cst' && has(f, 'cst')) { strike(f, u, e, (atkOf(f, u) * B(f, 'cst')!.v) / 100, ev, { spec: true, noCrit: true }); if (has(f, 'cst', 2)) e.cut = Math.min(30, e.cut + 3); }
      const kr = held(u.f.items, 'kingsrock'); if (kr && e.kind !== 'boss' && f.rng.next() * 100 < kr) e.stunT = Math.max(e.stunT, 0.6);
    };
    if (u.pos === 'cst') for (const e of foes) if (e !== target && !e.gone && Math.hypot(e.x - target.x, e.y - target.y) < 1) hit(e, a * 0.5);
    hit(target, a);
  }
  if ((f.next >= w.spawns.length && !alive(f).length) || f.t >= w.limit) end(f, ev);
  return ev;
}
function bossAct(f: Fight, e: F, ev: Ev[]) {
  const frac = e.hp / e.max, ph = frac < 0.33 ? 2 : frac < 0.66 ? 1 : 0;
  if (ph > e.phase) { // a roar at each third: everybody flinches, and a few wild Pokemon come with it
    e.phase = ph; ev.push({ k: 'field', what: 'roar' }); for (const u of f.units) if (!u.down) u.cd = Math.max(u.cd, 1.2);
    const n = (e.boss === 'call' ? 4 : 2) + ph, ts = f.s.wave.spawns.filter(s => s.type).map(s => s.type), lane = e.lane;
    for (let i = 0; i < n; i++) { const t = ts.length ? ts[Math.floor(f.rng.next() * ts.length)]! : 'Normal', sp = (f.s.wave.spawns.find(s => s.type === t && s.kind === 'grunt') ?? f.s.wave.spawns.find(s => s.kind !== 'boss'))?.sp ?? 'lechonk'; spawn(f, 'grunt', sp, lane, ev, Math.max(0, e.d - 1 - i * 0.5)); }
  }
  e.t1 -= DT; if (e.t1 > 0) return;
  const lv = foeAtk(f.s.wave.round, f.s.level);
  if (e.boss === 'stomp') { e.t1 = 7; ev.push({ k: 'field', what: 'stomp' }); for (const u of f.units) if (!u.down && Math.hypot(u.x - e.x, u.y - e.y) <= 1.6) { hurt(f, u, Math.max(lv * 0.5, lv * 3.2 - u.def), ev, e); u.cd = Math.max(u.cd, 1); } }
  else if (e.boss === 'erupt') { e.t1 = 9; ev.push({ k: 'field', what: 'erupt' }); for (const u of f.units) if (!u.down && Math.hypot(u.x - e.x, u.y - e.y) <= 3.2) hurt(f, u, lv * 2.4 * (1 - u.res / 100), ev, e); }
  else if (e.boss === 'barrier') { e.t1 = 14; e.sh = e.max * 0.06; ev.push({ k: 'field', what: 'barrier' }); for (const u of f.units) if (!u.down && Math.hypot(u.x - e.x, u.y - e.y) <= 2.2) hurt(f, u, lv * 2.6 * (1 - u.res / 100), ev, e); }
  else e.t1 = 99;
}
function end(f: Fight, ev: Ev[]) {
  for (const e of f.foes) if (!e.gone) { e.gone = true; f.leaks++; f.cost += e.cost; ev.push({ k: 'leak', f: e.k, cost: e.cost }); }
  f.done = true; ev.push({ k: 'end' });
}
export function result(f: Fight): Result {
  return { leaks: f.leaks, cost: f.cost, secs: Math.round(f.t), clean: f.leaks === 0, kills: f.kills, casts: f.casts, downs: f.downs, blocks: f.blocks, shieldBreaks: f.shieldBreaks, healed: f.healed, standing: f.units.filter(u => !u.down).map(u => u.key), dealt: f.dealt };
}
