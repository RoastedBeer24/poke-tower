// 고유 요소 도감 (game/uniqueDex.ts): every own move / ability / Mega / region form is in the book, every entry reads as
// Korean, battle events become seen marks, and the marks merge across devices.
import { describe, it, expect } from 'vitest';
import { Dex } from '../src/game/dex';
import { FAN_MEGAS, REGION_FORMS, STAT_BUFFS, ABILITY_SLOTS, CUSTOM_DROP_MOVES, CUSTOM_ABILITY_DESC_OVERRIDE } from '../src/game/battle/custom';
import { NEW_MEGAS, CHAMPIONS_MOVE_DIFF } from '../src/game/battle/champions';
import { LUCK_MOVE_DESC, LUCK_ABILITY_DESC, LUCK_ITEM_DESC } from '../src/game/dex';
import { uniqueDex, uniqueKeys, eventKeys, ownedKeys, isSeen, type UEntry } from '../src/game/uniqueDex';
import { mergeSaves } from '../src/game/saveSync';
import type { Meta, SaveSlot } from '../src/game/types';

const book = uniqueDex();
const ids = (tab: keyof typeof book) => new Set(book[tab].map(e => e.id));
const HANGUL = /[가-힣]/;
/** Raw English: a run of three Latin letters (credits like "Articuno" live in `note`, which is not checked). */
const RAW = /[A-Za-z]{3,}/;

/** Every player-facing text of an entry (the fields the screen shows), credits / notes aside. */
function texts(e: UEntry): string[] {
  const out = [e.name, e.origin];
  if (e.tab === 'move') out.push(e.desc, ...e.learners.map(l => l.how));
  if (e.tab === 'ability') out.push(e.desc);
  if (e.tab === 'mega') out.push(e.desc);
  if (e.tab === 'region') out.push(e.evo, e.lore ?? '');
  if (e.tab === 'changed') out.push(e.kind, e.desc ?? '', ...e.rows.flatMap(r => [r.label, r.before, r.after]));
  if (e.tab === 'luck') out.push(e.kind, e.before, e.after);
  return out;
}

describe('고유 요소 도감', () => {
  it('has every own move, ability, Mega and region form', () => {
    for (const m of Dex.moves.all().filter(x => x.num >= 10000)) expect(ids('move'), m.id).toContain(m.id);
    for (const a of Dex.abilities.all().filter(x => x.num >= 10000)) expect(ids('ability'), a.id).toContain(a.id);
    expect(ids('ability')).toContain('auraguard');
    expect(ids('ability')).toContain('specialorder');
    for (const id of [...Object.keys(FAN_MEGAS), ...NEW_MEGAS]) expect(ids('mega'), id).toContain(id);
    for (const id of Object.keys(REGION_FORMS)) expect(ids('region'), id).toContain(id);
    for (const sp of Object.keys(STAT_BUFFS)) expect(ids('changed')).toContain(`stat:${sp}`);
    for (const sp of Object.keys(ABILITY_SLOTS)) expect(ids('changed')).toContain(`slot:${sp}`);
    for (const sp of Object.keys(CUSTOM_DROP_MOVES)) expect(ids('changed')).toContain(`drop:${sp}`);
    for (const id of Object.keys(CHAMPIONS_MOVE_DIFF)) if (Dex.moves.get(id).num < 10000) expect(ids('changed')).toContain(`move:${id}`);
    for (const id of Object.keys(CUSTOM_ABILITY_DESC_OVERRIDE)) expect(ids('changed')).toContain(`ability:${id}`);
    expect(ids('changed')).toContain('move:hiddenpower');
    expect(book.luck.length).toBe(Object.keys(LUCK_MOVE_DESC).length + Object.keys(LUCK_ABILITY_DESC).length + Object.keys(LUCK_ITEM_DESC).length);
  });

  it('every entry has a Korean name and description, no raw English', () => {
    for (const list of Object.values(book)) for (const e of list as UEntry[]) {
      expect(e.name, e.id).toMatch(HANGUL);
      for (const t of texts(e)) expect(t, `${e.tab}:${e.id}: ${t}`).not.toMatch(RAW);
      const desc = e.tab === 'changed' ? e.name + e.rows.map(r => r.label + r.after + r.before).join('') : e.tab === 'luck' ? e.after : e.tab === 'region' ? e.evo : (e as { desc: string }).desc;
      expect(desc, `${e.tab}:${e.id} has a description`).toMatch(HANGUL);
      expect(e.keys.length, e.id).toBeGreaterThan(0);
    }
    for (const e of book.mega) {
      expect(e.stone, e.id).toBeTruthy();
      expect(Dex.items.get(e.stone).exists, e.stone).toBe(true);
    }
    for (const e of book.region) {
      expect(e.signature.length, e.id).toBeGreaterThan(0);
      expect(e.lore, e.id).toBeTruthy();
    }
  });

  it('own moves list who learns them', () => {
    const missing = book.move.filter(e => e.tab === 'move' && !e.learners.length && !e.note).map(e => e.id);
    expect(missing).toEqual([]);
    const meteor = book.move.find(e => e.id === 'meteorbarrage');
    expect(meteor?.tab === 'move' && meteor.learners[0]).toEqual({ how: '레벨 45에 배운다', mons: ['ledian'] });
    const queens = book.move.find(e => e.id === 'queensheels');
    expect(queens?.tab === 'move' && queens.learners.some(l => l.how === '진화할 때 배운다' && l.mons.includes('tsareenapomona'))).toBe(true);
  });

  it('battle events and the box become seen marks', () => {
    const keys = eventKeys([
      { t: 'move', move: 'meteorbarrage' }, { t: 'move', move: 'tackle' }, { t: 'ability', ability: 'sandspirit' },
      { t: 'switch', species: 'Musharna-Pomona' }, { t: 'status', status: 'par' }, { t: 'ability', ability: 'forecast' },
    ], true).filter(k => uniqueKeys().has(k));
    expect(keys).toEqual(expect.arrayContaining(['m:meteorbarrage', 'a:sandspirit', 's:musharnapomona', 'x:status', 'la:forecast']));
    expect(keys).not.toContain('m:tackle');
    const seen = new Set(keys);
    expect(isSeen(book.move.find(e => e.id === 'meteorbarrage')!, seen)).toBe(true);
    expect(isSeen(book.region.find(e => e.id === 'musharnapomona')!, seen)).toBe(true);
    expect(isSeen(book.mega.find(e => e.id === 'flygonmega')!, seen)).toBe(false);
    const owned = ownedKeys({ storage: { capacity: 30, mons: [{ species: 'ledian', ability: 'meteorfist', moves: [{ id: 'meteorbarrage', pp: 5 }] }] } } as unknown as Meta);
    expect(owned.has('a:meteorfist') && owned.has('s:ledian') && owned.has('m:meteorbarrage')).toBe(true);
  });

  it('seen marks from two devices add up', () => {
    const save = (seen: string[], at: number): SaveSlot => ({ slot: 0, character: { name: '레드', avatar: 'hero_m' }, updatedAt: at, version: 5,
      meta: { seen: [], caught: [], starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, uniqueSeen: seen } } as SaveSlot);
    const r = mergeSaves(save(['m:lovewave'], 1), save(['m:lovewave', 'a:weaving'], 2), save(['m:lovewave', 's:flygonmega'], 3));
    expect(r.clean).toBe(true);
    expect(new Set(r.slot.meta.uniqueSeen)).toEqual(new Set(['m:lovewave', 'a:weaving', 's:flygonmega']));
  });
});
