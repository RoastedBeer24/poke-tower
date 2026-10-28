import { BALLS } from './balls';
// External box: Pokemon trained in runs are kept here between runs and managed with BP.
import type { Meta, Mon, Storage } from './types';
import { Dex, species, koSpecies, levelMoves, tmMoves, eggMoves, defaultMoves, NATURES, TYPES, evolutions } from './dex';
import { healMon, maxPP, setLevel, evolve, gainExp, evTotal, maxHp, zeroStats, MAX_EV_STAT } from './mon';
import { HELD, MEGA_STONES, Z_CRYSTALS } from './items';

export const STORAGE_BASE = 2;
export const STORAGE_STEP = 1; // slots added per expansion
export const STORAGE_MAX = 30;
export const EXPAND_BP = 250;

/** The 아스달 adventure party is the first six of the list (ui/screens/Wild.tsx `adventureParty`). They walk with you:
 * the box screen shows them apart and they don't take box places. */
export const PARTY_SIZE = 6;
export const partyCount = (st: Pick<Storage, 'mons'>) => Math.min(PARTY_SIZE, st.mons.length);
/** Pokemon in the box proper (not the party): what the capacity counts. */
export const boxCount = (st: Pick<Storage, 'mons'>) => st.mons.length - partyCount(st);
export const boxFull = (st: Storage) => boxCount(st) >= st.capacity;
export function storageOf(meta: Meta): Storage {
  const st = (meta.storage ??= { capacity: STORAGE_BASE, mons: [] });
  st.capacity = Math.min(STORAGE_MAX, Math.max(st.capacity, STORAGE_BASE, boxCount(st)));
  // Boxes saved before moves were checked on deposit: clean them once.
  if ((meta.boxLegal ?? 0) < 1) { for (const m of st.mons) keepLegalMoves(m); meta.boxLegal = 1; }
  // Pokemon kept before effort values were bought with BP keep theirs as already bought.
  if ((meta.boxEv ?? 0) < 1) { for (const m of st.mons) m.evBought ??= evTotal(m.evs); meta.boxEv = 1; }
  return st;
}
/** Every move the species (or anything it evolved from) can learn by level, TM or egg, at any level. */
export function legalMoves(id: string): Set<string> {
  const out = new Set<string>();
  for (let s = species(id); s?.exists; s = s.prevo ? species(s.prevo) : (undefined as unknown as typeof s)) {
    for (const [, m] of levelMoves(s.id)) out.add(m);
    for (const m of tmMoves(s.id)) out.add(m);
    for (const m of eggMoves(s.id)) out.add(m);
    if (!s.prevo) break;
  }
  return out;
}
/** Moves picked up in a climb that the species can't learn (augments, events, move tutors in the tower) stay
 * in the tower: they are dropped when the Pokemon is kept in the box. */
export function keepLegalMoves(m: Mon) {
  const ok = legalMoves(m.species);
  if (!ok.size) return;
  m.moves = m.moves.filter(x => ok.has(x.id));
  if (!m.moves.length) m.moves = defaultMoves(m.species, m.level).map(id => ({ id, pp: maxPP(id) }));
  if (m.learned) m.learned = m.learned.filter(id => ok.has(id));
}
/** Every expansion costs the same. */
export const expandPrice = (_st?: Storage) => EXPAND_BP;
export function expand(meta: Meta): boolean {
  const st = storageOf(meta);
  const price = expandPrice(st);
  if (st.capacity >= STORAGE_MAX || meta.bp < price) return false;
  meta.bp -= price;
  st.capacity += STORAGE_STEP;
  return true;
}

/** Put copies of Pokemon from a run into the box (healed, owner cleared). Returns how many fit. */
export function deposit(meta: Meta, mons: Mon[]): number {
  const st = storageOf(meta);
  let n = 0;
  for (const m of mons) {
    if (boxFull(st) || st.mons.some(x => x.uid === m.uid)) continue;
    const c = structuredClone(m);
    delete c.owner;
    delete c.noEvolve;
    healMon(c);
    keepLegalMoves(c);
    c.learned = [...new Set([...(c.learned ?? []), ...c.moves.map(x => x.id)])];
    c.rec = { ...c.rec, at: c.rec?.at ?? Date.now() };
    // A Pokemon new to the box starts with no effort values (bought with BP, then spread freely). One coming back
    // (from the day-care) keeps what it had.
    if (c.evBought === undefined) { c.evs = zeroStats(); c.evBought = 0; healMon(c); } // when it joined the box (잡은 순서 sorting)
    if (c.shiny && !(meta.shinyDex ?? []).includes(c.species)) meta.shinyDex = [...(meta.shinyDex ?? []), c.species];
    st.mons.push(c);
    n++;
  }
  return n;
}
export function release(meta: Meta, uid: string) {
  const st = storageOf(meta);
  const m = st.mons.find(x => x.uid === uid);
  if (m?.item) giveBack(meta, m.item);
  st.mons = st.mons.filter(x => x.uid !== uid);
}

