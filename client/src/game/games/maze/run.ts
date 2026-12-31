// 시공의 미궁: one run. Four of the zones, seven rooms each (a fight, four chosen by the reward shown on their doors, a resting place, the 우두머리); the first zone is drawn, after each 우두머리 two doors lead
// to three zones not yet seen (`Run.path` = the zones gone through, `Run.zone` = the place in the run, which is what makes a room hard). Everything gained is gone at the end, only heroes and
// difficulties stay open (owner's call: no lasting stat boosts). Plain data, seeded (`run.rng`): kept on the device at every room (`cleanRun`), a reload begins the room again. One or two players.
import type { Meta } from '../../types';
import { Dex, eggMoves, koItem, koMove, koSpecies, levelMoves, species, tmMoves } from '../../dex';
import { eul, iga, ro } from '../../battle/josa';
import { Rng } from '../../rng';
import { BOONS, boonIds, EEVEE, FUSIONS, fusionsFor, GEM, GEM_TYPES, HEROES, heroLine, ITEMS, lineOf, MAX_LV, PER_TYPE, RARES, resIn, type GemType, type HeroLine } from './boons';
import type { Build, Opts } from './engine';
import { bossMean, DEFS, ELITE_IDS, RUN_ZONES, TIERS, ZONES } from './foes';
import { mazeFor, mazeOf } from './edition';
import { edition, mmove } from './moves';
import { ROOM_IDS } from './rooms';
import { FINAL_HP, FINAL_POW, finalDef, finalOf, finalSting, finalTune } from './final';
import { hasBoss } from '../../legend/list';
import { TRIALS, ZONE_DEVS, type TrialKind } from './devs';
import { noteHeroRoom, noteHeroWin, type HeroRec } from './records';

export const STEPS = 7, MAX_ASC = 5, UP_MAX = 3, REROLL = 25;
export type RoomKind = 'fight' | 'elite' | 'trial' | 'shop' | 'event' | 'rest' | 'boss' | 'secret' | /** the 최종 보스 (final.ts): behind the last zone's 우두머리, room `final:<species>` */ 'final';
export type PrizeKind = 'gem' | 'move' | 'item' | 'up' | 'hp' | 'coin' | 'heal';
export interface Gate { kind: RoomKind; prize?: PrizeKind; t?: GemType; /** a door into another zone: its number in ZONES */ zone?: number; /** a 도전 방: its condition, and whether it was met */ trial?: TrialKind; won?: boolean }
export type Offer = { k: 'boon'; id: string; lv: number } | { k: 'fus'; id: string } | { k: 'rare'; id: string } | { k: 'move'; id: string } | { k: 'item'; id: string } | { k: 'up'; slot: number } | { k: 'hp'; n: number } | { k: 'coin'; n: number } | { k: 'heal'; n: number };
export interface Ware { o: Offer; price: number; by?: boolean[] }
export interface PRun { line: string; sp: string; stage: number; hp: number; max: number; moves: (string | null)[]; ups: number[]; gems: Record<string, number>; fus: string[]; items: string[]; /** its 희귀 주얼: one a run */ rare?: string; offers: Offer[]; ev?: string; said?: string; ready?: boolean; /** damage taken so far (for the result screen) */ took?: number }
export interface Run {
  v: 1; id: number; seed: number; rng: number; asc: number; zone: number; path: number[]; step: number; room: string; gate: Gate; gates: Gate[]; pool: GemType[]; coins: number; ps: PRun[]; shop: Ware[]; ev?: string;
  state: 'room' | 'won' | 'lost'; cleared: boolean; rooms: number; kills: number; time: number; seen: string[]; rolls: number; paid: number; bossSeen: string[];
  /** an event room shows two events, each player answers one of them (`ev`, `ev2`); 끝없는 미궁: the lap one is in (1 = the first zone after the 최종 보스), 0 / unset = not in it; `met` = what the 도감 gets from this run (`f:` foes, `b:` 우두머리, `e:` events) */ ev2?: string; endless?: number; met?: string[]; /** 끝없는 미궁: the last zone of the run proper and every zone gone into since (`path` keeps only the one being walked) */ far?: number[];
  /** 비밀 방: how many rooms have hidden one so far, whether this one does, and the doors waiting behind the secret room */ hid?: number; sec?: boolean; back?: Gate[];
}
const rand = (r: Run) => { const x = new Rng(r.rng), v = x.next(); r.rng = x.state; return v; };
const pick = <T,>(r: Run, a: readonly T[]) => a[Math.floor(rand(r) * a.length)]!;
const shuffle = <T,>(r: Run, a: readonly T[]) => { const l = [...a]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand(r) * (i + 1)); [l[i], l[j]] = [l[j]!, l[i]!]; } return l; };
const typesOf = (p: PRun) => new Set(Object.keys(p.gems).map(id => BOONS[id]!.type));
export const resonances = (p: PRun) => GEM_TYPES.filter(t => resIn(p.gems, t));

// ---------------- heroes ----------------
export const HP = [100, 125, 150], POW = [1, 1.4, 1.85];
export const openHeroes = (meta: Meta): HeroLine[] => { const m = { best: mazeOf(meta).best ?? 0, clears: mazeOf(meta).clears ?? 0, kills: mazeOf(meta).kills ?? 0, finals: mazeOf(meta).finals?.length ?? 0, heroes: mazeOf(meta).heroes?.length ?? 0 }; return HEROES.filter(h => !h.open || h.open.need(m)); };
export const ascOpen = (meta: Meta, a: number) => a <= Math.min(MAX_ASC, mazeOf(meta).top ?? 0);
/** `line` = a hero, or a hero and its starting moves (`riolu:2`). */
function newP(line: string): PRun { const h = heroLine(line), f = (h.sets[lineOf(line)[1]] ?? h.sets[0]!).m; return { line: h.id, sp: h.st[0]!, stage: 0, hp: HP[0]!, max: HP[0]!, moves: [f[0]!, f[1]!, f[2]!, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], offers: [] }; }
export function newRun(seed: number, lines: string[], asc: number): Run {
  const r: Run = { v: 1, id: seed, seed, rng: seed, asc, zone: 0, path: [], step: 0, room: '', gate: { kind: 'fight', prize: 'gem' }, gates: [], pool: [], coins: 0, ps: lines.map(newP), shop: [], state: 'room', cleared: false, rooms: 0, kills: 0, time: 0, seen: [], rolls: 0, paid: 0, bossSeen: [] };
  r.pool = shuffle(r, GEM_TYPES).slice(0, 7); r.gate.t = pick(r, r.pool); r.path = [Math.floor(rand(r) * ZONES.length)]; enterRoom(r, r.gate); return r;
}
export function buildOf(r: Run, i: number): Build { const p = r.ps[i]!; return { sp: p.sp, stage: p.stage, moves: [...p.moves], ups: [...p.ups], gems: { ...p.gems }, fus: [...p.fus], items: [...p.items], ability: heroLine(p.line).ability, pow: POW[p.stage]!, ...(p.rare ? { rare: p.rare } : {}), ...(p.rare === 'gold' ? { gold: r.coins } : {}) }; }

