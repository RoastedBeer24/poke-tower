// 농장 포켓몬의 일손 · 특성 · 농장 일지 (game/farmPets.ts, farmLog.ts, home.ts petsWater / tick, thief.ts)
import { describe, expect, it } from 'vitest';
import type { Meta, Mon } from '../src/game/types';
import { newHome, homeOf, farmTeam, helpersOf, petsWater, plotAt, plotState, settle, CROPS, totalMs, FARM, starOdds, farmSkills, tick, weedsOn, weedAt, farmRain, rainyAt, dayOf, DAY, petTalk, shipPrice, PRICE, basketCap, hiveHoney, fillCask, agedStar, agingOf, water, type HomeSave, type CropId } from '../src/game/home';
import { FARM_ABILITIES, JOBS, JOB, JOB_TYPES, nocturnal } from '../src/game/farmPets';
import { addLog, logText, logsOf, LOG_KEPT, CHASE_HOW, PRANKS } from '../src/game/farmLog';
import { thiefCheck, GUARD_ABILITIES, THIEF_BASE } from '../src/game/thief';
import { smeltMs, toolFee, TOOLS } from '../src/game/forge';
import { koAbility } from '../src/game/dex';

const H = 3600_000;
let uid = 0;
const mon = (sp: string, ability = 'x', friendship = 70): Mon => ({ uid: `p${uid++}`, species: sp, ability, friendship, level: 50 } as unknown as Mon);
const farm = (...mons: Mon[]): Meta => ({ tp: 0, home: { ...newHome(), pets: mons.map(m => m.uid) }, storage: { mons } } as unknown as Meta);
const P = (k: number) => plotAt(16 + (k % 8), 26 + Math.floor(k / 8), FARM);
/** a dry (no rain) stretch of days to work in: noon of the first day */
const dryDay = (n = 2) => { let t = new Date(2031, 5, 3, 12).getTime(); while (Array.from({ length: n }, (_, k) => rainyAt(t + k * DAY)).some(Boolean)) t += DAY; return t; };
const put = (h: HomeSave, k: number, c: CropId, t: number, g = 0) => { h.field[P(k)] = { t: 1, c, g, u: t, s: t, e: t }; };

