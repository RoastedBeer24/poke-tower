import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { Rng } from '../src/game/rng';
import { Dex, species, levelMoves, tmMoves, eggMoves, koSpecies } from '../src/game/dex';
import { makeTeam } from '../src/game/facility/sets';
import { banned, limited, teamProblem } from '../src/game/facility/rules';
import { factoryPool, factoryPoolDump, factoryTeam, weakPoints, WEAK_KO, ROUNDS, FLOOR, USEFUL_STATUS, type Grade } from '../src/game/facility/factoryPool';
import { startFacility, makeOpponent, winBattle, pickRentals, swapRental, cleanFactory } from '../src/game/facility/facility';
import { facilityBattle } from '../src/game/facility/battle';
import { BattleController } from '../src/game/battle/controller';
import type { Mon, Meta } from '../src/game/types';

const SNAP = new URL('./snap/factoryPool.json', import.meta.url);
const special = (m: Mon) => limited(m.species);
/** Items that only do something with a battle gimmick, which the factory doesn't have. */
const gimmickItem = (id: string) => { const i = Dex.items.get(id); return !!(i.megaStone || i.zMove || i.isPrimalOrb); };

describe('배틀팩토리 풀', () => {
  const pool = factoryPool();
  it('the pool is what the snapshot says (FACTORYSNAP=1 rewrites it)', () => {
    const dump = factoryPoolDump();
    if (process.env.FACTORYSNAP || !existsSync(SNAP)) { mkdirSync(new URL('./snap/', import.meta.url), { recursive: true }); writeFileSync(SNAP, JSON.stringify(dump, null, 1) + '\n'); }
    expect(dump).toEqual(JSON.parse(readFileSync(SNAP, 'utf8')));
  });
  it('is big enough in every grade and has this game\'s own Pokemon', () => {
    const n: Record<string, number> = {};
    for (const e of pool) n[e.special ? 'special' : e.grade] = (n[e.special ? 'special' : e.grade] ?? 0) + 1;
    for (const g of ['C', 'B', 'A', 'S', 'special']) expect(n[g], g).toBeGreaterThanOrEqual(30);
    const ids = new Set(pool.map(e => e.id));
    for (const id of ['musharnapomona', 'starmiepomona', 'noctowlpomona', 'toxicroakpomona', 'dragalgepomona', 'tsareenapomona', 'swannapomona', 'dustoxpomona', 'lucariopomona', 'auroruspomona']) expect(ids.has(id), id).toBe(true);
    for (const id of ['ditto', 'shedinja', 'smeargle', 'wobbuffet', 'pyukumuku', 'unown', 'luvdisc', 'slaking', 'regigigas', 'shuckle']) expect(ids.has(id), id).toBe(false);
  });
  it('every build is valid and passes the weak-case rules', () => {
    for (const e of pool) {
      expect(e.builds.length, e.id).toBeGreaterThanOrEqual(1);
      expect(e.builds.length, e.id).toBeLessThanOrEqual(3);
      for (const b of e.builds) {
        const s = species(b.species), tag = `${e.id} ${b.role}`;
        expect(s.exists && !banned(b.species), tag).toBe(true);
        expect(s.evos?.some(x => species(x).exists && (!species(x).isNonstandard || species(x).isNonstandard === 'Past')) ?? false, tag).toBe(false);
        const known = new Set([...levelMoves(b.species).map(x => x[1]), ...tmMoves(b.species), ...eggMoves(b.species)]);
        expect(b.moves.length, tag).toBe(4);
        expect(new Set(b.moves).size, tag).toBe(4);
        for (const mv of b.moves) { expect(known.has(mv), `${tag} ${mv}`).toBe(true); expect(Dex.moves.get(mv).exists, mv).toBe(true); }
        expect(Object.values(s.abilities).map(a => Dex.abilities.get(a as string).id), tag).toContain(b.ability);
        expect(Dex.natures.get(b.nature as never).exists, tag).toBe(true);
        const ev = Object.values(b.evs).reduce((a, x) => a + (x ?? 0), 0);
        expect(ev, tag).toBeLessThanOrEqual(510);
        for (const v of Object.values(b.evs)) expect(v, tag).toBeLessThanOrEqual(252);
        expect(b.items.length, tag).toBeGreaterThanOrEqual(1);
        expect(b.items.some(gimmickItem), tag).toBe(false);
        for (const it of b.items) expect(Dex.items.get(it).exists, `${tag} ${it}`).toBe(true);
        expect(b.q, tag).toBeGreaterThanOrEqual(FLOOR);
        const status = b.moves.filter(mv => Dex.moves.get(mv).category === 'Status');
        for (const mv of status) expect(USEFUL_STATUS.has(mv), `${tag} ${mv}`).toBe(true);
        expect(b.moves.length - status.length, tag).toBeGreaterThanOrEqual(2);
        // with every item it may hold
        for (const item of b.items) {
          const weak = weakPoints({ species: b.species, ability: b.ability, nature: b.nature, item, moves: b.moves.map(id => ({ id, pp: 1 })), evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...b.evs } } as Mon);
          expect(weak, `${tag} ${item}`).toEqual([]);
        }
      }
    }
  });
  it('1000 teams a round: no rule broken, nothing weak, grades as the round says', () => {
    for (let r = 0; r < ROUNDS.length; r++) for (let i = 0; i < 1000; i++) {
      const size = i % 2 ? 6 : 3, level = i % 3 ? 50 : 100;
      const t = factoryTeam(new Rng(r * 100003 + i), size, r, level, i % 5 ? [] : ['garchomp', 'azumarill']);
      const tag = `round ${r} seed ${i}: ${t.map(m => m.species)}`;
      expect(teamProblem(t.slice(0, 3), 3), tag).toBeNull();
      expect(t.length, tag).toBe(size);
      expect(new Set(t.map(m => species(m.species).baseSpecies)).size, tag).toBe(size);
      expect(new Set(t.map(m => m.item)).size, tag).toBe(size);
      expect(t.filter(special).length, tag).toBeLessThanOrEqual(ROUNDS[r].special ? 1 : 0);
      for (const m of t) {
        expect(m.item, tag).toBeTruthy();
        expect(m.level, tag).toBe(level);
        expect(banned(m.species), tag).toBe(false);
        expect(weakPoints(m), `${tag} ${m.species} ${m.item}`).toEqual([]);
        if (!(i % 5)) expect(['Garchomp', 'Azumarill'], tag).not.toContain(species(m.species).baseSpecies);
      }
    }
  });
  it('the same seed gives the same team', () => {
    const strip = (t: Mon[]) => t.map(m => ({ ...m, uid: 0 }));
    for (let i = 0; i < 20; i++) expect(strip(factoryTeam(new Rng(i), 6, i % 5, 50))).toEqual(strip(factoryTeam(new Rng(i), 6, i % 5, 50)));
  });
  it('a factory streak: rentals, opponents and swap offers all come from the pool', () => {
    const builds = new Set(pool.flatMap(e => e.builds.map(b => `${b.species}|${b.moves.join()}`)));
    const inPool = (m: Mon) => builds.has(`${m.species}|${m.moves.map(x => x.id).join()}`);
    const meta = {} as Meta;
    for (const level of [50, 100] as const) {
      const st = startFacility('factory', level, [], 0, 4242 + level);
      expect(st.rentalOffer!.length).toBe(6);
      expect(st.rentalOffer!.every(inPool)).toBe(true);
      pickRentals(st, [0, 1, 2]);
      for (let w = 0; w < 50; w++) {
        expect(st.opponent.team.length, `win ${w}`).toBe(3);
        expect(st.opponent.team.every(inPool), `win ${w}`).toBe(true);
        expect(st.opponent.team.filter(special).length).toBeLessThanOrEqual(1);
        winBattle(st, meta);
        // the next trainer never brings what you hold as it is drawn (a swap afterwards may still bring one in)
        const mine = new Set(st.team.map(m => species(m.species).baseSpecies));
        for (const m of st.opponent.team) expect(mine.has(species(m.species).baseSpecies), `win ${w} ${m.species}`).toBe(false);
        expect(st.swapOffer!.every(inPool)).toBe(true);
        swapRental(st, w % 3, w % 3);
      }
    }
  });
  it('no gimmicks on either side, no bag (as in the original games); a battle begun before that goes on as it was', () => {
    const st = startFacility('factory', 50, [], 0, 31);
    pickRentals(st, [0, 1, 2]);
    const off = { mega: false, z: false, dmax: false, tera: false };
    const { cfg } = facilityBattle(st);
    expect(cfg.gimmicks).toEqual(off);
    expect(cfg.enemyGimmicks).toBe(false);
    const ctl = new BattleController(cfg);
    const reqs: string[] = [];
    ctl.on((sd, evs) => { if (sd === 'p1') for (const e of evs) if (e.t === 'request' && e.req) reqs.push(JSON.stringify(e.req)); });
    ctl.start();
    expect(reqs.length).toBeGreaterThan(0);
    expect(reqs.join()).not.toMatch(/"(canMegaEvo|canZMove|canDynamax|canTerastallize|canUltraBurst)":(true|"|\[|\{)/);
    // reloaded: still none
    st.save = JSON.parse(JSON.stringify(ctl.snapshot()));
    expect(facilityBattle(st).cfg.gimmicks).toEqual(off);
    // a save from before the rule: its battle keeps the gimmicks it started with
    const old = facilityBattle({ ...st, save: undefined }).cfg;
    const was = new BattleController({ ...old, gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true });
    was.start();
    st.save = JSON.parse(JSON.stringify(was.snapshot()));
    expect(facilityBattle(st).cfg.gimmicks).toEqual({ mega: true, z: true, dmax: true, tera: true });
    expect(facilityBattle(st).cfg.enemyGimmicks).toBe(true);
    // the other facilities keep theirs
    expect(facilityBattle({ ...startFacility('tower', 50, factoryTeam(new Rng(4), 3, 0, 50), 0, 5) }).cfg.gimmicks.mega).toBe(true);
  });
  it('a streak that holds Mega Stones goes on: they become useful items (once the battle in progress is over)', () => {
    const st = startFacility('factory', 50, [], 0, 77);
    pickRentals(st, [0, 1, 2]);
    st.team[1].item = 'charizarditex'; st.team[2].item = 'leftovers'; st.opponent.team[0].item = 'gengarite'; st.opponent.team[1].item = 'normaliumz';
    const inBattle = JSON.parse(JSON.stringify({ ...st, save: { sim: {} } }));
    cleanFactory(inBattle);
    expect(inBattle.team[1].item).toBe('charizarditex');
    winBattle(inBattle, {} as Meta);
    for (const s of [st, inBattle]) {
      cleanFactory(s);
      for (const t of [s.team, s.opponent.team, s.swapOffer ?? []] as Mon[][]) {
        expect(t.some(m => gimmickItem(m.item!))).toBe(false);
        expect(new Set(t.map(m => m.item)).size).toBe(t.length);
      }
    }
    expect(() => cleanFactory({ id: 'factory', broken: true } as never)).not.toThrow();
  });
  it('a swap never doubles a species or an item: the next trainer is drawn against the team after it', () => {
    for (let k = 0; k < 6; k++) {
      const st = startFacility('factory', 50, [], 0, 900 + k);
      pickRentals(st, [0, 1, 2]);
      for (let w = 0; w < 25; w++) {
        winBattle(st, {} as Meta);
        swapRental(st, (w + k) % 3, w % 3);
        expect(teamProblem(st.team.map(m => ({ ...m })), 3)?.replace(/600족.*/, '') || null, `seed ${k} win ${w}`).toBeNull();
        const mine = new Set(st.team.map(m => species(m.species).baseSpecies)), items = new Set(st.team.map(m => m.item));
        for (const m of st.opponent.team) { expect(mine.has(species(m.species).baseSpecies)).toBe(false); expect(items.has(m.item)).toBe(false); }
      }
    }
  });
  it('an older save\'s factory state still loads: its teams are kept as they are', () => {
    const old = makeTeam(new Rng(5), 6, 0, 50);
    const st = startFacility('factory', 50, [], 0, 99);
    st.rentalOffer = old; st.opponent = { ...st.opponent, team: makeTeam(new Rng(6), 3, 0, 50) };
    const copy = JSON.parse(JSON.stringify(st));
    pickRentals(copy, [0, 1, 2]);
    expect(copy.team.map((m: Mon) => m.species)).toEqual(old.slice(0, 3).map(m => m.species));
    expect(copy.opponent.team.map((m: Mon) => m.species)).toEqual(st.opponent.team.map(m => m.species));
    expect(() => makeOpponent(copy)).not.toThrow();
  });
});

// Reports (opt-in): FACTORYSTAT=1 = weak cases before / after; FACTORYDOC=<file> writes the pool as a document.
describe.runIf(!!process.env.FACTORYSTAT)('report', () => {
  it('weak cases, old draws against the pool', () => {
    const tally = (teams: Mon[][]) => {
      const n: Record<string, number> = {}; let all = 0, any = 0, teamsHit = 0;
      for (const t of teams) { let hit = false; for (const m of t) { all++; const w = weakPoints(m); if (w.length) { any++; hit = true; } for (const k of w) n[k] = (n[k] ?? 0) + 1; } if (hit) teamsHit++; }
      return { n, all, any, teamsHit, teams: teams.length };
    };
    const N = 400, pool = factoryPool();
    const rows: string[] = [];
    for (let r = 0; r < 5; r++) {
      const before = tally(Array.from({ length: N }, (_, i) => makeTeam(new Rng(r * 7919 + i), r ? 3 : 6, Math.min(3, r), 50)));
      const after = tally(Array.from({ length: N }, (_, i) => factoryTeam(new Rng(r * 7919 + i), r ? 3 : 6, r, 50)));
      const pct = (a: number, b: number) => `${(a / b * 100).toFixed(1)}%`;
      rows.push(`set ${r + 1} | mons weak ${pct(before.any, before.all)} -> ${pct(after.any, after.all)} | teams with one ${pct(before.teamsHit, before.teams)} -> ${pct(after.teamsHit, after.teams)}`);
      for (const k of Object.keys(WEAK_KO)) rows.push(`   ${WEAK_KO[k]}: ${pct(before.n[k] ?? 0, before.all)} -> ${pct(after.n[k] ?? 0, after.all)}`);
    }
    console.log(rows.join('\n'));
    const g: Record<string, number> = {}; for (const e of pool) { const k = e.special ? `special ${e.grade}` : e.grade; g[k] = (g[k] ?? 0) + 1; }
    console.log('pool', pool.length, 'entries', new Set(pool.map(e => e.base)).size, 'species', JSON.stringify(g), 'builds', pool.reduce((a, e) => a + e.builds.length, 0));
    console.log('lowest', [...pool].sort((a, b) => a.q - b.q).slice(0, 40).map(e => `${e.id}:${e.q}`).join(' '));
    console.log('highest', [...pool].sort((a, b) => b.q - a.q).slice(0, 40).map(e => `${e.id}:${e.q}`).join(' '));
    if (process.env.FACTORYDOC) {
      const name = (e: { id: string; builds: unknown[] }) => koSpecies(e.id) + (e.builds.length > 1 ? ` (${e.builds.length})` : '');
      const list = (g: Grade, sp: boolean) => pool.filter(e => e.grade === g && e.special === sp);
      const doc = [`# 배틀팩토리 풀`, '', '`client/src/game/facility/factoryPool.ts`가 만든 풀을 그대로 옮긴 문서입니다 (`FACTORYDOC=docs/factory-pool.md FACTORYSTAT=1 npx vitest run tests/factoryPool.test.ts -t weak`).',
        '구성(기술 · 특성 · 성격 · 노력치 · 도구) 전체는 `client/tests/snap/factoryPool.json`에 있고 테스트가 그대로인지 확인합니다. 괄호 안 숫자는 구성 수입니다.', '',
        `항목 ${pool.length}개 (포켓몬 ${new Set(pool.map(e => e.base)).size}종, 구성 ${pool.reduce((a, e) => a + e.builds.length, 0)}개). 하한: 종족값 합 ${'420'} 이상, 품질 점수 ${FLOOR} 이상.`, '',
        '## 세트별 등급 비율', '', '| 세트 (7연승 단위) | C | B | A | S | 특별 1마리가 끼는 팀 |', '|---|---|---|---|---|---|',
        ...ROUNDS.map((r, i) => `| ${i + 1}${i === ROUNDS.length - 1 ? ' 이상' : ''} | ${r.w.C}% | ${r.w.B}% | ${r.w.A}% | ${r.w.S}% | ${Math.round(r.special * 100)}% |`), '',
        '원작처럼 배틀 기믹(메가진화 · Z기술 · 다이맥스 · 테라스탈)이 없는 시설이라 메가스톤과 Z크리스탈은 나오지 않습니다. 특별 = 600족 · 준전설 · 희귀 포켓몬. 팀에 한 마리까지만, 3세트부터 나옵니다. 팩토리 헤드는 늘 한 마리를 데리고 나옵니다.', '',
        ...(['C', 'B', 'A', 'S'] as Grade[]).flatMap(g => [`## ${g} 등급 (${list(g, false).length})`, '', list(g, false).map(name).join(', '), '']),
        `## 특별: 600족 · 준전설 · 희귀 (${pool.filter(e => e.special).length})`, '', pool.filter(e => e.special).map(name).join(', '), '',
        '## 약한 사례 (바꾸기 전 뽑기 → 풀)', '', '세트마다 400팀을 뽑아 `weakPoints`로 센 비율입니다.', '', '```', ...rows, '```', ''];
      writeFileSync(process.env.FACTORYDOC, doc.join('\n'));
    }
  });
});

// FACTORYBAL=1 [N=3000] [SETS=600]: AI against AI, three a side from the whole pool: how often each grade and
// each Pokemon wins, and old draws against the pool's.
describe.runIf(!!process.env.FACTORYBAL)('balance', () => {
  it('win rates by grade', async () => {
    const { BattleController } = await import('../src/game/battle/controller');
    const { buildMon } = await import('../src/game/facility/factoryPool');
    const off = { mega: false, z: false, dmax: false, tera: false };
    const play = (a: Mon[], b: Mon[], seed: number) => { const c = new BattleController({ p1: structuredClone(a), p2: structuredClone(b), kind: 'trainer', gimmicks: off, enemyGimmicks: false, ai: { p1: 3, p2: 3 }, seed }); c.start(); return c.outcome?.winner; };
    const pool = factoryPool(), N = Number(process.env.N ?? 3000);
    const rec = new Map<string, { n: number; w: number }>();
    const rng = new Rng(20261228);
    for (let i = 0; i < N; i++) {
      const six = rng.shuffle([...pool]).slice(0, 6);
      const mons = six.map(e => buildMon(rng, rng.pick(e.builds), 50, rng.pick(e.builds[0].items)));
      const w = play(mons.slice(0, 3), mons.slice(3), i + 1);
      six.forEach((e, k) => { const r = rec.get(e.id) ?? { n: 0, w: 0 }; r.n++; if (w === (k < 3 ? 'p1' : 'p2')) r.w++; rec.set(e.id, r); });
    }
    const rate = (e: { id: string }) => { const r = rec.get(e.id); return r ? r.w / r.n : 0.5; };
    const rows: string[] = [];
    for (const g of ['C', 'B', 'A', 'S', 'special']) {
      const l = pool.filter(e => (e.special ? 'special' : e.grade) === g), rs = l.map(rate).sort((a, b) => a - b);
      rows.push(`${g}: ${l.length} | mean ${(rs.reduce((a, b) => a + b, 0) / rs.length * 100).toFixed(1)}% | 10th ${(rs[Math.floor(rs.length * 0.1)] * 100).toFixed(0)}% | 90th ${(rs[Math.floor(rs.length * 0.9)] * 100).toFixed(0)}%`);
    }
    const xs = pool.map(e => e.q), ys = pool.map(rate), mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const cov = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0), vx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), vy = ys.reduce((a, y) => a + (y - my) ** 2, 0);
    rows.push(`quality against win rate: r = ${(cov / Math.sqrt(vx * vy)).toFixed(2)}`);
    const by = [...pool].sort((a, b) => rate(a) - rate(b));
    rows.push('weakest ' + by.slice(0, 30).map(e => `${e.id}(${e.grade}${e.q}) ${(rate(e) * 100).toFixed(0)}%`).join(', '));
    rows.push('strongest ' + by.slice(-30).map(e => `${e.id}(${e.grade}${e.q}) ${(rate(e) * 100).toFixed(0)}%`).join(', '));
    for (const [oldTier, round] of [[0, 0], [1, 1], [2, 2], [3, 3], [3, 4]]) {
      let w = 0; const M = Math.max(60, Math.floor(N / 15));
      for (let i = 0; i < M; i++) { const a = makeTeam(new Rng(i * 13 + oldTier), 3, oldTier, 50), b = factoryTeam(new Rng(i * 17 + round), 3, round, 50); const r = i % 2 ? play(b, a, i + 5) : play(a, b, i + 5); if (r === (i % 2 ? 'p1' : 'p2')) w++; }
      rows.push(`old tier ${oldTier} team against the pool's set ${round + 1}: the pool wins ${(w / M * 100).toFixed(0)}% of ${M}`);
    }
    // Neighbouring sets: each should beat the one before, by a little.
    for (let round = 1; round < ROUNDS.length; round++) {
      let w = 0; const M = Number(process.env.SETS ?? Math.max(60, Math.floor(N / 10)));
      for (let i = 0; i < M; i++) { const a = factoryTeam(new Rng(i * 19 + round), 3, round - 1, 50), b = factoryTeam(new Rng(i * 23 + round), 3, round, 50); if (play(i % 2 ? b : a, i % 2 ? a : b, i + 9) === (i % 2 ? 'p1' : 'p2')) w++; }
      rows.push(`set ${round + 1} against set ${round}: ${(w / M * 100).toFixed(0)}% of ${M}`);
    }
    if (process.env.CSV) writeFileSync(process.env.CSV, pool.map(e => { const st = species(e.id).baseStats, r = rec.get(e.id) ?? { n: 0, w: 0 }; return [e.id, e.grade, e.special ? 1 : 0, e.q, r.n, r.w, e.builds[0].role, e.builds[0].cat, e.builds[0].ability, st.hp, st.atk, st.def, st.spa, st.spd, st.spe].join(','); }).join('\n'));
    console.log(rows.join('\n'));
    if (process.env.OUT) writeFileSync(process.env.OUT, rows.join('\n') + '\n');
  }, 3_000_000);
});
