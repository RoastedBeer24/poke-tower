// 가이오가: it swims through the place. Rays of water that follow, lanes of light, whirlpools that drag, a dive under the ground's water and up beneath the trainer. From the
// second phase the place is flooded but for five rocks (wading is slow); then walls of sea with one gap, and lightning that spreads on the water.
import type { BossDef, Fight } from '../engine';

const PI = Math.PI;
const wave = (g: Fight, a: number, tell: number, gaps: number, half: number) => {
  const side = Math.abs(Math.cos(a)) > 0.5 ? g.def.ry : g.def.rx, far = (Math.abs(Math.cos(a)) > 0.5 ? g.def.rx : g.def.ry) + 26, l: { p: number; w: number }[] = [];
  const first = g.rnd(-0.6, 0.6) * side; l.push({ p: first, w: half }); if (gaps > 1) l.push({ p: first > 0 ? first - side * g.rnd(0.65, 0.95) : first + side * g.rnd(0.65, 0.95), w: half });
  g.add({ k: 'wall', look: 'wave', move: 'surf', x: 0, y: 0, a, r0: -far, rv: 150, w: 26, gaps: l, tell, live: (far * 2) / 150, dmg: 30 });
};
export const kyogre: BossDef = {
  sp: 'kyogre', title: '바다의 화신', place: '심해 동굴', bgm: 'battle_legendary_gro_kyo', hpk: 11, body: 26, walk: 62, float: true,
  forms: ['kyogre', 'kyogre', 'kyogreprimal'], weather: ['raindance', 'raindance', 'raindance'],
  rx: 256, ry: 170,
  intro: '동굴 가득 빗소리와 함께 낮은 울음소리가 울려 퍼진다…', lines: ['', '바닷물이 밀려들어 온다! 바위 위는 발이 느려지지 않는다!', '가이오가가 원시회귀했다! 폭풍우가 동굴을 뒤덮는다!'],
  drift: g => { if (!g.boss.goal) { const a = Math.atan2(g.boss.y / g.def.ry, g.boss.x / g.def.rx) + 0.7; g.go(Math.cos(a) * g.def.rx * 0.62, Math.sin(a) * g.def.ry * 0.58, g.def.walk); } },
  onPhase: (g, n) => { if (n === 1) g.isles = [{ x: -150, y: -52, r: 42 }, { x: 146, y: -60, r: 40 }, { x: 0, y: 8, r: 46 }, { x: -128, y: 82, r: 40 }, { x: 138, y: 78, r: 43 }]; },
  acts: [
    { id: 'jet', move: 'hydropump', phases: [0, 1, 2], w: 11, rest: 0.8, run: (g, c) => {
      const n = 2 + g.boss.phase, gap = 1.35;
      for (let i = 0; i < n; i++) c.at(0.15 + i * gap, () => {
        g.pose('shoot', 1.2, g.aim());
        g.add({ k: 'line', look: 'jet', move: 'hydropump', x: g.boss.x, y: g.boss.y, a: g.aim(), len: 540, w: 30, tell: 0.92, live: 0.42, track: 0.58, dmg: 26, on: true });
      });
      return 0.15 + n * gap + 0.35;
    } },
    { id: 'origin', move: 'originpulse', phases: [0, 1, 2], w: 11, rest: 1.0, run: (g, c) => {
      const W = 46, set = (t: number, flat: boolean, odd: number, tell: number) => c.at(t, () => {
        g.pose('charge', tell + 0.3); const R = flat ? g.def.ry : g.def.rx, n = Math.ceil(R / W) + 1;
        for (let i = -n; i <= n; i++) if ((i + 100) % 2 === odd) g.add({ k: 'line', look: 'lane', move: 'originpulse', x: flat ? -g.def.rx - 20 : i * W, y: flat ? i * W : -g.def.ry - 20, a: flat ? 0 : PI / 2, len: (flat ? g.def.rx : g.def.ry) * 2 + 40, w: W - 4, tell, live: 0.32, dmg: 26 });
      });
      const f = g.rng.next() < 0.5; set(0.2, f, 0, 1.15); set(1.45, f, 1, 0.95); if (g.boss.phase > 0) set(2.6, !f, 0, 1.0); if (g.boss.phase > 1) set(3.7, !f, 1, 0.9);
      return [2.9, 4.0, 5.0][g.boss.phase]!;
    } },
    { id: 'icebeam', move: 'icebeam', phases: [0, 1, 2], w: 9, rest: 0.8, run: (g, c) => {
      const go = (t: number, s: number) => {
        c.at(t, () => {
          const a = g.aim() - s * 0.85, d0 = g.dist(); g.pose('shoot', 2.3, a);
          const z = g.add({ k: 'line', look: 'icebeam', move: 'icebeam', x: g.boss.x, y: g.boss.y, a, len: 520, w: 15, spin: s * 1.15, tell: 0.85, live: 1.5, dmg: 20, slow: 1.4, on: true });
          z.trail = { every: 0.13, at: -1, make: () => { const q = a + s * 1.15 * (z.t - z.tell), d = d0 + ((z.trail!.at % 3) - 1) * 46; return { k: 'circle', look: 'frost', move: 'icebeam', x: z.x + Math.cos(q) * d, y: z.y + Math.sin(q) * d, r: 21, tell: 0.12, live: 5.5, dmg: 0, slow: 0.25, tick: 0.1 }; } };
        });
      };
      const s = g.rng.next() < 0.5 ? 1 : -1; go(0.1, s); if (g.boss.phase === 2) go(2.4, -s);
      return g.boss.phase === 2 ? 4.9 : 2.6;
    } },
    { id: 'whirl', move: 'whirlpool', phases: [0, 1, 2], w: 8, rest: 0.4, when: g => !g.haz.some(h => h.look === 'whirl'), run: (g, c) => {
      c.at(0.1, () => { g.pose('charge', 1.0); const h = g.hero, n = 2 + g.boss.phase; for (let i = 0; i < n; i++) { const [x, y] = i ? g.spot(50, 70) : g.clip(h.x + h.vx * 0.4, h.y + h.vy * 0.4, 30); g.add({ k: 'circle', look: 'whirl', move: 'whirlpool', x, y, r: 22, tell: 1.1, live: 6.5, dmg: 12, tick: 0.7, pull: 62, pullR: 88 }); } });
      return 1.4;
    } },
    { id: 'dive', move: 'dive', phases: [0, 1, 2], w: 11, rest: 0.9, run: (g, c) => {
      const n = g.boss.phase === 0 ? 1 : 2;
      c.at(0.05, () => g.pose('hop', 0.6)); c.at(0.55, () => { g.boss.gone = true; g.boom('sink', g.boss.x, g.boss.y); });
      for (let i = 0; i < n; i++) {
        const t = 0.7 + i * 2.6;
        c.at(t, () => { if (i) { g.boss.gone = true; g.boom('sink', g.boss.x, g.boss.y); } const h = g.hero; g.add({ k: 'circle', look: 'breach', move: 'dive', x: h.x, y: h.y, r: 48, tell: 1.8, live: 0.24, track: 1.05, dmg: 26 }); });
        c.at(t + 1.77, () => { const z = g.haz.find(h => h.look === 'breach'); if (z) { g.boss.x = z.x; g.boss.y = z.y; } g.boss.gone = false; g.pose('hop', 0.7); });
        c.at(t + 1.9, () => { const o = g.rnd(0, 6.28), k = 9 + g.boss.phase * 2; for (let j = 0; j < k; j++) { const a = o + (j / k) * 2 * PI; g.add({ k: 'shot', look: 'drop', move: 'waterpulse', x: g.boss.x + Math.cos(a) * 30, y: g.boss.y + Math.sin(a) * 26, r: 6, vx: Math.cos(a) * 118, vy: Math.sin(a) * 118, tell: 0, live: 2.6, dmg: 14 }); } });
      }
      return 0.7 + n * 2.6;
    } },
    { id: 'surf', move: 'surf', phases: [1, 2], w: 11, rest: 1.0, run: (g, c) => {
      const s = g.rng.next() < 0.5 ? 0 : PI; c.at(0.1, () => { g.pose('charge', 1.1); g.boom('roar', g.boss.x, g.boss.y); wave(g, s, 1.3, 2, 33); }); if (g.boss.phase === 2) c.at(1.7, () => wave(g, s + PI, 1.3, 2, 33));
      return g.boss.phase === 2 ? 4.4 : 2.8;
    } },
    { id: 'thunder', move: 'thunder', phases: [2], w: 12, rest: 0.8, run: (g, c) => {
      c.at(0.05, () => g.pose('roar', 1.2));
      for (let i = 0; i < 12; i++) c.at(0.4 + i * 0.3, () => { const h = g.hero, [x, y] = i % 2 ? g.spot(20, 40) : g.clip(h.x + h.vx * 0.45, h.y + h.vy * 0.45, 8), dry = g.onIsle(x, y); g.add({ k: 'circle', look: 'bolt', move: 'thunder', x, y, r: dry ? 24 : 38, tell: 0.95, live: 0.2, dmg: 24 }); });
      return 4.9;
    } },
    { id: 'tsunami', move: 'waterspout', big: true, phases: [2], w: 0, rest: 0, run: (g, c) => {
      c.at(0, () => g.go(0, -g.def.ry * 0.5, 170)); c.at(0.6, () => { g.pose('roar', 1.6); g.boom('roar', g.boss.x, g.boss.y); });
      const o = g.rng.next() < 0.5 ? 0 : PI;
      c.at(0.8, () => wave(g, o, 1.9, 1, 34)); c.at(2.9, () => wave(g, o + PI, 1.7, 1, 34)); c.at(5.0, () => wave(g, PI / 2, 1.7, 1, 38)); c.at(6.6, () => wave(g, o, 1.7, 1, 34));
      return 11.6;
    } },
  ],
};
