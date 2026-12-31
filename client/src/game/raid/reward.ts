// 레이드: what a raid is worth once it is over (owner's plan of 2026-12-29): TP and the place's own finds by the score, ticket pieces, the record of the boss, and after a win one catch chance: its own balls (6-12 by the score), odds by the grade and by
// the share of the damage. The chance is kept in the save (`meta.raid.claim`) until its balls are thrown, so a reload never loses it; every ball is decided and saved as it lands.
import type { Meta, Mon } from '../types';
import { addTp, today } from '../tp';
import { addPieces } from '../tickets';
import { noteStat } from '../stats';
import { gainXp } from '../skills';
import { boxFull, deposit, storageOf } from '../storage';
import { CURVE_MULT, markOf, noteSize, THROW_MULT, weightTenths, wildMon, type Throw, type ThrowResult } from '../catch';
import { dowseLoot, dropLoot, placeDexGifts, type DowseLoot, type WildPlace } from '../townLife';
import { denById, type Den } from './dens';
import { noteCleared } from './cleared';
import { cardOfCatch } from '../games/tcg/caught';
import type { Deed } from './score';
import type { Stars } from './stars';
import { baseOf, modeOf, stoneOf } from './second';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
export { raidWins } from './wins';
/** One ball's chance by grade, thrown as the average player throws (owner's rule: six balls come to 50 / 40 / 30 / 20 / 10%). */
export const BALL_RATE: Record<Stars, number> = { 3: 0.109, 4: 0.082, 5: 0.058, 6: 0.037, 7: 0.017 };
/** What an average throw multiplies a chance by, the balls that miss counted in (tests/catchRates.test.ts: between its casual and its good player). */
export const AVERAGE_THROW = 1.57;
const CAP = 0.9;
/** TP for a raid won at an ordinary score: at the usual rate for the three minutes or so it takes; a harder one pays more. */
export const RAID_TP: Record<Stars, number> = { 3: 450, 4: 600, 5: 800, 6: 1000, 7: 1200 };
export const HARD_K = 1.25, LOST_K = 0.3;
const PIECES: Record<Stars, number> = { 3: 0, 4: 1, 5: 1, 6: 2, 7: 3 }, XP: Record<Stars, number> = { 3: 8, 4: 10, 5: 16, 6: 30, 7: 40 };

/** A catch chance won and not used up. */
export interface RaidClaim { id: string; sp: string; stars: Stars; hard?: boolean; shiny?: boolean; /** it can Gigantamax */ gmax?: boolean; place: WildPlace; /** balls won, balls left */ balls: number; left: number; /** 1-2 */ luck: number; /** the first shiny one: whatever hits holds it */ sure?: boolean; at: number }
export interface RaidRec { n: number; /** best time in seconds */ t: number }
export interface RaidSave { won?: Record<string, RaidRec>; /** wins by grade ('3'-'7'), 'h' = 강적, 'on' = with a friend, 'runs' = all */ by?: Record<string, number>; claim?: RaidClaim | null; /** the first shiny one was met */ lucky?: boolean; /** the last raid settled (online: never twice) */ last?: string; /** the openings won here that aren't over yet (cleared.ts; online the server knows them all) */ gone?: string[] }
export const raidOf = (meta: Meta): RaidSave => (meta.raid ??= {});
export const claimOf = (meta: Meta): RaidClaim | null => { const c = meta.raid?.claim; return c && c.left > 0 ? c : null; };

