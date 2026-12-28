import { describe, expect, it } from 'vitest';
import { Dex, eggMoves, levelMoves, species, tmMoves } from '../src/game/dex';
import { mmove } from '../src/game/games/maze/moves';
import frontmons from '../src/data/frontmons.json';
import mazemons from '../src/data/mazemons.json';
import {
  DT, FINALS, FOE_LIST, MAPS, MONS, MON_LIST, RECRUITS, rowAt, POS, SHAPES, SUBS, SUB_LIST, TALENTS, cellAt, knobs, mapH, mapProblem, mapW, newBattle, open, place, placeProblem, priceOf, reach, reachCells, result, retreat, routeCells, run, shape, skillOf,
  skillText, step, tallyOf, addTally, cleanTally, topOf, typeK, unitStats, useSkill, type Battle, type FrontMap,
} from '../src/game/games/front';
import { bot, cfgOf, team, WAVES } from './frontKit';

const PICS = new Set([...Object.keys(frontmons), ...Object.keys(mazemons)]);
const learns = (mon: { stages: string[] }) => new Set(mon.stages.flatMap(id => [...levelMoves(id).map(x => x[1]), ...eggMoves(id), ...tmMoves(id)]));
const forward = (b: Battle, s: number) => { for (let i = 0; i < s / DT && !b.over; i++) step(b); };

describe('전선: 세부 포지션', () => {
  it('74 rows, 56 of them handed out, every position has some', () => {
    expect(SUB_LIST.length).toBe(74); expect(SUB_LIST.filter(s => s.set === 1).length).toBe(56); expect(new Set(SUB_LIST.map(s => s.id)).size).toBe(74); expect(SUB_LIST[73]!.ko).toBe('배차원');
    for (const p of POS) expect(SUB_LIST.filter(s => s.pos === p && s.set === 1).length, p).toBeGreaterThanOrEqual(4);
  });
  it('every row has a range that exists, holds its own cell and never shrinks with 승급', () => {
    for (const s of SUB_LIST) {
      expect(SHAPES[s.range], s.id).toBeTruthy(); expect(shape(s.range).some(([x, y]) => x === 0 && y === 0), s.id).toBe(true);
      const n = [0, 1, 2].map(e => reach(s, e).length); expect(n[0], s.id).toBeGreaterThan(0); expect(n[1]! >= n[0]! && n[2]! >= n[1]!, s.id).toBe(true);
      expect(s.block.length).toBe(3); expect(s.cost, s.id).toBeGreaterThanOrEqual(6); expect(s.hp > 0 && s.int > 0 && s.redeploy > 0, s.id).toBe(true);
    }
  });
  it('every handed-out row has a place on the field from which it reaches the road (or, for those who mend, a friend)', () => {
    const map = MAPS.meadow!, road = new Set(map.routes.flatMap(r => routeCells(r).map(([x, y]) => y * 100 + x)));
    for (const s of SUB_LIST.filter(q => q.set === 1)) {
      let ok = false;
      for (let y = 0; y < mapH(map) && !ok; y++) for (let x = 0; x < mapW(map) && !ok; x++) { const put = cellAt(map, x, y).put; if (!put || (s.where !== 'both' && s.where !== put)) continue;
        for (let d = 0; d < 4; d++) if (reachCells(map, s, 0, x, y, d).some(([cx, cy]) => (s.dmg === 'heal' || s.dmg === 'none' ? cellAt(map, cx, cy).put && (cx !== x || cy !== y) : road.has(cy * 100 + cx)))) ok = true; }
      expect(ok, s.id).toBe(true);
    }
  });
});

