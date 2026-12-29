// The Game Corner's roulette wheel and dice tray as solids (table3d.ts draws, game/games/tableMotion.ts moves). They only SHOW what the rules drew before: the round's result, pay and seat stay in Casino.tsx, whose old
// flat pictures are used where there is no 3D (그래픽 「낮음」 / 「평면」, no WebGL2). Balls and Ditto are the game's own pictures.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { ballOf, colourOf, WHEEL_ORDER } from '../../../game/games/wheel';
import { ballAt, BALL, DIE, dieAt, lying, POCKET, POCKET_IN, POCKET_OUT, POUR, RING, rotorAt, spinTo, STOP, throwDice, TRAY, type Spin, type Throw, type V3 } from '../../../game/games/tableMotion';
import { Build, norm, rgb, Table3D, type Mesh, type Place, type Thing, type View } from './table3d';

const BASE = import.meta.env.BASE_URL;
const pic = (src: string) => new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const mix = (a: number, b: number, t: number) => a + (b - a) * t, mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/** One table on one canvas: draws while something moves, else once a change. */
interface Scene { /** draws the moment `t` (seconds since the round began, -1 = none yet); true = still moving */ frame(t: number): boolean; free(): void }
function useScene(make: (t: Table3D, again: () => void) => Scene, round: number, fail: () => void) {
  const cv = useRef<HTMLCanvasElement>(null), st = useRef<{ s: Scene; go: () => void; at: number } | null>(null);
  useEffect(() => {
    const c = cv.current!; let raf = 0, dead = false, t3: Table3D;
    try { t3 = new Table3D(c); } catch { fail(); return; }
    const lost = (e: Event) => { e.preventDefault(); if (!dead) fail(); }; c.addEventListener('webglcontextlost', lost);
    const go = () => { if (!raf && !dead) raf = requestAnimationFrame(step); }, step = () => { raf = 0; const x = st.current; if (!x || dead) return; let on = false; try { on = x.s.frame(x.at ? (performance.now() - x.at) / 1000 : -1); } catch { fail(); return; } if (on) go(); };
    const size = () => { const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; go(); } };
    try { st.current = { s: make(t3, go), go, at: 0 }; } catch { fail(); return; }
    size(); go(); const ro = new ResizeObserver(size); ro.observe(c);
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); st.current?.s.free(); st.current = null; t3.free(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* before the next frame is drawn: a new round never starts with the last one's time */
  useLayoutEffect(() => { const x = st.current; if (!x) return; if (round) x.at = performance.now(); x.go(); }, [round]);
  return cv;
}

// ---- things on every table ----
const WOOD = rgb('#5a2a16'), WOOD2 = rgb('#7d4322'), BRASS = rgb('#e0b45c'), FELT = rgb('#17624a'), IVORY = rgb('#fbf3df'), INK = rgb('#c01822');
const grain = (u: number, i: number, c = WOOD, d = WOOD2): V3 => mix3(c, d, 0.35 + 0.35 * Math.sin(u * 190 + i * 2.1) * Math.sin(u * 61 + i));
/** the cloth, with a line woven round what stands on it */
function cloth(b: Build, r: number, z: number) { b.quad([[-9, -9, z], [9, -9, z], [9, 9, z], [-9, 9, z]], [0, 0, 1], FELT); b.lathe([[r + 0.03, z + 0.002], [r, z + 0.002]], () => [rgb('#c9a24a'), 0.1], 128); b.lathe([[r + 0.065, z + 0.002], [r + 0.052, z + 0.002]], () => [rgb('#c9a24a'), 0.1], 128); }
function sphere(b: Build, r: number, col: V3, shine: number, n = 24) { b.lathe(Array.from({ length: n / 2 + 1 }, (_, i): [number, number] => { const a = -Math.PI / 2 + i / (n / 2) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r]; }), () => [col, shine], n); }

