// 고스트 배틀: the server's team shape check (server/src/ghost.ts) and the client rules (game/ghost.ts).
import { describe, it, expect } from 'vitest';
import { checkGhostTeam, GHOST_MAX_BYTES } from '../../server/src/ghost';
import { ghostProblem, ghostFromServer, npcGhost, settleGhost, ghostTpLeft, ghostWinTp, GHOST_TP_CAP, teamPrint, ghostCopy } from '../src/game/ghost';
import { makeTeam } from '../src/game/facility/sets';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { today } from '../src/game/tp';
import type { Meta } from '../src/game/types';

const team = (n: number, seed = 1) => JSON.parse(JSON.stringify(makeTeam(new Rng(seed), n, 3, 50)));

describe('ghost: server shape check', () => {
  it('takes 1-6 well-formed Pokemon', () => {
    for (const n of [1, 3, 6]) {
      const r = checkGhostTeam(team(n));
      expect('team' in r && r.size === n).toBe(true);
    }
  });
  it('refuses bad shapes', () => {
    expect(checkGhostTeam([])).toHaveProperty('error');
    expect(checkGhostTeam('x')).toHaveProperty('error');
    expect(checkGhostTeam([...team(6), ...team(1, 9)])).toHaveProperty('error');
    const t = team(2);
    expect(checkGhostTeam([t[0], t[0]])).toHaveProperty('error'); // same species twice
    expect(checkGhostTeam([{ ...t[0], moves: [] }])).toHaveProperty('error');
    expect(checkGhostTeam([{ ...t[0], species: 'Bad Name!' }])).toHaveProperty('error');
    expect(checkGhostTeam([{ ...t[0], level: 999 }])).toHaveProperty('error');
    expect(checkGhostTeam([{ ...t[0], moves: [{ id: 'tackle' }, { id: 'tackle' }, { id: 'tackle' }, { id: 'tackle' }, { id: 'tackle' }] }])).toHaveProperty('error');
    expect(checkGhostTeam([{ ...t[0], nickname: 'x'.repeat(GHOST_MAX_BYTES) }])).toHaveProperty('error');
  });
});

describe('ghost: client rules', () => {
  it('PvP default rules: one restricted legendary, one rare, no duplicates', () => {
    const a = createMon('pikachu', { level: 50 }), b = createMon('eevee', { level: 50 });
    expect(ghostProblem([a, b])).toBeNull();
    expect(ghostProblem([])).not.toBeNull();
    expect(ghostProblem([createMon('mewtwo', { level: 50 }), b])).toBeNull();
    expect(ghostProblem([createMon('mewtwo', { level: 50 }), createMon('lugia', { level: 50 })])).toContain('한 마리');
    expect(ghostProblem([createMon('garchomp', { level: 50 }), createMon('dragonite', { level: 50 })])).toContain('600족');
    expect(ghostProblem([a, createMon('pikachu', { level: 50 })])).toContain('같은 포켓몬');
  });
  it('a server ghost is cleaned to Lv.50; a broken or rule-breaking one is dropped', () => {
    const raw = team(6, 3);
    raw[0].level = 100;
    const g = ghostFromServer({ id: 5, name: '상대', avatar: 'hero_m', team: raw });
    expect(g?.team.length).toBe(6);
    expect(g!.team.every(m => m.level === 50)).toBe(true);
    expect(ghostFromServer({ id: 5, name: '상대', avatar: '<script>', team: raw })!.avatar).toBe('');
    expect(ghostFromServer({ id: 5, name: '상대', avatar: '', team: [{ species: 'nope' }] })).toBeNull();
    const legends = JSON.parse(JSON.stringify(ghostCopy([createMon('mewtwo', { level: 50 }), createMon('lugia', { level: 50 })])));
    expect(ghostFromServer({ id: 5, name: '상대', avatar: '', team: legends })).toBeNull();
  });
  it('the NPC stand-in is six legal Pokemon, the same for a seed', () => {
    const a = npcGhost(42), b = npcGhost(42);
    expect(a.team.length).toBe(6);
    expect(ghostProblem(a.team)).toBeNull();
    expect(teamPrint(a.team)).toBe(teamPrint(b.team));
    expect(a.npc).toBeTruthy();
  });
  it('wins pay up to the daily cap; the rest is carried to the next day', () => {
    const meta = { tp: 0 } as Meta;
    const opp = npcGhost(1);
    let paid = 0;
    for (let i = 0; i < 12; i++) paid += settleGhost(meta, opp, true).paid;
    expect(paid).toBe(GHOST_TP_CAP);
    expect(meta.tp).toBe(GHOST_TP_CAP);
    expect(ghostTpLeft(meta)).toBe(0);
    expect(meta.tpCarry?.by.ghost).toBe(12 * ghostWinTp(opp) - GHOST_TP_CAP);
    settleGhost(meta, opp, false);
    expect(meta.ghost).toMatchObject({ wins: 12, losses: 1, streak: 0, daily: { day: today(), tp: GHOST_TP_CAP } });
    expect(ghostTpLeft(meta, today() + 1)).toBe(GHOST_TP_CAP);
  });
});
