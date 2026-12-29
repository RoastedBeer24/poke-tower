import { NEW_FARM } from './farm/flag';
import { leaveFarm } from './farm/farm';
import { BALLS } from './balls';
// External box: Pokemon trained in runs are kept here between runs and managed with TP.
import { MARKS as WMARKS } from './marks';
import type { Meta, Mon, Storage, StatId } from './types';
import { STAT_IDS } from './types';
import { today, logTp } from './tp';
import { noteDiary } from './diary';
import { noteOwned } from './charm';
import { tick } from './home';
import { leaveBarn } from './barn';
import { leaveMush } from './mushroom';
import { Dex, species, koSpecies, koMove, koAbility, koNature, koType, levelMoves, tmMoves, eggMoves, defaultMoves, NATURES, TYPES, evolutions, evoConditionMet } from './dex';
import { isNight } from './daylight';
import { healMon, maxPP, setLevel, evolve, gainExp, maxHp, zeroStats } from './mon';
import { HELD, MEGA_STONES, Z_CRYSTALS, itemName } from './items';

// Pokemon Champions' box: 30 places to start, more for TP (2,500 TP = +10, up to 960 = 32 boxes of 30, as in Scarlet / Violet; owner's call).
// A full box sends Pokemon to the ranch (목장), with no limit, and brings them back when there is room: nothing is let go.
export const STORAGE_BASE = 30;
export const STORAGE_STEP = 10; // places added per expansion
export const STORAGE_MAX = 960;
export const EXPAND_BP = 2500;
/** `Storage.capacity` counts expansions bought, from 8 (the old 8-place box; old expansions of one place each now give
 *  ten). It stays a plain number so two devices' purchases add up (saveSync 'count'). */
const LEGACY_BASE = 8;
export const capOf = (st: Pick<Storage, 'capacity'>) => Math.min(STORAGE_MAX, STORAGE_BASE + STORAGE_STEP * Math.max(0, (st.capacity ?? LEGACY_BASE) - LEGACY_BASE));