describe('일손', () => {
  it('every type has a job, a dual type counts for both, three at most', () => {
    expect(JOB_TYPES).toHaveLength(18);
    for (const t of JOB_TYPES) expect(JOBS[t].what(2)).toMatch(/[가-힣]/);
    const m = farm(mon('squirtle'), mon('gyarados'), mon('vaporeon'), mon('starmie'));
    expect(farmTeam(m).n.Water).toBe(3);
    expect(farmTeam(farm(mon('gyarados'))).n).toEqual({ Water: 1, Flying: 1 });
  });
  it('water goes to nearly grown and dear crops first, then is noted in the log', () => {
    const t = dryDay(), m = farm(mon('squirtle')), h = homeOf(m);
    put(h, 0, 'mushroom', t); put(h, 1, 'pumpkin', t); put(h, 2, 'leek', t, totalMs('leek') * 2 / 3); put(h, 3, 'leek', t); put(h, 4, 'balm', t);
    h.petTick = t;
    expect(petsWater(h, t + H, helpersOf(m, t))).toBe(3);
    const wet = [0, 1, 2, 3, 4].filter(k => h.field[P(k)]!.w);
    expect(wet).toContain(2);
    expect(wet).toContain(1);
    expect(wet).not.toContain(0);
    expect(logsOf(h)[0]).toMatchObject({ k: 'water', n: 3 });
    expect(logText(logsOf(h)[0]!, g => g)).toBe('꼬부기가 마른 밭 3칸에 물을 주었다.');
  });
  it('a close friend waters two more', () => {
    const t = dryDay(), m = farm(mon('squirtle', 'x', 220)), h = homeOf(m);
    for (let k = 0; k < 8; k++) put(h, k, 'leek', t);
    h.petTick = t;
    expect(petsWater(h, t + H, helpersOf(m, t))).toBe(JOB.water + JOB.waterFriend);
  });
  it('자동 수확: into the shed, half the experience, can be off / skip a crop / replant; stops when full', () => {
    const t = dryDay();
    const make = () => { const m = farm(mon('abra')), h = homeOf(m); put(h, 0, 'leek', t, totalMs('leek')); put(h, 1, 'potato', t, totalMs('potato')); h.petTick = t; return { m, h }; };
    let { m, h } = make();
    petsWater(h, t + H, helpersOf(m, t));
    expect(h.goods.leek).toBeGreaterThan(0);
    expect(h.goods.potato).toBeGreaterThan(0);
    expect(h.xp).toBe(Math.round(CROPS.leek.xp / 2) + Math.round(CROPS.potato.xp / 2));
    expect(plotState(h, P(0), t + H)).toBe('empty');
    ({ m, h } = make()); h.auto = { off: 1 };
    petsWater(h, t + H, helpersOf(m, t));
    expect(h.goods.leek).toBeUndefined();
    ({ m, h } = make()); h.auto = { skip: ['leek'], replant: 1 }; h.seeds.potato = 1;
    petsWater(h, t + H, helpersOf(m, t));
    expect(h.goods.leek).toBeUndefined();
    expect(h.field[P(1)]!.c).toBe('potato');
    expect(h.seeds.potato).toBeUndefined();
    ({ m, h } = make()); h.goods.honey = basketCap(h);
    petsWater(h, t + H, helpersOf(m, t));
    expect(h.goods.leek).toBeUndefined();
  });
  it('격투 clears weeds without experience', () => {
    const t = dryDay(), m = farm(mon('machop')), h = homeOf(m), n = weedsOn(h, dayOf(t)).length;
    expect(n).toBeGreaterThan(4);
    h.petTick = t;
    petsWater(h, t + H, helpersOf(m, t));
    expect(weedsOn(h, dayOf(t)).length).toBe(n - JOB.weeds);
    expect(h.xp).toBe(0);
    expect(weedAt(h, weedsOn(h, dayOf(t))[0]!, dayOf(t))).toBe(true);
  });
  it('땅: some waterings last through the next stage; 고스트 speeds the night', () => {
    const t = dryDay(3), hp = helpersOf(farm(mon('diglett'), mon('sandshrew'), mon('cubone')), t), h = homeOf(farm());
    let two = 0;
    for (let k = 0; k < 40; k++) {
      put(h, k, 'leek', t);
      expect(water(h, P(k), t, hp)).toBe(true);
      settle(h, P(k), t + 3 * H, hp);
      const f = h.field[P(k)]!.g! / totalMs('leek');
      if (f > 0.5) { two++; expect(f).toBeCloseTo(2 / 3, 5); } else expect(f).toBeCloseTo(1 / 3, 5);
    }
    expect(two).toBeGreaterThan(20);
    expect(two).toBeLessThan(39);
    const ghost = helpersOf(farm(mon('gastly')), t), a = homeOf(farm()), b = homeOf(farm());
    const eve = new Date(t).setHours(20, 0, 0, 0);
    for (const x of [a, b]) { x.field[P(0)] = { t: 1, c: 'pumpkin', g: 0, u: eve, w: eve + 99 * H }; }
    settle(a, P(0), eve + 4 * H); settle(b, P(0), eve + 4 * H, ghost);
    expect(b.field[P(0)]!.g! / a.field[P(0)]!.g!).toBeCloseTo(1 + JOB.ghost, 5);
    const c = homeOf(farm()), noon = new Date(t).setHours(12, 0, 0, 0);
    c.field[P(0)] = { t: 1, c: 'pumpkin', g: 0, u: noon, w: noon + 99 * H };
    settle(c, P(0), noon + 4 * H, ghost);
    expect(c.field[P(0)]!.g).toBeCloseTo(a.field[P(0)]!.g!, 0);
  });
  it('stars: 페어리 for all, 드래곤 for dear crops, 눈퍼뜨리기 for winter ones', () => {
    const base = starOdds(5, {}, undefined, 'leek');
    const fairy = farmSkills(farm(mon('togepi'))), dragon = farmSkills(farm(mon('dratini'))), snow = farmSkills(farm(mon('snover', 'snowwarning')));
    expect(starOdds(5, fairy, undefined, 'leek')[0]).toBeCloseTo(base[0] + JOB.fairySilver);
    expect(starOdds(5, dragon, undefined, 'leek')).toEqual(base);
    expect(starOdds(5, dragon, undefined, 'pumpkin')[1]).toBeCloseTo(starOdds(5, {}, undefined, 'pumpkin')[1] + JOB.dragonGold);
    expect(starOdds(5, snow, undefined, 'leek')[0]).toBeGreaterThan(base[0]);
    expect(starOdds(5, snow, undefined, 'tomato')).toEqual(starOdds(5, {}, undefined, 'tomato'));
  });
  it('fire / electric / ice / steel / flying / bug speed or cheapen their things', () => {
    const none = farm(), t = dryDay();
    expect(smeltMs(farm(mon('pikachu')), 'iron', 10)).toBeCloseTo(smeltMs(none, 'iron', 10) * 0.9, -1);
    expect(toolFee(farm(mon('klink')), 'can', 1)).toBe(Math.round(TOOLS.can.tiers[0]!.tp * 0.95));
    expect(shipPrice(farm(mon('pidgey')), 'tomato')).toBe(Math.round(PRICE.tomato * 1.04));
    const h = homeOf(farm()); h.hives = 2; h.hiveDay = dayOf(t) - 1;
    expect(hiveHoney(h, t, 0, 1)).toBe(3);
    const m = farm(mon('swinub')), hh = homeOf(m); hh.casks = 1; hh.goods.jam = 2; hh.coolAt = t;
    fillCask(hh, 0, 'jam', 2, t);
    tick(m, t + 2 * DAY * 0.9);
    expect(agedStar(agingOf(hh)[0]!, t + 2 * DAY * 0.9)).toBe(1);
  });
  it('petTalk: rock digs coal / copper, steel iron, normal picks something up; 볼주머니 loves snacks', () => {
    const r = petTalk(farm(mon('geodude')), `p${uid - 1}`, () => 0.4);
    expect(['coal', 'copper']).toContain(r.ore!.k);
    expect(petTalk(farm(mon('klink')), `p${uid - 1}`, () => 0.4).ore!.k).toBe('iron');
    expect(petTalk(farm(mon('rattata')), `p${uid - 1}`, () => 0.4).find).toBeTruthy();
    const m = farm(mon('dedenne', 'cheekpouch', 100));
    petTalk(m, m.storage!.mons[0]!.uid, () => 0.4, 'treat');
    expect(m.storage!.mons[0]!.friendship).toBe(106);
  });
});