// ---- 몬스터볼 룰렛 ----
const CW = 48, CH = 80, COLS = 10, SHEET_W = 512, SHEET_H = 512;
async function wheelSheet() {
  const cv = document.createElement('canvas'); cv.width = SHEET_W; cv.height = SHEET_H; const g = cv.getContext('2d')!; g.imageSmoothingEnabled = false;
  const balls = new Map(await Promise.all([...new Set(WHEEL_ORDER.map(ballOf))].map(async id => [id, await pic(`${BASE}balls/${id}.png`)] as const)));
  WHEEL_ORDER.forEach((n, k) => {
    const x = k % COLS * CW, y = Math.floor(k / COLS) * CH, c = colourOf(n);
    g.fillStyle = c === 'red' ? '#b9242f' : c === 'blue' ? '#254a9e' : '#1f8450'; g.fillRect(x, y, CW, CH);
    g.fillStyle = '#fff'; g.font = '900 27px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x + CW / 2, y + 59);
    const im = balls.get(ballOf(n)); if (im) g.drawImage(im, 0, 0, 16, 16, x + 8, y + 5, 32, 32);
  });
  return cv;
}
const RIM = -0.14;
function wheelMeshes(t: Table3D) {
  const s = new Build(); cloth(s, 1.62, RIM);
  s.lathe([[1.43, RIM], [1.45, -0.02], [1.44, 0.13], [1.4, 0.185], [1.33, 0.2]], (i, u) => [grain(u, i), 0.55], 128);
  s.lathe([[1.33, 0.2], [1.305, 0.19]], () => [BRASS, 0.95], 128);
  s.lathe([[1.305, 0.19], [1.27, 0.15], [1.24, 0.108], [1.18, 0.085]], (i, u) => [grain(u, i, rgb('#6d3a1d'), rgb('#94582d')), 0.6], 128);
  s.lathe([[1.18, 0.085], [RING + 0.012, 0.033]], (i, u) => [grain(u, i + 5), 0.6], 128); s.lathe([[RING + 0.012, 0.033], [RING, 0.028]], () => [BRASS, 0.95], 128);
  // the eight studs on the slope
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), L = k % 2 ? [0.075, 0.026] : [0.03, 0.07], at = (x: number, y: number, z: number): V3 => [c * (1.085 + x) - q * y, q * (1.085 + x) + c * y, 0.058 + z], top = at(0, 0, 0.04), e: V3[] = [at(L[0]!, 0, 0.022), at(0, L[1]!, 0), at(-L[0]!, 0, -0.02), at(0, -L[1]!, 0)];
    e.forEach((p, i) => { const r = e[(i + 1) % 4]!, n = norm([(p[1] - top[1]) * (r[2] - top[2]) - (p[2] - top[2]) * (r[1] - top[1]), (p[2] - top[2]) * (r[0] - top[0]) - (p[0] - top[0]) * (r[2] - top[2]), (p[0] - top[0]) * (r[1] - top[1]) - (p[1] - top[1]) * (r[0] - top[0])]); s.tri(Build.at(top, n, BRASS, 0.95), Build.at(p, n, BRASS, 0.95), Build.at(r, n, BRASS, 0.95)); }); }
  const w = new Build(), pt = (a: number, r: number, z: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];
  WHEEL_ORDER.forEach((n, k) => {
    const c = colourOf(n), col = rgb(c === 'red' ? '#9c1c26' : c === 'blue' ? '#1d3c86' : '#17683f'), mid = -k * POCKET, u0 = k % COLS * CW / SHEET_W, v0 = Math.floor(k / COLS) * CH / SHEET_H, uw = CW / SHEET_W, vh = CH / SHEET_H, S = 3;
    for (let i = 0; i < S; i++) {
      // the numbers stand upright for whoever sits before the wheel: their feet to the rim
      const a = mid + (0.5 - i / S) * POCKET, b = mid + (0.5 - (i + 1) / S) * POCKET, ua = u0 + uw * (1 - i / S), ub = u0 + uw * (1 - (i + 1) / S);
      w.quad([pt(b, POCKET_OUT + 0.02, 0.022), pt(b, RING, 0.035), pt(a, RING, 0.035), pt(a, POCKET_OUT + 0.02, 0.022)], [0, 0, 1], [1, 1, 1], 0.22, [[ub, v0], [ub, v0 + vh], [ua, v0 + vh], [ua, v0]]);
      w.quad([pt(b, POCKET_IN, -0.03), pt(b, POCKET_OUT, -0.03), pt(a, POCKET_OUT, -0.03), pt(a, POCKET_IN, -0.03)], [0, 0, 1], col, 0.15);
      const o0 = pt(a, -1, 0), o1 = pt(b, -1, 0); w.quad([pt(b, POCKET_OUT, -0.03), pt(b, POCKET_OUT + 0.02, 0.022), pt(a, POCKET_OUT + 0.02, 0.022), pt(a, POCKET_OUT, -0.03)], [o1, o1, o0, o0], BRASS, 0.9);
    }
    // the wall between two pockets
    const a = mid + POCKET / 2, h = 0.005, c1 = Math.cos(a), s1 = Math.sin(a), at = (r: number, y: number, z: number): V3 => [c1 * r - s1 * y, s1 * r + c1 * y, z], r0 = POCKET_IN, r1 = POCKET_OUT + 0.01;
    w.flat([at(r0, -h, 0.03), at(r1, -h, 0.026), at(r1, h, 0.026), at(r0, h, 0.03)], BRASS, 0.95); w.flat([at(r0, -h, -0.03), at(r1, -h, -0.03), at(r1, -h, 0.026), at(r0, -h, 0.03)], BRASS, 0.9); w.flat([at(r1, h, -0.03), at(r0, h, -0.03), at(r0, h, 0.03), at(r1, h, 0.026)], BRASS, 0.9);
  });
  w.lathe([[POCKET_IN + 0.004, -0.03], [POCKET_IN, 0.034], [0.525, 0.044]], () => [BRASS, 0.95]);
  w.lathe([[0.525, 0.044], [0.36, 0.085], [0.2, 0.125], [0.13, 0.135]], (i, u) => [Math.floor(u * 8) % 2 ? grain(u, i, rgb('#6d3a1d'), rgb('#94582d')) : grain(u, i), 0.65]);
  w.lathe([[0.13, 0.135], [0.125, 0.16], [0.07, 0.185], [0.05, 0.24], [0.055, 0.29], [0.1, 0.31], [0.105, 0.33], [0.06, 0.355], [0.035, 0.4], [0.05, 0.43], [0.03, 0.465], [0, 0.475]], () => [BRASS, 0.95], 48);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), q = Math.sin(a), at = (r: number, y: number, z: number): V3 => [c * r - q * y, q * r + c * y, 0.315 + z], h = 0.014; for (const [y0, z0, y1, z1] of [[-h, h, h, h], [h, h, h, -h], [h, -h, -h, -h], [-h, -h, -h, h]] as const) w.flat([at(0.06, y0, z0), at(0.26, y0, z0), at(0.26, y1, z1), at(0.06, y1, z1)], BRASS, 0.95);
    const m = new Build(); sphere(m, 0.032, BRASS, 0.95, 16); for (let i = 0; i < m.v.length; i += 12) { m.v[i] = m.v[i]! + c * 0.27; m.v[i + 1] = m.v[i + 1]! + q * 0.27; m.v[i + 2] = m.v[i + 2]! + 0.315; } for (const x of m.v) w.v.push(x); }
  const ball = new Build(); sphere(ball, BALL, rgb('#fffaf0'), 0.6);
  return { still: t.mesh(s), wheel: t.mesh(w), ball: t.mesh(ball) };
}
const zTurn = (a: number): [V3, V3, V3] => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
/** The roulette wheel. `round` goes up by one for every spin (0 = none yet), `n` = where that spin ends. */
export function WheelStage({ round, n, still, fail }: { round: number; n: number; still: boolean; fail: () => void }) {
  const now = useRef({ round, n, still }); now.current = { round, n, still };
  const cv = useScene((t, again) => {
    const M = wheelMeshes(t); t.reach = 1.75; void wheelSheet().then(c => { try { t.sheet(c); again(); } catch { /* the table is gone */ } });
    let spin: Spin | null = null, seen = 0, angle = 0.4;
    return {
      free() { /* with the table */ },
      frame(at) {
        const q = now.current; if (q.round !== seen) { seen = q.round; spin = spinTo(q.n, angle, q.round * 7919 + q.n * 131 + Math.floor(performance.now())); }
        const T = q.still && spin ? 99 : at; angle = spin ? rotorAt(spin, T) : angle;
        const things: Thing[] = [{ mesh: M.still, at: { p: [0, 0, 0] } }, { mesh: M.wheel, at: { p: [0, 0, 0], m: zTurn(angle) } }]; let p: V3 = [0, -1, 0];
        if (spin) { p = ballAt(spin, T); things.push({ mesh: M.ball, at: { p } }); }
        // the camera leans in as the ball drops and back out when the result has been seen
        const near = spin && !q.still ? ease((T - 2.9) / 1.2) * (1 - ease((T - STOP - 2.2) / 1)) : 0, tall = t.canvas.height > t.canvas.width * 0.9;
        const far: View = { eye: [0, tall ? -3 : -2.7, tall ? 3.5 : 2.7], look: [0, -0.05, 0], fov: tall ? 0.86 : 0.74 };
        t.draw(things, { eye: mix3(far.eye, [p[0] * 0.5, -2.05, 1.35], near), look: mix3(far.look, [p[0] * 0.8, -0.62, 0], near), fov: mix(far.fov, 0.62, near) });
        return !!spin && !q.still && at < STOP + 3.4;
      },
    };
  }, round, fail);
  return <canvas ref={cv} className="cz-3d spin" aria-hidden />;
}

