// 그란돈: slow and heavy. It breaks the ground: rings to roll through, rows of stone blades, a bursting 大, falling lava that stays, a sweeping ray. The lava round the
// place creeps in with every phase; as 원시그란돈 the whole ground goes up twice but for a few slabs.
import type { BossDef } from '../engine';

const PI = Math.PI;
export const groudon: BossDef = {
  sp: 'groudon', title: '대지의 화신', place: '용암 공동', bgm: 'battle_legendary_gro_kyo', hpk: 12, body: 25, walk: 34,
  forms: ['groudon', 'groudon', 'groudonprimal'], weather: ['sunnyday', 'sunnyday', 'sunnyday'],
  rx: 250, ry: 168, shrink: [0, 22, 40],
  intro: '땅속 깊은 곳에서 뜨거운 숨결이 뿜어져 나온다…', lines: ['', '그란돈의 발밑에서 용암이 끓어오른다!', '그란돈이 원시회귀했다! 온 땅이 붉게 달아오른다!'],
  drift: g => { if (g.dist() > 120 && !g.boss.goal) g.go(g.hero.x, g.hero.y, g.def.walk); else if (g.dist() < 100) g.boss.goal = null; },
  acts: [
    { id: 'quake', move: 'earthquake', phases: [0, 1, 2], w: 10, rest: 1.0, run: (g, c) => {
      const n = 3 + g.boss.phase, gap = 1.25;
      for (let i = 0; i < n; i++) c.at(0.25 + i * gap, () => {
        g.pose('hop', 0.8, g.aim());
        g.add({ k: 'ring', look: 'quake', move: 'earthquake', x: g.boss.x, y: g.boss.y + 6, tell: 0.62, live: 2.7, r0: 18, rv: 138, w: 17, dmg: 20 });
      });
      return 0.25 + n * gap + 0.6;
    } },
    { id: 'blades', move: 'precipiceblades', phases: [0, 1, 2], w: 12, rest: 0.9, run: (g, c) => {
      const row = (a: number) => { const b = g.boss, x0 = b.x, y0 = b.y; for (let i = 0; i < 17; i++) { const d = 38 + i * 21; g.add({ k: 'circle', look: 'spike', move: 'precipiceblades', x: x0 + Math.cos(a) * d, y: y0 + Math.sin(a) * d, r: 15, tell: 0.72 + i * 0.038, live: 0.3, dmg: 24 }); } };
      const n = 3 + g.boss.phase;
      for (let i = 0; i < n; i++) c.at(0.3 + i * 0.86, () => {
        const a = g.aim(i % 2 ? 0.55 : 0.1); g.pose('attack', 0.75, a);
        row(a); if (g.boss.phase > 0 && i % 2 === 1) { row(a + 0.5); row(a - 0.5); }
      });
      return 0.3 + n * 0.86 + 0.75;
    } },
    { id: 'fireblast', move: 'fireblast', phases: [0, 1, 2], w: 10, rest: 0.9, run: (g, c) => {
      const n = g.boss.phase === 2 ? 3 : g.boss.phase === 1 ? 2 : 1;
      for (let i = 0; i < n; i++) c.at(0.3 + i * 1.15, () => {
        const h = g.hero, x = h.x + h.vx * 0.35, y = h.y + h.vy * 0.35; g.pose('shoot', 0.9, g.aim());
        g.boom('fireball', x, y);
        g.add({ k: 'circle', look: 'blast', move: 'fireblast', x, y, r: 36, tell: 0.95, live: 0.35, dmg: 28 });
        for (let k = 0; k < 5; k++) { const a = -PI / 2 + (k * 2 * PI) / 5; g.add({ k: 'line', look: 'flamearm', move: 'fireblast', x: x + Math.cos(a) * 30, y: y + Math.sin(a) * 30, a, len: 104, w: 24, tell: 1.25, live: 0.55, dmg: 22 }); }
      });
      return 0.3 + n * 1.15 + 1.0;
    } },
    { id: 'hammer', move: 'hammerarm', phases: [0, 1, 2], w: 16, rest: 0.8, when: g => g.dist() < 135, run: (g, c) => {
      const swing = (t: number, side: number) => {
        c.at(t, () => { const a = g.aim(0.2); g.go(g.boss.x + Math.cos(a) * 30, g.boss.y + Math.sin(a) * 30, 120); });
        c.at(t + 0.22, () => { const a = g.aim() + side * 0.12; g.pose('swing', 0.75, a); g.add({ k: 'cone', look: 'slam', move: 'hammerarm', x: g.boss.x, y: g.boss.y, a, half: 0.82, r: 104, tell: 0.55, live: 0.16, dmg: 30 }); });
      };
      swing(0.05, 1); swing(1.15, -1); if (g.boss.phase === 2) swing(2.2, 0);
      return g.boss.phase === 2 ? 3.5 : 2.4;
    } },
    { id: 'eruption', move: 'eruption', phases: [1, 2], w: 12, rest: 1.0, run: (g, c) => {
      c.at(0.1, () => { g.pose('roar', 1.2); g.boom('roar', g.boss.x, g.boss.y); });
      const n = g.boss.phase === 2 ? 17 : 13;
      for (let i = 0; i < n; i++) c.at(0.8 + i * 0.24, () => {
        const h = g.hero, near = i % 3 === 0, [x, y] = near ? g.clip(h.x + h.vx * 0.5 + g.rnd(-14, 14), h.y + h.vy * 0.5 + g.rnd(-14, 14), 10) : g.spot(16, 30);
        g.add({ k: 'circle', look: 'meteor', move: 'eruption', x, y, r: 27, tell: 1.15, live: 0.22, dmg: 24 });
        if (i % 2 === 0) g.add({ k: 'circle', look: 'lava', move: 'lavaplume', x, y, r: 22, tell: 1.4, live: 6.5, dmg: 9, tick: 0.7 });
      });
      return 0.8 + n * 0.24 + 1.3;
    } },
    { id: 'solar', move: 'solarbeam', phases: [1, 2], w: 10, rest: 1.0, run: (g, c) => {
      const go = (t: number, side: number) => {
        c.at(t, () => { g.pose('charge', 1.25); g.boom('charge', g.boss.x, g.boss.y); });
        c.at(t + 0.15, () => { const a = g.aim() - side * 0.95; g.boss.face = a; g.add({ k: 'line', look: 'solar', move: 'solarbeam', x: g.boss.x, y: g.boss.y, a, len: 520, w: 27, spin: side * 1.02, tell: 1.15, live: 1.95, dmg: 32, on: true }); });
        c.at(t + 1.3, () => g.pose('shoot', 1.95));
      };
      const s = g.rng.next() < 0.5 ? 1 : -1; go(0.1, s); if (g.boss.phase === 2) go(3.5, -s);
      return g.boss.phase === 2 ? 7.0 : 3.6;
    } },
    { id: 'upheaval', move: 'precipiceblades', big: true, phases: [2], w: 0, rest: 0, run: (g, c) => {
      const slabs = (n: number, r: number) => { const out: { x: number; y: number; r: number }[] = [], o = g.rnd(0, 6.28); for (let i = 0; i < n; i++) { const a = o + (i / n) * 2 * PI + g.rnd(-0.3, 0.3), d = g.rnd(0.45, 0.78); out.push({ x: Math.cos(a) * d * (g.def.rx - g.shrink - r), y: Math.sin(a) * d * (g.def.ry - g.shrink * 0.8 - r), r }); } return out; };
      const wave = (t: number, n: number, r: number, tell: number) => c.at(t, () => { g.pose('charge', tell); g.add({ k: 'field', look: 'spikefield', move: 'precipiceblades', x: 0, y: 0, safe: slabs(n, r), tell, live: 0.45, dmg: 45 }); });
      c.at(0, () => g.go(0, 0, 160));
      wave(0.7, 4, 40, 2.6); c.at(3.3, () => g.pose('hop', 0.7)); wave(4.0, 3, 36, 2.1); c.at(6.1, () => g.pose('hop', 0.7)); wave(6.7, 2, 36, 2.1); c.at(8.8, () => g.pose('hop', 0.7));
      return 9.6;
    } },
  ],
};
