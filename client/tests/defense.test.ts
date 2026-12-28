// 포켓몬 타워 디펜스 (리메이크): the run round the battles (game/games/defense). The battle itself is tests/front.test.ts.
//   TDBAL=1 [N=60] [CASUAL=1] [ASC=3] [WHY=1] npx vitest run tests/defense.test.ts -t balance   = how often players made of rules get to the end (careful ~70% at 난이도 0)
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { koItem, koSpecies, species } from '../src/game/dex';
import { FINALS, FOES, MONS, POS, RECRUITS, SUBS, mapProblem, newBattle, routeCells, cellAt } from '../src/game/games/front';
import {
  BANK_MAX, BOSS_MAP, DIFF_TEXT, ENDINGS, EVENTS, FINAL_BOSSES, HIDDEN_BOSS, LENGTH, LV_BALLS, MAX_DIFF, MAX_LV, MID_BOSSES, PAY, RELICS, RELIC_LIST, RESERVE, REST, SETS, SQUADS, START, TD_MAPS, TD_MAP_LIST, TWISTS,
  ballCost, ballPrice, battleCfg, buy, buyBalls, canChoose, canTrade, capOf, choose, cleanRun, deposit, endBattle, enter, foeK, gainRelic, goOn, leak, limitOf, lockText, newRun, nextNodes, nodeOf, noteRun, offerCost, opened, payOf, playRun,
  promoCost, promote, recruit, rest, setOut, squadOf, take, takeGift, trade, unlocked, wavesOf, withdraw, type Run, type TdSave,
} from '../src/game/games/defense';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { GAMES } from '../src/game/games/common';
import { HOWTO } from '../src/game/games/howto';
import { compactSave } from '../src/game/saveSize';
import { mergeSaves } from '../src/game/saveSync';
import type { Meta, SaveSlot } from '../src/game/types';

const ALL = opened({ wins: 9, diff: 11, seen: RELIC_LIST.map(x => x.id) });
const start = (seed = 7, squad = 'guide', diff = 0, open = ALL) => newRun(seed, squad, diff, open);
/** Uses up the 영입권 on the table (the first candidate that can be paid, else none). */
const settle = (r: Run) => { let g = 30; while (r.offer && g-- > 0) { const k = r.offer.cands.findIndex((_, i) => offerCost(r, i) <= r.balls); recruit(r, k); } };
const win = { win: true, lives: 99, kills: 10, leaked: 0, prizes: 0, t: 80 };
/** Walks the run to a node of a kind on the floor it stands on (battles are won without being played). */
function walkTo(r: Run, kind: string, guard = 60): boolean {
  while (guard-- > 0 && r.stage.k !== 'over') {
    settle(r); const s = r.stage;
    if (s.k === 'map') { const next = nextNodes(r); if (!next.length) return false; const hit = next.find(id => nodeOf(r, id)!.kind === kind); enter(r, hit ?? next[0]!); if (hit !== undefined) return true; }
    else if (s.k === 'battle') endBattle(r, { ...win, lives: r.lives });
    else if (s.k === 'reward') s.picks.forEach((p, i) => { if (p.length && r.stage.k === 'reward') take(r, i, -1); });
    else if (s.k === 'rest') rest(r, 'balls'); else if (s.k === 'gift') takeGift(r, 0); else goOn(r);
  }
  return false;
}
const find = (kind: string, squad = 'guide', diff = 0): Run => { for (let seed = 1; seed < 400; seed++) { const r = start(seed, squad, diff); if (walkTo(r, kind)) return r; } throw new Error('no ' + kind); };

describe('타워 디펜스: fields and waves', () => {
  it('has twelve fields, each sound, with a picture, and three for every floor', () => {
    expect(TD_MAP_LIST.length).toBe(12);
    for (const m of TD_MAP_LIST) { expect(mapProblem(m), m.id).toBeNull(); expect(existsSync(`public/front/maps/${m.id}.png`), m.id).toBe(true); expect(m.ko).toMatch(/[가-힣]/);
      for (const rt of m.routes) for (const [x, y] of routeCells(rt)) expect(cellAt(m, x, y).walk, `${m.id} ${x},${y}`).toBeTruthy(); }
    for (const f of [1, 2, 3]) expect(TD_MAP_LIST.filter(m => m.floor === f).length).toBe(3);
    for (const id of Object.values(BOSS_MAP)) expect(TD_MAPS[id]?.floor).toBe(0);
  });
  it('every field has room to stand: ground on the road and 언덕 beside it', () => {
    for (const m of TD_MAP_LIST) { const cells = m.rows.join(''); expect((cells.match(/\./g) ?? []).length, m.id).toBeGreaterThanOrEqual(6); expect((cells.match(/\^/g) ?? []).length, m.id).toBeGreaterThanOrEqual(6); }
  });
  it('draws waves of known foes for every field, kind and floor, the same for the same seed', () => {
    for (const m of TD_MAP_LIST) for (const kind of ['battle', 'elite', 'boss'] as const) for (const floor of [1, 2, 3, 4]) {
      const ask = { seed: 99, floor, kind, map: m, boss: kind === 'boss' ? 'groudon' : undefined, col: 2 }, w = wavesOf(ask);
      expect(w.length).toBeGreaterThan(3); expect(w).toEqual(wavesOf(ask)); for (const x of w) { expect(FOES[x.sp], x.sp).toBeTruthy(); expect(x.route).toBeLessThan(m.routes.length); expect(x.t).toBeLessThan(LENGTH[kind] + 30); }
      if (kind === 'boss') expect(w.filter(x => x.sp === 'groudon').length).toBe(1);
    }
  });
  it('what flies comes few at a time (nobody can block it)', () => {
    for (const m of TD_MAP_LIST) for (let seed = 1; seed < 30; seed++) for (const x of wavesOf({ seed, floor: 2, kind: 'battle', map: m, col: 3 })) if (FOES[x.sp]!.fly && FOES[x.sp]!.tier === 1) expect(x.n).toBeLessThanOrEqual(3);
  });
});