// ---------------- rooms ----------------
export const zoneOf = (r: Pick<Run, 'zone' | 'path'>) => ZONES[r.path[r.zone] ?? r.zone]!;
function enterRoom(r: Run, g: Gate) {
  if (g.kind === 'final') { r.gate = g; r.gates = []; r.cleared = false; r.room = `final:${finalOf(r.id, r.asc)}`; r.seed = Math.floor(rand(r) * 2 ** 31); r.shop = []; r.rolls = 0; delete r.ev; delete r.ev2; delete r.sec; delete r.back; for (const p of r.ps) { p.offers = []; delete p.ev; delete p.said; delete p.ready; } return; }
  const z = zoneOf(r), kind = g.kind === 'boss' ? 'boss' : ['rest', 'shop', 'event', 'secret'].includes(g.kind) ? 'rest' : 'fight', l = ROOM_IDS(z.id, kind), fresh = l.filter(x => !r.seen.includes(x));
  r.gate = g; r.gates = []; r.cleared = false; r.room = pick(r, fresh.length ? fresh : l.filter(x => x !== r.room).length ? l.filter(x => x !== r.room) : l); r.seen = [...r.seen, r.room].slice(-5); r.seed = Math.floor(rand(r) * 2 ** 31); r.shop = []; r.rolls = 0; delete r.ev; delete r.ev2; delete r.sec; delete r.back;
  for (const p of r.ps) { p.offers = []; delete p.ev; delete p.said; delete p.ready; }
  if (g.kind === 'shop' || g.kind === 'rest') stock(r); if (g.kind === 'event') [r.ev, r.ev2] = shuffle(r, Object.keys(EVENTS)) as [string, string];
}
export const peaceful = (r: Run) => ['shop', 'event', 'rest', 'secret'].includes(r.gate.kind);
/** Fights that are neither a 우두머리's nor peaceful: where devices stand, trials are set and secrets hide. */
const plain = (r: Run) => !peaceful(r) && r.gate.kind !== 'boss' && r.gate.kind !== 'final';
/** Who the room's 최종 보스 is ('' = it is none). */
export const finalIn = (r: Pick<Run, 'room'>) => (r.room.startsWith('final:') ? r.room.slice(6) : '');
/** The foes a room can hold: the list, and in the last room the 최종 보스 with it. */
export const defsOf = (r: Pick<Run, 'room'>) => { const sp = finalIn(r); return sp ? { ...DEFS, [sp]: finalDef(sp) } : DEFS; };
/** 무결: about one ordinary hit of that place to spare; 버티기: seconds. */
export const CLEAN = 16, HOLD = 32;
/** The condition of a 도전 방 and its number (seconds, or damage to spare). */
export function trialOf(r: Run, waves = 2): Opts['trial'] | undefined {
  const k = r.gate.kind === 'trial' ? r.gate.trial : undefined, two = r.ps.length > 1; if (!k) return undefined;
  // 시간: a careful bot is through two waves in 18-22 s and three in 27-32 s wherever it is (MAZEBAL prints the times); about two in three make it
  if (k === 'time') return { k, n: Math.round(5 + waves * 9 + r.zone + r.asc * 1.5 + (two ? 4 : 0)) };
  return { k, n: k === 'clean' ? Math.round(CLEAN * (TIERS[r.zone]!.pow / zoneOf(r).sting) * (1 + r.asc * 0.09) * (two ? 2 : 1)) : HOLD };
}
/** Who comes, wave by wave; everything a World needs besides the heroes. */
export function optsOf(r: Run): Opts {
  const z = zoneOf(r), T = TIERS[r.zone]!, x = new Rng(r.seed + 77), two = r.ps.length > 1, g = r.gate, waves: [string, string?][][] = [], one = <T,>(a: readonly T[]) => a[Math.floor(x.next() * a.length)]!;
  const boss = g.kind === 'boss', o: Opts = { seed: r.seed, pow: (boss ? T.bossPow / (DEFS[bossOf(r)]!.sting ?? 1) : T.pow / z.sting) * (1 + r.asc * 0.09) * (two ? 1.3 : 1), hpk: (boss ? T.boss / bossMean(z) : T.hpk / z.bulk) * (1 + r.asc * 0.1) * (two ? 1.75 : 1), asc: r.asc, waves, defs: DEFS, coin: r.ps.some(p => p.items.includes('amuletcoin')) ? 1.4 : 1, gate: Math.max(0.24, 0.52 - r.zone * 0.05 - r.asc * 0.03) };
  if (r.endless) { o.pow *= ENDLESS_POW ** r.endless; o.hpk *= ENDLESS_HP ** r.endless; } // 끝없는 미궁: past the last tier, a lap at a time
  if (peaceful(r)) return o;
  if (g.kind === 'final') { const sp = finalIn(r), [hk, pk] = finalTune(sp); o.final = sp; o.defs = defsOf(r); o.pow = FINAL_POW * finalSting(sp) * pk * (1 + r.asc * 0.09) * (two ? 1.3 : 1); o.hpk = FINAL_HP * hk * (1 + r.asc * 0.1) * (two ? 1.75 * 1.25 : 1); waves.push([[sp]]); return o; }
  if (boss) { waves.push([[bossOf(r)]]); if (two) o.hpk *= 1.25; return o; }
  const n = g.kind === 'elite' ? 2 : g.trial === 'hold' ? 3 : r.step === 0 && !r.zone ? 2 : r.zone > 1 && r.step > 1 ? 3 : 2 + (x.next() < 0.5 ? 1 : 0), cast: string[] = [], pool = !r.zone && r.step < 2 ? z.foes.filter(f => !DEFS[f]!.role) : z.foes, jobs = r.zone ? 2 : 1; /* the ones with a job: none in a run's first two rooms, one a room in its first zone, two later */ while (cast.length < 4) { const f = one(pool); if (!cast.includes(f) && !(DEFS[f]!.role && cast.filter(q => DEFS[q]!.role).length >= jobs)) cast.push(f); }
  // 접두사가 붙은 적 (owner's call, 2026-12): a plain fight has about one, in its last wave, and it takes the place of the others it is worth (`PREFIX_COST`), so the room is no harder for it; none in a run's first two rooms
  const pre = g.kind === 'fight' && (r.zone > 0 || r.step > 1) && x.next() < (r.zone ? PREFIX_ODDS[1] : PREFIX_ODDS[0]);
  for (let i = 0; i < n; i++) {
    let left = T.budget * (0.75 + r.step * 0.07 + i * 0.12) * (two ? 1.4 : 1); const w: [string, string?][] = [];
    if (pre && i === n - 1) { const c = cast.filter(f => DEFS[f]!.cost <= 2 && !DEFS[f]!.role), e = one(c.length ? c : cast); w.push([e, one(ELITE_IDS)]); left -= DEFS[e]!.cost * PREFIX_COST; }
    if (g.kind === 'elite' && i === n - 1) { const e = one(cast.filter(f => DEFS[f]!.cost > 1).length ? cast.filter(f => DEFS[f]!.cost > 1) : cast); w.push([e, one(ELITE_IDS)]); left -= DEFS[e]!.cost * 2; if (r.zone > 1 || two) { w.push([one(cast), one(ELITE_IDS)]); left -= 3; } }
    let k = 0; while (left >= 1 && w.length < 9 && k++ < 40) { const f = one(cast), c = DEFS[f]!.cost; if (c > left + 0.5 || (DEFS[f]!.mode === 'still' && w.filter(q => q[0] === f).length > 1) || (DEFS[f]!.role === 'call' && w.some(q => q[0] === f))) continue; w.push([f]); left -= c; }
    waves.push(w);
  }
  { const y = new Rng(r.seed + 311), D = ZONE_DEVS[z.id]; if ((r.zone || r.step) && y.next() < 0.6) o.devs = Array.from({ length: 2 + (r.zone > 1 || two ? 1 : 0) }, () => D[y.next() < 0.5 ? 0 : 1]); const t = trialOf(r, n); if (t) o.trial = t; }
  return o;
}
/** How often a plain fight has its one prefixed foe (a run's first zone, later), and how many cost points of ordinary foes it stands for (2.3 x the HP and a trait). */
export const PREFIX_ODDS = [0.6, 0.8], PREFIX_COST = 3.2;
export const bossOf = (r: Run) => { const z = zoneOf(r); return z.bosses[Math.floor(new Rng(r.id + r.zone * 91).next() * z.bosses.length)]!; };