// ---- 메타몽 주사위 ----
/** When the cup stands over the dice (seconds after the button). */
const HOLD = 0.24;
const PIP: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [-1, 1], [1, -1], [1, 1]], 5: [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
function dieMesh(b: Build) {
  // a cube with round edges: each side a grid, pulled onto a smaller box plus a ball
  const h = DIE / 2, r = 0.05, N = 8, sides: [number, V3, V3, V3][] = [[1, [0, 0, 1], [1, 0, 0], [0, 1, 0]], [6, [0, 0, -1], [0, 1, 0], [1, 0, 0]], [2, [0, 1, 0], [0, 0, 1], [1, 0, 0]], [5, [0, -1, 0], [1, 0, 0], [0, 0, 1]], [3, [1, 0, 0], [0, 1, 0], [0, 0, 1]], [4, [-1, 0, 0], [0, 0, 1], [0, 1, 0]]];
  for (const [v, n, u, w] of sides) {
    const at = (i: number, j: number): [V3, V3] => { const a = (i / N * 2 - 1) * h, c = (j / N * 2 - 1) * h, q: V3 = [n[0] * h + u[0] * a + w[0] * c, n[1] * h + u[1] * a + w[1] * c, n[2] * h + u[2] * a + w[2] * c], k = q.map(x => Math.max(-h + r, Math.min(h - r, x))) as V3, m = norm([q[0] - k[0], q[1] - k[1], q[2] - k[2]]); return [[k[0] + m[0] * r, k[1] + m[1] * r, k[2] + m[2] * r], m]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; b.quad(c.map(x => x[0]) as [V3, V3, V3, V3], c.map(x => x[1]) as [V3, V3, V3, V3], IVORY, 0.45); }
    const big = v === 1 ? 0.043 : 0.027, col = v === 1 || v === 4 ? INK : rgb('#2b2440'), K = 14;
    for (const [x, y] of PIP[v]!) { const o = (a: number, c: number): V3 => { const X = x * 0.066 + a, Y = y * 0.066 + c; return [n[0] * (h + 0.0015) + u[0] * X + w[0] * Y, n[1] * (h + 0.0015) + u[1] * X + w[1] * Y, n[2] * (h + 0.0015) + u[2] * X + w[2] * Y]; }; for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, c = (k + 1) / K * Math.PI * 2; b.tri(Build.at(o(0, 0), n, col, 0.02), Build.at(o(Math.cos(a) * big, Math.sin(a) * big), n, col, 0.02), Build.at(o(Math.cos(c) * big, Math.sin(c) * big), n, col, 0.02)); } }
  }
}
function diceMeshes(t: Table3D) {
  const s = new Build(); cloth(s, 1.42, -0.06);
  s.lathe([[TRAY + 0.22, -0.06], [TRAY + 0.23, 0.08], [TRAY + 0.2, 0.15], [TRAY + 0.14, 0.17]], (i, u) => [grain(u, i), 0.55], 96); s.lathe([[TRAY + 0.14, 0.17], [TRAY + 0.11, 0.17]], () => [BRASS, 0.95]); s.lathe([[TRAY + 0.11, 0.17], [TRAY + 0.04, 0.15], [TRAY + 0.015, 0.08], [TRAY + 0.012, 0]], (i, u) => [grain(u, i + 3), 0.5]);
  s.lathe([[TRAY + 0.012, 0], [0.6, 0], [0.575, 0]], i => [i === 1 ? BRASS : rgb('#1d7355'), i === 1 ? 0.3 : 0]); s.lathe([[0.575, 0], [0, 0]], () => [rgb('#1d7355'), 0], 48);
  const c = new Build(), LEATHER = rgb('#7c2f3a'), cup = (i: number, u: number): [V3, number] => [mix3(LEATHER, rgb('#5d1f2b'), 0.5 + 0.5 * Math.sin(u * 150 + i)), 0.3];
  // mouth down at height 0
  c.lathe([[0.31, 0], [0.315, 0.05]], () => [BRASS, 0.95], 48); c.lathe([[0.31, 0.05], [0.285, 0.44]], cup, 48); c.lathe([[0.292, 0.44], [0.285, 0.5]], () => [BRASS, 0.95], 48); c.lathe([[0.28, 0.5], [0.24, 0.535], [0, 0.54]], cup, 48);
  c.lathe([[0.27, 0], [0.31, 0]], () => [BRASS, 0.95], 48); c.lathe([[0, 0.46], [0.245, 0.46], [0.27, 0]], () => [rgb('#3a1620'), 0.05], 48);
  const d = new Build(); dieMesh(d);
  const pet = (k: number) => { const b = new Build(), w = 0.4, e = 0.4 / 32, u0 = (k * 32 + 0.4) / 64, u1 = u0 + 31.2 / 64, up = 1.35; /* leaning back to face the camera */ b.quad([[-w, 0, 0], [w, 0, 0], [w, up * 0.4, up * 0.45], [-w, up * 0.4, up * 0.45]], [0, -0.5, 0.86], [1, 1, 1], 0, [[u0, 1 - e], [u1, 1 - e], [u1, e], [u0, e]]); return t.mesh(b); };
  return { still: t.mesh(s), cup: t.mesh(c), die: t.mesh(d), pet: [pet(0), pet(1)] as [Mesh, Mesh] };
}
/** The cup: where it stands and how far it is tipped (0 = mouth down, half a turn = mouth up), its mouth to the left as it pours. */
function cupAt(t: number): Place {
  const rest: V3 = [1.42, 0.5, -0.06], keys: [number, V3, number][] = [[0, rest, 0], [0.13, [0.75, 0.25, 0.75], 0], [HOLD, [0, 0, 0.012], 0], [0.32, [0, 0, 0.012], 0], [0.5, [0.52, 0, 0.72], Math.PI], [1.02, [0.62, 0, 0.8], Math.PI * 1.06], [POUR, [0.74, 0, 0.74], Math.PI * 0.45], [1.4, [0.86, 0.05, 0.86], Math.PI * 0.38], [1.85, rest, 0]];
  let i = 1; while (i < keys.length - 1 && t > keys[i]![0]) i++; const [ta, pa, aa] = keys[i - 1]!, [tb, pb, ab] = keys[i]!, k = ease((t - ta) / (tb - ta)), p = mix3(pa, pb, k), a = mix(aa, ab, k), sh = t > 0.5 && t < 1.02 ? Math.sin((t - 0.5) / 0.52 * Math.PI * 8) : 0;
  return { p: [p[0] + sh * 0.07, p[1], p[2] + Math.abs(sh) * 0.09], m: [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]] };
}
const LILAC: V3 = rgb('#b48ae0');
/** The dice tray: Ditto look on, become the dice, the cup scoops them up, shakes and pours. `dice` = what the round shows when it is over. */
export function DiceStage({ round, dice, still, fail }: { round: number; dice: readonly number[]; still: boolean; fail: () => void }) {
  const now = useRef({ round, dice, still }); now.current = { round, dice, still };
  const cv = useScene((t, again) => {
    const M = diceMeshes(t); t.reach = 1.5; void pic(`${BASE}town/follow/ditto.png`).then(im => { if (!im) return; const c = document.createElement('canvas'); c.width = 64; c.height = 32; c.getContext('2d')!.drawImage(im, 0, 0, 64, 32, 0, 0, 64, 32); try { t.sheet(c); again(); } catch { /* the table is gone */ } });
    let old: Throw = lying(now.current.dice), th = old, seen = 0;
    return {
      free() { /* with the table */ },
      frame(at) {
        const q = now.current; if (q.round !== seen) { seen = q.round; old = th; th = q.still ? lying(q.dice) : throwDice(q.dice, q.round * 104729 + Math.floor(performance.now()), [0.5, 0, 0.72]); }
        const T = seen && !q.still ? at : 99, end = POUR + th.n / 120, things: Thing[] = [{ mesh: M.still, at: { p: [0, 0, 0] } }, { mesh: M.cup, at: cupAt(T) }];
        for (let i = 0; i < 3; i++) {
          if (T < HOLD + 0.03) { const d = dieAt(old, i, 9), k = ease(T / HOLD), a = i / 3 * Math.PI * 2; things.push({ mesh: M.die, at: { p: mix3(d.p, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, d.p[2]], k), m: d.m, k: 1 - k * 0.25 }, tint: [...LILAC, k * 0.85] }); }
          else if (T >= POUR) { const d = dieAt(th, i, T - POUR); things.push({ mesh: M.die, at: { p: d.p, m: d.m }, tint: [...LILAC, 0.85 * (1 - ease((T - end + 0.35) / 0.4))] }); }
        }
        // the Ditto beside the tray hops while the cup is shaken
        const hop = T > 0.4 && T < POUR + 0.6 ? Math.abs(Math.sin((T - 0.4) * 11)) * 0.12 : 0; things.push({ mesh: M.pet[hop > 0.05 ? 1 : 0], at: { p: [-1.42, 0.3, -0.05 + hop] } });
        const near = seen && !q.still ? ease((T - POUR - 0.3) / 1) * (1 - ease((T - 5.2) / 1)) : 0, wide = t.canvas.width > t.canvas.height * 1.5;
        t.draw(things, { eye: mix3([0, -2.3, wide ? 2.35 : 2.8], [0, -1.55, 2.15], near), look: mix3([0, 0.06, 0], [0, 0, 0], near), fov: 0.82 });
        return !!seen && !q.still && at < 6.4;
      },
    };
  }, round, fail);
  return <canvas ref={cv} className="cz-3d dice" aria-hidden />;
}