describe('전선: 포켓몬', () => {
  it('120 last forms over all 56 handed-out 세부 포지션; lines that part have a first row', () => {
    expect(FINALS.length).toBe(120); expect(new Set(MON_LIST.map(m => m.id)).size).toBe(MON_LIST.length); expect(RECRUITS.length).toBe(MON_LIST.length - MON_LIST.filter(m => m.from).length);
    for (const s of SUB_LIST.filter(q => q.set === 1)) expect(FINALS.some(m => m.sub === s.id), s.id).toBe(true);
    for (const m of MON_LIST) { for (const b of m.branch ?? []) { expect(MONS[b]?.from, b).toBe(m.id); expect(MONS[b]!.stages[0], b).toBe(m.stages[0]); } if (m.from) expect(MONS[m.from]?.branch?.includes(m.id), m.id).toBe(true); }
    expect(rowAt('eevee', 1)).toBe('eevee'); expect(rowAt('eevee', 2, 0.99)).toBe('sylveon'); expect(rowAt('eevee', 2, 0.3, 'umbreon')).toBe('umbreon'); expect(rowAt('arcanine', 2)).toBe('arcanine');
    const shown = new Set(MON_LIST.flatMap(m => m.stages)); expect(FOE_LIST.filter(f => shown.has(f.sp)).map(f => f.sp)).toEqual([]);
    for (const p of POS) expect(MON_LIST.some(m => SUBS[m.sub]!.pos === p), p).toBe(true);
    for (const m of MON_LIST) { expect(SUBS[m.sub]?.set, m.id).toBe(1); expect(m.why.length, m.id).toBeGreaterThan(10); expect(m.stages.length).toBe(3); if (!m.branch) expect(m.stages[2]).toBe(m.id); }
  });
  it('four 기술 that exist and that its line learns, a 특성 it has, numbers for both', () => {
    const bad: string[] = [];
    for (const m of MON_LIST) {
      const L = learns(m), sub = SUBS[m.sub]!; expect(m.moves.length).toBe(4); expect(new Set(m.moves).size, m.id).toBe(4);
      m.moves.forEach((mv, i) => { const d = Dex.moves.get(mv); if (!d.exists) bad.push(`${m.id}: no move ${mv}`); else if (!L.has(mv)) bad.push(`${m.id} cannot learn ${mv}`);
        const s = skillOf(mv, (i + 1) as 1 | 2 | 3 | 4, sub), t = skillText(s, sub); if (!t || /undefined|NaN|null/.test(t)) bad.push(`${m.id} ${mv}: text "${t}"`); if (i > 0 && !(s.sp > 0)) bad.push(`${m.id} ${mv}: no charge`);
        if (d.exists && d.category !== 'Status' && !mmove(mv)) bad.push(`${m.id} ${mv}: no picture`); });
      const abil = new Set(m.stages.flatMap(id => Object.values(species(id).abilities).map(a => Dex.abilities.get(a as string).id as string))); if (!abil.has(m.ability)) bad.push(`${m.id} has no ${m.ability}`); if (!TALENTS[m.ability]) bad.push(`${m.id}: 특성 ${m.ability} does nothing`);
      for (const e of [0, 1, 2]) { const st = unitStats(m, e, knobs(m)); for (const v of Object.values(st)) if (!Number.isFinite(v)) bad.push(`${m.id} numbers`); if (st.cost < 5 || st.cost > 40) bad.push(`${m.id} cost ${st.cost}`); }
    }
    expect(bad).toEqual([]);
  });
  it('a picture for every form shown and every foe', () => {
    const miss = [...new Set([...MON_LIST.flatMap(m => m.stages), ...FOE_LIST.map(f => f.sp)])].filter(id => !PICS.has(id)); expect(miss).toEqual([]);
    for (const f of FOE_LIST) { expect(species(f.sp).exists, f.sp).toBe(true); expect(f.hp > 0 && f.atk > 0 && f.spd > 0.1 && f.w >= 0 && f.w <= 7, f.sp).toBe(true); }
  });
});

