// 스카우트 (Pokémon Champions style recruiting): the scout desk in the tower lobby shows six candidates a day. Each can
// be tried for free for the rest of the day (a loan in the box, gone the next day) or signed for good with TP.
// Rerolls cost TP (no limit; the price climbs to a ceiling), pinned candidates stay; a type-designated reroll only
// brings Pokemon of that type. Special candidates: shiny, hidden ability, or a special individual (legendary / mythical
// / a rare form like Bloodmoon Ursaluna) with small odds and a higher signing price. Every week one generation is
// featured: more of its Pokemon come, and its shiny / special odds go up a little. The first SCOUT_FREE signings are free.
// Candidates follow from (day, salt, reroll count, type), so devices agree; the day's list is kept in the save.
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { makeSet } from './facility/sets';
import { banned, limited } from './facility/rules';
import { shinyCharm } from './charm';
import { storageOf, deposit, boxFull, ownsUid } from './storage';
import { today, payTp } from './tp';
import { noteStat } from './stats';
import { spendTicket, ticketsOf } from './tickets';
import { noteDiary } from './diary';
import { ALL_SPECIES, species, isLegendary, TYPES } from './dex';

export const SCOUT_TP = 2500;
export const SCOUT_COUNT = 6;
export const SCOUT_FREE = 10;
/** Reroll prices of the day, then the last one for every further reroll. */
export const REROLL_TP = [300, 500, 800, 1200, 1800, 2500];
/** A type-designated reroll costs this much on top. */
export const TYPE_TP = 500;
export const rerollPrice = (n: number) => REROLL_TP[Math.min(n, REROLL_TP.length - 1)];
/** Odds per candidate (the featured generation: × FEATURE_ODDS). */
export const SHINY_ODDS = 1 / 200, SPECIAL_ODDS = 1 / 150, HIDDEN_ODDS = 1 / 10, FEATURE_ODDS = 1.5;
/** How often a slot draws from the featured generation. */
const FEATURE_SHARE = 0.35;
/** Strength bands of the six slots (base stat total): one modest, mostly mid, one strong. */
const SLOTS = [0, 1, 2, 2, 2, 3];
const BANDS: [number, number][] = [[0, 470], [450, 520], [490, 560], [520, 680]];
/** Every fully evolved Pokemon can be scouted (the box is filled only here): the Pokemon not in Scarlet /
 *  Violet's dex (Alakazam, Aggron, Ledian...) and the modest ones too, unlike the facilities' own pool (sets.ts). */
let scoutPool: string[] | null = null;
const everyone = () => (scoutPool ??= ALL_SPECIES.filter(id => {
  const s = species(id);
  return s.exists && s.isNonstandard !== 'CAP' && s.isNonstandard !== 'LGPE' && s.isNonstandard !== 'Custom' && s.isNonstandard !== 'Unobtainable'
    && !banned(id) && !s.battleOnly && !/gmax|totem/.test(id) && !s.evos?.some(e => species(e).exists) && !isLegendary(id);
}));
export const poolFor = (slot: number) => { const [lo, hi] = BANDS[Math.min(slot, BANDS.length - 1)]; return everyone().filter(id => species(id).bst >= lo && species(id).bst <= hi); };
/** Rare forms counted as special individuals. */
const SPECIAL_FORMS = ['ursalunabloodmoon', 'articunogalar', 'zapdosgalar', 'moltresgalar', 'taurospaldeacombat', 'taurospaldeablaze', 'taurospaldeaaqua', 'lucariopomona'];
const okSpecies = (id: string) => { const s = species(id); return s.exists && (!s.isNonstandard || s.isNonstandard === 'Past') && !s.battleOnly && !/gmax|totem/.test(id); };
let specialPool: string[] | null = null;
export const specials = () => (specialPool ??= [...ALL_SPECIES.filter(id => okSpecies(id) && isLegendary(id) && !species(id).evos?.length), ...SPECIAL_FORMS.filter(okSpecies)]);

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Week number (weeks start on Monday) and its featured generation (1-9). */
export const weekOf = (day = today()) => Math.floor((day + 3) / 7);
export const featuredGen = (day = today()) => 1 + (hash(`gen:${weekOf(day)}`) % 9);
export const genOf = (id: string) => species(id).gen;

export interface ScoutCand { mon: Mon; shiny?: boolean; hidden?: boolean; special?: boolean }
export interface ScoutState { day: number; rolls: number; list: ScoutCand[]; signed: string[]; tried: string[] }