describe('타워 디펜스: what a run is made of', () => {
  it('소장품: over eighty, each a real item with a Korean name and words, in four tiers', () => {
    expect(RELIC_LIST.length).toBeGreaterThanOrEqual(80); expect(new Set(RELIC_LIST.map(x => x.id)).size).toBe(RELIC_LIST.length);
    for (const x of RELIC_LIST) { expect(koItem(x.id), x.id).toMatch(/[가-힣]/); expect(x.text.length, x.id).toBeGreaterThan(4); expect([1, 2, 3, 4]).toContain(x.tier); if (x.lock) expect(lockText(x.lock)).not.toBe('아직 열리지 않음'); if (x.set) expect(SETS.some(s => s.id === x.set), x.id).toBe(true); }
    for (const t of [1, 2, 3, 4]) expect(RELIC_LIST.filter(x => x.tier === t).length, `tier ${t}`).toBeGreaterThanOrEqual(8);
    for (const s of SETS) expect(RELIC_LIST.filter(x => x.set === s.id).length, s.id).toBeGreaterThanOrEqual(Math.max(...s.steps.map(q => q.need)));
  });
  it('소장품 that cost something say so, and the ones open at the start are enough to play with', () => {
    for (const x of RELIC_LIST.filter(q => q.tier === 4)) expect(x.text, x.id).toMatch(/-|대신|줄|잃|느려|없/);
    expect(opened(undefined).relics.length).toBeGreaterThanOrEqual(50); expect(opened(undefined).squads.length).toBe(3); expect(opened(undefined).diff).toBe(0);
  });
  it('우연한 만남: over thirty, each with a way out that is always open, pictures that exist', () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(30); expect(new Set(EVENTS.map(e => e.id)).size).toBe(EVENTS.length);
    const broke = start(); broke.coins = 0; broke.balls = 0; broke.lives = 1; broke.relics = []; broke.team = [];
    for (const e of EVENTS) { expect(e.choices.length, e.id).toBeGreaterThanOrEqual(2); expect(e.choices.some(c => canChoose(broke, c)), e.id).toBe(true); expect(e.text.length).toBeGreaterThan(10);
      expect(koItem(e.pic) !== e.pic || !!species(e.pic)?.exists, `${e.id} pic ${e.pic}`).toBe(true);
      for (const c of e.choices) { if (c.roll) expect(Math.abs(c.roll.reduce((a, x) => a + x[0], 0) - 1), `${e.id} ${c.ko}`).toBeLessThan(0.001); if (c.get?.id) expect(RELICS[c.get.id], c.get.id).toBeTruthy(); } }
  });
  it('an event never takes the last life', () => {
    for (const e of EVENTS) for (let k = 0; k < e.choices.length; k++) for (let seed = 1; seed <= 6; seed++) { const r = start(seed); settle(r); r.lives = 1; r.coins = 20; r.balls = 20; gainRelic(r, 'leftovers'); r.nodes[0]!.kind = 'event'; r.nodes[0]!.ev = e.id; r.stage = { k: 'map' }; r.at = -1;
      expect(enter(r, r.nodes[0]!.id)).toBe(true); if (canChoose(r, e.choices[k]!)) { expect(choose(r, k)).toBe(true); expect(r.lives, `${e.id} ${k}`).toBeGreaterThanOrEqual(1); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toEqual(JSON.parse(JSON.stringify(r))); } }
  });
  it('분대: eight, each starting with three 영입권 of which one is 고급 (two for the 소수 정예, who take fewer along)', () => {
    expect(SQUADS.length).toBe(8); for (const q of SQUADS) { expect(q.tickets.length).toBe(3); expect(q.tickets.filter(t => t.high).length).toBe(q.id === 'elite' ? 2 : 1); expect(q.ko).toMatch(/분대$/); if (q.lock) expect(lockText(q.lock)).not.toBe('아직 열리지 않음'); }
  });
  it('층의 이변 · 우두머리 · 결말 are all there', () => {
    expect(TWISTS.length).toBeGreaterThanOrEqual(8); expect(MID_BOSSES.length).toBeGreaterThanOrEqual(3); expect(FINAL_BOSSES.length).toBeGreaterThanOrEqual(3);
    for (const b of [...MID_BOSSES, ...FINAL_BOSSES, HIDDEN_BOSS]) { expect(FOES[b]?.tier, b).toBe(3); expect(koSpecies(b)).toMatch(/[가-힣]/); } for (const b of [...FINAL_BOSSES, HIDDEN_BOSS, 'fall']) expect(ENDINGS[b]?.ko, b).toBeTruthy();
    expect(DIFF_TEXT.length).toBe(MAX_DIFF + 1); expect(foeK(MAX_DIFF)).toBeCloseTo(1.5);
  });
  it('a reserve Pokemon stands ready for every 포지션', () => { for (const p of POS) { expect(MONS[RESERVE[p]], p).toBeTruthy(); expect(SUBS[MONS[RESERVE[p]]!.sub]!.pos).toBe(p); } });
});