// ---------------- moves ----------------
export type MoveSource = 'level' | 'tm' | 'egg';
/** Every move this Pokemon can learn at its level, with where it comes from. */
export function learnableMoves(m: Mon): { id: string; source: MoveSource }[] {
  const out = new Map<string, MoveSource>();
  for (const [lv, id] of levelMoves(m.species)) if (lv <= m.level) out.set(id, 'level');
  for (const id of tmMoves(m.species)) if (!out.has(id)) out.set(id, 'tm');
  for (const id of eggMoves(m.species)) if (!out.has(id)) out.set(id, 'egg');
  return [...out]
    .filter(([id]) => Dex.moves.get(id).exists && !Dex.moves.get(id).isNonstandard && !Dex.moves.get(id).isZ && !Dex.moves.get(id).isMax)
    .map(([id, source]) => ({ id, source }));
}
/** Moves from level-up are free; egg moves are bought with BP; TM moves can't be bought (only ones learnt before). */
export const EGG_MOVE_BP = 250;
export function moveBpPrice(_id: string, source: MoveSource): number {
  return source === 'level' ? 0 : source === 'egg' ? EGG_MOVE_BP : Infinity;
}
export const canBuyMove = (source: MoveSource) => source !== 'tm';
export const knows = (m: Mon, id: string) => (m.learned ?? []).includes(id) || m.moves.some(x => x.id === id);
export function buyMove(meta: Meta, m: Mon, id: string, source: MoveSource): boolean {
  const price = moveBpPrice(id, source);
  if (knows(m, id) || !canBuyMove(source) || meta.bp < price || !learnableMoves(m).some(x => x.id === id)) return false;
  meta.bp -= price;
  m.learned = [...(m.learned ?? []), id];
  return true;
}
/** Swap an owned move into a slot (or append if there is room). */
export function setMove(m: Mon, slot: number, id: string) {
  if (!knows(m, id) || m.moves.some(x => x.id === id)) return;
  const mv = { id, pp: maxPP(id) };
  if (slot >= m.moves.length) m.moves.push(mv);
  else m.moves[slot] = mv;
}
export function forgetMove(m: Mon, slot: number) {
  if (m.moves.length > 1) m.moves.splice(slot, 1);
}

// ---------------- items ----------------
/** Fixed prices: Mega Stones 1000 BP, Z-Crystals 750, every other item 100. */
export const MEGA_STONE_BP = 1000, Z_CRYSTAL_BP = 750, ITEM_BP = 100;
export function itemBpPrice(key: string): number {
  return (MEGA_STONES as string[]).includes(key) ? MEGA_STONE_BP : (Z_CRYSTALS as string[]).includes(key) ? Z_CRYSTAL_BP : ITEM_BP;
}
export const BP_ITEMS: string[] = [...HELD, ...MEGA_STONES, ...Z_CRYSTALS.filter(z => Dex.items.get(z).zMoveType)];
export function buyItem(meta: Meta, key: string): boolean {
  const price = itemBpPrice(key);
  if (meta.bp < price) return false;
  meta.bp -= price;
  giveBack(meta, key);
  return true;
}
function giveBack(meta: Meta, key: string) {
  const bag = (meta.itemBag ??= {});
  bag[key] = (bag[key] ?? 0) + 1;
}
/** Give a bag item to a stored Pokemon; its old item goes back to the bag. */
export function equip(meta: Meta, m: Mon, key: string | null) {
  const bag = (meta.itemBag ??= {});
  if (key && !bag[key]) return;
  if (m.item) giveBack(meta, m.item);
  if (key) bag[key]--;
  m.item = key ?? undefined;
}

// ---------------- other changes ----------------
export const NATURE_BP = 10;
export const ABILITY_BP = 100;
export const HIDDEN_ABILITY_BP = 750;
export const TERA_BP = 30;
export function changeNature(meta: Meta, m: Mon, nature: string) {
  if (meta.bp < NATURE_BP || !(NATURES as string[]).includes(nature) || m.nature === nature) return false;
  meta.bp -= NATURE_BP;
  m.nature = nature;
  return true;
}
/** Abilities the species can have; the hidden one costs more. */
export function abilityOptions(m: Mon): { id: string; hidden: boolean; price: number }[] {
  const ab = species(m.species).abilities as unknown as Record<string, string>;
  return Object.entries(ab).map(([slot, name]) => {
    const hidden = slot === 'H';
    return { id: Dex.abilities.get(name).id, hidden, price: hidden ? HIDDEN_ABILITY_BP : ABILITY_BP };
  });
}
export function changeAbility(meta: Meta, m: Mon, id: string) {
  const opt = abilityOptions(m).find(a => a.id === id);
  if (!opt || m.ability === id || meta.bp < opt.price) return false;
  meta.bp -= opt.price;
  m.ability = id;
  return true;
}
export function changeBall(meta: Meta, m: Mon, ball: string) {
  const b = BALLS.find(x => x.id === ball);
  if (!b || meta.bp < b.price || (m.ball ?? 'pokeball') === ball) return false;
  meta.bp -= b.price;
  m.ball = ball;
  return true;
}