/** What signing costs (before the free signings). */
export const candPrice = (c: ScoutCand) => (c.special ? 10000 : SCOUT_TP) + (c.shiny ? 2500 : 0) + (c.hidden ? 1500 : 0);
export const freeLeft = (meta: Meta) => Math.max(0, SCOUT_FREE - (meta.scoutFree ?? 0));
export const signPrice = (meta: Meta, c: ScoutCand) => (freeLeft(meta) ? 0 : candPrice(c));
/** TP on top of a 스카우트 티켓 (game/tickets.ts): the ticket stands for the standard price, dearer candidates pay the rest. */
export const ticketExtra = (c: ScoutCand) => Math.max(0, candPrice(c) - SCOUT_TP);

/** One candidate for slot `i`. */
function draw(rng: Rng, i: number, day: number, taken: string[], type?: string, charm = 1): ScoutCand {
  const gen = featuredGen(day);
  const fits = (id: string) => !taken.includes(id) && (!type || species(id).types.includes(type)) && !(limited(id) && taken.some(limited));
  const featured = rng.next() < FEATURE_SHARE;
  const bonus = (id: string) => (genOf(id) === gen ? FEATURE_ODDS : 1);
  let special = false;
  let pool = featured ? poolFor(SLOTS[i]).filter(id => genOf(id) === gen && fits(id)) : [];
  if (rng.next() < SPECIAL_ODDS * (featured ? FEATURE_ODDS : 1)) {
    const sp = specials().filter(id => fits(id) && (!featured || genOf(id) === gen));
    if (sp.length) { pool = sp; special = true; }
  }
  if (!pool.length) pool = poolFor(SLOTS[i]).filter(fits);
  if (!pool.length) pool = poolFor(SLOTS[i]).filter(id => !taken.includes(id) && (!type || species(id).types.includes(type)));
  if (!pool.length) pool = ALL_SPECIES.filter(id => okSpecies(id) && !species(id).evos?.length && !taken.includes(id) && (!type || species(id).types.includes(type)) && !isLegendary(id));
  const id = rng.pick(pool);
  const m = makeSet(rng, id, 50);
  const shiny = rng.next() < SHINY_ODDS * bonus(id) * charm;
  const h = species(id).abilities.H;
  const hidden = !!h && rng.next() < HIDDEN_ODDS;
  if (shiny) m.shiny = true;
  if (hidden) m.ability = species(id).abilities.H!;
  m.item = undefined;
  m.rec = { ...m.rec, from: '스카우트' };
  return { mon: m, ...(shiny ? { shiny } : {}), ...(hidden ? { hidden } : {}), ...(special ? { special } : {}) };
}

/** Candidates for (day, roll): slots not in `keep` are drawn again (only of `type`, if given). */
export function roll(meta: Meta, day: number, n: number, keep: ScoutCand[] = [], type?: string): ScoutCand[] {
  const rng = new Rng(hash(`${day}:${meta.scoutSalt ?? 0}:${n}:${type ?? ''}`));
  const out: (ScoutCand | null)[] = Array.from({ length: SCOUT_COUNT }, (_, i) => keep[i] ?? null);
  const taken = keep.filter(Boolean).map(c => c.mon.species);
  for (let i = 0; i < SCOUT_COUNT; i++) {
    if (out[i]) continue;
    const c = draw(rng, i, day, taken, type, shinyCharm(meta));
    c.mon.uid = `scout-${day}-${meta.scoutSalt ?? 0}-${n}-${i}-${c.mon.species}`;
    taken.push(c.mon.species);
    out[i] = c;
  }
  return out as ScoutCand[];
}

/** Today's state (the list is drawn on first use of the day). */
export function scoutOf(meta: Meta, day = today()): ScoutState {
  if (!meta.scout || meta.scout.day !== day || !meta.scout.list?.length) meta.scout = { day, rolls: 0, list: roll(meta, day, 0), signed: [], tried: [] };
  return meta.scout;
}
/** Today's candidates without changing the save. */
export const candidates = (meta: Meta, day = today()): ScoutCand[] => (meta.scout?.day === day && meta.scout.list?.length ? meta.scout.list : roll(meta, day, 0));

export type ScoutResult = { ok: true } | { ok: false; why: string };
const busy = (s: ScoutState, c: ScoutCand) => s.signed.includes(c.mon.uid) || s.tried.includes(c.mon.uid);
/** Kept by a reroll: pinned ones and ones on trial today (a trial can still be signed). Signed ones are in the box already: a
 *  reroll replaces them. */