describe('타워 디펜스: a run', () => {
  it('starts with 영입권 3 (one 고급), 몬스터볼 6, 코인 8, 목숨 6, and a floor of four forks and a fixed end', () => {
    const r = start(3, 'spear'); expect(r.tickets.length).toBe(3); expect(r.balls).toBe(START.balls); expect(r.coins).toBe(START.coins); expect(r.lives).toBe(START.lives); expect(r.floor).toBe(1);
    const cols = Math.max(...r.nodes.map(n => n.col)); expect(cols).toBe(4); expect(r.nodes.filter(n => n.col === cols).length).toBe(1); expect(r.nodes.find(n => n.col === cols)!.kind).toBe('elite');
    for (const n of r.nodes) if (n.col < cols) { expect(n.to.length).toBeGreaterThan(0); for (const t of n.to) expect(nodeOf(r, t)!.col).toBe(n.col + 1); } for (const n of r.nodes) if (n.col > 0) expect(r.nodes.some(q => q.to.includes(n.id))).toBe(true);
    expect(start(3, 'guide').balls).toBe(START.balls + 2);
  });
  it('nothing can be gone to while 영입권 wait; recruiting costs balls by rarity, the reserve none, passing gives one back', () => {
    const r = start(11); expect(nextNodes(r)).toEqual([]); expect(r.offer!.cands.length).toBeGreaterThanOrEqual(3);
    r.offer!.cands.forEach((id, k) => { const c = offerCost(r, k); expect(c).toBe(id === r.offer!.free ? 0 : ballCost(r, id, r.offer!.t.high)); expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(6); });
    const balls = r.balls; expect(recruit(r, -1)).toBe(true); expect(r.balls).toBe(balls + 1); expect(r.tickets.length).toBe(2);
    const k = r.offer!.cands.indexOf(r.offer!.free!); if (k >= 0) { expect(recruit(r, k)).toBe(true); expect(r.balls).toBe(balls + 1); expect(r.team.length).toBe(1); }
    settle(r); expect(r.tickets.length).toBe(0); expect(nextNodes(r).length).toBeGreaterThan(0);
    for (const m of RECRUITS) expect([0, 2, 4, 6][m.rare], m.id).toBe(ballCost({ ...r, relics: [], squad: 'spear' } as Run, m.id));
  });
  it('a 고급 영입권 brings the rare ones, a ball cheaper; nobody is offered twice', () => {
    for (let seed = 1; seed < 40; seed++) { const r = start(seed); while (r.offer) { const o = r.offer; expect(new Set(o.cands).size).toBe(o.cands.length); for (const id of o.cands) expect(r.team.some(m => MONS[m.mon]!.stages[0] === MONS[id]!.stages[0])).toBe(false);
      if (o.t.high) for (const id of o.cands) if (id !== o.free) expect(MONS[id]!.rare).toBeGreaterThanOrEqual(2); recruit(r, o.cands.findIndex((_, i) => offerCost(r, i) <= r.balls)); } }
  });
  it('승급 costs balls, evolves the Pokemon, and a parting line can be told which way to go for two more', () => {
    const r = start(5); settle(r); r.balls = 99; r.team = [{ mon: 'venusaur', e: 0 }, { mon: 'eevee', e: 0 }, { mon: 'talonflame', e: 0 }];
    expect(promoCost(r, 0)).toBe(MONS.venusaur!.rare + 2); expect(promote(r, 0)).toBe(true); expect(r.team[0]!.e).toBe(1); expect(promoCost(r, 0)).toBe(MONS.venusaur!.rare + 3); expect(promote(r, 0)).toBe(true); expect(promoCost(r, 0)).toBe(-1); expect(promote(r, 0)).toBe(false);
    expect(MONS.venusaur!.stages.map(s => s)).toEqual(['bulbasaur', 'ivysaur', 'venusaur']);
    const br = MONS.eevee!.branch!; expect(br.length).toBeGreaterThan(2); promote(r, 1); expect(promoCost(r, 1, br[1])).toBe(promoCost(r, 1) + 2); expect(promote(r, 1, br[1])).toBe(true); expect(r.team[1]!.mon).toBe(br[1]); expect(r.team[1]!.e).toBe(2);
    r.balls = 0; expect(promote(r, 2)).toBe(false); expect(r.team[2]!.e).toBe(0);
  });
  it('the 편성 holds six at first and grows with the 지휘 레벨; those left out stay behind', () => {
    const r = start(9); settle(r); r.team = RECRUITS.slice(0, 9).map(m => ({ mon: m.id, e: 0 as const })); expect(capOf(r)).toBe(6); expect(limitOf(r)).toBe(6); expect(squadOf(r).length).toBe(6);
    expect(setOut(r, 0, true)).toBe(true); expect(squadOf(r)[0]!.mon).toBe(r.team[1]!.mon); r.lv = 5; expect(capOf(r)).toBe(8); expect(limitOf(r)).toBe(7); r.lv = 9; expect(capOf(r)).toBe(10); expect(limitOf(r)).toBe(8);
    expect(LV_BALLS.slice(2).every(n => n >= 3 && n <= 6)).toBe(true); expect(MAX_LV).toBe(10);
  });
  it('a 작전 begins with the lives left and 배치 코스트 22, and lives lost are written at once', () => {
    const r = find('battle'); const cfg = battleCfg(r)!; expect(cfg.cost0).toBe(START.cost); expect(cfg.costRate).toBe(1); expect(cfg.lives).toBe(r.lives); expect(cfg.limit).toBe(limitOf(r)); expect(cfg.team.length).toBe(squadOf(r).length);
    expect(() => newBattle(cfg)).not.toThrow(); leak(r, r.lives - 2); expect(battleCfg(r)!.lives).toBe(cfg.lives! - 2); expect(recruit(r, 0)).toBe(false); expect(promote(r, 0)).toBe(false);
    const back = cleanRun(JSON.parse(JSON.stringify(r)))!; expect(battleCfg(back)).toEqual(battleCfg(r));
  });
  it('winning a 작전 pays TP, coins and 지휘 경험치 and lays out one reward of three; an 긴급 작전 lays out two', () => {
    const r = find('battle'), n = nodeOf(r)!, coins = r.coins; const tp = endBattle(r, { ...win, lives: r.lives }); expect(tp).toBe(PAY.battle); expect(tp).toBe(payOf(r, n)); expect(r.coins).toBeGreaterThan(coins);
    const s = r.stage; if (s.k !== 'reward') throw new Error('no reward'); expect(s.picks.length).toBe(1); expect(s.picks[0]!.length).toBeGreaterThanOrEqual(3); expect(s.picks[0]!.some(o => o.k === 'relic')).toBe(true);
    const had = r.relics.length; expect(take(r, 0, s.picks[0]!.findIndex(o => o.k === 'relic'))).toBe(true); expect(r.relics.length).toBe(had + 1); expect(r.stage.k).toBe('map');
    const e = find('elite'); endBattle(e, { ...win, lives: e.lives }); const es = e.stage; if (es.k !== 'reward') throw new Error('no reward'); expect(es.picks.length).toBe(2); expect(es.picks[0]!.every(o => o.k === 'relic')).toBe(true); expect(es.tp).toBe(PAY.elite);
    take(e, 0, -1); expect(e.stage.k).toBe('reward'); take(e, 1, 0); expect(e.stage.k === 'map' || e.floor === 2).toBe(true);
  });
  it('losing a 작전, or the last life, ends the run with nothing paid', () => {
    const r = find('battle'); expect(endBattle(r, { ...win, win: false, lives: r.lives })).toBe(0); expect(r.stage).toEqual({ k: 'over', win: false, end: 'fall' });
    const q = find('battle'); expect(endBattle(q, { ...win, lives: 0 })).toBe(0); expect(q.stage.k).toBe('over');
  });
  it('the 상인 sells 소장품, 영입권 and 몬스터볼, and keeps coins that grow by half', () => {
    const r = find('shop'), s = r.stage; if (s.k !== 'shop') throw new Error('no shop'); expect(s.wares.some(w => w.o.k === 'relic')).toBe(true); expect(s.wares.filter(w => w.o.k === 'ticket').length).toBe(2);
    r.coins = 0; expect(buy(r, 0)).toBe(false); r.coins = 40; const had = r.relics.length, w = s.wares.findIndex(q => q.o.k === 'relic'); expect(buy(r, w)).toBe(true); expect(r.coins).toBe(40 - s.wares[w]!.price); expect(r.relics.length).toBe(had + 1); expect(buy(r, w)).toBe(false);
    const balls = r.balls, c = r.coins; expect(buyBalls(r, 2)).toBe(true); expect(r.balls).toBe(balls + 2); expect(r.coins).toBe(c - 2 * ballPrice(r)); expect(buyBalls(r, 9)).toBe(false); expect(buyBalls(r, 0.5)).toBe(false);
    r.coins = 30; expect(deposit(r, BANK_MAX + 1)).toBe(false); expect(deposit(r, 8)).toBe(true); expect(r.bank).toBe(8); expect(r.coins).toBe(22); goOn(r);
    r.nodes = r.nodes.map(n => ({ ...n })); expect(walkTo(r, 'shop') || true).toBe(true); if (r.stage.k === 'shop') { expect(r.bank).toBe(12); expect(withdraw(r)).toBe(true); expect(r.bank).toBe(0); }
  });
  it('the 쉼터 gives lives back, or balls, or a 승급 for nothing', () => {
    const a = find('rest'); a.lives = a.maxLives; expect(rest(a, 'heal')).toBe(false); a.lives = 1; expect(rest(a, 'heal')).toBe(true); expect(a.lives).toBe(1 + REST.lives); expect(a.stage.k).not.toBe('rest');
    const b = find('rest'), balls = b.balls; expect(rest(b, 'balls')).toBe(true); expect(b.balls).toBe(balls + REST.balls);
    const c = find('rest'), i = c.team.findIndex(m => m.e < 2), cb = c.balls; expect(rest(c, 'train', i)).toBe(true); expect(c.team[i]!.e).toBe(1); expect(c.balls).toBe(cb);
  });
  it('a 선물 is one of three 소장품; a 맞바꾸기 gives one of one\'s own for one of three', () => {
    const g = find('gift'), s = g.stage; if (s.k !== 'gift') throw new Error('no gift'); expect(s.offers.length).toBe(3); expect(s.offers.every(o => o.k === 'relic')).toBe(true); const had = g.relics.length; expect(takeGift(g, 1)).toBe(true); expect(g.relics.length).toBe(had + 1);
    const t = find('trade'), ts = t.stage; if (ts.k !== 'trade') throw new Error('no trade'); t.relics = []; gainRelic(t, 'leftovers'); expect(canTrade(t)).toEqual(['leftovers']); expect(trade(t, 'choiceband', 0)).toBe(false);
    const want = ts.offers[0]!; expect(trade(t, 'leftovers', 0)).toBe(true); expect(t.relics).toEqual([want]); expect(t.stage.k).toBe('map');
  });
  it('난이도 adds its constraints one by one', () => {
    expect(start(1, 'spear', 1).balls).toBe(START.balls - 1); expect(start(1, 'spear', 3).lives).toBe(START.lives - 1); expect(start(1, 'spear', 8).maxLives).toBe(START.lives - 2);
    expect(start(1, 'spear', 5).twist).not.toBe('calm'); expect(start(1, 'spear', 4).twist).toBe('calm');
    const r6 = start(4, 'spear', 6); expect(r6.nodes.filter(n => n.col === 2).every(n => n.kind !== 'battle')).toBe(true);
    const r = find('battle', 'spear', 10), n = nodeOf(r)!; expect(payOf(r, n)).toBe(Math.round((PAY.battle * 1.6) / 10) * 10); expect(battleCfg(r)!.foe!.hp).toBeCloseTo(1.5); expect(battleCfg(r)!.waves.every(w => (w.x?.leak ?? 1) >= 2 || FOES[w.sp]!.tier === 3 || w.x?.bonus)).toBe(true);
    expect(newRun(1, 'guide', 7, opened(undefined)).diff).toBe(0); // a 난이도 not opened yet cannot be asked for
    expect(newRun(1, 'relic', 0, opened(undefined)).squad).toBe('guide');
  });
  it('three floors: an 우두머리 ends the second and one of three the third; then it is over', () => {
    const r = start(21); let mid = '', guard = 300;
    while (r.stage.k !== 'over' && guard-- > 0) { settle(r); const s = r.stage;
      if (s.k === 'map') { const next = nextNodes(r); enter(r, next[0]!); } else if (s.k === 'battle') { const n = nodeOf(r)!; if (n.kind === 'boss' && r.floor === 2) { mid = n.boss!; expect(n.map).toBe(BOSS_MAP.mid); } if (n.kind === 'boss' && r.floor === 3) { expect(n.boss).toBe(r.final); expect(n.map).toBe(BOSS_MAP.final); } endBattle(r, { ...win, lives: r.lives }); }
      else if (s.k === 'reward') s.picks.forEach((p, i) => { if (p.length && r.stage.k === 'reward') take(r, i, -1); }); else if (s.k === 'rest') rest(r, 'balls'); else if (s.k === 'gift') takeGift(r, 0); else goOn(r); }
    expect(MID_BOSSES).toContain(mid); expect(r.floor).toBe(3); expect(r.stage).toEqual({ k: 'over', win: true, end: r.final }); expect(r.stats.boss).toEqual([mid, r.final]); expect(r.stats.tp).toBeGreaterThan(PAY.mid + PAY.final);
  });
  it('with the 쐐기돌 a hidden floor follows, and its end is another ending', () => {
    const r = start(21); gainRelic(r, 'oddkeystone'); let guard = 300;
    while (r.stage.k !== 'over' && guard-- > 0) { settle(r); const s = r.stage; if (s.k === 'map') enter(r, nextNodes(r)[0]!); else if (s.k === 'battle') endBattle(r, { ...win, lives: r.lives }); else if (s.k === 'reward') s.picks.forEach((p, i) => { if (p.length && r.stage.k === 'reward') take(r, i, -1); }); else if (s.k === 'rest') rest(r, 'balls'); else if (s.k === 'gift') takeGift(r, 0); else goOn(r); }
    expect(r.floor).toBe(4); expect(r.stage).toEqual({ k: 'over', win: true, end: HIDDEN_BOSS }); expect(r.stats.boss[2]).toBe(HIDDEN_BOSS); expect(RELICS.oddkeystone!.key).toBe(true); expect(start(1).pool).not.toContain('oddkeystone');
  });
  it('is the same run from the same seed, and every step of it can be kept and read back', () => {
    const a = playRun(start(77), true, 5), b = playRun(start(77), true, 5); expect(a).toEqual(b); expect(a.battles.length).toBeGreaterThan(2);
    const r = start(78); let guard = 300, seen = new Set<string>();
    while (r.stage.k !== 'over' && guard-- > 0) { const copy = JSON.parse(JSON.stringify(r)); expect(cleanRun(copy), r.stage.k).toEqual(JSON.parse(JSON.stringify(r))); seen.add(r.stage.k); if (r.offer) { settle(r); continue; } const s = r.stage;
      if (s.k === 'map') { const next = nextNodes(r), want = next.find(id => !seen.has(nodeOf(r, id)!.kind === 'elite' || nodeOf(r, id)!.kind === 'boss' ? 'x' : nodeOf(r, id)!.kind)) ?? next[0]!; enter(r, want); } else if (s.k === 'battle') endBattle(r, { ...win, lives: r.lives });
      else if (s.k === 'reward') take(r, s.picks.findIndex(p => p.length), 0); else if (s.k === 'event') { if (!s.said) { const e = EVENTS.find(q => q.id === nodeOf(r)!.ev)!; const k = e.choices.findIndex(c => canChoose(r, c)); choose(r, k); } else goOn(r); } else if (s.k === 'rest') rest(r, 'balls'); else if (s.k === 'gift') takeGift(r, 0); else goOn(r); }
    expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); expect(seen.size).toBeGreaterThanOrEqual(5);
  });
  it('keeps who did how much: the last 작전 and the whole run, one row a line, through a reload', () => {
    const row = (mon: string, form: string, n: number) => ({ mon, form, kills: n, dealt: n * 100, healed: n, taken: n * 10, blocked: 1 }), r = start(12); r.team = [{ mon: 'ralts', e: 1 }, { mon: 'comfey', e: 0 }]; const fight = (t: ReturnType<typeof row>[]) => { r.offer = null; r.tickets = []; r.nodes[0]!.kind = 'battle'; r.nodes[0]!.map = TD_MAP_LIST[0]!.id; r.cur = r.nodes[0]!.id; r.stage = { k: 'battle' }; endBattle(r, { ...win, lives: r.lives, t: 80.4, team: t }); };
    fight([row('ralts', 'kirlia', 3), row('comfey', 'comfey', 1)]); r.team[0] = { mon: 'gallade', e: 2 }; fight([row('gallade', 'gallade', 5)]);
    expect(r.last).toEqual({ t: 80, win: true, team: [row('gallade', 'gallade', 5)] }); expect(r.tally!.map(q => [q.mon, q.form, q.kills, q.dealt, q.blocked])).toEqual([['gallade', 'gallade', 8, 800, 2], ['comfey', 'comfey', 1, 100, 1]]);
    const kept = JSON.parse(JSON.stringify(r)) as Run; expect(cleanRun(JSON.parse(JSON.stringify(r)))).toEqual(kept);
    const bad = cleanRun({ ...JSON.parse(JSON.stringify(r)), tally: [{ mon: 'missingno' }], last: 'x' })!; expect(bad).toBeTruthy(); expect(bad.tally).toBeUndefined(); expect(bad.last).toBeUndefined(); const old = JSON.parse(JSON.stringify(r)); delete old.tally; delete old.last; expect(cleanRun(old)).toBeTruthy();
    const p = start(77); playRun(p, true, 5); expect(p.tally!.length).toBeGreaterThan(3); expect(p.tally!.reduce((a, q) => a + q.kills, 0)).toBeLessThanOrEqual(p.stats.kills); expect(cleanRun(JSON.parse(JSON.stringify(p)))!.tally).toEqual(JSON.parse(JSON.stringify(p.tally)).map((q: Record<string, number>) => ({ ...q, healed: Math.round(q.healed!), dealt: Math.round(q.dealt!), taken: Math.round(q.taken!) })));
  });
  it('a run from elsewhere, or one that was changed by hand, is dropped', () => {
    const r = JSON.parse(JSON.stringify(start(5))) as Run; for (const bad of [null, {}, 5, 'x', { ...r, v: 2 }, { ...r, squad: 'nobody' }, { ...r, lives: 99 }, { ...r, balls: -1 }, { ...r, team: [{ mon: 'missingno', e: 0 }] }, { ...r, relics: ['nothing'] }, { ...r, nodes: [] }, { ...r, stage: { k: 'endless' } }, { ...r, floor: 9 }, { ...r, final: 'mew' }]) expect(cleanRun(bad)).toBeNull();
    expect(cleanRun({ normal: [3, 3], team: ['pikachu'] })).toBeNull(); // the tower defense before the remake kept something else under another key
  });
  it('never goes on for ever: no endless mode, a run is at most four floors', () => {
    expect(JSON.stringify(Object.keys(start(1)))).not.toMatch(/endless/); for (let seed = 1; seed <= 12; seed++) { const p = playRun(start(seed), false, seed); expect(p.floor).toBeLessThanOrEqual(4); expect(p.nodes).toBeLessThan(40); }
  });
});