describe('특성', () => {
  it('names are the official ones', () => { for (const [id, a] of Object.entries(FARM_ABILITIES)) expect(koAbility(id)).toBe(a.ko); for (const [id, ko] of Object.entries(GUARD_ABILITIES)) expect(koAbility(id)).toBe(ko); });
  it('잔비 calls rain every third day on this farm only', () => {
    const m = farm(mon('pelipper', 'drizzle')), t = dryDay();
    tick(m, t);
    const h = homeOf(m), days = Array.from({ length: 6 }, (_, k) => t + k * DAY);
    expect(days.filter(d => farmRain(h, d) && dayOf(d) % 3 === 0).length).toBe(2);
    h.pets = []; tick(m, t + H);
    expect(h.rainPet).toBeUndefined();
  });
  it('게으름 works two one day and rests the next; daily doings are noted once a day', () => {
    const m = farm(mon('slaking', 'truant'), mon('audino', 'healer'), mon('sableye', 'prankster')), t = dryDay();
    const d = dayOf(t);
    expect(farmTeam(m, t).n.Normal! + farmTeam(m, t + DAY).n.Normal!).toBe(d % 2 ? 1 + 3 : 3 + 1);
    for (let k = 0; k < 20; k++) { tick(m, t + k * DAY); tick(m, t + k * DAY + H); }
    const l = logsOf(homeOf(m));
    expect(l.filter(e => e.k === 'heal').length).toBe(20);
    expect(l.filter(e => e.k === 'prank').length).toBeGreaterThan(2);
    expect(m.storage!.mons[0]!.friendship).toBe(90);
  });
  it('night ones', () => { expect(nocturnal('gastly')).toBe(true); expect(nocturnal('hoothoot')).toBe(true); expect(nocturnal('charmander')).toBe(false); expect(nocturnal('delibird', 'insomnia')).toBe(true); });
});

