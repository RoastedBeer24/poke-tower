import { describe, it, expect } from 'vitest';
import type { Meta, SaveSlot } from '../src/game/types';
import {
  PROFS, TREES, LEVEL_XP, MAX_LEVEL, profLevel, learnSkill, pointsIn, cantLearn, migrateSkills, skillDef, gainXp, levelIn, SKILLS_VERSION,
} from '../src/game/skills';
import { giveSkillGift, claimGift, isGiftWaiting, unreadCount, mergeInbox, SKILL_GIFT_TP, addInbox, INBOX_CAP } from '../src/game/inbox';
import { mergeSaves } from '../src/game/saveSync';
import { newVein, strikeVein, cracksOf, CRACKS } from '../src/game/mine';
import { newHome as rawHome, plant, harvest, totalMs, ship, shipCap, SHIP_CAP, startBatch, collectBatches, RECIPES, PRICE } from '../src/game/home';
const newHome = () => { const h = rawHome(); h.field.forEach(p => { p.t = 1; }); return h; };

const oldSave = (): Meta => ({
  tp: 100, works: { forge: { ore: {}, xp: 40, goods: [], skills: { bellows: 2 } }, mine: { veins: 5 }, dig: { count: 2 } },
  angler: { xp: 60, skills: { reel: 1 } },
} as unknown as Meta);

