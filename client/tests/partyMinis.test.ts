import { describe, expect, it } from 'vitest';
import { finished, newMini, NONE, stepMini, type Base, type Input, type Level, type MiniDef } from '../src/game/games/party/core';
import { MiniGuest, MiniHost, type InMsg, type SeatBy, type SnapMsg } from '../src/game/games/party/net';
import { loadMini, MINI_LIST, miniMade } from '../src/game/games/party/minis';
/** MINI=ice,volt = only these */
const only = process.env.MINI?.split(','), pool: MiniDef[] = await Promise.all(MINI_LIST.filter(m => miniMade(m.id) && (!only || only.includes(m.id))).map(m => loadMini(m.id)));
/** a whole game played by computers; lv per seat */
export function play(d: MiniDef, seed: number, lv: Level[] = [1, 1, 1, 1]) { const h = new MiniHost(d, { seed }, lv.map(v => ({ by: 'bot', lv: v })) as SeatBy[], -1); let n = 0; while (!finished(h.s) && n++ < 60 * 200) h.tick(NONE); return h.s; }
describe('포켓몬 파티: the minigames', () => {
  for (const d of pool) {
    it(`${d.id}: bots play it to its end, a state is plain JSON, and the same seed plays the same`, () => { for (const seed of [3, 88]) { const s = play(d, seed); expect(finished(s), 'ends').toBe(true); expect(JSON.parse(JSON.stringify(s))).toEqual(s); const sc = d.score(s); expect(sc.length).toBe(s.g.length); expect(sc.every(Number.isFinite)).toBe(true); expect(play(d, seed)).toEqual(s); for (const g of s.g) expect(Number.isFinite(g.x + g.y + g.z)).toBe(true); } }, 30000);
    it(`${d.id}: nonsense from a hand breaks nothing`, () => { const s = newMini(d, { seed: 5 }); let r = 9; const f = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); let held: Input[] = s.g.map(() => NONE); for (let i = 0; i < 60 * 100 && !finished(s); i++) { if (i % 9 === 0) held = s.g.map(() => { const a = f() * 6.3, l = f() < 0.3 ? 0 : 1; return { x: Math.cos(a) * l, y: Math.sin(a) * l, a: f() < 0.4, b: f() < 0.3, ...(d.keys.point ? { px: f() * 400 - 200, py: f() * 300 - 150 } : {}) }; }); stepMini(d, s, held); } for (const g of s.g) expect(Number.isFinite(g.x + g.y + g.z)).toBe(true); }, 20000);
    it(`${d.id}: a friend's copy keeps up with the host's`, () => {
      const toG: [number, SnapMsg][] = [], toH: [number, InMsg][] = [], seats: SeatBy[] = newMini(d, { seed: 11 }).g.map((_, k) => (k === 0 ? { by: 'me' } : k === 1 ? { by: 'net' } : { by: 'bot', lv: 1 })); let t = 0; const lag = 5;
      const h = new MiniHost(d, { seed: 11 }, seats, 0, 1, m => toG.push([t + lag, JSON.parse(JSON.stringify(m))])), g = new MiniGuest(d, { seed: 11 }, 1, 1, m => toH.push([t + lag, JSON.parse(JSON.stringify(m))])); const mem = { r: 5 }, mem0 = { r: 77 }; let worst = 0, cnt = 0, sum = 0;
      for (; t < 60 * 40 && !h.s.end; t++) { while (toH[0] && toH[0][0] <= t) h.hear(1, toH.shift()![1]); while (toG[0] && toG[0][0] <= t) g.hear(toG.shift()![1]); h.tick(h.s.n > 0 ? d.bot(h.s, 0, 1, mem0) : NONE); g.tick(g.s.n > 0 ? d.bot(g.s, 1, 1, mem) : NONE); if (h.s.n > 60 && !h.s.g[1]!.out && !g.s.g[1]!.out) { const e = Math.hypot(h.s.g[1]!.x - g.s.g[1]!.x, h.s.g[1]!.y - g.s.g[1]!.y); worst = Math.max(worst, e); sum += e; cnt++; } }
      if (cnt) expect(sum / cnt, `worst ${worst}`).toBeLessThan(22); expect(JSON.stringify(h.s).length, 'a state goes over the wire 15 times a second').toBeLessThan(9000); }, 30000);
    it(`${d.id}: its words`, () => { const m = MINI_LIST.find(q => q.id === d.id)!; expect([d.name, d.kind]).toEqual([m.name, m.kind]); expect(d.goal.length).toBeLessThan(46); expect(d.tips.length).toBeGreaterThan(1); for (const k of ['a', 'b'] as const) expect(!!d.keys[k], k).toBe(!!d.btn[k]); });
  }
});
/** PARTYBAL=1 [MINI=ice] [N=60]: who wins from which seat, a good one among weak ones, how long it lasts */
describe.runIf(process.env.PARTYBAL)('balance', () => {
  for (const d of pool) it(d.id, () => { const N = Number(process.env.N ?? 40), seats = newMini(d, { seed: 1 }).g.length, win = (l: Level[], from: number) => { const w = Array(seats).fill(0) as number[]; let len = 0, tie = 0; for (let i = 0; i < N; i++) { const s = play(d, from + i * 37, l) as Base, sc = d.score(s), m = Math.max(...sc), top = sc.flatMap((v, k) => (v === m ? [k] : [])); top.forEach(k => { w[k]! += 1 / top.length; }); if (top.length === seats) tie++; len += s.end / 60; } return { w: w.map(v => Math.round(v / N * 100)), len: Math.round(len / N), tie }; };
    const even = win(Array(seats).fill(1) as Level[], 1), skill = win([2, ...Array(seats - 1).fill(0)] as Level[], 5000); console.log(`${d.id.padEnd(10)} seats ${even.w.join('/')} % ${even.len}s ties ${even.tie}/${N} | a good one among weak: ${skill.w[0]} %`); }, 300000);
});