const keeps = (s: ScoutState, c: ScoutCand, pins: string[]) => pins.includes(c.mon.uid) || (s.tried.includes(c.mon.uid) && !s.signed.includes(c.mon.uid));

/** Reroll today's candidates: `pins` (uids) stay, so do ones on trial; signed ones make room; `type` designates a type. */
export function reroll(meta: Meta, pins: string[] = [], type?: string): ScoutResult {
  const s = scoutOf(meta);
  if (type && !TYPES.includes(type)) return { ok: false, why: '없는 타입이에요.' };
  const keep = s.list.map(c => (keeps(s, c, pins) ? c : null)) as ScoutCand[];
  if (keep.every(Boolean)) return { ok: false, why: '바꿀 후보가 없어요.' };
  if (!payTp(meta, rerollPrice(s.rolls) + (type ? TYPE_TP : 0), 'scout')) return { ok: false, why: 'TP가 모자라요.' };
  s.rolls++;
  s.list = roll(meta, s.day, s.rolls, keep, type);
  return { ok: true };
}

/** Borrow a candidate for today (free, once per candidate). */
export function tryOut(meta: Meta, c: ScoutCand): ScoutResult {
  const s = scoutOf(meta);
  if (busy(s, c)) return { ok: false, why: '이미 데려온 포켓몬이에요.' };
  // (a trial takes no box place)
  deposit(meta, [{ ...structuredClone(c.mon), uid: `${c.mon.uid}-t`, trialDay: s.day }]);
  s.tried.push(c.mon.uid);
  return { ok: true };
}

/** Sign a candidate for good. A trial copy in the box becomes the signed one (keeping what was done with it). */
/** Sign a candidate: free while free signings last, else with a ticket (`ticket`: plus ticketExtra TP) or for candPrice. */
export function sign(meta: Meta, c: ScoutCand, ticket = false): ScoutResult {
  const s = scoutOf(meta);
  if (s.signed.includes(c.mon.uid)) return { ok: false, why: '이미 영입한 포켓몬이에요.' };
  const st = storageOf(meta);
  const trial = st.mons.find(x => x.trialDay !== undefined && x.uid === `${c.mon.uid}-t`);
  // Already in the box (signed on another device whose record this one missed): nothing to pay again.
  if (ownsUid(st, c.mon.uid)) { s.signed.push(c.mon.uid); return { ok: false, why: '이미 영입한 포켓몬이에요.' }; }
  if (boxFull(st)) return { ok: false, why: '박스가 가득 찼어요. 박스에서 목장으로 보내 자리를 만들어 주세요.' }; // (a trial takes no place: signing it needs one)
  const free = freeLeft(meta) > 0;
  if (!free && ticket) {
    if (ticketsOf(meta) <= 0) return { ok: false, why: '스카우트 티켓이 없어요.' };
    if ((meta.tp ?? 0) < ticketExtra(c)) return { ok: false, why: 'TP가 모자라요.' };
    spendTicket(meta);
    if (ticketExtra(c)) payTp(meta, ticketExtra(c), 'scout');
  } else if (!free && !payTp(meta, candPrice(c), 'scout')) return { ok: false, why: 'TP가 모자라요.' };
  if (free) meta.scoutFree = (meta.scoutFree ?? 0) + 1;
  if (trial) { delete trial.trialDay; noteDiary(trial, 'met', trial.rec?.from); }
  else deposit(meta, [structuredClone(c.mon)]);
  s.signed.push(c.mon.uid);
  noteStat(meta, 'scout');
  if (c.mon.shiny) noteStat(meta, 'scoutShiny');
  return { ok: true };
}

/** Sign the trial Pokemon `uid` from the box (as it is now). */
export function signTrial(meta: Meta, uid: string, ticket = false): ScoutResult {
  const s = scoutOf(meta);
  const c = s.list.find(x => `${x.mon.uid}-t` === uid);
  const trial = storageOf(meta).mons.find(x => x.uid === uid && x.trialDay !== undefined);
  if (!trial || !c) return { ok: false, why: '체험 기간이 끝났어요.' };
  return sign(meta, c, ticket);
}
/** How the scout may bring a kind (포켓몬 찾기): an ordinary candidate, a special individual, or never. */
export function scoutKind(id: string): 'pool' | 'special' | null {
  if (BANDS.some((_, i) => poolFor(i).includes(id))) return 'pool';
  return specials().includes(id) ? 'special' : null;
}