describe('타워 디펜스: what stays', () => {
  it('writes what a run found as it goes, and how it ended once', () => {
    const save: TdSave = {}, r = start(21) as Run & { done?: boolean }; gainRelic(r, 'leftovers'); r.evs.push('berrytree'); noteRun(save, r); expect(save.seen).toEqual(['leftovers']); expect(save.evs).toEqual(['berrytree']); expect(save.runs).toBeUndefined();
    r.stats.boss.push('entei', 'kyogre'); r.stats.kills = 120; r.floor = 3; r.diff = 2; r.stage = { k: 'over', win: true, end: 'kyogre' }; noteRun(save, r); noteRun(save, r);
    expect(save).toMatchObject({ runs: 1, wins: 1, diff: 3, ends: ['kyogre'], boss: ['entei', 'kyogre'], floor: 3, kills: 120 });
    const lost = start(22) as Run & { done?: boolean }; lost.stage = { k: 'over', win: false, end: 'fall' }; noteRun(save, lost); expect(save.runs).toBe(2); expect(save.wins).toBe(1); expect(save.ends).toEqual(['kyogre']);
  });
  it('opens 분대, 난이도 and 소장품 by what was done; the Pokemon are all there from the start', () => {
    expect(unlocked({}, 'w1')).toBe(false); expect(unlocked({ wins: 1 }, 'w1')).toBe(true); expect(unlocked({ diff: 2 }, 'd2')).toBe(false); expect(unlocked({ diff: 3 }, 'd2')).toBe(true); expect(unlocked({ seen: Array(30).fill('x') }, 'r30')).toBe(true); expect(unlocked({ ends: ['mewtwo'] }, 'e:mewtwo')).toBe(true);
    expect(opened({ wins: 1 }).squads).toContain('range'); expect(opened({ diff: 4 }).diff).toBe(4); expect(opened({ diff: 99 }).diff).toBe(MAX_DIFF); expect(RECRUITS.length).toBeGreaterThanOrEqual(100); expect(FINALS.length).toBe(120);
    expect(opened({ wins: 9, diff: 11, seen: RELIC_LIST.map(x => x.id), ends: [...FINAL_BOSSES, HIDDEN_BOSS] }).relics.length).toBe(RELIC_LIST.length);
  });
  const slot = (meta: Partial<Meta>, at = 1000): SaveSlot => ({ slot: 0, character: { name: '레드', avatar: 'hero_m' }, meta: { seen: [], caught: [], starters: ['bulbasaur'], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, ...meta }, updatedAt: at, version: 5 });
  it('two devices\' records add up', () => {
    const base = slot({ td: { wins: 1, runs: 2, diff: 1, seen: ['leftovers'], kills: 100 } }), a = slot({ td: { wins: 2, runs: 3, diff: 3, seen: ['leftovers', 'choiceband'], ends: ['kyogre'], kills: 180 } }, 2000), b = slot({ td: { wins: 1, runs: 4, diff: 1, seen: ['leftovers', 'lifeorb'], evs: ['cart'], kills: 150, floor: 2 } }, 3000);
    const td = mergeSaves(base, a, b).slot.meta.td!; expect(td.wins).toBe(2); expect(td.runs).toBe(5); expect(td.diff).toBe(3); expect([...td.seen!].sort()).toEqual(['choiceband', 'leftovers', 'lifeorb']); expect(td.ends).toEqual(['kyogre']); expect(td.evs).toEqual(['cart']); expect(td.kills).toBe(230); expect(td.floor).toBe(2);
  });
  it('the records of the tower defense before the remake are dropped from the save', () => {
    const s = slot({ td: { normal: [3, 3, 2], hard: [1], endless: 14, clears: 3, top: 2, best: 9, team: ['pikachu'], wins: 2 } as unknown as TdSave }); compactSave(s); expect(s.meta.td).toEqual({ wins: 2 });
    const old = slot({ td: { normal: [3], clears: 1 } as unknown as TdSave }); compactSave(old); expect(old.meta.td).toBeUndefined();
  });
  it('the old achievements stay but cannot be earned; the new ones read the new records', () => {
    const meta = slot({ td: { wins: 5, diff: 11, ends: ['groudon', 'kyogre', 'rayquaza', 'mewtwo'], seen: Array.from({ length: 60 }, (_, i) => 'r' + i), kills: 3000, normal: [3, 3, 3, 3, 3, 3, 3, 3], clears: 9, top: 5, endless: 40 } as unknown as TdSave }).meta;
    for (const id of ['td-all', 'td-hard', 'td-endless', 'td-clear', 'td-asc']) { const a = ACHIEVEMENTS.find(q => q.id === id)!; expect(a, id).toBeTruthy(); expect(a.legacy).toBe(true); expect(a.check(meta)).toBe(false); expect(a.desc).toMatch(/지금은 얻을 수 없는 업적/); }
    for (const id of ['tdx-win', 'tdx-win5', 'tdx-diff5', 'tdx-diff10', 'tdx-ends', 'tdx-relics', 'tdx-kills']) { const a = ACHIEVEMENTS.find(q => q.id === id)!; expect(a, id).toBeTruthy(); expect(a.check(meta)).toBe(true); expect(a.check(slot({}).meta)).toBe(false); }
  });
  it('the explanation says the numbers the game uses', () => {
    const text = HOWTO.defense.flatMap(s => s.lines).join('\n'); expect(GAMES.defense.machine).toBe(true);
    for (const n of [PAY.battle, PAY.elite, PAY.mid, PAY.final, PAY.hidden]) expect(text).toContain(n.toLocaleString('en-US')); expect(text).toMatch(new RegExp(`${START.cost}(으)?로 시작`)); expect(text).toContain(`목숨 ${START.lives}`); expect(text).toContain(`몬스터볼 ${START.balls}개`); expect(text).toContain(`코인 ${START.coins}`);
    expect(text).toContain(`목숨 ${REST.lives}`); expect(text).toContain(`몬스터볼 ${REST.balls}개`); expect(text).toContain('0 · 2 · 4 · 6'); expect(text).toContain('6%'); expect(text).toContain('언덕 칸'); expect(text).not.toMatch(/둔덕|기운|끝없는/);
  });
});