/** An old free party row at the front of the box (the story's adventure party): gone, every Pokemon takes a box place. */
export const PARTY_SIZE = 0;
export const partyCount = (st: Pick<Storage, 'mons'>) => Math.min(PARTY_SIZE, st.mons.length);
/** Pokemon taking a box place: scout trials (borrowed for the day) don't. */
export const boxCount = (st: Pick<Storage, 'mons'>) => st.mons.filter(m => m.trialDay === undefined).length - partyCount(st);
export const boxFull = (st: Storage) => boxCount(st) >= capOf(st);
export function storageOf(meta: Meta): Storage {
  const st = (meta.storage ??= { capacity: LEGACY_BASE, mons: [] });
  // Scout trials (`game/scout.ts`) go back at the end of their day.
  if (st.mons.some(m => m.trialDay !== undefined && m.trialDay !== today())) st.mons = st.mons.filter(m => m.trialDay === undefined || m.trialDay === today());
  if (!(st.capacity >= LEGACY_BASE)) st.capacity = LEGACY_BASE;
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
/** How many expansions are left to buy. */
export const expandLeft = (st: Pick<Storage, 'capacity'>) => Math.ceil((STORAGE_MAX - capOf(st)) / STORAGE_STEP);
export function expand(meta: Meta, n = 1): boolean {
  const st = storageOf(meta), price = expandPrice(st) * n;
  if (!Number.isInteger(n) || n < 1 || n > expandLeft(st) || meta.tp < price) return false;
  meta.tp -= price; logTp(meta, 'box', -price);
  st.capacity += n;
  return true;
}

// ---------------- the ranch (목장) ----------------
/** Send a box Pokemon to the ranch (it keeps everything, held item included). Trials can't go: they leave tonight. */
export function toRanch(meta: Meta, uid: string): boolean {
  const st = storageOf(meta);
  const m = st.mons.find(x => x.uid === uid);
  if (!m || m.trialDay !== undefined) return false;
  // A house Pokemon (마이 하우스) leaves the house too: the farm's growth so far is settled with it still there.
  if (meta.home?.pets.includes(uid)) { tick(meta); meta.home.pets = meta.home.pets.filter(u => u !== uid); }
  if (meta.home?.barnMons?.includes(uid)) { tick(meta); leaveBarn(meta.home, uid); }
  if (meta.home?.mushMons?.includes(uid)) { tick(meta); leaveMush(meta.home, uid); }
  if (meta.farm) { if (NEW_FARM) tick(meta); leaveFarm(meta, uid); }
  st.mons = st.mons.filter(x => x.uid !== uid);
  delete m.box;
  (st.ranch ??= []).push(m);
  return true;
}
/** Bring a Pokemon back from the ranch into the box (into box `box`, if given), when there is room. */
export function fromRanch(meta: Meta, uid: string, box?: number): boolean {
  const st = storageOf(meta);
  const m = st.ranch?.find(x => x.uid === uid);
  if (!m || boxFull(st)) return false;
  st.ranch = st.ranch!.filter(x => x.uid !== uid);
  if (box) m.box = box;
  st.mons.push(m);
  settleBoxes(meta);
  return true;
}
/** Whether a Pokemon with this uid is anywhere (box or ranch). */
export const ownsUid = (st: Storage, uid: string) => st.mons.some(x => x.uid === uid) || !!st.ranch?.some(x => x.uid === uid);

// ---------------- boxes (박스 1, 2, …) ----------------
/** One box holds 30 (the games' 6 x 5 board, whose wallpaper it is); a full one passes newcomers on to the next. */
export const BOX_SIZE = 30, MAX_BOXES = 32;
const BOX_WALLS = ['forest', 'city', 'desert', 'savanna', 'crag', 'volcano', 'snow', 'cave', 'beach', 'seafloor', 'river', 'sky', 'polkadot', 'pokecenter', 'machine', 'plain'];
export const newBox = (i: number) => ({ name: `박스 ${i + 1}`, wall: BOX_WALLS[i % BOX_WALLS.length]! });
export const boxesOf = (meta: Meta) => (meta.storage?.boxes?.length ? meta.storage.boxes : [newBox(0)]);
export const inBoxCount = (st: Storage, box: number) => st.mons.reduce((n, m, i) => n + (i >= partyCount(st) && (m.box ?? 0) === box ? 1 : 0), 0);
/** Every box within BOX_SIZE: the first 30 of a box stay, the rest go to the next box with room (then any, then a new one).
 *  Idempotent and the same on every device; returns whether anything moved. */
export function settleBoxes(meta: Meta): boolean {
  const st = storageOf(meta), n = partyCount(st), list = st.mons.slice(n), have = boxesOf(meta).length;
  for (const m of st.mons) noteOwned(meta, m);   // whatever comes to the box is in the dex
  const count: number[] = Array.from({ length: have }, () => 0), over: Mon[] = [];
  for (const m of list) { const b = m.box ?? 0; if (b < have && count[b]! < BOX_SIZE) count[b]!++; else over.push(m); }
  if (!over.length) return false;
  const boxes = boxesOf(meta).map(b => ({ ...b }));
  for (const m of over) {
    const from = Math.min(m.box ?? 0, boxes.length - 1);
    let to = count.findIndex((c, i) => i >= from && c < BOX_SIZE);
    if (to < 0) to = count.findIndex(c => c < BOX_SIZE);
    if (to < 0) { if (boxes.length >= MAX_BOXES) return true; to = boxes.length; boxes.push(newBox(to)); count.push(0); }
    count[to]!++;
    if (to) m.box = to; else delete m.box;
  }
  if (boxes.length !== have) st.boxes = boxes;
  return true;
}
/** Move Pokemon to a box, as many as fit; returns how many moved. */
export function moveToBox(meta: Meta, uids: string[], to: number): number {
  const st = storageOf(meta);
  let room = BOX_SIZE - inBoxCount(st, to), n = 0;
  for (const m of st.mons) if (uids.includes(m.uid) && (m.box ?? 0) !== to && room > 0) { if (to) m.box = to; else delete m.box; room--; n++; }
  return n;
}

/** Put copies of Pokemon from a run into the box (healed, owner cleared). Returns how many fit. */
export function deposit(meta: Meta, mons: Mon[]): number {
  const st = storageOf(meta);
  let n = 0;
  for (const m of mons) {
    if ((m.trialDay === undefined && boxFull(st)) || ownsUid(st, m.uid)) continue;
    const c = structuredClone(m);
    delete c.owner;
    delete c.noEvolve;
    healMon(c);
    keepLegalMoves(c);
    c.learned = [...new Set([...(c.learned ?? []), ...c.moves.map(x => x.id)])];
    c.rec = { ...c.rec, at: c.rec?.at ?? Date.now() };
    // A Pokemon new to the box starts with no stat points (bought with TP, then spread freely).
    if (c.spBought === undefined) { c.evs = zeroStats(); c.sp = {}; c.spBought = 0; healMon(c); } // when it joined the box (잡은 순서 sorting)
    if (c.trialDay === undefined) noteDiary(c, 'met', c.rec.from);
    if (c.shiny && !(meta.shinyDex ?? []).includes(c.species)) meta.shinyDex = [...(meta.shinyDex ?? []), c.species];
    delete c.box;
    st.mons.push(c);
    n++;
  }
  if (n) settleBoxes(meta);
  return n;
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
/** Moves from level-up are free; any other move it can learn (egg, TM) costs 2,500 TP (Champions-style move change). */
export const EGG_MOVE_BP = 2500;
export function moveBpPrice(_id: string, source: MoveSource): number {
  return source === 'level' ? 0 : EGG_MOVE_BP;
}
export const canBuyMove = (_source: MoveSource) => true;
export const knows = (m: Mon, id: string) => (m.learned ?? []).includes(id) || m.moves.some(x => x.id === id);
export function buyMove(meta: Meta, m: Mon, id: string, source: MoveSource): boolean {
  const price = moveBpPrice(id, source);
  if (knows(m, id) || !canBuyMove(source) || meta.tp < price || !learnableMoves(m).some(x => x.id === id)) return false;
  meta.tp -= price; logTp(meta, 'box', -price);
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
/** Fixed prices: Mega Stones 10,000 TP, Z-Crystals 7,500, every other item 1,000. */
export const MEGA_STONE_BP = 10000, Z_CRYSTAL_BP = 7500, ITEM_BP = 1000;
export function itemBpPrice(key: string): number {
  return (MEGA_STONES as string[]).includes(key) ? MEGA_STONE_BP : (Z_CRYSTALS as string[]).includes(key) ? Z_CRYSTAL_BP : ITEM_BP;
}
export const BP_ITEMS: string[] = [...HELD, ...MEGA_STONES, ...Z_CRYSTALS.filter(z => Dex.items.get(z).zMoveType)];
export function buyItem(meta: Meta, key: string): boolean {
  const price = itemBpPrice(key);
  if (meta.tp < price) return false;
  meta.tp -= price; logTp(meta, 'box', -price);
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
export const NATURE_BP = 2500;
export const ABILITY_BP = 1000;
export const HIDDEN_ABILITY_BP = 7500;
export const TERA_BP = 300;
export function changeNature(meta: Meta, m: Mon, nature: string) {
  if (meta.tp < NATURE_BP || !(NATURES as string[]).includes(nature) || m.nature === nature) return false;
  meta.tp -= NATURE_BP; logTp(meta, 'box', -NATURE_BP);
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
  if (!opt || m.ability === id || meta.tp < opt.price) return false;
  meta.tp -= opt.price; logTp(meta, 'box', -opt.price);
  m.ability = id;
  return true;
}
export function changeBall(meta: Meta, m: Mon, ball: string) {
  const b = BALLS.find(x => x.id === ball);
  if (!b || meta.tp < b.price || (m.ball ?? 'pokeball') === ball) return false;
  meta.tp -= b.price; logTp(meta, 'box', -b.price);
  m.ball = ball;
  return true;
}

export function changeTera(meta: Meta, m: Mon, type: string) {
  if (meta.tp < TERA_BP || !TYPES.includes(type) || m.teraType === type) return false;
  meta.tp -= TERA_BP; logTp(meta, 'box', -TERA_BP);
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
/** Rare Candy can't be bought with TP. */
export const CANDY_BP = 10;
export const CANDY_FOR_BP = false;
export function buyCandies(meta: Meta, m: Mon, count: number): number {
  if (!CANDY_FOR_BP) return 0;
  const n = Math.max(0, Math.min(count, 100 - m.level, Math.floor(meta.tp / CANDY_BP)));
  if (!n) return 0;
  meta.tp -= n * CANDY_BP; logTp(meta, 'box', -(n * CANDY_BP));
  setLevel(m, m.level + n);
  healMon(m);
  for (const id of levelMoves(m.species).filter(([lv]) => lv <= m.level).map(([, id]) => id)) if (!(m.learned ?? []).includes(id)) m.learned = [...(m.learned ?? []), id];
  return n;
}
/** Evolutions a stored Pokemon can take now; stone and trade evolutions cost an item's worth of TP. */
export const EVOLVE_ITEM_BP = ITEM_BP;
export function evolveOptions(m: Mon): { to: string; price: number; why: string }[] {
  return evolutions(m.species).flatMap(e => {
    if (!evoConditionMet(e, m, isNight())) return [];
    if (e.by === 'item' || e.by === 'trade') return [{ to: e.to, price: EVOLVE_ITEM_BP, why: e.by === 'trade' ? '통신교환' : '진화의 도구' }];
    if (m.level >= (e.level ?? 999)) return [{ to: e.to, price: 0, why: `레벨 ${e.level}` }];
    return [];
  });
}
export function evolveStored(meta: Meta, m: Mon, to: string): boolean {
  const opt = evolveOptions(m).find(o => o.to === to);
  if (!opt || meta.tp < opt.price) return false;
  meta.tp -= opt.price; logTp(meta, 'box', -opt.price);
  const from = m.species;
  evolve(m, to);
  noteDiary(m, 'evo', `${from}>${m.species}`);
  healMon(m);
  noteOwned(meta, m);
  return true;
}

// ---------------- box search, markings and order ----------------
/** Filters for the box view (the text search lives in the screen). Unset fields let everything through. */
export interface BoxFilter { type?: string; marks?: number; shiny?: boolean; minLv?: number; maxLv?: number; train?: boolean; trial?: boolean; wmark?: boolean }
export const boxFilterOn = (f: BoxFilter) => !!(f.type || f.marks || f.shiny || f.train || f.trial || f.wmark || (f.minLv ?? 1) > 1 || (f.maxLv ?? 100) < 100);
export function boxFilterMatch(m: Mon, f: BoxFilter): boolean {
  if (f.type && !species(m.species).types.includes(f.type)) return false;
  if (f.marks && ((m.marks ?? 0) & f.marks) !== f.marks) return false; // every chosen marking
  if (f.shiny && !m.shiny) return false;
  if (f.train && (m.trialDay !== undefined || (spBudget(m) >= SP_TOTAL && spUsed(m) >= spBudget(m)))) return false; // stat points left to buy or spread
  if (f.trial && m.trialDay === undefined) return false;
  if (f.wmark && !m.wmark) return false;
  return m.level >= (f.minLv ?? 1) && m.level <= (f.maxLv ?? 100);
}
/** Box search: every word (space-separated) must be found in the Pokemon's nickname, Korean / English species name or
 *  id, types, ability, moves, held item, nature (Korean names and ids), or 이로치 / 즐겨찾기 / its markings. */
export function boxSearchText(m: Mon, marks: string[] = []): string {
  const sp = species(m.species);
  return [m.nickname ?? '', koSpecies(m.species), sp.name, m.species, ...sp.types.flatMap(t => [koType(t), t]), koAbility(m.ability), m.ability,
    ...m.moves.flatMap(x => [koMove(x.id), x.id]), m.item ? itemName(m.item) : '', m.item ?? '', koNature(m.nature), m.nature,
    m.shiny ? '이로치' : '', m.fav ? '즐겨찾기' : '', m.wmark ? `증표|${WMARKS[m.wmark]?.name ?? ''}|${WMARKS[m.wmark]?.title ?? ''}` : '', ...marks.filter((_, i) => (m.marks ?? 0) & (1 << i))].join('|').toLowerCase();
}
export const searchWords = (q: string) => q.trim().toLowerCase().split(/\s+/).filter(Boolean);
export function boxSearchMatch(m: Mon, words: string[], marks: string[] = []): boolean {
  if (!words.length) return true;
  const h = boxSearchText(m, marks);
  return words.every(w => h.includes(w));
}
/** How the box view is ordered (only what is shown; 정렬 `sortBox` rewrites the saved order). */
export type ViewSort = 'box' | 'new' | 'level' | 'bst' | 'dex' | 'type' | 'ribbons' | 'uses';
export const VIEW_SORTS: [ViewSort, string][] = [['box', '박스 순서'], ['new', '최근'], ['level', '레벨'], ['bst', '종족값'], ['dex', '도감'], ['type', '타입'], ['ribbons', '리본'], ['uses', '사용 횟수']];
/** The usual direction of each view sort (true = biggest / newest first). */
export const VIEW_DESC: Record<ViewSort, boolean> = { box: false, new: true, level: true, bst: true, dex: false, type: false, ribbons: true, uses: true };
const typeKey = (m: Mon) => { const t = species(m.species).types; return TYPES.indexOf(t[0]) * 32 + (t[1] ? TYPES.indexOf(t[1]) + 1 : 0); };
/** Box Pokemon `rows` (with their place `i` in the box list) in view order: favourites first, then by `sort` in
 *  the direction `desc`; ties by Pokedex number, then by place (in the same direction). */
export function viewOrder<T extends { m: Mon; i: number }>(rows: T[], sort: ViewSort, desc = VIEW_DESC[sort], caught = caughtKeys(rows.map(r => r.m))): T[] {
  const key = (m: Mon, i: number): number => {
    switch (sort) {
      case 'box': return i;
      case 'new': return caught.get(m.uid) ?? -Infinity;
      case 'level': return m.level;
      case 'bst': return species(m.species).bst;
      case 'dex': return species(m.species).num;
      case 'type': return typeKey(m);
      case 'ribbons': return m.ribbons?.length ?? 0;
      case 'uses': return m.rec?.battles ?? 0;
    }
  };
  const dir = desc ? -1 : 1;
  const ks = new Map(rows.map(r => [r.m.uid, key(r.m, r.i)]));
  return [...rows].sort((a, b) => Number(!!b.m.fav) - Number(!!a.m.fav)
    || dir * (ks.get(a.m.uid)! - ks.get(b.m.uid)! || 0)
    || (sort === 'dex' ? 0 : species(a.m.species).num - species(b.m.species).num)
    || dir * (a.i - b.i));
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

// ---------------- stat points (Champions style: bought with TP, spread freely) ----------------
/** 66 points in all, 32 at most in one stat, 50 TP each. A point is worth one stat point at level 50. */
export const SP_TOTAL = 66, SP_MAX = 32, SP_TP = 50;
/** Effort values that give the same stats: one point = 8 EVs, the first one 4 (32 points = 252). */
export const spToEv = (sp: number) => sp > 0 ? Math.min(252, sp * 8 - 4) : 0;
export const spOf = (m: Mon, stat: StatId) => m.sp?.[stat] ?? 0;
export const spUsed = (m: Mon) => STAT_IDS.reduce((a, k) => a + spOf(m, k), 0);
/** Stat points this Pokemon may spread. */
export const spBudget = (m: Mon) => Math.min(SP_TOTAL, m.spBought ?? spUsed(m)); // capped: two devices' merged buys can't pass 66
export const spPrice = (n: number) => n * SP_TP;
/** Buy `n` more stat points (as many as TP and the cap allow). Returns how many. */
export function buySp(meta: Meta, m: Mon, n: number): number {
  const k = Math.max(0, Math.min(n, SP_TOTAL - spBudget(m), Math.floor(meta.tp / SP_TP)));
  if (!k) return 0;
  meta.tp -= spPrice(k); logTp(meta, 'box', -(spPrice(k)));
  m.spBought = spBudget(m) + k;
  return k;
}
/** One-click spreads (Champions style): stats filled in order, 32 each, the rest into the last one. */
export const SP_PRESETS: { id: string; name: string; order: StatId[] }[] = [
  { id: 'atk', name: '물리 공격형', order: ['atk', 'spe', 'hp'] },
  { id: 'spa', name: '특수 공격형', order: ['spa', 'spe', 'hp'] },
  { id: 'bulk', name: '물리 내구형', order: ['hp', 'def', 'spd'] },
  { id: 'spbulk', name: '특수 내구형', order: ['hp', 'spd', 'def'] },
  { id: 'tank', name: '공격 + 내구', order: ['hp', 'atk', 'def'] },
  { id: 'stank', name: '특공 + 내구', order: ['hp', 'spa', 'spd'] },
];
/** Spread what was bought by a preset (nothing bought = nothing to spread). */
export function applySpPreset(m: Mon, order: StatId[]) {
  for (const k of STAT_IDS) setSp(m, k, 0);
  for (const k of order) setSp(m, k, SP_MAX);
}
/** Set one stat's points within what was bought (free to move around). */
export function setSp(m: Mon, stat: StatId, value: number) {
  const others = spUsed(m) - spOf(m, stat);
  const v = Math.max(0, Math.min(SP_MAX, Math.floor(value), spBudget(m) - others));
  const max0 = maxHp(m);
  m.sp = { ...m.sp, [stat]: v };
  m.evs[stat] = spToEv(v);
  if (stat === 'hp' && m.hp > 0) m.hp = Math.max(1, m.hp + maxHp(m) - max0);
}

// --- 육성 비교 (개선안 6): Speed benchmarks at Lv.50 (PvP / facilities' default level) ---
/** A Speed stat at a level: base `b`, 32 stat points (252 EVs) or none, the nature's boost or not. IVs are always 31. */
export const speedAt = (b: number, level = 50, full = true, plus = true) => {
  const v = Math.floor(((2 * b + 31 + (full ? 63 : 0)) * level) / 100) + 5;
  return plus ? Math.floor(v * 1.1) : v;
};
export const SPEED_BASES = [30, 40, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 102, 105, 108, 110, 115, 120, 125, 130, 135, 140, 150];
/** The fastest benchmark `spe` beats (strictly faster) and the first it doesn't, for 최속 (boosting nature, 32 points) and
 *  준속 (neutral, 32 points) Pokemon of each base Speed. */
export function speedMarks(spe: number, level = 50) {
  const one = (plus: boolean) => {
    const beat = SPEED_BASES.filter(b => spe > speedAt(b, level, true, plus)).pop();
    const lose = SPEED_BASES.find(b => spe <= speedAt(b, level, true, plus));
    return { beat, lose, beatAt: beat !== undefined ? speedAt(beat, level, true, plus) : undefined, loseAt: lose !== undefined ? speedAt(lose, level, true, plus) : undefined };
  };
  return { fast: one(true), even: one(false) };
}