describe('농장 일지 · 서리꾼 수첩', () => {
  it('says which wild Pokemon was driven off by whom and how', () => {
    let chased = 0, came = 0;
    for (let day = 0; day < 60; day++) {
      const g = mon('arcanine', 'intimidate'), m = farm(g), h = homeOf(m);
      m.wildSalt = day;
      const t = new Date(2031, 5, 3, 6).getTime();
      put(h, 0, 'wheat', t, totalMs('wheat'));
      const r = thiefCheck(m, t)!;
      expect(r.i).toBeUndefined();
      expect(plotState(h, P(0), t)).toBe('ripe');
      if (!r.by) continue;
      chased++;
      const e = logsOf(h).find(x => x.k === 'chase')!;
      expect(logText(e, () => '밀')).toMatch(/^새벽 [1-4]시, 밀밭에 숨어든 .+[을를] 윈디가 위협해 쫓아냈다\.$/);
      expect(h.thiefDex![r.by.sp]).toMatchObject({ n: 1, c: 1 });
    }
    expect(chased / 60).toBeGreaterThan(THIEF_BASE - 0.2);
    expect(chased / 60).toBeLessThan(THIEF_BASE + 0.2);
    // lowered odds: some come and are chased by the one that lowered them, some still steal
    let by = 0;
    for (let day = 0; day < 150; day++) {
      const m = farm(mon('houndour'), mon('machop')), h = homeOf(m); m.wildSalt = day;
      const t = new Date(2031, 5, 3, 6).getTime();
      put(h, 0, 'wheat', t, totalMs('wheat'));
      const r = thiefCheck(m, t)!;
      if (r.by) { by++; expect(['dark', 'fighting']).toContain(r.by.how); } else if (r.i !== undefined) came++;
    }
    expect(by).toBeGreaterThan(5);
    expect(came).toBeGreaterThan(10);
  });
  it('every text reads well and the log is bounded', () => {
    for (const how of Object.keys(CHASE_HOW)) expect(logText({ id: 'a', t: new Date(2031, 1, 1, 3).getTime(), k: 'chase', sp: 'linoone', g: 'wheat', who: '윈디', v: how }, () => '밀')).toMatch(/^새벽 3시, 밀밭에 .*[다]\.$/);
    PRANKS.forEach((_, v) => expect(logText({ id: 'b', t: 0, k: 'prank', who: '엘풍', to: '윈디', v }, g => g)).toMatch(/다\.$/));
    const h = newHome();
    for (let k = 0; k < 200; k++) addLog(h, { id: `x${k}`, t: k, k: 'weed', who: 'a', n: 1 });
    expect(h.log!.length).toBe(LOG_KEPT);
    expect(logsOf(h)[0]!.id).toBe('x199');
    addLog(h, { id: 'x199', t: 500, k: 'weed', who: 'a', n: 2 });
    expect(logsOf(h)[0]).toMatchObject({ n: 3, t: 500 });
  });
});
