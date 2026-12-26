// 뮤츠: it never stays where it is. Spirals of shadow, spheres that hunt, blades thrown from up close, shards that close in from all sides, copies of itself of which one
// is real (only that one has a shadow; striking it breaks the attack off). As 메가뮤츠Y rings of force close in round it, each with one way through.
import type { BossDef, Fight } from '../engine';

const PI = Math.PI, TAU = PI * 2;
const beside = (g: Fight, d: number) => { const h = g.hero, a = g.rnd(0, TAU); return g.clip(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.9, 20); };
export const mewtwo: BossDef = {
  sp: 'mewtwo', title: '최강의 유전자', place: '수정 동굴', bgm: 'battle_legendary_kanto', hpk: 10, body: 15, walk: 56, float: true,
  forms: ['mewtwo', 'mewtwo', 'mewtwomegay'],
  rx: 246, ry: 166,
  intro: '수정이 하나둘 빛을 잃는다. 어둠 속에서 누군가 이쪽을 보고 있다…', lines: ['', '뮤츠의 몸이 여럿으로 갈라져 보인다!', '뮤츠가 메가진화했다! 공기가 떨리기 시작한다!'],
  drift: g => { const b = g.boss, d = g.dist(); if (!b.goal) { if (d < 80) { const a = g.aim() + PI + g.rnd(-0.7, 0.7); g.go(b.x + Math.cos(a) * 90, b.y + Math.sin(a) * 80, 110); } else { const a = g.aim() + PI / 2; g.go(b.x + Math.cos(a) * 40, b.y + Math.sin(a) * 40, g.def.walk); } } },
  acts: [
    { id: 'shadow', move: 'shadowball', phases: [0, 1, 2], w: 10, rest: 0.9, run: (g, c) => {
      c.at(0.05, () => g.blink(g.rnd(-40, 40), g.rnd(-30, 20))); c.at(0.3, () => g.pose('charge', 0.6));
      const arms = 3 + (g.boss.phase === 2 ? 1 : 0), n = 26, o = g.rnd(0, TAU), s = g.rng.next() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) c.at(0.9 + i * 0.12, () => {
        if (i % 6 === 0) g.pose('shoot', 0.7); const turn = g.boss.phase > 0 && i > n / 2 ? n - i : i;
        for (let k = 0; k < arms; k++) { const a = o + s * turn * 0.2 + (k / arms) * TAU; g.add({ k: 'shot', look: 'shadow', move: 'shadowball', x: g.boss.x, y: g.boss.y, r: 6, vx: Math.cos(a) * 92, vy: Math.sin(a) * 92, tell: 0, live: 4.2, dmg: 16 }); }
      });
      return 0.9 + n * 0.12 + 0.5;
    } },
    { id: 'aura', move: 'aurasphere', phases: [0, 1, 2], w: 10, rest: 1.0, run: (g, c) => {
      const n = 3 + g.boss.phase;
      c.at(0.1, () => { g.pose('charge', 0.9); for (let i = 0; i < n; i++) { const a = -PI / 2 + ((i - (n - 1) / 2) / n) * 2.6, x = g.boss.x + Math.cos(a) * 34, y = g.boss.y + Math.sin(a) * 30; const z = g.add({ k: 'shot', look: 'aura', move: 'aurasphere', x, y, r: 9, vx: 0.01, vy: 0.01, turn: 1.75, tell: 0.95 + i * 0.42, live: 3.0, dmg: 22 }); c.at(0.1 + 0.95 + i * 0.42 - 0.02, () => { const d = Math.atan2(g.hero.y - z.y, g.hero.x - z.x); z.vx = Math.cos(d) * 158; z.vy = Math.sin(d) * 158; g.pose('attack', 0.35, d); }); } });
      return 1.1 + n * 0.42 + 0.9;
    } },
    { id: 'cut', move: 'psychocut', phases: [0, 1, 2], w: 12, rest: 0.8, run: (g, c) => {
      const n = 3 + g.boss.phase;
      for (let i = 0; i < n; i++) {
        const t = 0.1 + i * 1.1;
        c.at(t, () => { const [x, y] = beside(g, 92); g.blink(x, y); });
        c.at(t + 0.12, () => { const a = g.aim(0.15); g.pose('swing', 0.75, a); g.add({ k: 'ring', look: 'cut', move: 'psychocut', x: g.boss.x, y: g.boss.y, a, half: 0.52, r0: 16, rv: 238, w: 15, tell: 0.62, live: 0.8, dmg: 18 }); if (g.boss.phase === 2) g.add({ k: 'ring', look: 'cut', move: 'psychocut', x: g.boss.x, y: g.boss.y, a, half: 0.52, r0: 16, rv: 238, w: 15, tell: 0.94, live: 0.8, dmg: 18 }); });
      }
      return 0.1 + n * 1.1 + 0.5;
    } },
    { id: 'psystrike', move: 'psystrike', phases: [0, 1, 2], w: 11, rest: 1.0, run: (g, c) => {
      const n = 2 + (g.boss.phase > 0 ? 1 : 0), shut = (t: number) => c.at(t, () => {
        const h = g.hero, cx = h.x, cy = h.y, N = 13, open = g.rng.int(0, N - 1), R = 84; g.pose('charge', 1.0, g.aim());
        for (let i = 0; i < N; i++) { if ([0, 1, 2].some(k => (open + k) % N === i)) continue; const a = (i / N) * TAU; g.add({ k: 'shot', look: 'shard', move: 'psystrike', x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, r: 7, vx: -Math.cos(a) * 176, vy: -Math.sin(a) * 176, tell: 0.95, live: 0.95, dmg: 24 }); }
      });
      for (let i = 0; i < n; i++) shut(0.2 + i * 1.5);
      return 0.2 + n * 1.5 + 0.6;
    } },
    { id: 'crystals', move: 'psychic', phases: [1, 2], w: 10, rest: 0.9, run: (g, c) => {
      const n = 7 + (g.boss.phase === 2 ? 3 : 0);
      c.at(0.05, () => { g.pose('charge', 1.4); g.boom('charge', g.boss.x, g.boss.y); });
      for (let i = 0; i < n; i++) c.at(0.5 + i * 0.34, () => { const a = g.rnd(0, TAU), h = g.hero, x = Math.cos(a) * (g.def.rx + 6), y = Math.sin(a) * (g.def.ry + 6), d = Math.atan2(h.y + h.vy * 0.4 - y, h.x + h.vx * 0.4 - x); g.add({ k: 'line', look: 'crystal', move: 'psychic', x, y, a: d, len: 560, w: 20, tell: 0.95, live: 0.3, dmg: 24 }); });
      return 0.5 + n * 0.34 + 1.1;
    } },
    { id: 'copies', move: 'doubleteam', phases: [1, 2], w: 11, rest: 0.8, run: (g, c) => {
      const n = 5 + (g.boss.phase === 2 ? 1 : 0), o = g.rnd(0, TAU), real = g.rng.int(0, n - 1);
      c.at(0.05, () => { const l = Array.from({ length: n }, (_, i) => { const a = o + (i / n) * TAU; return { id: i + 1, x: Math.cos(a) * g.def.rx * 0.62, y: Math.sin(a) * g.def.ry * 0.62, real: i === real, born: g.t }; }); g.clones = l; const r = l[real]!; g.blink(r.x, r.y); g.pose('charge', 0); });
      for (let v = 0; v < 3; v++) c.at(2.5 + v * 1.1, () => { for (const q of g.clones) { const a = Math.atan2(g.hero.y - q.y, g.hero.x - q.x); for (let k = -1; k <= 1; k++) g.add({ k: 'shot', look: 'psyshot', move: 'psychic', x: q.x, y: q.y, r: 6, vx: Math.cos(a + k * 0.24) * 124, vy: Math.sin(a + k * 0.24) * 124, tell: 0.12, live: 3, dmg: 16 }); } });
      c.at(5.6, () => { g.clones = []; });
      return 5.7;
    } },
    { id: 'rings', move: 'psystrike', big: true, phases: [2], w: 0, rest: 0, run: (g, c) => {
      c.at(0, () => g.blink(0, 0)); c.at(0.2, () => { g.pose('charge', 0); g.boom('charge', 0, 0); });
      let a = g.rnd(0, TAU); const n = 8;
      for (let i = 0; i < n; i++) { const p = a; a += g.rnd(0.7, 1.25) * (g.rng.next() < 0.5 ? -1 : 1); c.at(0.4 + i * 1.12, () => g.add({ k: 'ring', look: 'psyring', move: 'psystrike', x: 0, y: 0, r0: 290, rv: -80, w: 15, gaps: [{ p, w: 0.4 }], tell: 0.9, live: 3.35, dmg: 26 })); }
      return 0.4 + n * 1.12 + 3.6;
    } },
  ],
};