// ---- chips ----
const CHIP_COL: [number, string, string][] = [[100000, '#6b35a8', '#f2c14e'], [10000, '#23232e', '#e0b45c'], [1000, '#1f8450', '#f6f1e4'], [100, '#b9242f', '#f6f1e4'], [10, '#dfe3ee', '#2f4fa8']];
let bench: { t: Table3D; m: Map<number, Mesh> } | null | undefined; const pics = new Map<string, string>();
/** Which chips lie there for `amount` TP, the big ones below; at most seven are shown. */
export function chipsOf(amount: number): number[] { const out: number[] = []; for (const [v] of CHIP_COL) { while (amount >= v && out.length < 7) { out.push(v); amount -= v; } } return out.length ? out : [10]; }
/** A stack of chips for `amount` TP as a picture ('' = no 3D here); `mid` = one chip in the middle of it. */
export function chipPic(amount: number, mid = false): string {
  const list = chipsOf(amount), key = list.join() + (mid ? 'm' : ''); const got = pics.get(key); if (got !== undefined) return got;
  try {
    if (bench === undefined) { const cv = document.createElement('canvas'); cv.width = 96; cv.height = 112; const t = new Table3D(cv); t.clear = true; t.reach = 0.9; bench = { t, m: new Map(CHIP_COL.map(([v, a, c]) => { const b = new Build(), A = rgb(a), C = rgb(c), edge = (u: number) => (u * 8 % 1 < 0.36 ? C : A); b.lathe([[0.48, 0], [0.5, 0.02], [0.5, 0.11], [0.48, 0.13]], (_, u) => [edge(u), 0.3], 96); b.lathe([[0.48, 0.13], [0.36, 0.13]], (_, u) => [edge(u), 0.25], 96); b.lathe([[0.36, 0.13], [0.33, 0.13]], () => [C, 0.3], 64); b.lathe([[0.33, 0.13], [0, 0.13]], () => [A, 0.25], 64); return [v, t.mesh(b)] as const; })) }; }
    if (!bench) return '';
    const { t, m } = bench; t.draw(list.map((v, i) => ({ mesh: m.get(v)!, at: { p: [((i * 37) % 5 - 2) * 0.012, ((i * 23) % 5 - 2) * 0.012, i * 0.133 - (mid ? 0.07 : 0.42)] as V3, m: zTurn(i * 1.7) } })), { eye: [0, -2.1, 1.75], look: [0, 0, 0], fov: 0.56 });
    const url = t.canvas.toDataURL(); pics.set(key, url); return url;
  } catch { bench = null; return ''; }
}
/** the chips' little drawing board is given back with the table */
export function freeChips() { bench?.t.free(); bench = undefined; }