// ---------------- rewards ----------------
/** What a player may choose from: three of a kind. */
export function offersFor(r: Run, i: number, g: Gate = r.gate): Offer[] {
  const p = r.ps[i]!, best = g.kind === 'elite' || g.kind === 'boss' || !!g.won;
  if (g.kind === 'secret') { const l = shuffle(r, r.pool.flatMap(boonIds).filter(id => (p.gems[id] ?? 0) < MAX_LV)), it = shuffle(r, Object.keys(ITEMS).filter(x => !p.items.includes(x) && x !== 'maxrevive')), out: Offer[] = []; if (l[0]) out.push({ k: 'boon', id: l[0], lv: Math.min(MAX_LV, (p.gems[l[0]] ?? 0) + 2) }); if (it[0]) out.push({ k: 'item', id: it[0] }); out.push({ k: 'hp', n: 20 }); return out; }
  switch (g.prize) {
    case 'gem': {
      const l: Offer[] = [], add = (t: GemType) => { for (const id of shuffle(r, boonIds(t))) { const have = p.gems[id] ?? 0; if (have < MAX_LV && !l.some(o => o.k === 'boon' && o.id === id)) l.push({ k: 'boon', id, lv: Math.min(MAX_LV, have + (best ? 2 : have ? 1 : rand(r) < 0.1 + r.zone * 0.06 ? 2 : 1)) }); if (l.length >= 3) return; } };
      add(g.t!); for (const t of shuffle(r, r.pool)) if (l.length < 3) add(t);
      const f = fusionsFor(new Set([...typesOf(p), g.t!]), p.fus); if (f.length && rand(r) < 0.45) l[2] = { k: 'fus', id: pick(r, f) };
      // 희귀 주얼: behind every 우두머리, now and then behind a 정예 or a 도전 won, while none is held
      if (best && !p.rare && (g.kind === 'boss' || rand(r) < 0.3)) l.push({ k: 'rare', id: pick(r, Object.keys(RARES)) }); return l;
    }
    case 'move': return shuffle(r, movePool(p.sp).filter(m => !p.moves.includes(m))).sort((a, b) => fit(r, p, b) - fit(r, p, a)).slice(0, 8).sort(() => 0).filter((_, k, a) => a.length <= 3 || k % 2 === 0 || k > 5).slice(0, 3).map(id => ({ k: 'move', id }));
    case 'item': return shuffle(r, Object.keys(ITEMS).filter(x => !p.items.includes(x) && x !== 'maxrevive')).slice(0, 3).map(id => ({ k: 'item', id }));
    case 'up': return p.moves.map((m, slot) => ({ m, slot })).filter(x => x.m && p.ups[x.slot]! < UP_MAX).map(x => ({ k: 'up' as const, slot: x.slot })).slice(0, 4);
    case 'hp': return [{ k: 'hp', n: 15 }]; case 'coin': return [{ k: 'coin', n: 45 + r.zone * 15 }]; case 'heal': return [{ k: 'heal', n: 40 }];
    default: return [];
  }
}
/** How gladly a move is offered: its strength against what the run has come to, its own types a little ahead, chance on top. */
const fit = (r: Run, p: PRun, id: string) => { const m = mmove(id)!, want = 55 + r.zone * 16 + r.step * 2; return -Math.abs((m.bp || 60) - want) / 40 + (species(p.sp).types.includes(m.type) ? 0.45 : 0) + (m.bp ? 0 : -0.5) + new Rng(r.seed + id.length * 31 + id.charCodeAt(0) * 7 + id.charCodeAt(id.length - 1)).next() * 1.6; };
const pools = new Map<string, string[]>();
export function movePool(sp: string): string[] { const k = edition() + sp; let l = pools.get(k); if (!l) { l = [...new Set([...levelMoves(sp).map(x => x[1]), ...tmMoves(sp), ...eggMoves(sp)])].filter(id => mmove(id)); pools.set(k, l); } return l; }
/** The room is won: the rewards are laid out, and what lies behind the doors. */
export function clearRoom(r: Run) {
  if (r.cleared) return; r.cleared = true; r.rooms++; if (r.gate.kind === 'final') { for (const p of r.ps) { p.offers = []; p.ready = true; } r.gates = []; return; } if (r.gate.kind === 'boss') { r.gate.prize = 'gem'; r.gate.t = pick(r, r.pool); } const sec = r.gate.kind === 'secret'; r.ps.forEach((p, i) => { p.offers = peaceful(r) && !sec ? [] : offersFor(r, i); if (!p.offers.length) p.ready = true; }); const back = r.back; r.gates = sec && back ? back : nextGates(r);
  if (plain(r) && r.step < STEPS - 2 && (r.hid ?? 0) < SECRETS && rand(r) < (r.hid ? 0.04 : 0.04 + r.rooms * 0.009)) { r.sec = true; r.hid = (r.hid ?? 0) + 1; }
}
/** How many rooms of a run hide a 비밀 방 at most. */
export const SECRETS = 2;
/** Through the crack in the wall: a small room with a treasure, and behind it the doors the room before had. */
export function sneak(r: Run): boolean { if (!r.cleared || !r.sec || r.state !== 'room' || r.ps.some(p => !p.ready)) return false; const back = r.gates; enterRoom(r, { kind: 'secret' }); r.back = back; return true; }
const TRIAL_KINDS = Object.keys(TRIALS) as TrialKind[];
function nextGates(r: Run): Gate[] {
  const gem = (): Gate => { const own = r.ps.flatMap(p => [...typesOf(p)]).filter(t => r.pool.includes(t)); return { kind: 'fight', prize: 'gem', t: own.length && rand(r) < 0.55 ? pick(r, own) : pick(r, r.pool) }; };
  if (r.step === STEPS - 1 && r.endless) return shuffle(r, ZONES.map((_, i) => i).filter(i => i !== r.path[r.zone])).slice(0, 3).map(zone => ({ ...gem(), zone }));
  if (r.step === STEPS - 1) return r.zone < RUN_ZONES - 1 ? shuffle(r, ZONES.map((_, i) => i).filter(i => !r.path.includes(i))).slice(0, 3).map(zone => ({ ...gem(), zone })) : [{ kind: 'final' }]; if (r.step === STEPS - 2) return [{ kind: 'boss' }]; if (r.step === STEPS - 3) return [{ kind: 'rest' }];
  const n = rand(r) < 0.6 ? 3 : 2, out: Gate[] = [gem()], low = r.ps.some(p => p.hp < p.max * 0.5), empty = r.ps.some(p => p.moves.includes(null)), prev = r.gate.kind;
  const W: [Gate, number][] = [[{ kind: 'fight', prize: 'move' }, empty ? 34 : 16], [{ kind: 'fight', prize: 'item' }, 17], [{ kind: 'fight', prize: 'up' }, 14], [{ kind: 'fight', prize: 'hp' }, 9], [{ kind: 'fight', prize: 'coin' }, 7], [{ kind: 'fight', prize: 'heal' }, low ? 18 : 0], [{ kind: 'shop' }, prev === 'shop' || r.coins < 60 ? 0 : 9], [{ kind: 'event' }, prev === 'event' ? 0 : 11], [{ ...gem(), kind: 'elite' }, r.step ? 14 : 0], [{ kind: 'elite', prize: 'item' }, r.step ? 6 : 0], [gem(), 14], [{ ...gem(), kind: 'trial', trial: pick(r, TRIAL_KINDS) }, r.step ? 10 : 0], [{ kind: 'trial', prize: pick(r, ['item', 'up'] as const), trial: pick(r, TRIAL_KINDS) }, r.step ? 5 : 0]];
  let k = 0; while (out.length < n && k++ < 60) { let q = rand(r) * W.reduce((s, w) => s + w[1], 0); const g = W.find(w => (q -= w[1]) <= 0)?.[0]; if (g && !out.some(o => o.kind === g.kind && o.prize === g.prize && o.t === g.t)) out.push(g); }
  return shuffle(r, out);
}
export const needsSlot = (o: Offer) => o.k === 'move';
/** The places a new move can go to: the quick attack takes only quick moves. */
export const slotsFor = (p: PRun, id: string) => [0, 1, 2, 3].filter(k => (k ? true : mmove(id)!.quick) && !(k && p.moves[k] === null && p.moves.slice(1, k).includes(null)));
/** Takes one of the offers; what happened, in words. */
export function take(r: Run, i: number, o: Offer, slot = 3): string {
  const p = r.ps[i]!;
  switch (o.k) {
    case 'boon': { const b = BOONS[o.id]!, before = resonances(p).length; p.gems[o.id] = Math.min(MAX_LV, Math.max(o.lv, (p.gems[o.id] ?? 0) + (p.gems[o.id] ? 1 : 0))); if (o.id === 'flying1') void 0; const res = resonances(p); return res.length > before ? `${GEM[b.type].ko} 주얼 셋이 공명했다! ${GEM[b.type].res}` : `「${b.ko}」 Lv.${p.gems[o.id]}`; }
    case 'fus': if (!p.fus.includes(o.id)) p.fus.push(o.id); return `두 주얼이 하나로 합쳐졌다! 「${FUSIONS[o.id]!.ko}」`;
    case 'rare': { if (p.rare) return ''; p.rare = o.id; if (o.id === 'glass') { p.max = Math.max(20, Math.round(p.max * 0.6)); p.hp = Math.min(p.hp, p.max); } if (o.id === 'giant') { p.max += 60; p.hp += 60; } return `${eul(RARES[o.id]!.ko)} 손에 넣었다! ${RARES[o.id]!.desc}`; }
    case 'move': { const old = p.moves[slot]; p.moves[slot] = o.id; p.ups[slot] = old ? Math.max(0, p.ups[slot]! - 1) : 0; return old ? `${eul(koMove(old))} 잊고 ${eul(koMove(o.id))} 배웠다!` : `${eul(koMove(o.id))} 배웠다!`; }
    case 'item': p.items.push(o.id); return `${eul(koItem(o.id))} 지녔다.`;
    case 'up': p.ups[o.slot] = Math.min(UP_MAX, p.ups[o.slot]! + 1); return `${iga(koMove(p.moves[o.slot]!))} +${p.ups[o.slot]}${ro(String(p.ups[o.slot])).slice(String(p.ups[o.slot]).length)} 강해졌다!`;
    case 'hp': p.max += o.n; p.hp += o.n; return `최대 HP가 ${o.n} 늘었다!`;
    case 'coin': r.coins += o.n; return `코인 ${o.n}개를 얻었다!`;
    case 'heal': { const n = Math.min(p.max - p.hp, Math.round((p.max * o.n) / 100)); p.hp += n; return `HP가 ${Math.round(n)} 회복되었다!`; }
  }
}
export function choose(r: Run, i: number, k: number, slot?: number): string | null { const p = r.ps[i]!, o = p.offers[k]; if (!r.cleared || !o || p.ready) return null; if (o.k === 'move' && !slotsFor(p, o.id).includes(slot ?? 3)) return null; const s = take(r, i, o, slot); p.offers = []; p.ready = true; p.said = s; return s; }
export function skip(r: Run, i: number) { const p = r.ps[i]!; if (!r.cleared || p.ready) return; p.offers = []; p.ready = true; r.coins += 15; }
export const rerollCost = (r: Run) => REROLL * (1 + r.rolls);
export function reroll(r: Run, i: number): boolean { const p = r.ps[i]!; if (!p.offers.length || p.offers.length < 2 || r.gate.prize === 'up' || r.gate.kind === 'secret' || r.coins < rerollCost(r)) return false; r.coins -= rerollCost(r); r.rolls++; r.seed += 13; p.offers = offersFor(r, i); return true; }

