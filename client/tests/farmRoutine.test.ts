// 농장 포켓몬의 생활 (game/farmLife.ts): the day's routine, likes, bonds, wishes, play furniture
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import type { Meta, Mon } from '../src/game/types';
import { DAY, DECOR, FARM, buyDecor, dayOf, decorTiles, farmTeam, homeOf, newHome, petTalk, placeDecor, takeDecor, tick, rainyAt } from '../src/game/home';
import { BUDDY_AT, FRIENDS_AT, KEEP, KEEP_AT, TOYS, addBond, areRivals, askText, asksNow, bestOf, bondKey, bondOf, bowlCrops, checkAsks, comfortOf, fillBowl, grantedText, likesOf, liked, makeAsks, pairsOf, phaseAt, startBond, stateOf, toysOn, trimBonds } from '../src/game/farmLife';
import { logText, logsOf } from '../src/game/farmLog';
import { ALL_SPECIES, species } from '../src/game/dex';
import { Rng } from '../src/game/rng';

let uid = 0;
const mon = (sp: string, over: Partial<Mon> = {}): Mon => ({ uid: `q${uid++}`, species: sp, ability: 'x', nature: 'hardy', friendship: 70, level: 50, ...over } as unknown as Mon);
const farm = (pets: Mon[], box: Mon[] = []): Meta => ({ tp: 99999, home: { ...newHome(), pets: pets.map(m => m.uid) }, storage: { mons: [...pets, ...box] } } as unknown as Meta);
const at = (h: number) => new Date(2031, 5, 3, h).getTime();
const NAMES = (g: string) => g;

describe('하루 일과', () => {
  it('the day runs breakfast, work, nap, work, evening, sleep', () => {
    expect([4, 6, 9, 13, 15, 18, 22].map(h => phaseAt(at(h)))).toEqual(['sleep', 'meal', 'work', 'nap', 'work', 'gather', 'sleep']);
  });
  it('night ones work at night and doze by day; the sleepless never sleep', () => {
    const g = mon('gastly'), c = mon('charmander'), i = mon('delibird', { ability: 'insomnia' });
    expect([10, 18, 23].map(h => stateOf(g, at(h), null))).toEqual(['nap', 'gather', 'work']);
    expect([10, 23].map(h => stateOf(c, at(h), null))).toEqual(['work', 'sleep']);
    expect([10, 13, 23].map(h => stateOf(i, at(h), null))).toEqual(['work', 'work', 'work']);
    const naps = Array.from({ length: 40 }, () => stateOf(mon('charmander'), at(13), null)).filter(s => s === 'nap').length;
    expect(naps).toBeGreaterThan(8); expect(naps).toBeLessThan(32);
  });
  it('rain sends them under the eaves, Water ones play; snow delights Ice ones', () => {
    expect(stateOf(mon('charmander'), at(10), 'rain')).toBe('shelter');
    expect(stateOf(mon('squirtle'), at(10), 'rain')).toBe('play');
    expect(stateOf(mon('swinub'), at(10), 'snow')).toBe('play');
    expect(stateOf(mon('charmander'), at(10), 'snow')).toBe('work');
    expect(stateOf(mon('charmander'), at(23), 'rain')).toBe('sleep');
  });
  it('먹이통: a crop each, once a day, everybody works 10% more', () => {
    const m = farm([mon('squirtle'), mon('charmander')]), h = homeOf(m), t = at(9);
    h.goods.leek = 5;
    expect(fillBowl(m, 'leek', t)).toMatch(/먹이통/);
    h.placed.push({ id: 'decor_g_bowl', map: FARM, x: 20, y: 20 });
    expect(bowlCrops(h)).toEqual(['leek']);
    expect(fillBowl(m, 'leek', t)).toBe('');
    expect(h.goods.leek).toBe(3);
    expect(fillBowl(m, 'leek', t)).toMatch(/이미/);
    expect(farmTeam(m, t).n.Water).toBeCloseTo(1.1);
    expect(farmTeam(m, t + DAY).n.Water).toBe(1);
    expect(logText(logsOf(h)[0]!, () => '대파')).toBe('모두 모여 먹이통의 대파로 배를 채웠다. 오늘은 힘이 넘친다!');
  });
});

