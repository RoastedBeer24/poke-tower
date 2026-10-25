// External box: Pokemon trained in runs are kept here between runs and managed with BP.
import type { Meta, Mon, Storage } from './types';
import { Dex, species, levelMoves, tmMoves, eggMoves, NATURES, TYPES } from './dex';
import { healMon, maxPP } from './mon';
import { HELD, MEGA_STONES, Z_CRYSTALS } from './items';

export const STORAGE_BASE = 16;
export const STORAGE_STEP = 4; // slots added per expansion
export const STORAGE_MAX = 64;

export function storageOf(meta: Meta): Storage {
  return (meta.storage ??= { capacity: STORAGE_BASE, mons: [] });
}
/** BP for the next expansion: 50, 100, 150, ... */
export const expandPrice = (st: Storage) => 50 * ((st.capacity - STORAGE_BASE) / STORAGE_STEP + 1);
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
    if (st.mons.length >= st.capacity || st.mons.some(x => x.uid === m.uid)) continue;
    const c = structuredClone(m);
    delete c.owner;
    healMon(c);
    c.learned = [...new Set([...(c.learned ?? []), ...c.moves.map(x => x.id)])];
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
/** BP to unlock a move for one Pokemon. Level-up moves are cheap, egg moves cost more. */
export function moveBpPrice(id: string, source: MoveSource): number {
  const mv = Dex.moves.get(id);
  const power = mv.category === 'Status' ? 60 : Math.max(40, mv.basePower);
  const base = Math.round(power / 10) * 2; // 8..30
  return source === 'level' ? Math.max(5, Math.round(base / 2)) : source === 'egg' ? base + 15 : base;
}
export const knows = (m: Mon, id: string) => (m.learned ?? []).includes(id) || m.moves.some(x => x.id === id);
export function buyMove(meta: Meta, m: Mon, id: string, source: MoveSource): boolean {
  const price = moveBpPrice(id, source);
  if (knows(m, id) || meta.bp < price) return false;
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
export function itemBpPrice(key: string): number {
  if ((MEGA_STONES as string[]).includes(key) || (Z_CRYSTALS as string[]).includes(key)) return 60;
  if (['choiceband', 'choicespecs', 'choicescarf', 'lifeorb', 'leftovers', 'assaultvest', 'focussash', 'weaknesspolicy', 'boosterenergy', 'heavydutyboots'].includes(key)) return 50;
  return 25;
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
export const NATURE_BP = 20;
export const ABILITY_BP = 30;
export const HIDDEN_ABILITY_BP = 60;
export const TERA_BP = 20;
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
export function changeTera(meta: Meta, m: Mon, type: string) {
  if (meta.bp < TERA_BP || !TYPES.includes(type) || m.teraType === type) return false;
  meta.bp -= TERA_BP;
  m.teraType = type;
  return true;
}