describe.skipIf(!process.env.TDBAL)('타워 디펜스: balance (TDBAL=1)', () => {
  it('balance: how often players made of rules get to the end', () => {
    const N = Number(process.env.N ?? 60), careful = !process.env.CASUAL, diff = Number(process.env.ASC ?? 0); let wins = 0, t = 0, nb = 0, tp = 0, bin = 0, bout = 0, bleft = 0, bheld = 0, tw = 0, tpw = 0, e2 = 0; const rows: string[] = [], why: string[] = [], ends: Record<string, number> = {};
    for (let i = 0; i < N; i++) { const r = newRun(1000 + i * 77, 'guide', diff, ALL), p = playRun(r, careful, i + 1); if (p.win) { wins++; tpw += p.tp; tw += p.battles.reduce((a, q) => a + q.t, 0); } bin += p.balls.in; bout += p.balls.out; bleft += p.balls.left; bheld += p.balls.held.reduce((a, q) => a + q, 0) / Math.max(1, p.balls.held.length); e2 += r.team.filter(m => m.e >= 2).length / Math.max(1, r.team.length); ends[p.end] = (ends[p.end] ?? 0) + 1; tp += p.tp; for (const b of p.battles) { t += b.t; nb++; if (b.lost) why.push(`${b.kind}${b.floor} ${b.map} -${b.lost} [${b.leaks.join(' ')}] ${b.team}`); }
      rows.push(`${p.win ? 'W' : 'L'} ${p.end} f${p.floor} lv${p.lv} lives ${p.lives} team ${p.team} rel ${p.relics} tp ${p.tp} | ${p.battles.map(b => `${b.kind[0]}${b.floor}:${Math.round(b.t)}${b.lost ? '-' + b.lost : ''}${b.win ? '' : 'X'}`).join(' ')}`); }
    console.log(rows.join('\n')); if (process.env.WHY) console.log(why.join('\n'));
    console.log(`${careful ? 'careful' : 'casual'} 난이도 ${diff}: wins ${wins} / ${N} (${Math.round((wins / N) * 100)}%), a battle ${Math.round(t / Math.max(1, nb))} s, ${(nb / N).toFixed(1)} battles and ${Math.round(tp / N)} TP a run, ends ${JSON.stringify(ends)}\n  몬스터볼 a run: in ${(bin / N).toFixed(1)} (+${START.balls} at the start), out ${(bout / N).toFixed(1)}, left at the end ${(bleft / N).toFixed(1)}, held going into a battle ${(bheld / N).toFixed(1)}, team at 승급 2: ${Math.round((e2 / N) * 100)}%\n  a won run: ${wins ? Math.round(tpw / wins) : 0} TP in ${wins ? Math.round(tw / wins) : 0} s of battle = ${wins ? Math.round(tpw / wins / (tw / wins / 60)) : 0} TP a minute; all runs: ${Math.round(tp / (t / 60))} TP a minute of battle`); expect(N).toBeGreaterThan(0);
  });
});
