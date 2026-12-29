import { describe, expect, it } from 'vitest';
import { REEL } from '../src/game/corner';
import { CAP_R, CAPSULE_T, coinAt, DOME_R, heap, knobAt, leverAt, outAt, reelAt, reelsTo, shownAt, SPUN, STEP, STRIP } from '../src/game/games/machineMotion';
import { mjDiscard, mjDraw, mjNew, nextTurn, aiDiscard, endWin, type MjState } from '../src/game/games/mahjong';
import { DORA_AT, LIVE, MjBoard, mjLay, TD, TH, TW, wallPose } from '../src/game/games/mjMotion';

const seeded = (s: number) => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
describe('슬롯머신 3D', () => {
  it('every reel stops on what the rules drew, always turning the same way', () => {
    const r = seeded(5); let at = [0, 0, 0];
    expect(new Set(STRIP).size).toBe(REEL.length);
    for (let n = 0; n < 200; n++) {
      const end = [0, 1, 2].map(() => REEL[Math.floor(r() * REEL.length)]!), q = reelsTo(end, at, r);
      for (let i = 0; i < 3; i++) { let last = reelAt(q, i, 0); expect(last).toBe(at[i]); for (let t = 0; t <= SPUN; t += 1 / 60) { const a = reelAt(q, i, t); expect(a).toBeGreaterThanOrEqual(last - STEP * 0.12); last = a; } expect(shownAt(reelAt(q, i, SPUN))).toBe(end[i]); expect(reelAt(q, i, 9)).toBeCloseTo(q.a1[i]!); }
      at = q.a1.map(a => a % (Math.PI * 2));
    }
    expect(leverAt(0)).toBe(0); expect(leverAt(0.3)).toBe(1); expect(leverAt(2)).toBe(0);
  });
  it('coins end in the tray', () => { for (let i = 0; i < 24; i++) { const c = coinAt(i, 9, 0.4)!; expect(Math.abs(c.p[0])).toBeLessThanOrEqual(0.4); expect(c.p[2]).toBeGreaterThan(0); expect(c.p[2]).toBeLessThan(0.12); } expect(coinAt(5, 0.1, 0.4)).toBeNull(); });
});
describe('캡슐 머신 3D', () => {
  it('the heap lies inside the dome, hardly pressed into each other', () => { const p = heap(); for (const q of p) expect(Math.hypot(...q)).toBeLessThanOrEqual(DOME_R - CAP_R); for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) expect(Math.hypot(p[i]![0] - p[j]![0], p[i]![1] - p[j]![1], p[i]![2] - p[j]![2])).toBeGreaterThan(CAP_R * 1.8); });
  it('one capsule comes out, lies still and opens', () => { const a = [0, 0, 0.4] as [number, number, number], b = [0.1, -0.5, CAP_R] as [number, number, number]; expect(outAt(0.5, a, b)).toBeNull(); const e = outAt(CAPSULE_T, a, b)!; e.p.forEach((x, i) => expect(x).toBeCloseTo(b[i]!)); expect(e.open).toBe(1); expect(e.roll).toBeCloseTo(0); expect(knobAt(9) / Math.PI).toBeCloseTo(2); });
});
describe('마작 3D', () => {
  it('the walls: 136 places, none in another', () => { const p = Array.from({ length: 136 }, (_, i) => wallPose(i)); for (let i = 0; i < 136; i++) for (let j = i + 1; j < 136; j++) { const a = p[i]!, b = p[j]!; const o = Math.abs(a.x - b.x) < TW * 0.99 && Math.abs(a.y - b.y) < TW * 0.99 && Math.abs(a.z - b.z) < TD * 0.9; expect(o, `${i} ${j}`).toBe(false); } });
  it('a whole hand: hidden tiles have no face, nothing overlaps, everything ends where it lies', () => {
    const r = seeded(9); for (let n = 0; n < 12; n++) {
      const s: MjState = mjNew(r), b = new MjBoard(); let now = 10; b.set(mjLay(s), now, { deal: true }); expect(b.end - now).toBeLessThan(1.4); now = b.end + 0.01;
      while (mjDraw(s)) {
        const seat = s.turn; if (seat === 0) { b.set(mjLay(s), now, { turn: 0 }); now = b.end + 0.01; }
        const d = aiDiscard(s, seat, r); mjDiscard(s, d.tile, d.riichi); const l = mjLay(s); b.set(l, now, { turn: seat }); expect(b.end - now).toBeLessThan(0.6); now = b.end + 0.01;
        for (const p of l) { const q = b.pose(p.id, now)!; expect(Math.abs(q.x - p.at.x) + Math.abs(q.y - p.at.y) + Math.abs(q.z - p.at.z)).toBeLessThan(1e-6); if (p.id[0] === 'h' || (p.id[0] === 'w' && p.id !== `w${DORA_AT}`)) expect(p.t).toBeUndefined(); }
        expect(l.filter(p => p.id[0] === 'w').length).toBe(136 - LIVE + s.wall.length);
        nextTurn(s);
      }
      const flat = mjLay(s).filter(p => p.id[0] === 'r'); for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) { const a = flat[i]!.at, c = flat[j]!.at, half = (q: typeof a) => (Math.abs(Math.sin(q.turn)) > 0.5 ? [TH / 2, TW / 2] : [TW / 2, TH / 2]) as [number, number], h = half(a), k = half(c); expect(Math.abs(a.x - c.x) < h[0] + k[0] - 1e-3 && Math.abs(a.y - c.y) < h[1] + k[1] - 1e-3, `${flat[i]!.id} ${flat[j]!.id}`).toBe(false); }
      endWin(s, 2, { yaku: [], han: 1, dora: 0, points: 1000, yakuman: false }, 1); const l = mjLay(s); expect(l.filter(p => p.id.startsWith('h2:')).length).toBe(14); expect(l.filter(p => p.id[0] === 'h').every(p => p.t !== undefined)).toBe(true);
    }
  });
});
