// 추천 파티 · 성장 상담: local parties keep the team rules; a model's plan is cleaned, priced and applied by the box rules.
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { createMon } from '../src/game/mon';
import { storageOf } from '../src/game/storage';
import { recommendAll } from '../src/game/recommend';
import { teamProblem } from '../src/game/facility/rules';
import { cleanPlan, planCost, applyPlan, monBrief } from '../src/game/coach';

const fresh = (): Meta => ({ tp: 100_000, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);
const box = (meta: Meta, ids: string[]) => { const st = storageOf(meta); st.mons = ids.map(id => createMon(id, { level: 50 })); return st.mons; };

describe('추천 파티', () => {
  it('parties keep the rules', () => {
    const meta = fresh();
    const mons = box(meta, ['garchomp', 'dragonite', 'tyranitar', 'pikachu', 'gyarados', 'ferrothorn', 'clefable', 'rotomwash', 'scizor', 'azumarill']);
    for (const size of [3, 6]) {
      const recs = recommendAll(mons, size);
      expect(recs.length).toBeGreaterThan(0);
      for (const r of recs) expect(teamProblem(r.uids.map(u => mons.find(m => m.uid === u)!), size, 'one')).toBeNull();
    }
  });
});

describe('성장 상담', () => {
  it('drops what the Pokemon cannot have, prices and applies the rest', () => {
    const meta = fresh();
    const [m] = box(meta, ['garchomp']);
    const { plan, dropped } = cleanPlan(m, { moves: ['thunderbolt', 'earthquake', 'outrage', 'swordsdance', 'surf'], ability: 'roughskin', nature: 'jolly', item: 'choicescarf', sp: { hp: 40, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, tera: 'steel' });
    expect(plan.moves).not.toContain('thunderbolt');
    expect(dropped.some(d => d.includes('기술'))).toBe(true);
    expect((plan.sp.hp ?? 0) + (plan.sp.atk ?? 0) + (plan.sp.spe ?? 0)).toBeLessThanOrEqual(66);
    expect(plan.tera).toBe('Steel');
    const cost = planCost(meta, m, plan);
    expect(cost.tp).toBeGreaterThan(0);
    const before = meta.tp;
    expect(applyPlan(meta, m.uid, plan)).toBe(true);
    const after = storageOf(meta).mons[0];
    expect(before - meta.tp).toBe(cost.tp);
    expect(after.nature).toBe('jolly');
    expect(after.item).toBe('choicescarf');
    expect(after.moves.map(x => x.id).sort()).toEqual([...plan.moves].sort());
    expect(planCost(meta, after, plan).lines.length).toBe(0);
  });
  it('brief names custom moves', () => {
    const [m] = box(fresh(), ['ledian']);
    expect(monBrief(m)).toContain('[고유]');
  });
});
