import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { parseLog } from '../src/game/battle/text';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { koSpecies } from '../src/game/dex';

const all = { mega: true, z: true, dmax: true, tera: true };

describe('battle engine', () => {
  it('runs a full AI vs AI singles battle with korean text', () => {
    const rng = new Rng(1);
    const p = [createMon('charizard', { level: 50, rng, item: 'charizarditey' }), createMon('pikachu', { level: 50, rng, item: 'pikaniumz', moves: ['volttackle', 'thunderbolt', 'quickattack', 'irontail'] })];
    const e = [createMon('blastoise', { level: 50, rng }), createMon('venusaur', { level: 50, rng })];
    p[1].hp = 20;
    const s = new BattleSession({ player: p, enemy: e, gimmicks: all, seed: 5, kind: 'trainer', enemyGimmicks: true });
    const name = (side: string, i: number) => (side === 'p1' ? koSpecies(p[i].species) : '상대 ' + koSpecies(e[i].species));
    let texts: string[] = [];
    for (let t = 0; t < 200 && !s.ended; t++) {
      for (const side of ['p1', 'p2'] as const) {
        const c = chooseAI(s, side, rng, 2);
        if (c.length) {
          const err = s.submit(side, c);
          if (err) throw new Error(side + ' ' + err + ' ' + JSON.stringify(c));
        }
      }
      texts = texts.concat(parseLog(s.takeLog(), name).filter(x => x.t === 'msg').map(x => (x as { text: string }).text));
    }
    expect(s.ended).toBe(true);
    s.sync('p1', p);
    console.log(texts.slice(0, 40).join('\n'));
    expect(texts.some(t => t.includes('메가진화'))).toBe(true);
  });

  it('pass lets a slot skip its turn (item use / ball)', () => {
    const rng = new Rng(2);
    const p = [createMon('gengar', { level: 30, rng })];
    const e = [createMon('rattata', { level: 3, rng })];
    const s = new BattleSession({ player: p, enemy: e, gimmicks: all, seed: 9, kind: 'wild' });
    s.takeLog();
    expect(s.submit('p1', [{ kind: 'pass' }])).toBeNull();
    expect(s.submit('p2', chooseAI(s, 'p2', rng, 1))).toBeNull();
    const log = s.takeLog();
    expect(log.some(l => l.startsWith('|turn|2'))).toBe(true);
    expect(s.catchChance(0, 1)).toBeGreaterThan(0);
  });

  it('dynamax and tera are available in gen 9', () => {
    const rng = new Rng(3);
    const p = [createMon('gengar', { level: 50, rng })];
    const e = [createMon('snorlax', { level: 50, rng })];
    const s = new BattleSession({ player: p, enemy: e, gimmicks: all, seed: 1, kind: 'trainer' });
    const req = s.request('p1') as unknown as { active: { canDynamax?: boolean; canTerastallize?: string }[] };
    expect(req.active[0].canDynamax).toBe(true);
    expect(req.active[0].canTerastallize).toBeTruthy();
    expect(s.submit('p1', [{ kind: 'move', slot: 0, gimmick: 'dynamax' }])).toBeNull();
    const off = new BattleSession({ player: p, enemy: e, gimmicks: { mega: false, z: false, dmax: false, tera: false }, seed: 1, kind: 'trainer' });
    const r2 = off.request('p1') as unknown as { active: { canDynamax?: boolean; canTerastallize?: string }[] };
    expect(r2.active[0].canDynamax).toBeFalsy();
    expect(r2.active[0].canTerastallize).toBeFalsy();
  });
});