export function changeTera(meta: Meta, m: Mon, type: string) {
  if (meta.bp < TERA_BP || !TYPES.includes(type) || m.teraType === type) return false;
  meta.bp -= TERA_BP;
  m.teraType = type;
  return true;
}

// ---------------- experience candies (from Tera Raids) ----------------
export const EXP_CANDIES: Record<string, { name: string; exp: number }> = {
  expcandyxs: { name: '경험사탕XS', exp: 100 }, expcandys: { name: '경험사탕S', exp: 800 }, expcandym: { name: '경험사탕M', exp: 3000 },
  expcandyl: { name: '경험사탕L', exp: 10000 }, expcandyxl: { name: '경험사탕XL', exp: 30000 },
};
/** Feed experience candies from the item bag to a stored Pokemon. Returns levels gained. */
export function useExpCandy(meta: Meta, m: Mon, key: string, count = 1): number {
  const bag = (meta.itemBag ??= {});
  const c = EXP_CANDIES[key];
  if (!c || m.level >= 100) return 0;
  const n = Math.min(count, bag[key] ?? 0);
  if (!n) return 0;
  bag[key] -= n;
  const before = m.level;
  gainExp(m, c.exp * n);
  healMon(m);
  for (const id of levelMoves(m.species).filter(([lv]) => lv <= m.level).map(([, id]) => id)) if (!(m.learned ?? []).includes(id)) m.learned = [...(m.learned ?? []), id];
  return m.level - before;
}

// ---------------- levels and evolution ----------------
/** Rare Candy can no longer be bought with BP: box Pokemon are raised outside (아스달, raids, experience candies). */
export const CANDY_BP = 10;
export const CANDY_FOR_BP = false;
export function buyCandies(meta: Meta, m: Mon, count: number): number {
  if (!CANDY_FOR_BP) return 0;
  const n = Math.max(0, Math.min(count, 100 - m.level, Math.floor(meta.bp / CANDY_BP)));
  if (!n) return 0;
  meta.bp -= n * CANDY_BP;
  setLevel(m, m.level + n);
  healMon(m);
  for (const id of levelMoves(m.species).filter(([lv]) => lv <= m.level).map(([, id]) => id)) if (!(m.learned ?? []).includes(id)) m.learned = [...(m.learned ?? []), id];
  return n;
}
/** Evolutions a stored Pokemon can take now; stone and trade evolutions cost an item's worth of BP. */
export const EVOLVE_ITEM_BP = ITEM_BP;
export function evolveOptions(m: Mon): { to: string; price: number; why: string }[] {
  return evolutions(m.species).flatMap(e => {
    if (e.by === 'item' || e.by === 'trade') return [{ to: e.to, price: EVOLVE_ITEM_BP, why: e.by === 'trade' ? '통신교환' : '진화의 도구' }];
    if (m.level >= (e.level ?? 999)) return [{ to: e.to, price: 0, why: `레벨 ${e.level}` }];
    return [];
  });
}
export function evolveStored(meta: Meta, m: Mon, to: string): boolean {
  const opt = evolveOptions(m).find(o => o.to === to);
  if (!opt || meta.bp < opt.price) return false;
  meta.bp -= opt.price;
  evolve(m, to);
  healMon(m);
  return true;
}

// ---------------- box search, markings and order ----------------
/** Filters for the box view (the text search lives in the screen). Unset fields let everything through. */
export interface BoxFilter { type?: string; marks?: number; shiny?: boolean; minLv?: number; maxLv?: number }
export const boxFilterOn = (f: BoxFilter) => !!(f.type || f.marks || f.shiny || (f.minLv ?? 1) > 1 || (f.maxLv ?? 100) < 100);
export function boxFilterMatch(m: Mon, f: BoxFilter): boolean {
  if (f.type && !species(m.species).types.includes(f.type)) return false;
  if (f.marks && ((m.marks ?? 0) & f.marks) !== f.marks) return false; // every chosen marking
  if (f.shiny && !m.shiny) return false;
  return m.level >= (f.minLv ?? 1) && m.level <= (f.maxLv ?? 100);
}
/** Put a marking (bit 0-3: ●▲■♥) on these Pokemon, or take it off. */
export function markMany(mons: Mon[], uids: string[], bit: number, on: boolean) {
  for (const m of mons) if (uids.includes(m.uid)) m.marks = (on ? (m.marks ?? 0) | (1 << bit) : (m.marks ?? 0) & ~(1 << bit)) || undefined;
}
export type BoxOrder = 'dex' | 'level' | 'caught' | 'name';
/** When each Pokemon joined (`rec.at`, ms); one with no time gets the time of the one before it in the box list
 * (-Infinity before any), so its place among the others is kept. */
