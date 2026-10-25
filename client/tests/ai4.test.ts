import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { ALL_SPECIES } from '../src/game/dex';

const NO_G = { mega: false, z: false, dmax: false, tera: false };
const firstChoice = (s: BattleSession, skill: number) => chooseAI(s, 'p2', new Rng(1), skill)[0];

it('status and field moves: used when useful, skipped when redundant', () => {
  const rng = new Rng(3);
  const foe = () => createMon('machamp', { level: 50, rng, moves: ['closecombat'] });
  // Will-O-Wisp on a physical attacker beats a weak attack; not on a burned / Fire target.
  const me = () => createMon('sableye', { level: 50, rng, moves: ['willowisp', 'scratch'] });
  let s = new BattleSession({ player: [foe()], enemy: [me()], gimmicks: NO_G, seed: 1, kind: 'trainer' });
  expect(firstChoice(s, 3)).toMatchObject({ kind: 'move', slot: 0 });
  s.battle.p1.active[0].setStatus('brn');
  expect(firstChoice(s, 3)).toMatchObject({ kind: 'move', slot: 1 });
  s = new BattleSession({ player: [createMon('arcanine', { level: 50, rng, moves: ['bite'] })], enemy: [me()], gimmicks: NO_G, seed: 1, kind: 'trainer' });
  expect(firstChoice(s, 3)).toMatchObject({ slot: 1 });
  // Rain with a water team; not again while it rains.
  const rain = () => { const m = createMon('pelipper', { level: 50, rng, moves: ['raindance', 'peck'] }); m.ability = 'keeneye'; return m; };
  s = new BattleSession({ player: [createMon('snorlax', { level: 50, rng, moves: ['tackle'] })], enemy: [rain(), createMon('kingdra', { level: 50, rng })], gimmicks: NO_G, seed: 1, kind: 'trainer' });
  expect(firstChoice(s, 3)).toMatchObject({ slot: 0 });
  s.battle.field.setWeather('raindance', s.battle.p2.active[0]);
  expect(firstChoice(s, 3)).toMatchObject({ slot: 1 });
});

it('tera to shed a weakness only when it matters (skill 3); the last Pokemon always uses it', () => {
  const rng = new Rng(5);
  // Garchomp facing a strong Ice attack: Tera Steel takes the hit.
  const chomp = () => { const m = createMon('garchomp', { level: 50, rng, moves: ['earthquake'] }); m.teraType = 'Steel'; return m; };
  const s = new BattleSession({ player: [createMon('glaceon', { level: 60, rng, moves: ['icebeam'] })], enemy: [chomp(), createMon('rattata', { level: 5, rng })], gimmicks: { ...NO_G, tera: true }, seed: 1, kind: 'trainer', enemyGimmicks: true });
  expect(firstChoice(s, 3)).toMatchObject({ gimmick: 'terastallize' });
  // No danger: keep it for later.
  const calm = new BattleSession({ player: [createMon('magikarp', { level: 5, rng, moves: ['splash'] })], enemy: [chomp(), createMon('rattata', { level: 5, rng })], gimmicks: { ...NO_G, tera: true }, seed: 1, kind: 'trainer', enemyGimmicks: true });
  expect(firstChoice(calm, 3)).not.toHaveProperty('gimmick', 'terastallize');
  const ace = new BattleSession({ player: [createMon('magikarp', { level: 5, rng, moves: ['splash'] })], enemy: [chomp()], gimmicks: { ...NO_G, tera: true }, seed: 1, kind: 'trainer', enemyGimmicks: true });
  expect(firstChoice(ace, 1)).toMatchObject({ gimmick: 'terastallize' });
});


it('the switching AI (skill 4) finishes battles and does switch', () => {
  const rng = new Rng(11);
  let switches = 0;
  for (let b = 0; b < 60; b++) {
    const team = () => Array.from({ length: 4 }, () => createMon(rng.pick(ALL_SPECIES), { level: 50, rng }));
    const s = new BattleSession({ player: team(), enemy: team(), gimmicks: { mega: true, z: true, dmax: true, tera: true }, seed: b + 1, kind: 'trainer', enemyGimmicks: true });
    let t = 0;
    for (; t < 400 && !s.ended; t++) {
      for (const side of ['p1', 'p2'] as const) {
        const c = chooseAI(s, side, rng, side === 'p2' ? 4 : 2);
        if (side === 'p2' && c.some(x => x.kind === 'switch') && !(s.side('p2').activeRequest as { forceSwitch?: unknown })?.forceSwitch) switches++;
        if (c.length) expect(s.submit(side, c)).toBeFalsy();
      }
      s.takeLog();
    }
    expect(s.ended).toBe(true);
  }
  expect(switches).toBeGreaterThan(0);
}, 120000);