describe('좋아하는 자리', () => {
  it('every Pokemon has three likes, all of real pieces, at least one of each for sale', () => {
    for (const sp of ALL_SPECIES) for (const nature of ['hardy', 'adamant', 'bold', 'modest', 'calm', 'jolly']) {
      const l = likesOf({ uid: sp, species: sp, nature });
      expect(l).toHaveLength(3);
      for (const x of l) { expect(x.ids.length).toBeGreaterThan(0); for (const id of x.ids) expect(DECOR[id], id).toBeTruthy(); expect(x.ids.some(id => !DECOR[id]!.forged && !DECOR[id]!.gift && !DECOR[id]!.corner), x.want).toBe(true); }
    }
  });
  it('편안함 counts what stands on the farm and brings gifts', () => {
    const p = mon('miltank', { nature: 'jolly' }), m = farm([p]), h = homeOf(m);
    expect(comfortOf(h, p)).toBe(0);
    h.placed.push({ id: 'decor_g_ball', map: 'asdal/home_in', x: 1, y: 1 });
    expect(comfortOf(h, p)).toBe(0);
    h.placed.push({ id: 'decor_g_ball', map: FARM, x: 1, y: 1 }, { id: 'decor_g_tent_red', map: FARM, x: 9, y: 9 });
    expect(comfortOf(h, p)).toBe(3);
    expect(petTalk(m, p.uid, () => 0.4).n).toBe(2);
  });
});

describe('사이', () => {
  it('families start close, rivals growl and make up, others grow from strangers to 단짝', () => {
    const a = mon('charmander'), b = mon('charizard'), z = mon('zangoose'), s = mon('seviper'), q = mon('pidgey');
    expect(startBond('charmander', 'charizard')).toBeGreaterThanOrEqual(FRIENDS_AT);
    expect(areRivals('seviper', 'zangoose')).toBe(true);
    const m = farm([a, b, z, s, q]), h = homeOf(m);
    let t = at(9);
    for (let d = 0; d < 20; d++) { tick(m, t); t += DAY; }
    const l = logsOf(h).map(e => logText(e, NAMES));
    expect(bondOf(h, a, b)).toBeGreaterThanOrEqual(BUDDY_AT);
    expect(bondOf(h, z, s)).toBeGreaterThanOrEqual(FRIENDS_AT);
    expect(bondOf(h, a, q)).toBeGreaterThanOrEqual(BUDDY_AT);
    expect(bestOf(h, a, [a, b, q])!.with.uid).toBe(b.uid);
    expect(l.some(x => /단짝이 되었다/.test(x))).toBe(true);
    expect(farmTeam(m, t).n.Fire).toBeCloseTo(2.2);
    const h2 = newHome();
    addBond(h2, z, s, 5, 1); expect(h2.log).toBeUndefined();
    addBond(h2, z, s, 1, 2); expect(logText(h2.log![0]!, NAMES)).toBe('으르렁거리던 쟝고와 세비퍼가 화해했다!');
    trimBonds(h, u => u !== q.uid);
    expect(Object.keys(h.bonds!).some(k => k.includes(q.uid))).toBe(false);
    expect(h.bonds![bondKey(a.uid, b.uid)]).toBeTruthy();
  });
});

describe('놀이 가구', () => {
  it('pictures exist, every Pokemon can play on something', () => {
    for (const d of Object.values(DECOR)) if (d.cat === 'play') expect(existsSync(`public/town/chars/${d.id}.png`), d.id).toBe(true);
    for (const sp of ALL_SPECIES) expect(Object.values(TOYS).some(t => t.fits(sp)), sp).toBe(true);
    expect(TOYS.decor_g_slide!.fits('snorlax')).toBe(false);
  });
  it('playing alone reads as alone', () => {
    const m = farm([mon('zangoose')]), h = homeOf(m);
    h.placed.push({ id: 'decor_g_ball', map: FARM, x: 12, y: 12 });
    tick(m, at(9));
    expect(logText(logsOf(h).find(e => e.k === 'toy')!, NAMES)).toBe('쟝고가 공을 이리저리 굴리며 놀았다.');
  });
  it('a big piece stands on several tiles; the frame is only a gift', () => {
    expect(decorTiles({ id: 'decor_g_slide', x: 10, y: 10 })).toContainEqual([11, 9]);
    const m = farm([]);
    expect(buyDecor(m, KEEP).ok).toBe(false);
    expect(buyDecor(m, 'decor_g_slide').ok).toBe(true);
  });
  it('two that fit play together once a day and grow closer', () => {
    const a = mon('squirtle'), b = mon('psyduck'), m = farm([a, b]), h = homeOf(m);
    h.placed.push({ id: 'decor_g_pool', map: FARM, x: 12, y: 12 });
    expect(toysOn(h.placed)).toEqual([{ id: 'decor_g_pool', x: 12, y: 11 }]);
    tick(m, at(9)); tick(m, at(10));
    expect(bondOf(h, a, b)).toBe(3);
    expect(logText(logsOf(h).find(e => e.k === 'toy')!, NAMES)).toMatch(/^(꼬부기와 고라파덕이|고라파덕과 꼬부기가) 물놀이장에서 물장구를 쳤다\.$/);
  });
});