// ---------------- shop, spring, events ----------------
function stock(r: Run) {
  const two = r.ps.length, w = (o: Offer, price: number) => r.shop.push({ o, price: Math.round((price * (1 + r.zone * 0.15)) / 5) * 5, by: Array(two).fill(false) }), it = shuffle(r, Object.keys(ITEMS).filter(x => !r.ps.some(p => p.items.includes(x))));
  for (const id of it.filter(x => x !== 'maxrevive').slice(0, 2)) w({ k: 'item', id }, ITEMS[id]!.price); const t = pick(r, r.pool); w({ k: 'boon', id: t + (1 + Math.floor(rand(r) * PER_TYPE)), lv: 1 }, 80); w({ k: 'heal', n: 35 }, 40); if (rand(r) < 0.35) w({ k: 'item', id: 'maxrevive' }, 200); else w({ k: 'hp', n: 15 }, 90);
}
export function buy(r: Run, i: number, k: number): string | null { const w = r.shop[k], p = r.ps[i]!; if (!w || w.by?.[i] || r.coins < w.price || (w.o.k === 'item' && p.items.includes(w.o.id)) || (w.o.k === 'boon' && (p.gems[w.o.id] ?? 0) >= MAX_LV)) return null; r.coins -= w.price; w.by![i] = true; return take(r, i, w.o); }
const lose = (p: PRun, n: number) => { p.max = Math.max(20, p.max - n); p.hp = Math.min(p.hp, p.max); }, held = (p: PRun) => p.items.filter(x => ITEMS[x] && x !== 'maxrevive');
export interface EvOpt { ko: string; can?: (r: Run, p: PRun) => boolean; do: (r: Run, i: number) => string }
const upOne = (r: Run, p: PRun) => { const l = [0, 1, 2, 3].filter(k => p.moves[k] && p.ups[k]! < UP_MAX); if (!l.length) return -1; return pick(r, l); };
export const EVENTS: Record<string, { title: string; icon: string; text: string; opts: EvOpt[] }> = { // icon = an item picture standing in the room and heading its window
  altar: { title: '빛바랜 제단', icon: 'starpiece', text: '금이 간 제단 위에 주얼 하나가 떠 있다. 손을 뻗으면 힘을 조금 빼앗길 것 같다.', opts: [
    { ko: 'HP를 20 내주고 Lv.2 주얼을 얻는다', can: (_r, p) => p.hp > 21, do: (r, i) => { const p = r.ps[i]!; p.hp -= 20; const l = r.pool.flatMap(boonIds).filter(id => (p.gems[id] ?? 0) < 2); if (!l.length) { r.coins += 60; return '주얼은 빛을 잃었지만, 제단 아래에서 코인 60개를 찾았다.'; } return `HP를 20 잃었다. ${take(r, i, { k: 'boon', id: pick(r, l), lv: 2 })}`; } },
    { ko: '건드리지 않고 지나간다', do: () => '제단은 조용히 빛나고 있다.' }] },
  bag: { title: '버려진 배낭', icon: 'leftovers', text: '누군가 급하게 두고 간 배낭이다. 아직 온기가 남아 있다.', opts: [
    { ko: '안에 든 도구를 꺼낸다', do: (r, i) => { const p = r.ps[i]!, l = Object.keys(ITEMS).filter(x => !p.items.includes(x) && x !== 'maxrevive'); return take(r, i, { k: 'item', id: pick(r, l) }); } }, { ko: '코인 주머니만 챙긴다 (코인 70)', do: r => { r.coins += 70; return '코인 70개를 챙겼다.'; } }] },
  spring: { title: '별이 담긴 샘', icon: 'freshwater', text: '물속에 별자리가 비친다. 마시면 몸이 가벼워지고, 몸을 담그면 단단해질 것 같다.', opts: [
    { ko: '물을 마신다 (HP 45% 회복)', do: (r, i) => take(r, i, { k: 'heal', n: 45 }) }, { ko: '몸을 담근다 (최대 HP +12)', do: (r, i) => take(r, i, { k: 'hp', n: 12 }) }] },
  kecleon: { title: '떠돌이 켈리몬', icon: 'amuletcoin', text: '「좋은 손재주를 가졌지. 코인만 주면 그 주얼을 더 빛나게 갈아 주겠어.」', opts: [
    { ko: '코인 60개로 지닌 주얼 하나를 Lv.+1', can: (r, p) => r.coins >= 60 && Object.values(p.gems).some(v => v < MAX_LV), do: (r, i) => { const p = r.ps[i]!, l = Object.keys(p.gems).filter(k => p.gems[k]! < MAX_LV), id = pick(r, l); r.coins -= 60; p.gems[id]!++; return `「${BOONS[id]!.ko}」 주얼이 Lv.${p.gems[id]}이 되었다!`; } },
    { ko: '코인 40개로 도구를 산다', can: r => r.coins >= 40, do: (r, i) => { r.coins -= 40; const p = r.ps[i]!; return take(r, i, { k: 'item', id: pick(r, Object.keys(ITEMS).filter(x => !p.items.includes(x) && x !== 'maxrevive')) }); } }, { ko: '사양한다', do: () => '켈리몬은 어깨를 으쓱하고 벽 속으로 사라졌다.' }] },
  tutor: { title: '벽에 새겨진 기술', icon: 'tm:swift', text: '벽에 오래된 움직임이 그림으로 남아 있다. 따라 하면 몸에 익을 것 같다.', opts: [
    { ko: '그림을 따라 한다 (기술 하나 강화)', do: (r, i) => { const p = r.ps[i]!, k = upOne(r, p); if (k < 0) { r.coins += 50; return '더 배울 것이 없다. 벽 틈에서 코인 50개를 찾았다.'; } return take(r, i, { k: 'up', slot: k }); } },
    { ko: '몸을 혹사하며 두 번 익힌다 (HP 25, 기술 두 번 강화)', can: (_r, p) => p.hp > 26, do: (r, i) => { const p = r.ps[i]!; p.hp -= 25; let s = ''; for (let n = 0; n < 2; n++) { const k = upOne(r, p); if (k >= 0) s = `${s} ${take(r, i, { k: 'up', slot: k })}`; } return s.trim() || '몸만 지쳤다.'; } }] },
  chest: { title: '수상한 상자', icon: 'gimmighoulcoin', text: '자물쇠도 없는 상자가 덩그러니 놓여 있다. 어쩐지 이쪽을 보고 있는 것 같다.', opts: [
    { ko: '열어 본다', do: (r, i) => { const p = r.ps[i]!; if (rand(r) < 0.6) { r.coins += 40; return `코인 40개와 함께, ${take(r, i, { k: 'item', id: pick(r, Object.keys(ITEMS).filter(x => !p.items.includes(x) && x !== 'maxrevive')) })}`; } const n = Math.min(p.hp - 1, 18); p.hp -= n; return `상자가 덥석 깨물었다! HP를 ${Math.round(n)} 잃었다.`; } }, { ko: '못 본 척한다', do: () => '등 뒤에서 상자가 닫히는 소리가 들렸다.' }] },
  // ---- 2026-12 (stage 6): eight more, the 계약 kind among them (a price paid for good: max HP, a jewel, an item). No event leads to another (owner's call).
  pact: { title: '그림자의 계약서', icon: 'reapercloth', text: '허공에 검은 천 조각이 떠 있다. 「네 몸을 조금만 내어 주면, 다른 곳에서는 얻지 못할 힘을 주마.」', opts: [
    { ko: '최대 HP를 25 내주고 희귀 주얼을 받는다', can: (_r, p) => !p.rare && p.max > 60, do: (r, i) => { const p = r.ps[i]!; lose(p, 25); return `최대 HP가 25 줄었다. ${take(r, i, { k: 'rare', id: pick(r, Object.keys(RARES)) })}`; } },
    { ko: '최대 HP를 12 내주고 Lv.3 주얼을 받는다', can: (_r, p) => p.max > 45, do: (r, i) => { const p = r.ps[i]!, l = r.pool.flatMap(boonIds).filter(id => (p.gems[id] ?? 0) < 3); lose(p, 12); if (!l.length) { r.coins += 90; return '최대 HP가 12 줄었다. 천 조각은 코인 90개를 남기고 사라졌다.'; } return `최대 HP가 12 줄었다. ${take(r, i, { k: 'boon', id: pick(r, l), lv: 3 })}`; } },
    { ko: '서명하지 않는다', do: () => '천 조각은 소리 없이 어둠에 녹아들었다.' }] },
  anvil: { title: '주얼 세공대', icon: 'hardstone', text: '누가 쓰다 만 세공대다. 주얼 하나를 갈아 넣으면 다른 주얼이 더 맑아질 것 같다.', opts: [
    { ko: '주얼 하나를 갈아 넣어 다른 주얼을 Lv.+2', can: (_r, p) => Object.keys(p.gems).length >= 2 && Object.values(p.gems).some(v => v < MAX_LV), do: (r, i) => { const p = r.ps[i]!, up = pick(r, Object.keys(p.gems).filter(k => p.gems[k]! < MAX_LV)), gone = pick(r, Object.keys(p.gems).filter(k => k !== up)); delete p.gems[gone]; p.gems[up] = Math.min(MAX_LV, p.gems[up]! + 2); return `「${BOONS[gone]!.ko}」 주얼이 가루가 되고, 「${BOONS[up]!.ko}」 주얼이 Lv.${p.gems[up]}이 되었다!`; } },
    { ko: '남은 가루만 챙긴다 (코인 45)', do: r => { r.coins += 45; return '반짝이는 가루를 모아 코인 45개로 바꿨다.'; } }] },
  coin: { title: '동전 던지는 냐스퍼', icon: 'relicgold', text: '「앞이 나오면 세 배, 뒤가 나오면 내 거야. 어때?」 냐스퍼가 낡은 금화를 튕기고 있다.', opts: [
    { ko: '코인 50개를 건다', can: r => r.coins >= 50, do: r => { r.coins -= 50; if (rand(r) < 0.5) { r.coins += 150; return '앞면이다! 코인 150개를 돌려받았다.'; } return '뒷면이다… 코인 50개를 잃었다.'; } },
    { ko: '코인 120개를 건다', can: r => r.coins >= 120, do: r => { r.coins -= 120; if (rand(r) < 0.5) { r.coins += 360; return '앞면이다! 코인 360개를 돌려받았다.'; } return '뒷면이다… 코인 120개를 잃었다.'; } },
    { ko: '구경만 한다', do: () => '금화는 계속 허공에서 빙글빙글 돌았다.' }] },
  debt: { title: '고리대금 상인', icon: 'bignugget', text: '「지금 당장 큰돈이 필요하지 않나? 갚을 필요는 없어. 대신 기운을 조금 맡아 두지.」', opts: [
    { ko: '최대 HP를 15 맡기고 코인 160개를 받는다', can: (_r, p) => p.max > 50, do: (r, i) => { lose(r.ps[i]!, 15); r.coins += 160; return '최대 HP가 15 줄었다. 코인 160개를 받았다.'; } },
    { ko: '도구 하나를 맡기고 코인 110개를 받는다', can: (_r, p) => held(p).length > 0, do: (r, i) => { const p = r.ps[i]!, id = pick(r, held(p)); p.items.splice(p.items.indexOf(id), 1); r.coins += 110; return `${eul(koItem(id))} 맡기고 코인 110개를 받았다.`; } },
    { ko: '빚은 지지 않는다', do: () => '상인은 혀를 차며 장부를 덮었다.' }] },
  idol: { title: '뒤바뀌는 석상', icon: 'eviolite', text: '두 손을 내민 석상이다. 한 손에 무언가를 올리면 다른 손에 다른 것이 나타난다고 한다.', opts: [
    { ko: '도구 하나를 올린다 (다른 도구 하나와 Lv.2 주얼)', can: (_r, p) => held(p).length > 0, do: (r, i) => { const p = r.ps[i]!, id = pick(r, held(p)), l = Object.keys(ITEMS).filter(x => !p.items.includes(x) && x !== 'maxrevive'), g = r.pool.flatMap(boonIds).filter(x => (p.gems[x] ?? 0) < 2); p.items.splice(p.items.indexOf(id), 1); const a = take(r, i, { k: 'item', id: pick(r, l) }), b = g.length ? take(r, i, { k: 'boon', id: pick(r, g), lv: 2 }) : ''; return `${eul(koItem(id))} 올리자 석상의 손이 뒤바뀌었다. ${a} ${b}`.trim(); } },
    { ko: '코인 70개를 올린다 (도구 하나)', can: r => r.coins >= 70, do: (r, i) => { r.coins -= 70; const p = r.ps[i]!; return take(r, i, { k: 'item', id: pick(r, Object.keys(ITEMS).filter(x => !p.items.includes(x) && x !== 'maxrevive')) }); } },
    { ko: '아무것도 올리지 않는다', do: () => '석상은 빈손을 내민 채 그대로 서 있다.' }] },
  oath: { title: '붉은 달의 서약', icon: 'lifeorb', text: '붉게 맥박 치는 구슬이 바닥에 박혀 있다. 손을 대면 피가 끓어오를 것 같다.', opts: [
    { ko: '지금 HP의 절반을 바치고 기술 넷을 모두 강화한다', can: (_r, p) => p.hp >= 30 && [0, 1, 2, 3].some(k => p.moves[k] && p.ups[k]! < UP_MAX), do: (r, i) => { const p = r.ps[i]!, n = Math.floor(p.hp / 2); p.hp -= n; let c = 0; for (let k = 0; k < 4; k++) if (p.moves[k] && p.ups[k]! < UP_MAX) { p.ups[k]!++; c++; } return `HP를 ${n} 바쳤다. 기술 ${c}개가 한 단계씩 강해졌다!`; } },
    { ko: '구슬의 온기만 쬔다 (HP 20% 회복)', do: (r, i) => take(r, i, { k: 'heal', n: 20 }) }] },
  tree: { title: '시간이 멈춘 열매 나무', icon: 'sitrusberry', text: '잎사귀 하나 흔들리지 않는 나무에 열매가 주렁주렁 달려 있다.', opts: [
    { ko: '열매를 따 먹는다 (HP 35% 회복)', do: (r, i) => take(r, i, { k: 'heal', n: 35 }) },
    { ko: '씨앗까지 삼킨다 (최대 HP +8, 코인 30)', do: (r, i) => { r.coins += 30; return `${take(r, i, { k: 'hp', n: 8 })} 가지 사이에서 코인 30개도 찾았다.`; } }] },
  mirror: { title: '시공의 거울', icon: 'mirrorherb', text: '거울 속의 자신이 조금 늦게 따라 움직인다. 손에 쥔 주얼까지 똑같이 비치고 있다.', opts: [
    { ko: '코인 80개를 내고 가장 빛나는 주얼과 같은 타입의 주얼을 하나 꺼낸다', can: (r, p) => r.coins >= 80 && Object.keys(p.gems).length > 0, do: (r, i) => { const p = r.ps[i]!, top = Object.keys(p.gems).sort((a, b) => p.gems[b]! - p.gems[a]!)[0]!, t = BOONS[top]!.type, l = boonIds(t).filter(id => !p.gems[id]); r.coins -= 80; if (!l.length) { p.gems[top] = Math.min(MAX_LV, p.gems[top]! + 1); return `거울 속의 주얼이 겹쳐졌다. 「${BOONS[top]!.ko}」 Lv.${p.gems[top]}`; } return take(r, i, { k: 'boon', id: pick(r, l), lv: 1 }); } },
    { ko: '거울을 깨뜨린다 (HP 15를 잃고 코인 90)', can: (_r, p) => p.hp > 16, do: (r, i) => { r.ps[i]!.hp -= 15; r.coins += 90; return '파편에 베여 HP를 15 잃었다. 거울 뒤에서 코인 90개가 쏟아졌다.'; } },
    { ko: '눈을 돌린다', do: () => '거울 속의 자신은 한 박자 늦게 고개를 돌렸다.' }] },
};
/** Each player answers ONE of the room's two events (`which` 0 / 1). */
export function answer(r: Run, i: number, k: number, which = 0): string | null { const id = which ? r.ev2 : r.ev, e = id ? EVENTS[id] : null, p = r.ps[i]!, o = e?.opts[k]; if (!o || !id || p.ev || (o.can && !o.can(r, p))) return null; const s = o.do(r, i); p.ev = id; p.said = s; meet(r, 'e:' + id); return s; }
/** What the 도감 gets from this run. */
export function meet(r: Run, id: string) { if (!(r.met ??= []).includes(id) && r.met.length < 400) r.met.push(id); }
/** The spring of a resting place: once each. */
export function drink(r: Run, i: number): string | null { const p = r.ps[i]!; if (r.gate.kind !== 'rest' || p.ev) return null; p.ev = 'spring'; return take(r, i, { k: 'heal', n: 50 }); }