describe('직업 기술', () => {
  it('four branches a tree, about twice the ranks of the points, exclusive pairs both ways', () => {
    for (const p of PROFS) {
      expect(TREES[p], p).toHaveLength(4);
      const all = TREES[p].flatMap(b => b.skills), ranks = all.reduce((a, s) => a + s.max, 0);
      expect(ranks, p).toBeGreaterThanOrEqual(30);
      const ex = all.filter(s => s.excl);
      expect(ex.length, p).toBeGreaterThanOrEqual(2);
      for (const s of ex) expect(skillDef(p, s.excl!)?.excl, `${p}.${s.id}`).toBe(s.id);
    }
    expect(skillDef('angler', 'collector')).toBeUndefined();
  });
  it('an exclusive skill shuts its partner out; old and doubled ranks are pruned', () => {
    const m = { tp: 0, works: { forge: { ore: {}, xp: 0, goods: [] } } } as unknown as Meta;
    gainXp(m, 'smith', 1e6);
    expect(learnSkill(m, 'smith', 'artisan')).toBe(true);
    expect(cantLearn(m, 'smith', skillDef('smith', 'tycoon')!)).toMatch(/장인의 혼을 배워서/);
    expect(learnSkill(m, 'smith', 'tycoon')).toBe(false);
    const o = { tp: 0, skills: { v: SKILLS_VERSION, angler: { collector: 1, reel: 9 }, smith: { artisan: 1, tycoon: 1 } } } as unknown as Meta;
    migrateSkills(o, () => {});
    expect(o.skills!.angler).toEqual({ reel: 3 });
    expect(o.skills!.smith).toEqual({ artisan: 1 });
  });
  it('trees are well formed: ids unique, prerequisites in the same tree, more ranks than points', () => {
    for (const p of PROFS) {
      const all = TREES[p].flatMap(b => b.skills);
      expect(new Set(all.map(s => s.id)).size, p).toBe(all.length);
      for (const s of all) for (const r of s.req ?? []) expect(skillDef(p, r), `${p}.${s.id} -> ${r}`).toBeTruthy();
      expect(all.reduce((a, s) => a + s.max, 0), p).toBeGreaterThan(MAX_LEVEL - 1);
      expect(LEVEL_XP[p]).toHaveLength(MAX_LEVEL);
      expect(profLevel(p, 0)).toBe(1);
      expect(profLevel(p, 1e9)).toBe(MAX_LEVEL);
    }
  });
  it('level gates and points', () => {
    const m = { tp: 0, works: { forge: { ore: {}, xp: 0, goods: [] } } } as unknown as Meta;
    expect(pointsIn(m, 'smith')).toBe(0);
    gainXp(m, 'smith', 130); // Lv.10
    expect(levelIn(m, 'smith')).toBe(10);
    expect(pointsIn(m, 'smith')).toBe(9);
    expect(cantLearn(m, 'smith', skillDef('smith', 'bulk')!)).toMatch(/먼저/);
    learnSkill(m, 'smith', 'thrifty');
    expect(learnSkill(m, 'smith', 'bulk')).toBe(true); // Lv.10 skill at Lv.10
    expect(cantLearn(m, 'smith', skillDef('smith', 'bulk')!)).toBe('다 익혔어요.');
  });
  it('the remake clears old trees once, seeds mining experience and leaves one gift to claim', () => {
    const m = oldSave();
    migrateSkills(m, giveSkillGift);
    expect((m.works!.forge as unknown as { skills?: unknown }).skills).toBeUndefined();
    expect((m.angler as unknown as { skills?: unknown }).skills).toBeUndefined();
    expect(m.works!.mine!.xp).toBe(5 * 4 + 2 * 3);
    expect(m.skills?.v).toBe(SKILLS_VERSION);
    expect(m.inbox?.filter(i => i.gift)).toHaveLength(1);
    migrateSkills(m, giveSkillGift);
    expect(m.inbox?.filter(i => i.gift)).toHaveLength(1);
    expect(unreadCount(m)).toBe(1);
    const id = m.inbox![0]!.id;
    expect(claimGift(m, id)).toBe(SKILL_GIFT_TP);
    expect(claimGift(m, id)).toBe(0);
    expect(unreadCount(m)).toBe(0);
    // a new save has nothing to make up for
    const fresh = { tp: 0 } as unknown as Meta;
    migrateSkills(fresh, giveSkillGift);
    expect(fresh.inbox).toBeUndefined();
  });
  it('an unclaimed gift survives the inbox cap and merges keep the claim', () => {
    const m = oldSave();
    migrateSkills(m, giveSkillGift);
    for (let i = 0; i < INBOX_CAP + 5; i++) addInbox(m, 'ach', `a${i}`, undefined, Date.now() + i + 1, `x${i}`);
    expect(m.inbox!.some(isGiftWaiting)).toBe(true);
    expect(m.inbox!.length).toBe(INBOX_CAP);
    const a = structuredClone(m.inbox!), b = structuredClone(m.inbox!);
    a.find(isGiftWaiting)!.got = true;
    expect(mergeInbox(a, b).some(isGiftWaiting)).toBe(false);
  });
  it('a gift claimed on two devices pays once in the merge', () => {
    const base = { slot: 0, version: 5, updatedAt: 1, meta: { ...oldSave() } } as unknown as SaveSlot;
    migrateSkills(base.meta, giveSkillGift);
    const id = base.meta.inbox![0]!.id;
    const side = (t: number) => {
      const s = structuredClone(base);
      s.updatedAt = t;
      s.meta.tp = (s.meta.tp ?? 0) + claimGift(s.meta, id);
      return s;
    };
    const r = mergeSaves(base, side(2), side(3));
    expect(r.slot.meta.tp).toBe(100 + SKILL_GIFT_TP);
  });
  it('mining skills: a wider band, a slower needle, one more crack, a bigger last haul', () => {
    const plain = newVein(['iron'], false, () => 0.5), sk = newVein(['iron'], false, () => 0.5, { aim: 2, calm: 2, tough: 1 });
    expect(sk.zone.w).toBeGreaterThan(plain.zone.w);
    expect(sk.speed).toBeLessThan(plain.speed);
    expect(cracksOf(sk)).toBe(CRACKS + 1);
    const haul = (n: number) => { const v = newVein(['iron'], false, () => 0.5); v.hp = 1; return strikeVein(v, v.zone.c, { haul: n }, () => 0.5).ores.length; };
    expect(haul(2)).toBe(haul(0) + 2);
  });
  it('farming skills: seeds kept, extra crops, quicker and doubled batches, better shipping', () => {
    const h = newHome(); h.seeds = { leek: 2 };
    expect(plant(h, 0, 'leek', 0, { seedsave: 2 }, () => 0)).toBe(true);
    expect(h.seeds.leek).toBe(2); // kept
    h.field[0]!.g = totalMs('leek');
    const n0 = harvest(structuredClone(h), 0, 1, () => 0.99)!.n, n1 = harvest(structuredClone(h), 0, 1, () => 0.01, { bounty: 3 })!.n;
    expect(n1).toBeGreaterThan(n0);
    h.goods = { leek: 10 };
    expect(startBatch(h, 'pickle', 'leek', 0, { quick: 2, double: 1 }, () => 0)).toBe('');
    expect(h.machines![0]!.end).toBeLessThan(RECIPES.pickle.hours * 3600_000);
    expect(collectBatches(h, 1e12).pickle).toBe(2);
    const meta = { tp: 0, home: newHome(), skills: { v: 2, farmer: { manage: 1, ship: 3 } } } as unknown as Meta;
    expect(shipCap(meta)).toBe(SHIP_CAP + 2000);
    meta.home!.goods = { leek: 1 };
    expect(ship(meta, { leek: 1 })[0]).toBe(Math.round(PRICE.leek * 1.18));
  });
});