describe('작은 부탁', () => {
  it('one or two a day of different Pokemon, always possible and readable', () => {
    const pets = [mon('squirtle'), mon('abra'), mon('machop')], m = farm(pets, [mon('blastoise'), mon('snorlax')]), h = homeOf(m), kinds = new Set<string>();
    for (let k = 0; k < 300; k++) {
      const l = makeAsks(m, h, pets, new Rng(k));
      expect(l.length === 1 || l.length === 2).toBe(true);
      expect(new Set(l.map(a => a.uid)).size).toBe(l.length);
      for (const a of l) { kinds.add(a.k); expect(askText(m, a)).toMatch(/눈치다$/); if (a.k === 'decor') expect(DECOR[a.a!]!.price).toBeGreaterThan(0); }
    }
    expect([...kinds].sort()).toEqual(['ball', 'crop', 'decor', 'friend', 'outing']);
  });
  it('each kind is granted by doing it, once, with a thank-you; the fifth brings the frame', () => {
    const p = mon('squirtle'), o = mon('abra'), m = farm([p], [o]), h = homeOf(m), t = at(9), d = dayOf(t);
    const ask = (k: 'crop' | 'ball' | 'decor' | 'friend' | 'outing', a?: string) => { h.asks = { d, list: [{ uid: p.uid, k, ...(a ? { a } : {}) }] }; };
    ask('crop', 'leek');
    expect(checkAsks(m, { k: 'crop', uid: p.uid }, t)).toEqual([]);
    h.goods.leek = 1;
    const g = checkAsks(m, { k: 'crop', uid: p.uid }, t);
    expect(g).toHaveLength(1);
    expect(h.goods.leek ?? 0).toBe(0);
    expect(p.friendship).toBe(80);
    expect(grantedText(g[0]!)).toMatch(/꼬부기의 부탁을 들어줬다/);
    expect(checkAsks(m, { k: 'crop', uid: p.uid }, t)).toEqual([]);
    ask('ball'); expect(checkAsks(m, undefined, t)).toEqual([]); expect(checkAsks(m, { k: 'ball', uid: p.uid }, t)).toHaveLength(1);
    ask('decor', 'decor_g_ball'); expect(checkAsks(m, undefined, t)).toEqual([]); h.placed.push({ id: 'decor_g_ball', map: FARM, x: 3, y: 9 }); expect(checkAsks(m, undefined, t)).toHaveLength(1);
    ask('friend', o.uid); expect(checkAsks(m, undefined, t)).toEqual([]); h.pets.push(o.uid); expect(checkAsks(m, undefined, t)).toHaveLength(1);
    ask('outing', 'asdal/beach'); expect(checkAsks(m, { k: 'outing', uid: p.uid, a: 'asdal/forest' }, t)).toEqual([]);
    const last = checkAsks(m, { k: 'outing', uid: p.uid, a: 'asdal/beach' }, t);
    expect(h.askDone![p.uid]).toBe(KEEP_AT);
    expect(last[0]!.keep).toBe(true);
    expect(h.decor[KEEP]).toBe(1);
    expect(placeDecor(h, KEEP, FARM, 5, 9)).toBe(true);
    expect(h.placed.at(-1)!.k).toBe(p.uid);
    takeDecor(h, FARM, 5, 9);
    for (const e of logsOf(h)) expect(logText(e, NAMES)).toMatch(/[다!]\.?$/);
    expect(asksNow(h, t + DAY)).toEqual([]);
  });
  it('the day starts them; two devices make the same ones', () => {
    const p = [mon('squirtle'), mon('abra')], a = farm(p), b = structuredClone(a), t = at(9);
    void rainyAt; void pairsOf; void liked; void species;
    tick(a, t); tick(b, t);
    expect(homeOf(a).asks).toEqual(homeOf(b).asks);
    expect(homeOf(a).asks!.list.length).toBeGreaterThan(0);
  });
});
