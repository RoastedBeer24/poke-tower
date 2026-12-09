// The owner's 35 new moves (game/battle/newMoves.ts): data, Korean text, learners, each effect, and a save/reload fuzz.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { Dex, koMove, koMoveDesc, levelMoves, tmMoves, species } from '../src/game/dex';
import { NEW_MOVES, NEW_LEVEL_MOVES, NEW_MACHINE_MOVES, healthScore } from '../src/game/battle/newMoves';
import { estimateDamage } from '../src/game/battle/calc';
import { parseLog } from '../src/game/battle/text';
import { check, clone, seeds, ALL_ON } from './fuzzHarness';
import type { ControllerConfig } from '../src/game/battle/controller';

const G = { mega: false, z: false, dmax: false, tera: false };
const mon = (sp: string, moves: string[], extra: { ability?: string; item?: string; level?: number } = {}) =>
  createMon(sp, { level: extra.level ?? 50, ability: extra.ability, moves, item: extra.item, rng: new Rng(1), shinyChance: 0 });
const session = (a: ReturnType<typeof mon>[], b: ReturnType<typeof mon>[], seed = 4) => new BattleSession({ player: a, enemy: b, gimmicks: G, seed, kind: 'trainer' });
const log = (s: BattleSession) => s.battle.log.join('\n');
const IDS = Object.keys(NEW_MOVES);