export function caughtKeys(mons: Mon[]): Map<string, number> {
  const out = new Map<string, number>();
  let last = -Infinity;
  for (const m of mons) { if (m.rec?.at != null) last = m.rec.at; out.set(m.uid, m.rec?.at ?? last); }
  return out;
}
/** Older Pokemon with no join time get one from their place in the box list (before the first known time, or just
 * after the one before), so sorting by something else never loses the order they came in. Shown nowhere: the
 * detail screen shows the date only with `rec.from`. */
export function stampCaught(mons: Mon[]) {
  const first = mons.find(m => m.rec?.at != null)?.rec?.at ?? Date.now();
  let last = first - 1;
  for (const m of mons) {
    if (m.rec?.at != null) { last = m.rec.at; continue; }
    last += 0.001; // a hair after the one before (never past a real time that follows)
    m.rec = { ...m.rec, at: last };
  }
}
/** The box order rewritten: the Pokemon of one box (or of every box when `box` is null, each box on its own)
 * are sorted among the places they already hold, so other boxes keep theirs. 잡은 순서 uses the time it joined
 * (`rec.at`); one with no time stays right after the one before it in the box. Returns a new array. */
export function sortBox(mons: Mon[], box: number | null, by: BoxOrder): Mon[] {
  stampCaught(mons);
  const caught = caughtKeys(mons);
  const name = (m: Mon) => m.nickname ?? koSpecies(m.species);
  const dex = (m: Mon) => species(m.species).num;
  const cmp = (a: Mon, b: Mon) =>
    by === 'dex' ? dex(a) - dex(b) || b.level - a.level
    : by === 'level' ? b.level - a.level || dex(a) - dex(b)
    : by === 'caught' ? (caught.get(a.uid)! - caught.get(b.uid)! || 0)
    : name(a).localeCompare(name(b), 'ko') || b.level - a.level;
  const out = [...mons];
  const boxIds = box === null ? [...new Set(mons.map(m => m.box ?? 0))] : [box];
  for (const id of boxIds) {
    // The adventure party (the first six) keeps its order: only the box proper is sorted.
    const at = out.flatMap((m, i) => (i >= partyCount({ mons }) && (m.box ?? 0) === id ? [i] : []));
    const sorted = at.map(i => out[i]).sort(cmp); // stable: ties keep their order
    at.forEach((p, k) => { out[p] = sorted[k]; });
  }
  return out;
}

// ---------------- effort values (bought with BP, spread freely) ----------------
/** 2 BP for every 4 effort values; at most 508 (127 × 4) per Pokemon. */
export const EV_BP = 2, EV_STEP = 4, EV_MAX_BUY = 508;
/** Effort values this Pokemon may spread (bought, or what it had before buying existed). */
export const evBudget = (m: Mon) => m.evBought ?? evTotal(m.evs);
export const evPrice = (n: number) => Math.ceil(n / EV_STEP) * EV_BP;
/** Buy `n` more effort values (rounded down to steps of 4, as many as BP and the cap allow). Returns how many. */
export function buyEvs(meta: Meta, m: Mon, n: number): number {
  const room = EV_MAX_BUY - evBudget(m);
  const k = Math.max(0, Math.min(Math.floor(n / EV_STEP), Math.floor(room / EV_STEP), Math.floor(meta.bp / EV_BP))) * EV_STEP;
  if (!k) return 0;
  meta.bp -= evPrice(k);
  m.evBought = evBudget(m) + k;
  return k;
}
/** Set one stat's effort values within what was bought (free to move around). */
export function setBoxEv(m: Mon, stat: keyof Mon['evs'], value: number) {
  const others = evTotal(m.evs) - m.evs[stat];
  const v = Math.max(0, Math.min(MAX_EV_STAT, Math.floor(value / EV_STEP) * EV_STEP, evBudget(m) - others));
  const max0 = maxHp(m);
  m.evs[stat] = v;
  if (stat === 'hp' && m.hp > 0) m.hp = Math.max(1, m.hp + maxHp(m) - max0);
}
