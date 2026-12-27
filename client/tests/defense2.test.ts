import { describe, expect, it } from 'vitest';
import { newRun, opened, playRun } from '../src/game/games/defense/index';
describe('try', () => {
  it('a run by the bot', () => {
    const N = Number(process.env.N ?? 6), careful = !process.env.CASUAL; let wins = 0; const t0 = Date.now(), rows: string[] = [], why: string[] = [];
    for (let i = 0; i < N; i++) { const r = newRun(1000 + i * 77, 'guide', Number(process.env.ASC ?? 0), opened({ wins: 5, diff: 11, seen: Array(40).fill('x') })); const p = playRun(r, careful, i + 1); if (p.win) wins++; for (const b of p.battles) if (b.lost) why.push(`${b.kind}${b.floor} ${b.map} -${b.lost} [${b.leaks.join(' ')}] ${b.team}`);
      rows.push(`${p.win ? 'W' : 'L'} ${p.end} f${p.floor} lv${p.lv} lives ${p.lives} team ${p.team} rel ${p.relics} tp ${p.tp} | ${p.battles.map(b => `${b.kind[0]}${b.floor}:${Math.round(b.t)}${b.lost ? '-' + b.lost : ''}${b.win ? '' : 'X'}`).join(' ')}`); }
    console.log(rows.join('\n')); if (process.env.WHY) for (const b of why) console.log(b); console.log('wins', wins, '/', N, 'ms', Date.now() - t0); expect(N).toBeGreaterThan(0);
  });
});