describe('the owner\'s new moves', () => {
  it('35 moves with unique numbers, Korean names without spaces and descriptions', () => {
    expect(IDS.length).toBe(35);
    expect(new Set(IDS.map(id => NEW_MOVES[id].num)).size).toBe(35);
    for (const id of IDS) {
      const m = Dex.moves.get(id);
      expect(m.exists, id).toBe(true);
      expect(Dex.toID(m.name), id).toBe(id);
      expect(koMove(id), id).not.toMatch(/\s|^[A-Za-z]/);
      expect(koMoveDesc(id), id).toMatch(/[가-힣]/);
    }
    expect(Dex.moves.get('itsen')).toMatchObject({ basePower: 60, accuracy: 95, priority: 2, pp: 5 });
    expect(Dex.moves.get('purifybubble').basePower).toBe(80);
    expect(Dex.moves.get('thunderarrow').accuracy).toBe(100);
    expect(Dex.moves.get('polarspear')).toMatchObject({ accuracy: 95, secondary: { chance: 50, status: 'frz' } });
    expect(Dex.moves.get('terrorgas').accuracy).toBe(55);
    expect(Dex.moves.get('ripoff')).toMatchObject({ basePower: 65, category: 'Physical' });
    expect(Dex.moves.get('forestrap').type).toBe('Grass');
    expect(Dex.moves.get('thunderreverb').flags.sound).toBe(1);
    expect(Dex.moves.get('timerecall')).toMatchObject({ priority: -1, pp: 1 });
  });

  it('learners: every listed species exists and learns it (lore picks, owner-reviewed)', () => {
    for (const [id, rows] of Object.entries(NEW_LEVEL_MOVES)) for (const [lv, m] of rows) expect(levelMoves(id), `${id} ${m}`).toContainEqual([lv, m]);
    for (const [id, ms] of Object.entries(NEW_MACHINE_MOVES)) for (const m of ms) expect(tmMoves(id), `${id} ${m}`).toContain(m);
    expect(levelMoves('regieleki').map(([, m]) => m)).toContain('itsen');
    expect(levelMoves('lugia').map(([, m]) => m)).toContain('stormdive');
    expect(tmMoves('tornadus')).toContain('stormdive');
    expect(tmMoves('zapdosgalar')).not.toContain('stormdive'); // no wings to fly with, no wind
    expect(levelMoves('celebi').map(([, m]) => m)).toContain('timerecall');
    for (const sp of Object.keys(NEW_LEVEL_MOVES)) expect(species(sp).exists, sp).toBe(true);
  });

  it('일섬 (+2) goes before Quick Attack even from a slow user', () => {
    const s = session([mon('manectric', ['itsen'], { level: 5 })], [mon('regieleki', ['quickattack'])]);
    s.battle.makeChoices('move 1', 'move 1');
    expect(log(s).indexOf('|move|p1a: m0|Itsen')).toBeGreaterThan(0);
    expect(log(s).indexOf('|move|p1a: m0|Itsen')).toBeLessThan(log(s).indexOf('|move|p2a: m0|Quick Attack'));
  });

  it('홍련의불꽃: recharge only when the target is still standing', () => {
    const tough = session([mon('houndoom', ['crimsonlotus'])], [mon('blissey', ['calmmind'])]);
    tough.battle.makeChoices('move 1', 'move 1');
    expect(tough.battle.p1.active[0]!.volatiles['mustrecharge']).toBeTruthy();
    const frail = session([mon('houndoom', ['crimsonlotus'], { level: 100 })], [mon('ferroseed', ['protect'], { level: 5 }), mon('blissey', ['calmmind'])]);
    frail.battle.makeChoices('move 1', 'move 1');
    expect(frail.battle.p1.active[0]!.volatiles['mustrecharge']).toBeFalsy();
  });

  it('정화의물방울 makes the target pure Water', () => {
    const s = session([mon('suicune', ['purifybubble'])], [mon('blissey', ['calmmind'])]);
    s.battle.makeChoices('move 1', 'move 1');
    expect(s.battle.p2.active[0]!.getTypes()).toEqual(['Water']);
  });

  it('포레스트랩 traps and adds Grass', () => {
    const s = session([mon('trevenant', ['forestrap'])], [mon('blissey', ['calmmind'])], 5);
    s.battle.makeChoices('move 1', 'move 1');
    const b = s.battle.p2.active[0]!;
    expect(b.getTypes()).toContain('Grass');
    expect(b.volatiles['partiallytrapped']).toBeTruthy();
  });

  it('잡아뜯기: the item stays but does nothing; x1.5 against a holder', () => {
    const s = session([mon('scizor', ['ripoff'])], [mon('hippowdon', ['slackoff'], { item: 'leftovers' })]);
    s.battle.makeChoices('move 1', 'move 1');
    const b = s.battle.p2.active[0]!;
    expect(b.hp).toBeGreaterThan(0);
    expect(b.item).toBe('leftovers');
    expect(b.ignoringItem()).toBe(true);
    expect(log(s)).not.toMatch(/-heal.*Leftovers/);
    const lines = parseLog(s.battle.log, (sd, i) => `${sd}${i}`, 'p1').filter(l => l.t === 'msg').map(l => (l as { text: string }).text).join('\n');
    expect(lines).toMatch(/잡아뜯겨/);
    const side = { mon: mon('scizor', ['ripoff']), ability: 'technician', item: '', hpPct: 1 };
    const foe = (item: string) => ({ mon: mon('blissey', ['calmmind']), ability: 'naturalcure', item, hpPct: 1 });
    expect(estimateDamage('ripoff', side, foe('leftovers'))!.max).toBeGreaterThan(estimateDamage('ripoff', side, foe(''))!.max * 1.4);
  });

  it('잡아뜯기 is stopped by Sticky Hold and never takes a Mega Stone', () => {
    const s = session([mon('scizor', ['ripoff'])], [mon('muk', ['calmmind'], { ability: 'stickyhold', item: 'leftovers' })]);
    s.battle.makeChoices('move 1', 'move 1');
    expect(s.battle.p2.active[0]!.ignoringItem()).toBe(false);
    const m = session([mon('scizor', ['ripoff'])], [mon('gyarados', ['calmmind'], { item: 'gyaradosite' })]);
    m.battle.makeChoices('move 1', 'move 1');
    expect(m.battle.p2.active[0]!.m.ripped).toBeUndefined();
  });

  it('스텔스틸 lays Steelsurge', () => {
    const s = session([mon('copperajah', ['stealsteel'])], [mon('blissey', ['calmmind'])]);
    s.battle.makeChoices('move 1', 'move 1');
    expect(s.battle.p2.sideConditions['gmaxsteelsurge']).toBeTruthy();
  });

  it('밤의장막 opens Wonder Room and Magic Room together', () => {
    const s = session([mon('darkrai', ['nightveil'])], [mon('blissey', ['calmmind'])]);
    s.battle.makeChoices('move 1', 'move 1');
    expect(Object.keys(s.battle.field.pseudoWeather).sort()).toEqual(['magicroom', 'wonderroom']);
  });

  it('통찰의일격 fails on a status move; 서든이터 only on the first turn out', () => {
    const s = session([mon('espeon', ['insightstrike'])], [mon('blissey', ['calmmind'])]);
    s.battle.makeChoices('move 1', 'move 1');
    expect(s.battle.p2.active[0]!.hp).toBe(s.battle.p2.active[0]!.maxhp);
    const e = session([mon('mawile', ['suddeneater'])], [mon('blissey', ['calmmind'])]);
    e.battle.makeChoices('move 1', 'move 1');
    const hp1 = e.battle.p2.active[0]!.hp;
    expect(hp1).toBeLessThan(e.battle.p2.active[0]!.maxhp);
    e.battle.makeChoices('move 1', 'move 1');
    expect(e.battle.p2.active[0]!.hp).toBe(hp1);
  });

  it('고열맹독 x1.5 against a poisoned target (preview)', () => {
    const side = { mon: mon('salazzle', ['hottoxic']), ability: 'oblivious', item: '', hpPct: 1 };
    const foe = (status: string) => ({ mon: mon('snorlax', ['rest']), ability: 'immunity', item: '', hpPct: 1, status });
    expect(estimateDamage('hottoxic', side, foe('tox'))!.max).toBeGreaterThan(estimateDamage('hottoxic', side, foe(''))!.max * 1.4);
  });

  it('폴라스피어 fails when hit first', () => {
    const s = session([mon('glaceon', ['polarspear'])], [mon('weavile', ['iceshard'])]);
    s.battle.makeChoices('move 1', 'move 1');
    expect(log(s)).toMatch(/\|cant\|p1a: m0\|Polar Spear/);
  });

  it('타임리콜: back to the healthiest of the last 3 turns; fails when now is healthiest', () => {
    expect(healthScore({ hp: 50, mh: 100, st: '', b: {}, c: 0 })).toBeGreaterThan(healthScore({ hp: 60, mh: 100, st: 'tox', b: {}, c: 0 }));
    const s = session([mon('celebi', ['timerecall'])], [mon('weavile', ['knockoff'])], 7);
    s.battle.makeChoices('move 1', 'move 1'); // hit first (Weavile is faster), then back to the start of the battle
    const c = s.battle.p1.active[0]!;
    expect(log(s)).toMatch(/-activate\|p1a: m0\|move: Time Recall/);
    expect(c.hp).toBe(c.maxhp);
    const calm = session([mon('celebi', ['timerecall'])], [mon('blissey', ['calmmind'])], 7);
    calm.battle.makeChoices('move 1', 'move 1'); // nothing healthier than now
    expect(log(calm)).toMatch(/\|-fail\|p1a: m0/);
  });

  it('AI: uses 타임리콜 when it was healthier a turn ago', async () => {
    const { chooseAI } = await import('../src/game/battle/ai');
    const s = session([mon('weavile', ['knockoff'])], [mon('celebi', ['timerecall', 'calmmind'])], 7);
    s.battle.makeChoices('move 1', 'move 2'); // Celebi is hit
    const acts = chooseAI(s, 'p2', new Rng(3), 3);
    expect(acts[0]).toMatchObject({ kind: 'move', slot: 0 });
  });

  it('battle fuzz: every new move saves, resumes and plays out the same', () => {
    const sets: [string, string[]][] = [
      ['regieleki', ['itsen', 'thunderreverb', 'flashbang', 'thunderarrow']], ['suicune', ['purifybubble', 'curerain', 'waveslice', 'freezegrowl']],
      ['gallade', ['insightstrike', 'aeroturn', 'kingsword', 'frostsword']], ['chandelure', ['strangelamp', 'crimsonlotus', 'hottoxic', 'terrorgas']],
      ['frosmoth', ['icedance', 'bugsstruggle', 'jetwing', 'stealthflying']], ['lugia', ['stormdive', 'psychojump', 'timerecall', 'psychout']],
      ['darkrai', ['nightveil', 'throwshuriken', 'mysticreturn', 'magicalmelody']], ['shiftry', ['verdantstorm', 'forestrap', 'ripoff', 'stealsteel']],
      ['glaceon', ['polarspear', 'piercedrill', 'suddeneater', 'timerecall']],
    ];
    const team = sets.map(([sp, moves], i) => ({ ...mon(sp, moves, { item: ['leftovers', 'lifeorb', 'choicescarf', ''][i % 4] }) }));
    const problems: string[] = [];
    for (let r = 0; r < seeds(2, 6); r++) for (const doubles of [false, true]) {
      const n = doubles ? 4 : 3;
      const p1 = [...team.slice(r % team.length), ...team].slice(0, n), p2 = [...team.slice((r + 4) % team.length), ...team].slice(0, n);
      const seed = 7000 + r * 13 + (doubles ? 1 : 0);
      const make = (): ControllerConfig => ({ p1: clone(p1), p2: clone(p2), kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 3 } });
      check(`new moves ${doubles ? 'doubles' : 'singles'} ${r}`, { make }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 300_000);
});