/** After a Mega raid each of the four has its own chance of the stone; who has it already gets TP instead. */
export const STONE_RATE = 0.15, STONE_TP = 2500;
export interface RaidPay { /** the Mega Stone, and whether it was one more */ stone?: { id: string; had: boolean }; tp: number; pieces: number; loot: DowseLoot[]; claim: RaidClaim | null; best: boolean; first: boolean; lvUp?: number }
/** What a raid pays, before anything is given: the same for the same raid and player. */
export function payOf(d: Pick<Den, 'stars' | 'hard' | 'zone'>, win: boolean, deed: Deed, key: string): { tp: number; pieces: number; loot: DowseLoot[] } {
  const k = 0.6 + 0.6 * Math.min(1, deed.score / 90), tp = Math.round((RAID_TP[d.stars] * (d.hard && d.stars < 5 ? HARD_K : 1) * k * (win ? 1 : LOST_K)) / 10) * 10;
  const n = win ? 1 + (deed.score >= 60 ? 1 : 0) + (d.stars >= 6 ? 1 : 0) : deed.score >= 50 ? 1 : 0, loot: DowseLoot[] = []; let got = 0;
  for (let i = 0; got < n && i < 40; i++) { const l = dowseLoot(`raid${i}:${d.zone}:${key}`); if (l.kind === 'tp') continue; const same = loot.find(q => 'n' in q && 'n' in l && q.kind === l.kind && 'key' in q && 'key' in l && q.key === l.key) as { n: number } | undefined; if (same) { same.n += (l as { n: number }).n; got++; } else { loot.push({ ...l }); got++; } }
  return { tp, pieces: win ? PIECES[d.stars] : 0, loot };
}
/** Settles one raid: once, as it ends. `t` = seconds it took, `friends` = other people in it. */
export function settleRaid(meta: Meta, d: Pick<Den, 'id' | 'sp' | 'stars' | 'hard' | 'zone'>, o: { win: boolean; t: number; deed: Deed; shiny: boolean; friends: number; key: string }, at = Date.now(), luck = Math.random()): RaidPay {
  const r = raidOf(meta), by = (r.by ??= {}), pay = payOf(d, o.win, o.deed, o.key), up = (k: string) => { by[k] = (by[k] ?? 0) + 1; };
  r.last = o.key; up('runs'); noteStat(meta, 'raid'); addTp(meta, pay.tp, 'raid'); if (pay.pieces) addPieces(meta, pay.pieces, '레이드'); for (const l of pay.loot) dropLoot(meta, l);
  if (!o.win) return { ...pay, claim: null, best: false, first: false };
  noteCleared([d.id]); r.gone = [...(r.gone ?? []).filter(id => (denById(id)?.to ?? 0) > at), d.id].slice(-20);
  up(String(d.stars)); if (d.hard) up('h'); if (o.friends) up('on'); noteStat(meta, 'raidWin');
  const w = (r.won ??= {}), old = w[d.sp], t = Math.round(o.t * 10) / 10, first = !old, best = !old || t < old.t; w[d.sp] = { n: (old?.n ?? 0) + 1, t: old ? Math.min(old.t, t) : t };
  const id = stoneOf(d.sp); let stone: RaidPay['stone'];
  if (id && luck < STONE_RATE) { const bag = (meta.itemBag ??= {}), st = storageOf(meta), had = (bag[id] ?? 0) > 0 || [...st.mons, ...(st.ranch ?? [])].some(m => m.item === id); if (had) addTp(meta, STONE_TP, 'raid'); else bag[id] = 1; stone = { id, had }; }
  const sure = o.shiny && !r.lucky; if (o.shiny) r.lucky = true;
  r.claim = { id: `raid:${d.id}:${o.key}`, sp: baseOf(d.sp), stars: d.stars, ...(d.hard ? { hard: true } : {}), ...(o.shiny ? { shiny: true } : {}), ...(modeOf(d.sp) === 'gmax' ? { gmax: true } : {}), place: d.zone, balls: o.deed.balls, left: o.deed.balls, luck: Math.round(o.deed.luck * 100) / 100, ...(sure ? { sure: true } : {}), at };
  return { ...pay, claim: r.claim, best: best && !first, first, ...(stone ? { stone } : {}) };
}

export function raidChance(c: RaidClaim, t: Throw, curve: boolean): number { return t === 'miss' ? 0 : c.sure ? 1 : Math.min(CAP, (BALL_RATE[c.stars] * c.luck * THROW_MULT[t] * (curve ? CURVE_MULT : 1)) / AVERAGE_THROW); }
export function raidBlock(meta: Meta): string | null { return !claimOf(meta) ? '남은 포획 찬스가 없다.' : boxFull(storageOf(meta)) ? '박스가 가득 찼다. 박스에서 목장으로 보내 자리를 만든 뒤에 잡자. 포획 찬스는 그대로 남아 있다.' : null; }
/** One raid ball, decided and saved at once. */
export function throwRaid(meta: Meta, t: Throw, curve: boolean, roll = Math.random(), at = Date.now(), mr: () => number = Math.random): ThrowResult | null {
  const c = claimOf(meta); if (!c || raidBlock(meta)) return null;
  c.left--; const chance = raidChance(c, t, curve), end = c.left <= 0, r = raidOf(meta);
  if (roll >= chance) { if (end) r.claim = null; const miss = (roll - chance) / Math.max(0.01, 1 - chance); return { kind: end ? 'out' : t === 'miss' ? 'miss' : 'broke', shakes: t === 'miss' ? 0 : miss < 0.4 ? 2 : miss < 0.75 ? 1 : 0, chance }; }
  r.claim = null; const mon: Mon = wildMon(c.id, c.sp, !!c.shiny); mon.uid = `raid-${hash(c.id).toString(36)}`; mon.rec = { ...mon.rec, from: '레이드 포획' }; if (c.gmax) mon.gmax = true;
  const mark = markOf(mon.scale ?? 128, c.place, at, mr); if (mark) mon.wmark = mark;
  if (!deposit(meta, [mon])) return { kind: 'caught', shakes: 3, chance, mon, first: false };
  const s = (meta.sightings ??= {}), e = s[c.sp], first = !e?.c; if (e) { e.c = (e.c ?? 0) + 1; if (c.shiny) e.shiny = true; } else { s[c.sp] = { n: 1, d: today(), w: Math.floor(at / 60_000), c: 1, ...(c.shiny ? { shiny: true } : {}) }; placeDexGifts(meta); }
  const rec = noteSize(meta, c.sp, mon.scale ?? 128, weightTenths(c.sp, mon.scale ?? 128, mon.uid)), lvUp = gainXp(meta, 'explorer', XP[c.stars]);
  noteStat(meta, 'catch'); noteStat(meta, 'raidCatch'); if (c.shiny) noteStat(meta, 'catchShiny'); if (c.stars >= 6) noteStat(meta, 'catchLegend');
  const card = cardOfCatch(meta, mon.species); return { kind: 'caught', shakes: 3, chance, mon, first, ...(card ? { card } : {}), ...(rec.big || rec.small ? { record: rec.big ? 'big' as const : 'small' as const } : {}), ...(rec.heavy || rec.light ? { weightRecord: rec.heavy ? 'heavy' as const : 'light' as const } : {}), ...(lvUp ? { lvUp } : {}) };
}
