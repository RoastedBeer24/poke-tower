// 포켓몬 카드 배틀: the dice: a six-sided and a twenty-sided one, thrown and turned as solids on a small canvas (no graphics card needed), always coming to rest on what the rules have rolled already.
import { useEffect, useRef } from 'react';
import type { Deco } from '../../../game/games/tcg/deco';
import { useWear } from './TcgParts';

type V = [number, number, number]; type M = [V, V, V];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, by = (m: M, v: V): V => [dot(m[0], v), dot(m[1], v), dot(m[2], v)], mul = (a: M, b: M): M => { const t = (i: number): V => [b[0][i]!, b[1][i]!, b[2][i]!]; return a.map(r => [dot(r, t(0)), dot(r, t(1)), dot(r, t(2))]) as M; };
/** a turn round an axis */
const turn = (ax: V, a: number): M => { const [x, y, z] = unit(ax), c = Math.cos(a), s = Math.sin(a), k = 1 - c; return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]]; };
interface Face { p: V[]; n: V; mid: V; v: number; up: V }
const face = (p: V[], v: number): Face => { const mid = p.reduce<V>((a, b) => [a[0] + b[0] / p.length, a[1] + b[1] / p.length, a[2] + b[2] / p.length], [0, 0, 0]); return { p, mid, n: unit(mid), v, up: unit([p[0]![0] - mid[0], p[0]![1] - mid[1], p[0]![2] - mid[2]]) }; };
const D6: Face[] = (() => { const q = 0.8, ax: [V, V, V, number][] = [[[0, 0, 1], [1, 0, 0], [0, 1, 0], 1], [[1, 0, 0], [0, 1, 0], [0, 0, 1], 2], [[0, 1, 0], [0, 0, 1], [1, 0, 0], 3], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 4], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 5], [[0, 0, -1], [0, 1, 0], [1, 0, 0], 6]]; return ax.map(([n, a, b, v]) => { const f = face(([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([i, j]) => [0, 1, 2].map(k => (n[k]! + a[k]! * i + b[k]! * j) * q) as V), v); f.up = b; return f; }); })();
const D20: Face[] = (() => { const t = (1 + Math.sqrt(5)) / 2, k = 1 / Math.hypot(1, t), P = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V[]).map(p => [p[0] * k * 1.15, p[1] * k * 1.15, p[2] * k * 1.15] as V), I = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], f = I.map(i => face(i.map(j => P[j]!), 0)), free = [20, 8, 14, 2, 18, 12, 5, 17, 10, 15]; for (const a of f) if (!a.v) { a.v = free.shift()!; f.find(b => dot(a.n, b.n) < -0.99)!.v = 21 - a.v; } return f; })();
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
const SUN = unit([-0.45, 0.7, 0.8]);
function draw(g: CanvasRenderingContext2D, S: number, faces: Face[], m: M, cx: number, cy: number, r: number, lit: number, tint: [number, number, number], pip = '#2a2438') {
  const l = faces.map(f => ({ f, n: by(m, f.n), p: f.p.map(q => by(m, q)) })).filter(x => x.n[2] > 0.02).sort((a, b) => a.n[2] - b.n[2]); g.lineJoin = 'round';
  for (const { f, n, p } of l) {
    const s = 0.42 + 0.62 * Math.max(0, dot(n, SUN)), c = tint.map(x => Math.min(255, Math.round(x * s + 26 * s))); g.beginPath(); p.forEach(q => g.lineTo(cx + q[0] * r, cy - q[1] * r)); g.closePath(); g.fillStyle = `rgb(${c.join(',')})`; g.fill(); g.strokeStyle = `rgba(20,16,30,.55)`; g.lineWidth = S * 0.012; g.stroke();
    const up = by(m, f.up), rt = by(m, cross(f.up, f.n)), mid = by(m, f.mid); g.save(); g.transform(rt[0], -rt[1], -up[0], up[1], cx + mid[0] * r, cy - mid[1] * r);
    if (faces.length === 6) { g.fillStyle = f.v === 1 && pip === '#2a2438' ? '#c83c34' : pip; for (const [x, y] of PIPS[f.v]!) { g.beginPath(); g.arc(x * r * 0.42, y * r * 0.42, r * (f.v === 1 ? 0.2 : 0.13), 0, 7); g.fill(); } }
    else { g.fillStyle = lit && f.v === lit ? '#fff3b0' : '#ffffffd8'; g.font = `700 ${r * 0.4}px Galmuri11, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.v === 6 || f.v === 9 ? `${f.v}.` : String(f.v), 0, r * 0.05); }
    g.restore();
  }
}
/** seconds until it lies still */
export const DICE_S = 0.62;
export function Dice({ sides, v, still, good, look }: { /** other colours than my own */ look?: Deco['dice']; sides: 6 | 20; v: number; /** lies there at once */ still?: boolean; good: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null), own = useWear('dice')?.dice, skin = look ?? own;
  useEffect(() => {
    const c = cv.current!, S = c.width, g = c.getContext('2d')!, faces = sides === 6 ? D6 : D20, f = faces.find(x => x.v === v)!, n = f.n, up = f.up, end: M = [cross(up, n), up, n], tilt = mul(turn([1, 0, 0], sides === 6 ? 0.42 : 0.12), turn([0, 1, 0], sides === 6 ? -0.36 : 0.08)), rest = mul(tilt, end), ax: V = [0.8, 0.5 + (v % 3) * 0.3, v % 2 ? 0.4 : -0.5], tint: [number, number, number] = sides === 6 ? skin?.six ?? [238, 232, 216] : good ? skin?.hit ?? [196, 138, 36] : skin?.miss ?? [96, 82, 132]; let raf = 0; const t0 = performance.now();
    const step = () => { const u = still ? 1 : Math.min(1, (performance.now() - t0) / 1000 / DICE_S), e = (1 - u) ** 2, hop = Math.abs(Math.sin(u * Math.PI * 2.2)) * (1 - u); g.clearRect(0, 0, S, S); g.fillStyle = `rgba(8,6,16,${0.42 - hop * 0.25})`; g.beginPath(); g.ellipse(S / 2, S * 0.83, S * (0.27 - hop * 0.08), S * 0.055, 0, 0, 7); g.fill(); draw(g, S, faces, mul(turn(ax, e * 15), rest), S * (0.5 + (1 - u) * -0.16), S * (0.52 - hop * 0.32), S * (sides === 6 ? 0.23 : 0.3), u === 1 ? v : 0, tint, skin?.pip); if (u < 1) raf = requestAnimationFrame(step); };
    step(); return () => cancelAnimationFrame(raf);
  }, [sides, v, still, good, skin]);
  return <canvas ref={cv} width={260} height={260} aria-hidden />;
}
