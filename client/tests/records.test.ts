import { it, expect } from 'vitest';
import { newRun, DEFAULT_OPTIONS, afterBattle, addCaught, nextStage } from '../src/game/run';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { deposit } from '../src/game/storage';
import { recordLines } from '../src/game/records';
import { SPECIAL_AVATARS, avatarUnlocked } from '../src/game/avatars';
import type { Meta } from '../src/game/types';

it('records origin, knockouts and clears, and keeps them in the external box', () => {
  const rng = new Rng(1);
  const run = newRun({ ...DEFAULT_OPTIONS, region: 'kanto' }, [createMon('pikachu', { level: 5, rng })], 'solo', 3);
  const p = run.party[0];
  expect(p.rec?.from).toBe('스타팅');
  const t = { name: 'a', title: 'b', sprite: 'c', team: [createMon('rattata', { level: 3, rng })], money: 10, skill: 1 };
  afterBattle(run, { kind: 'trainer', trainer: t }, { won: true, defeated: [], participants: [p.uid], kos: [p.uid, p.uid] });
  expect(p.rec?.kos).toBe(2);
  const wild = createMon('pidgey', { level: 3, rng });
  addCaught(run, wild);
  expect(wild.rec?.from).toContain('스테이지 1');
  run.stage = 10;
  nextStage(run);
  expect(run.status).toBe('won');
  expect(p.rec?.clears).toBe(1);
  const meta = { seen: [], caught: [], starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, storage: { mons: [], capacity: 6 } } as Meta;
  deposit(meta, [p]);
  expect(meta.storage!.mons[0].rec).toEqual(p.rec);
  expect(recordLines(p).join(' ')).toContain('함께 정복 1회');
});

it('special avatars unlock from claimed dex rewards', () => {
  // Special avatars are empty for now; the unlock check still reads the claimed rewards.
  expect(SPECIAL_AVATARS).toEqual([]);
  const a = { sprite: 'x', claim: 'kanto:100', label: '' };
  expect(avatarUnlocked({ dexClaims: [] }, a)).toBe(false);
  expect(avatarUnlocked({ dexClaims: ['kanto:100'] }, a)).toBe(true);
});