describe('전선: 전투', () => {
  const six = ['arcanine', 'steelix', 'machamp', 'decidueye', 'alakazam', 'blissey'];
  it('the field is sound', () => { for (const m of Object.values(MAPS)) expect(mapProblem(m), m.id).toBeNull(); });
  it('runs to its end from a seed, the same seed the same battle', () => {
    const a = run(cfgOf(six, 11), 400, bot), b = run(cfgOf(six, 11), 400, bot); expect(a.over).toBe(true); expect(a).toEqual(b); expect(a.kills + a.leaked).toBe(a.total);
    const none = run(cfgOf(six, 11), 400); expect(none.win).toBe(false); expect(none.lives).toBe(0);
  });
  it('units given up front, nobody at the controls (the autobattle way)', () => {
    const units = [{ i: 0, x: 3, y: 1, dir: 2 }, { i: 1, x: 5, y: 3, dir: 0 }, { i: 2, x: 2, y: 4, dir: 3 }, { i: 3, x: 6, y: 2, dir: 3 }, { i: 4, x: 3, y: 4, dir: 3 }, { i: 5, x: 4, y: 2, dir: 1 }];
    const cfg = cfgOf(six, 5, { units, auto: true, costRate: 0 }), a = run(cfg), b = run(cfg); expect(a.over).toBe(true); expect(a).toEqual(b); expect(a.team.reduce((s, t) => s + t.dealt, 0)).toBeGreaterThan(5000);
    const st = newBattle(cfg); expect(st.units.length).toBe(6); expect(st.cost).toBe(10);
  });
  it('the state is plain data: saved and read back in the middle, the battle ends the same', () => {
    const whole = run(cfgOf(six, 23, { auto: true }), 400, bot), b = newBattle(cfgOf(six, 23, { auto: true })); while (!b.over && b.t < 40) { bot(b); step(b); }
    const c = JSON.parse(JSON.stringify(b)) as Battle; while (!c.over && c.t < 400) { bot(c); step(c); } expect(result(c)).toEqual(whole);
  });
  it('every Pokemon fights a battle without a number going wrong', () => {
    for (let i = 0; i < MON_LIST.length; i += 6) { const ids = MON_LIST.slice(i, i + 6).map(m => m.id); for (const e of [0, 2] as const) { const r = run({ ...cfgOf(ids, 40 + i), team: team(ids, e), auto: true }, 300, bot);
      expect(r.over, ids.join()).toBe(true); for (const t of r.team) expect(Number.isFinite(t.dealt + t.healed + t.taken), t.mon).toBe(true); } }
  });
  it('placing: the cell must be its kind and free, it costs, the field holds only so many', () => {
    const b = newBattle(cfgOf(six, 1, { cost0: 80, limit: 2 })); expect(placeProblem(b, 0, 3, 1)).toBeNull(); expect(placeProblem(b, 0, 1, 2)).toBe('cell'); expect(placeProblem(b, 3, 3, 1)).toBe('cell'); expect(placeProblem(b, 3, 1, 2)).toBeNull(); expect(placeProblem(b, 0, 1, 1)).toBe('cell');
    const p = priceOf(b, 0); expect(place(b, 0, 3, 1, 2)).toBe(true); expect(b.cost).toBeCloseTo(80 - p); expect(placeProblem(b, 0, 4, 1)).toBe('out'); expect(placeProblem(b, 1, 3, 1)).toBe('busy'); expect(place(b, 3, 1, 2, 0)).toBe(true); expect(placeProblem(b, 1, 4, 1)).toBe('limit');
    const poor = newBattle(cfgOf(six, 1, { cost0: 3 })); expect(placeProblem(poor, 1, 3, 1)).toBe('cost'); forward(poor, 30); expect(placeProblem(poor, 1, 3, 1)).toBeNull();
  });
  it('철수: half the first cost back, a wait, and dearer each time (x1.5, then x2)', () => {
    const b = newBattle(cfgOf(six, 1, { cost0: 60, costRate: 0, waves: [] })); b.over = null; const p = priceOf(b, 1); place(b, 1, 3, 1, 2); const u = b.units[0]!; expect(retreat(b, u.id)).toBe(true); expect(b.cost).toBeCloseTo(60 - p + Math.floor(p / 2));
    expect(placeProblem(b, 1, 3, 1)).toBe('wait'); expect(b.bench[1]!.wait).toBeCloseTo(SUBS.protector!.redeploy); b.bench[1]!.state = 'ready'; expect(priceOf(b, 1)).toBe(Math.ceil(p * 1.5)); place(b, 1, 3, 1, 2); retreat(b, b.units[0]!.id); b.bench[1]!.state = 'ready'; expect(priceOf(b, 1)).toBe(p * 2);
  });
  it('기술3 opens at 승급 1 and 기술4 at 승급 2; a full one fires by hand', () => {
    expect(open({ e: 0 }, 3)).toBe(false); expect(open({ e: 1 }, 3)).toBe(true); expect(open({ e: 1 }, 4)).toBe(false); expect(open({ e: 2 }, 4)).toBe(true);
    const b = newBattle({ ...cfgOf(['charizard'], 2, { cost0: 99 }), team: team(['charizard'], 2), waves: [{ t: 0, sp: 'cubchoo', n: 3, gap: 0.5, route: 0 }] }); place(b, 0, 3, 2, 3); const u = b.units[0]!; expect(useSkill(b, u.id, 4)).toBe(false); u.g[2]!.sp = u.sk[3]!.sp;
    while (!b.over && !b.foes.some(f => Math.round(f.x) === 3 && Math.round(f.y) === 1) && b.t < 30) step(b); const hp = b.foes.map(f => f.hp).reduce((a, c) => a + c, 0); expect(useSkill(b, u.id, 4)).toBe(true); expect(u.g[2]!.sp).toBe(0); expect(b.foes.map(f => f.hp).reduce((a, c) => a + c, 0)).toBeLessThan(hp);
  });
  it('type match-ups count little', () => { expect(typeK('Ice', ['Dragon', 'Ground'])).toBe(1.2); expect(typeK('Water', ['Fire'])).toBe(1.1); expect(typeK('Normal', ['Water'])).toBe(1); expect(typeK('Fire', ['Water'])).toBe(0.9); expect(typeK('Grass', ['Fire', 'Flying'])).toBe(0.8); expect(typeK('Ground', ['Flying'])).toBe(0.7); });
  it('those who hold stop as many foes as their 저지 수 and no more; those in the air pass', () => {
    const b = newBattle({ ...cfgOf(['steelix'], 3, { cost0: 99, lives: 99 }), waves: [{ t: 0, sp: 'geodude', n: 5, gap: 0.3, route: 0 }, { t: 0, sp: 'zubat', n: 1, gap: 1, route: 0 }] }); place(b, 0, 3, 1, 2); forward(b, 16);
    const u = b.units[0]; if (u) expect(u.by.length).toBeLessThanOrEqual(3); expect(b.foes.filter(f => f.d.sp === 'geodude' && f.x > 3.6).length).toBeGreaterThan(0); expect(b.foes.some(f => f.d.sp === 'zubat' && f.by)).toBe(false);
  });
  it('a foe pushed into a 구덩이 is gone', () => {
    const map: FrontMap = { id: 't', ko: 't', theme: 'meadow', rows: ['#######', 'R:....B', '###o###'], routes: [[[0, 1], [6, 1]]] }; expect(mapProblem(map)).toBeNull();
    const b = newBattle({ map, seed: 1, team: team(['hariyama'], 2), waves: [{ t: 0, sp: 'rattata', n: 1, gap: 1, route: 0, x: { hp: 50 } }], cost0: 99 }); place(b, 0, 3, 1, 1); let fell = false; for (let i = 0; i < 900 && !b.over; i++) { const f = b.foes[0]; const u = b.units[0]; if (u && f && f.by === u.id && !f.shove) { u.g[1]!.sp = u.sk[2]!.sp; useSkill(b, u.id, 3); } if (step(b).some(e => e.k === 'fall')) fell = true; }
    expect(fell || b.kills === 1).toBe(true);
  });
  it('상태 이상 builds up and bursts', () => {
    const b = newBattle({ ...cfgOf(['ninetales', 'steelix'], 9, { cost0: 99, lives: 9 }), team: team(['ninetales', 'steelix'], 2), waves: [{ t: 0, sp: 'cubchoo', n: 1, gap: 1, route: 0, x: { hp: 30 } }] }); place(b, 1, 3, 1, 2); place(b, 0, 4, 2, 2); let burst = false;
    for (let i = 0; i < 2400 && !b.over; i++) if (step(b).some(e => e.k === 'ail' && e.who === 'f')) burst = true; expect(burst).toBe(true);
  });
  it('a battle of a hundred seconds takes little time to work out', () => { const t = Date.now(); for (let s = 0; s < 5; s++) run(cfgOf(six, s), 400, bot); expect(Date.now() - t).toBeLessThan(4000); expect(WAVES.length).toBeGreaterThan(5); });
  it('a healer whose 기술 is an attack strikes as the move it is and mends as well', () => {
    const strikes = MON_LIST.filter(m => SUBS[m.sub]!.dmg === 'heal').flatMap(m => m.moves.map((mv, i) => [m, mv, i + 1] as const)).filter(([, mv, sl]) => sl > 1 && Dex.moves.get(mv).category !== 'Status'); expect(strikes.length).toBeGreaterThan(6);
    for (const [m, mv, sl] of strikes) { const k = skillOf(mv, sl as 2 | 3 | 4, SUBS[m.sub]!), t = skillText(k, SUBS[m.sub]!); expect(k.blast?.k ?? 0, `${m.id} ${mv}`).toBeGreaterThan(0); expect(k.strike).toBeUndefined(); expect(t).toMatch(/적.*공격력의 \d+%/); if (sl < 4) { expect(!!k.heal || !!k.give, `${m.id} ${mv}`).toBe(true); expect(t).toContain('아군'); } if (Dex.moves.get(mv).drain) { expect(k.give!.k).toBeGreaterThan(0.5); expect(t).toContain('준 피해의'); } }
    expect(skillText(skillOf('drainingkiss', 2, SUBS.medic!), SUBS.medic!)).toBe('가장 앞선 적 하나에게 공격력의 180%. 준 피해의 100%만큼 범위 안의 아군 하나를 회복. (공격 3번마다 저절로)');
    for (const id of ['comfey', 'florges', 'leafeon', 'ribombee']) {
      const b = newBattle({ ...cfgOf([id, 'steelix'], 5, { cost0: 99, lives: 99 }), waves: [{ t: 0, sp: 'geodude', n: 4, gap: 1, route: 0, x: { hp: 30, atk: 0 } }] }); expect(place(b, 1, 3, 1, 2)).toBe(true); expect(place(b, 0, 4, 2, 2)).toBe(true); const [tank, medic] = b.units as [Battle['units'][0], Battle['units'][0]]; let used = 0;
      for (let i = 0; i < 1500 && !used; i++) { tank.hp = Math.min(tank.hp, tank.max * 0.4); for (const e of step(b)) if (e.k === 'skill' && e.u === medic.id && e.slot === 2) { used++; expect(e.what).toBe('blast'); expect(e.to!.length, id).toBeGreaterThan(0); expect(e.got, id).toContain(tank.id); expect(b.ev.some(q => q.k === 'hit' && e.to!.includes(q.f)), id).toBe(true); expect(b.ev.some(q => q.k === 'heal' && q.u === tank.id), id).toBe(true); } }
      expect(used, id).toBe(1); expect(b.bench[0]!.dealt, id).toBeGreaterThan(0);
    }
  });
  it('a healer keeps its striking 기술 while nobody is hurt', () => {
    const b = newBattle({ ...cfgOf(['comfey', 'steelix'], 5, { cost0: 99, lives: 99 }), waves: [{ t: 0, sp: 'geodude', n: 1, gap: 1, route: 0, x: { hp: 30, atk: 0 } }] }); place(b, 1, 3, 1, 2); place(b, 0, 4, 2, 2); let n = 0;
    for (let i = 0; i < 900; i++) { for (const u of b.units) { u.hp = u.max; u.k.dodge = 1; } const m = b.units.find(u => u.i === 0)!; m.g[0]!.sp = m.sk[1]!.sp; n += step(b).filter(e => e.k === 'skill' && e.u === m.id && e.slot === 2).length; } expect(n).toBe(0);
  });
  it('who did how much: every kill, blow, mending and 저지 of a battle is somebody’s', () => {
    const b = newBattle(cfgOf([...six], 21)); let blocks = 0, heals = 0, hurts = 0; while (!b.over && b.t < 400) { bot(b); for (const e of step(b)) { if (e.k === 'block') blocks++; if (e.k === 'heal') heals += e.n; if (e.k === 'hurt') hurts += e.n; } }
    const t = tallyOf(b), sum = (k: 'kills' | 'healed' | 'taken' | 'blocked' | 'dealt') => t.reduce((a, q) => a + q[k], 0); expect(result(b).team).toEqual(t); expect(t.map(q => q.mon)).toEqual(six); expect(sum('blocked')).toBe(blocks); expect(blocks).toBeGreaterThan(3); expect(sum('taken')).toBe(hurts); expect(sum('healed')).toBeLessThanOrEqual(heals + 60); expect(sum('kills')).toBeLessThanOrEqual(b.kills); expect(sum('kills')).toBeGreaterThan(b.kills * 0.6); expect(sum('dealt')).toBeGreaterThan(1000);
    const two = addTally(addTally([], t), t); expect(two.map(q => q.dealt)).toEqual(t.map(q => q.dealt * 2)); expect(t[0]!.dealt * 2).toBe(two[0]!.dealt); const at = topOf(t, 'dealt'); expect(t.every(q => q.dealt <= t[at]!.dealt)).toBe(true); expect(topOf([{ ...t[0]!, kills: 0 }], 'kills')).toBe(-1);
    const ok = (id: string) => !!MONS[id]; expect(cleanTally(JSON.parse(JSON.stringify(two)), ok)!.length).toBe(two.length); for (const bad of [null, 5, [{ mon: 'x' }], [{ ...t[0]!, dealt: 'a' }], [{ ...t[0]!, kills: -1 }], Array(41).fill(t[0])]) expect(cleanTally(bad, ok)).toBeNull();
  });
});