// ---------------- on through a door ----------------
export interface Moved { /** into the 끝없는 미궁 */ endless?: number; zone?: number; evolved?: { i: number; from: string; to: string; /** the partner Eevee's move it learnt (and the one that made way) */ learn?: string; lost?: string }[]; won?: boolean; secret?: boolean; /** into the 최종 보스's room: who it is */ final?: string }
export function goOn(r: Run, k: number): Moved | null {
  if (!r.cleared || r.ps.some(p => !p.ready && !peaceful(r)) || r.state !== 'room') return null; const g = r.gates[k], out: Moved = {};
  if (r.step === STEPS - 1) {
    if (r.gate.kind === 'final') { r.state = 'won'; out.won = true; return out; } out.evolved = grow(r);
    if (r.endless) { if (!g) return null; r.endless++; lap(r, g); out.zone = r.zone; return out; }
    if (r.zone === RUN_ZONES - 1) { if (!g) return null; for (const p of r.ps) { p.hp = Math.min(p.max, p.hp + p.max * 0.4); p.items = p.items.filter(x => x !== '#sash'); } enterRoom(r, { kind: 'final' }); out.final = finalIn(r); return out; } if (!g) return null;
    r.zone++; r.path = [...r.path.slice(0, r.zone), g.zone ?? ZONES.findIndex((_, i) => !r.path.includes(i))]; r.step = 0; r.seen = []; for (const p of r.ps) { p.hp = Math.min(p.max, p.hp + p.max * 0.4); p.items = p.items.filter(x => x !== '#sash'); } out.zone = r.zone; enterRoom(r, { kind: 'fight', prize: 'gem', t: g.t ?? pick(r, r.pool) }); return out;
  }
  if (!g) return null; r.step++; enterRoom(r, g); return out;
}
const lap = (r: Run, g: Gate) => { r.path = [...r.path.slice(0, r.zone), g.zone ?? Math.floor(rand(r) * ZONES.length)]; if (r.far) r.far = [...r.far, r.path[r.zone]!].slice(-40); r.step = 0; r.seen = []; for (const p of r.ps) { p.hp = Math.min(p.max, p.hp + p.max * 0.4); p.items = p.items.filter(x => x !== '#sash'); } enterRoom(r, { kind: 'fight', prize: 'gem', t: g.t ?? pick(r, r.pool) }); };
/** 끝없는 미궁 (2026-12): past the 최종 보스 the run may go on, a zone at a time (`Run.endless` = the lap), foes `ENDLESS_HP` / `ENDLESS_POW` a lap sturdier and stronger, rooms paid `ENDLESS_PAY` of the last tier's. */
export const ENDLESS_HP = 1.4, ENDLESS_POW = 1.18, ENDLESS_PAY = 0.65;
export function deeper(r: Run): boolean { if (r.state !== 'won' || r.gate.kind !== 'final') return false; r.state = 'room'; r.endless = 1; r.far = [r.path[r.zone]!]; const l = ZONES.map((_, i) => i).filter(i => !r.path.includes(i)); lap(r, { kind: 'fight', zone: pick(r, l.length ? l : ZONES.map((_, i) => i)) }); return true; }
/** How deep into the 끝없는 미궁 a run is: rooms from its first. */
export const depthOf = (r: Pick<Run, 'endless' | 'step'>) => (r.endless ? (r.endless - 1) * STEPS + r.step + 1 : 0);
/** After each of the first two 우두머리 the hero grows: a new form where it has one, sturdier and stronger in any case. */
/** 이브이 (owner's call, 2026-12-30): on evolving it learns the move the partner Eevee of 레츠고! has for that type: into a free place, else over its weakest move but the first (whose upgrades stay). */
export const PARTNER: Record<string, string> = { vaporeon: 'bouncybubble', jolteon: 'buzzybuzz', flareon: 'sizzlyslide', espeon: 'glitzyglow', umbreon: 'baddybad', leafeon: 'sappyseed', glaceon: 'freezyfrost', sylveon: 'sparklyswirl' };
export function learnPartner(p: PRun): { learn?: string; lost?: string } {
  const id = PARTNER[p.sp]; if (!id || p.moves.includes(id)) return {}; let k = p.moves.indexOf(null);
  if (k < 1) { let low = Infinity; k = 1; for (const q of [1, 2, 3]) { const m = mmove(p.moves[q]!)!, v = (m.bp || 20) * (1 + 0.15 * p.ups[q]!); if (v < low) { low = v; k = q; } } }
  const lost = p.moves[k]; p.moves[k] = id; return { learn: id, ...(lost ? { lost } : {}) };
}
function grow(r: Run) {
  const out: NonNullable<Moved['evolved']> = []; r.ps.forEach((p, i) => {
    if (p.stage >= 2) return; const h = heroLine(p.line), from = p.sp, d = HP[p.stage + 1]! - HP[p.stage]!; p.stage++; p.max += d; p.hp += d; let to = h.st[p.stage]!;
    if (h.id === 'eevee') { if (p.stage === 1) { const n = (t: GemType) => Object.keys(p.gems).filter(id => BOONS[id]!.type === t).reduce((s, id) => s + p.gems[id]!, 0), l = [...EEVEE].sort((a, b) => n(b[0]) - n(a[0])); to = n(l[0]![0]) ? l[0]![1] : 'sylveon'; } else to = p.sp; }
    p.sp = to; out.push({ i, from, to, ...(h.id === 'eevee' && from === 'eevee' ? learnPartner(p) : {}) });
  }); return out;
}

