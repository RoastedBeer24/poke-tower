// 시공의 미궁 5단계 (성장): 18 types of 주얼, 희귀 주얼, 24 heroes with their starting moves, the held items.
import { describe, expect, it } from 'vitest';
import { koItem, koMove } from '../src/game/dex';
import { BOONS, boonIds, FUSIONS, GEM, GEM_TYPES, HEROES, ITEMS, lineOf, lineOk, PER_TYPE, RARES, resIn } from '../src/game/games/maze/boons';
import { CAREFUL, playRun } from '../src/game/games/maze/bot';
import { newHero, World } from '../src/game/games/maze/engine';
import { DEFS } from '../src/game/games/maze/foes';
import { mmove } from '../src/game/games/maze/moves';
import { ROOM_IDS } from '../src/game/games/maze/rooms';
import { buildOf, choose, cleanRun, clearRoom, movePool, newRun, offersFor, take } from '../src/game/games/maze/run';
import { itemSrcs } from '../src/ui/assets';
import { HOWTO } from '../src/game/games/howto';

describe('시공의 미궁: 성장', () => {
  it('every one of the eighteen types has six 주얼 with numbers that grow, and a 공명 at three', () => {
    expect(GEM_TYPES.length).toBe(18); expect(Object.keys(BOONS).length).toBe(18 * PER_TYPE);
    const names = new Set<string>();
    for (const t of GEM_TYPES) { expect(GEM[t].res.length).toBeGreaterThan(8); for (const id of boonIds(t)) { const b = BOONS[id]!; expect(b, id).toBeTruthy(); expect(b.type).toBe(t); expect(b.n.length).toBe(3); expect(b.n[0]! < b.n[1]! && b.n[1]! < b.n[2]!, id).toBe(true); expect(names.has(b.ko), b.ko).toBe(false); names.add(b.ko); for (const n of b.n) expect(b.desc(n)).not.toMatch(/undefined|NaN/); } }
    expect(resIn({ fairy1: 1, fairy5: 2 }, 'fairy')).toBe(false); expect(resIn({ fairy1: 1, fairy5: 2, fairy6: 1 }, 'fairy')).toBe(true);
    const pairs = new Set<string>(); for (const [id, f] of Object.entries(FUSIONS)) { const k = [f.a, f.b].sort().join('+'); expect(pairs.has(k), id).toBe(false); pairs.add(k); expect(f.a).not.toBe(f.b); }
    for (const t of GEM_TYPES) expect(Object.values(FUSIONS).some(f => f.a === t || f.b === t), t).toBe(true);
  });
  it('twenty-four heroes, each with two or three sets of starting moves it can really learn', () => {
    expect(HEROES.length).toBe(24); expect(new Set(HEROES.map(h => h.id)).size).toBe(24);
    for (const h of HEROES) {
      expect(h.sets.length, h.id).toBeGreaterThanOrEqual(2); expect(h.sets.length).toBeLessThanOrEqual(3); expect(h.first).toEqual(h.sets[0]!.m); expect(new Set(h.sets.map(s => s.ko)).size).toBe(h.sets.length); expect(new Set(h.sets.map(s => s.m.join())).size).toBe(h.sets.length);
      const pool = h.st.flatMap(movePool);
      h.sets.forEach((s, n) => { expect(s.m.length).toBe(3); expect(new Set(s.m).size).toBe(3); s.m.forEach((m, k) => { expect(pool.includes(m), `${h.id} ${m}`).toBe(true); expect(mmove(m), m).toBeTruthy(); if (!k) expect(mmove(m)!.quick, `${h.id} ${m}`).toBe(true); expect(/[가-힣]/.test(koMove(m))).toBe(true); }); expect(s.m.some(m => mmove(m)!.dmg > 0 && m !== s.m[0]), `${h.id} set ${n} has a move that hurts`).toBe(true);
        const r = newRun(5, [n ? `${h.id}:${n}` : h.id], 0); expect(r.ps[0]!.line).toBe(h.id); expect(r.ps[0]!.moves).toEqual([...s.m, null]); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); });
    }
    expect(lineOk('riolu')).toBe(true); expect(lineOk('riolu:2')).toBe(true); expect(lineOk('riolu:0')).toBe(false); expect(lineOk('riolu:9')).toBe(false); expect(lineOk('riolu:1.5')).toBe(false); expect(lineOk('nobody')).toBe(false); expect(lineOk(3)).toBe(false); expect(lineOf('aron:1')).toEqual(['aron', 1]);
    const open = { best: 99, clears: 99, kills: 1e6, finals: 99, heroes: 99 }, none = { best: 0, clears: 0, kills: 0, finals: 0, heroes: 0 }; for (const h of HEROES) if (h.open) { expect(h.open.need(open), h.id).toBe(true); expect(h.open.need(none), h.id).toBe(false); }
    expect(HEROES.filter(h => !h.open).length).toBe(4);
  });
  it('forty-one held items, none of them used up, all with a name and a picture', () => {
    expect(Object.keys(ITEMS).length).toBe(41);
    for (const [id, it] of Object.entries(ITEMS)) { expect(/[가-힣]/.test(koItem(id)), id).toBe(true); expect(itemSrcs(id).length, id).toBeGreaterThan(0); expect(it.price).toBeGreaterThan(0); if (id !== 'maxrevive') expect(it.ko, id).not.toMatch(/한 번만|쓰면 사라/); }
  });
  it('희귀 주얼: twelve, one a run, offered behind a 우두머리, and a hero fights with each', () => {
    expect(Object.keys(RARES).length).toBe(12); for (const [id, x] of Object.entries(RARES)) { expect(itemSrcs(x.icon).length, id).toBeGreaterThan(0); expect(/[가-힣]/.test(koItem(x.icon)), x.icon).toBe(true); expect(x.desc.length).toBeGreaterThan(10); }
    const r = newRun(11, ['pikachu'], 0); r.gate = { kind: 'boss', prize: 'gem', t: r.pool[0]! }; const l = offersFor(r, 0); expect(l.filter(o => o.k === 'rare').length).toBe(1); expect(l.length).toBe(4);
    r.cleared = true; r.ps[0]!.offers = l; r.ps[0]!.ready = false; expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); choose(r, 0, l.findIndex(o => o.k === 'rare')); expect(r.ps[0]!.rare).toBeTruthy(); expect(buildOf(r, 0).rare).toBe(r.ps[0]!.rare);
    expect(offersFor(r, 0).some(o => o.k === 'rare')).toBe(false); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); const bad = JSON.parse(JSON.stringify(r)); bad.ps[0].rare = 'nothing'; expect(cleanRun(bad)).toBeNull();
    const a = newRun(3, ['aron'], 0), b = newRun(3, ['aron'], 0); take(a, 0, { k: 'rare', id: 'glass' }); expect(a.ps[0]!.max).toBe(60); expect(a.ps[0]!.hp).toBe(60); take(b, 0, { k: 'rare', id: 'giant' }); expect(b.ps[0]!.max).toBe(160); take(b, 0, { k: 'rare', id: 'glass' }); expect(b.ps[0]!.rare).toBe('giant');
    for (const rare of Object.keys(RARES)) {
      const g = new World(ROOM_IDS('wood', 'boss')[0]!, [newHero(0, { sp: 'pikachu', stage: 0, moves: ['thundershock', 'thunderbolt', 'quickattack', 'agility'], ups: [0, 0, 0, 0], gems: Object.fromEntries(Object.keys(BOONS).map(q => [q, 3])), fus: Object.keys(FUSIONS), items: Object.keys(ITEMS), ability: 'static', pow: 1, rare, gold: 400 }, 300, 300)], { seed: 4, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const h = g.heroes[0]!;
      for (let i = 0; i < 4; i++) g.spawn('torkoal', '', 480 + 40 + i * 14, 400 + i * 10, 0); for (const f of g.foes) f.hp = f.max = 4000;
      for (let t = 0; t < 900; t++) g.step([{ mx: t % 200 < 20 ? 1 : 0, my: 0, aim: 0.1, ad: 60, cast: t % 3 === 0 ? (Math.floor(t / 3) % 4) : null, roll: t % 150 === 100 }]);
      expect(Number.isFinite(h.x + h.y + h.hp + h.armor + h.veil + h.dealt), rare).toBe(true); expect(h.dealt, rare).toBeGreaterThan(200); for (const f of g.foes) expect(Number.isFinite(f.hp + f.x + f.y), rare).toBe(true);
    }
  }, 60000);
  it('a run with the new heroes plays to its end without an error', () => { for (const [n, l] of ['scyther:1', 'flabebe', 'goomy:2', 'chimchar:1'].entries()) { const r = playRun(700 + n, [l], 0, CAREFUL); expect(r.time).toBeGreaterThan(30); } }, 240000);
  it('the HOWTO says the same numbers', () => { const t = JSON.stringify(HOWTO.maze); expect(t).toContain('열여덟'); expect(t).toContain('희귀 주얼'); expect(t).toContain('시작 기술'); void clearRoom; });
});