// ---------------- records, pay, keeping ----------------
const KINDS: RoomKind[] = ['fight', 'elite', 'trial', 'shop', 'event', 'rest', 'boss', 'secret', 'final'];
const ROOM_PAY = [45, 70, 100, 130], BOSS_PAY = [300, 500, 800, 1300];
/** TP for the 최종 보스. */
export const FINAL_PAY = 1800;
/** TP for the room just won. */
export const roomPay = (r: Run) => Math.round((r.gate.kind === 'final' ? FINAL_PAY : (r.gate.kind === 'boss' ? BOSS_PAY : ROOM_PAY)[r.zone]!) * (peaceful(r) ? 0 : 1) * (r.gate.kind === 'elite' ? 1.5 : r.gate.kind === 'trial' ? (r.gate.won ? 1.6 : 1.2) : 1) * (1 + r.asc * 0.15) * (r.endless ? ENDLESS_PAY : 1));
export interface MazeSave { /** 미궁 도감: what was met (`f:` foes, `b:` 우두머리, `g:` 주얼, `u:` 합체, `r:` 희귀 주얼, `i:` 도구, `e:` events; the 최종 보스 = `finals`) */ dex?: string[]; /** 끝없는 미궁: the deepest room reached */ deep?: number; best?: number; clears?: number; runs?: number; kills?: number; top?: number; heroes?: string[]; /** the hero last entered with, and its starting moves if not the first (`riolu:2`) */ start?: string; duo?: number; /** the 최종 보스 beaten so far (species) */ finals?: string[]; /** 숙련 기록 by hero (records.ts) */ by?: Record<string, HeroRec>; /** the last run counted as entered, and as won (their ids: each counts once) */ inId?: number; outId?: number }
export function noteRoom(meta: Meta, r: Run, i: number, kills: number) { const m = mazeFor(meta); m.best = Math.max(m.best ?? 0, r.zone * STEPS + r.step + 1 + (r.gate.kind === 'final' ? 1 : 0)); m.kills = (m.kills ?? 0) + kills; if (r.endless) m.deep = Math.max(m.deep ?? 0, depthOf(r)); const p = r.ps[i]; if (p) noteHeroRoom(meta, p.line, r.endless ? RUN_ZONES * STEPS + 1 : r.zone * STEPS + r.step + 1 + (r.gate.kind === 'final' ? 1 : 0), depthOf(r)); noteDex(meta, r, i); }
/** 미궁 도감: what the run has met and what this player holds. */
export function noteDex(meta: Meta, r: Run, i: number) { const p = r.ps[i], m = mazeFor(meta), have = new Set(m.dex ?? []), n = have.size; for (const id of [...(r.met ?? []), ...(p ? [...Object.keys(p.gems).map(g => 'g:' + g), ...p.fus.map(f => 'u:' + f), ...(p.rare ? ['r:' + p.rare] : []), ...p.items.filter(x => ITEMS[x]).map(x => 'i:' + x)] : [])]) if (dexOk(id)) have.add(id); if (have.size !== n) m.dex = [...have]; }
export const dexOk = (id: unknown) => typeof id === 'string' && id[1] === ':' && (id[0] === 'f' || id[0] === 'b' ? !!DEFS[id.slice(2)] : id[0] === 'g' ? !!BOONS[id.slice(2)] : id[0] === 'u' ? !!FUSIONS[id.slice(2)] : id[0] === 'r' ? !!RARES[id.slice(2)] : id[0] === 'i' ? !!ITEMS[id.slice(2)] : id[0] === 'e' && !!EVENTS[id.slice(2)]);
/** The 도감's pages: every id there is, by kind. */
export const dexAll = () => ({ f: ZONES.flatMap(z => z.foes), b: ZONES.flatMap(z => z.bosses), g: Object.keys(BOONS), u: Object.keys(FUSIONS), r: Object.keys(RARES), i: Object.keys(ITEMS), e: Object.keys(EVENTS) });
/** The run is won: counted once however often it is told (false = it was already). */
export function noteWin(meta: Meta, r: Run, i: number): boolean { const m = mazeFor(meta); if (m.outId === r.id) return false; m.outId = r.id; m.clears = (m.clears ?? 0) + 1; m.top = Math.max(m.top ?? 0, Math.min(MAX_ASC, r.asc + 1)); m.heroes = [...new Set([...(m.heroes ?? []), r.ps[i]!.line])]; const fin = finalIn(r); if (fin) m.finals = [...new Set([...(m.finals ?? []), fin])]; if (r.ps.length > 1) m.duo = (m.duo ?? 0) + 1; noteHeroWin(meta, r.ps[i]!.line, { asc: r.asc, time: r.time, ...(fin ? { final: fin } : {}), duo: r.ps.length > 1 }); return true; }
const num = (v: unknown, a: number, b: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b, str = (v: unknown): v is string => typeof v === 'string' && v.length < 40;
const offerOk = (o: Offer) => !!o && (o.k === 'boon' ? !!BOONS[o.id] && num(o.lv, 1, MAX_LV) : o.k === 'fus' ? !!FUSIONS[o.id] : o.k === 'rare' ? !!RARES[o.id] : o.k === 'move' ? str(o.id) && !!mmove(o.id) : o.k === 'item' ? !!ITEMS[o.id] : o.k === 'up' ? num(o.slot, 0, 3) : ['hp', 'coin', 'heal'].includes(o.k) && num(o.n, 0, 999));
/** A run read back from the device or sent by the other player: null when anything in it is not of this game any more. */
export function cleanRun(x: unknown): Run | null {
  try {
    const r = x as Run; if (r && !Array.isArray(r.path) && num(r.zone, 0, RUN_ZONES - 1)) r.path = Array.from({ length: r.zone + 1 }, (_, i) => i); // a run of before the zones could be chosen went through them in their order
    if (!r || r.v !== 1 || r.path.length !== r.zone + 1 || !r.path.every(i => num(i, 0, ZONES.length - 1)) || !num(r.seed, 0, 2 ** 53) || !num(r.rng, -(2 ** 53), 2 ** 53) || !num(r.zone, 0, RUN_ZONES - 1) || !num(r.step, 0, STEPS - 1) || !num(r.asc, 0, MAX_ASC) || !num(r.coins, 0, 1e6) || !['room', 'won', 'lost'].includes(r.state) || !Array.isArray(r.ps) || !r.ps.length || r.ps.length > 2) return null;
    if (!((['fight', 'rest', 'boss'] as const).some(k => ROOM_IDS(zoneOf(r).id, k).includes(r.room)) || (r.gate?.kind === 'final' && hasBoss(finalIn(r)))) || (r.gate?.kind === 'final') !== !!finalIn(r) || !r.pool.every(t => GEM[t]) || !Array.isArray(r.gates) || (r.ev && !EVENTS[r.ev]) || (r.ev2 !== undefined && !EVENTS[r.ev2]) || (r.endless !== undefined && !num(r.endless, 0, 9999)) || (r.far !== undefined && !(Array.isArray(r.far) && r.far.length <= 40 && r.far.every(i => num(i, 0, ZONES.length - 1)))) || (r.met !== undefined && !(Array.isArray(r.met) && r.met.length <= 400 && r.met.every(dexOk))) || !r.shop.every(w => offerOk(w.o)) || (r.back !== undefined && !Array.isArray(r.back)) || (r.gate.trial !== undefined && !TRIALS[r.gate.trial]) || [r.gate, ...r.gates, ...(r.back ?? [])].some(g => !g || !KINDS.includes(g.kind) || (g.trial !== undefined && !TRIALS[g.trial]))) return null;
    for (const p of r.ps) if (!HEROES.some(h => h.id === p.line) || !species(p.sp).exists || !num(p.stage, 0, 2) || !num(p.hp, 0, 999) || !num(p.max, 1, 999) || p.moves.length !== 4 || !p.moves.every(m => m === null || !!mmove(m)) || !p.ups.every(u => num(u, 0, UP_MAX)) || !Object.entries(p.gems).every(([k, v]) => BOONS[k] && num(v, 1, MAX_LV)) || !p.fus.every(f => FUSIONS[f]) || (p.rare !== undefined && !RARES[p.rare]) || !p.items.every(i => ITEMS[i] || i === '#sash') || !p.offers.every(offerOk)) return null;
    return r;
  } catch { return null; }
}
export const heroName = (p: Pick<PRun, 'sp'>) => koSpecies(p.sp);
void Dex;
