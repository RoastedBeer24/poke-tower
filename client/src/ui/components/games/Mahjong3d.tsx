// The 마작 table as a solid thing (table3d.ts draws, game/games/mjMotion.ts lays the tiles and moves them): four walls, the hands across from you, every discard, riichi sticks. It only SHOWS what the rules decided; a tile one may
// not see has a blank face here. Your own hand stays below the table as buttons (Mahjong.tsx).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MjState } from '../../../game/games/mahjong';
import { MjBoard, mjLay, TD, TH, TW, type TilePose } from '../../../game/games/mjMotion';
import type { V3 } from '../../../game/games/tableMotion';
import { grain, useScene } from './Casino3d';
import { Build, norm, rgb, Table3D, type Mesh, type Thing, type View } from './table3d';
import { FACES_H, FACES_W, faceCell, facesSheet, FH, FW } from './mjFaces';
import { cornerCard } from './frame';

const IVORY = rgb('#fbf5e2'), BACK = rgb('#d99a2b'), GOLD = rgb('#c9a24a');
/** One tile lying face up, its middle at 0: rounded corners, ivory in front, its back in amber. `t` < 0 = no face. */
function tileMesh(t3: Table3D, t: number): Mesh {
  const b = new Build(), r = 0.012, w = TW / 2, h = TH / 2, z = TD / 2, e = 0.007, split = -z * 0.25, out: [number, number, number, number][] = [];
  for (const [cx, cy, a0] of [[w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2], [w - r, -h + r, 3]] as const) for (let k = 0; k <= 3; k++) { const a = (a0 + k / 3) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  const [fx, fy] = t >= 0 ? faceCell(t) : [0, 0], uv = (x: number, y: number): [number, number] => (t < 0 ? [-1, -1] : [(fx + 2 + (x / TW + 0.5) * (FW - 4)) / FACES_W, (fy + 2 + (0.5 - y / TH) * (FH - 4)) / FACES_H]), inn = (p: readonly [number, number, number, number]) => [p[0] - p[2] * e, p[1] - p[3] * e] as const;
  out.forEach((p, i) => {
    const q = out[(i + 1) % out.length]!, a = inn(p), c = inn(q), white: V3 = t < 0 ? IVORY : [1, 1, 1], up: V3 = [0, 0, 1], dn: V3 = [0, 0, -1], np: V3 = [p[2], p[3], 0], nq: V3 = [q[2], q[3], 0];
    b.tri(Build.at([0, 0, z], up, white, 0.3, uv(0, 0)), Build.at([a[0], a[1], z], up, white, 0.3, uv(...a)), Build.at([c[0], c[1], z], up, white, 0.3, uv(...c)));
    b.tri(Build.at([0, 0, -z], dn, BACK, 0.4), Build.at([c[0], c[1], -z], dn, BACK, 0.4), Build.at([a[0], a[1], -z], dn, BACK, 0.4));
    b.quad([[p[0], p[1], z - e], [q[0], q[1], z - e], [c[0], c[1], z], [a[0], a[1], z]], [norm([p[2], p[3], 0.8]), norm([q[2], q[3], 0.8]), norm([q[2], q[3], 1.2]), norm([p[2], p[3], 1.2])], IVORY, 0.35);
    b.quad([[p[0], p[1], split], [q[0], q[1], split], [q[0], q[1], z - e], [p[0], p[1], z - e]], [np, nq, nq, np], IVORY, 0.3); b.quad([[p[0], p[1], -z + e], [q[0], q[1], -z + e], [q[0], q[1], split], [p[0], p[1], split]], [np, nq, nq, np], BACK, 0.4);
    b.quad([[a[0], a[1], -z], [c[0], c[1], -z], [q[0], q[1], -z + e], [p[0], p[1], -z + e]], [norm([p[2], p[3], -1.2]), norm([q[2], q[3], -1.2]), norm([q[2], q[3], -0.8]), norm([p[2], p[3], -0.8])], BACK, 0.4);
  });
  return t3.mesh(b);
}
function tableMesh(t: Table3D) {
  const b = new Build(), E = 1.12, F = rgb('#1c5f4c'); b.quad([[-9, -9, -0.5], [9, -9, -0.5], [9, 9, -0.5], [-9, 9, -0.5]], [0, 0, 1], rgb('#2a1d33')); b.quad([[-E, -E, 0], [E, -E, 0], [E, E, 0], [-E, E, 0]], [0, 0, 1], F);
  for (const [x0, y0, x1, y1] of [[-E - 0.13, -E - 0.13, E + 0.13, -E], [-E - 0.13, E, E + 0.13, E + 0.13], [-E - 0.13, -E, -E, E], [E, -E, E + 0.13, E]] as const) { const n = 14, long = x1 - x0 > y1 - y0; for (let i = 0; i < n; i++) { const q = long ? [x0 + (x1 - x0) * i / n, y0, x0 + (x1 - x0) * (i + 1) / n, y1] as const : [x0, y0 + (y1 - y0) * i / n, x1, y0 + (y1 - y0) * (i + 1) / n] as const; b.box(q[0], q[1], -0.2, q[2], q[3], 0.045, grain(i / n, 1), 0.5); } }
  for (const s of [-1, 1]) { b.box(-E, s * E - 0.008, 0, E, s * E + 0.008, 0.05, GOLD, 0.85); b.box(s * E - 0.008, -E, 0, s * E + 0.008, E, 0.05, GOLD, 0.85); }
  b.box(-0.17, -0.17, 0, 0.17, 0.17, 0.018, rgb('#201a30'), 0.55); for (const s of [-1, 1]) { b.box(-0.17, s * 0.165 - 0.006, 0, 0.17, s * 0.165 + 0.006, 0.022, GOLD, 0.85); b.box(s * 0.165 - 0.006, -0.17, 0, s * 0.165 + 0.006, 0.17, 0.022, GOLD, 0.85); }
  return t.mesh(b);
}
function stickMesh(t: Table3D) { const b = new Build(); b.box(-0.15, -0.011, -0.006, 0.15, 0.011, 0.006, rgb('#fdf9ee'), 0.5); const n = 14, r = 0.0085; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = (k + 1) / n * Math.PI * 2, q = (x: number): V3 => [Math.cos(x) * r, Math.sin(x) * r, 0.0066]; b.tri(Build.at([0, 0, 0.0066], [0, 0, 1], rgb('#d3202f'), 0.2), Build.at(q(a), [0, 0, 1], rgb('#d3202f'), 0.2), Build.at(q(c), [0, 0, 1], rgb('#d3202f'), 0.2)); } return t.mesh(b); }
const lampMesh = (t: Table3D) => { const b = new Build(); b.quad([[-0.12, -0.012, 0], [0.12, -0.012, 0], [0.12, 0.012, 0], [-0.12, 0.012, 0]], [0, 0, 1], [1, 1, 1], -1); return t.mesh(b); };
const matrix = (p: TilePose): [V3, V3, V3] => { const c = Math.cos(p.turn), s = Math.sin(p.turn), a = Math.cos(p.tip), b = Math.sin(p.tip); return [[c, s, 0], [-s * a, c * a, b], [s * b, -c * b, a]]; };
/** a narrow window (a phone) looks down more steeply and closer, so that the discards stay readable */
function viewOf(asp: number): View { const k = Math.max(0, Math.min(1, (1.5 - asp) / 0.4)), fov = 0.6, T = Math.tan(fov / 2), d = Math.max((1.18 - 0.13 * k) / (T * asp) + 0.55 * (1 - k * 0.6), 2.98 + 0.3 * k), e = norm([0, -0.8 + 0.5 * k, 1]); return { eye: [0, e[1] * d - 0.02, e[2] * d], look: [0, -0.03, 0], fov }; }
/** `s` = the state shown, `hand` = goes up by one for every new hand (0 = nothing dealt yet), `words` = what stands at each seat (me, right, across, left). */
export function MahjongStage({ s, hand, words, still, fail, onBusy }: { s: MjState | null; hand: number; words: [string, string, string, string]; still: boolean; fail: () => void; onBusy: (b: boolean) => void }) {
  const board = useRef<MjBoard>(); board.current ??= new MjBoard(); const last = useRef({ hand: 0, key: '', n: 0, turn: 0 }), timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const list = mjLay(s), key = hand + JSON.stringify(list.map(p => [p.id, p.t])); if (last.current.key !== key) last.current = { ...last.current, key, n: last.current.n + 1 };
  const n = last.current.n, now = useRef({ list, turn: 0, over: false }); now.current = { list, turn: s ? s.turn : -1, over: !!s?.over };
  useLayoutEffect(() => {
    const b = board.current!, t = performance.now() / 1000, deal = hand !== last.current.hand, end = b.set(list, t, { still, deal, turn: s?.turn ?? 0 }); last.current.hand = hand; timers.current.forEach(clearTimeout); timers.current = [];
    if (end - t < 0.02) { onBusy(false); return; }
    onBusy(true); timers.current.push(setTimeout(() => onBusy(false), (end - t) * 1000 + 40)); for (const l of b.lands) timers.current.push(setTimeout(cornerCard, (l - t) * 1000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, still]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); onBusy(false); }, [onBusy]);
  const [asp, setAsp] = useState(1.8);
  const cv = useScene(t => {
    t.reach = 1.75; t.sun = norm([-0.35, 0.45, 1]); t.sheet(facesSheet(), true); const table = tableMesh(t), stick = stickMesh(t), lamp = lampMesh(t), M = new Map<number, Mesh>(), face = (k: number) => { let m = M.get(k); if (!m) { m = tileMesh(t, k); M.set(k, m); } return m; };
    return {
      free() { /* with the table */ },
      frame() {
        const b = board.current!, q = now.current, T = performance.now() / 1000, th: Thing[] = [{ mesh: table, at: { p: [0, 0, 0] } }];
        for (const [id, w] of b.tiles) { if (b.gone(id, T)) continue; const p = b.pose(id, T)!; th.push({ mesh: id[0] === 's' ? stick : face(w.t ?? -1), at: { p: [p.x, p.y, p.z], m: matrix(p) } }); }
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.round(Math.cos(a)), s2 = Math.round(Math.sin(a)); th.push({ mesh: lamp, at: { p: [s2 * 0.135, -c * 0.135, 0.02], m: [[c, s2, 0], [-s2, c, 0], [0, 0, 1]] }, tint: q.turn === k && !q.over ? [1, 0.75, 0.25, 1] : [0.24, 0.2, 0.34, 1] }); }
        const a = t.canvas.width / t.canvas.height; if (Math.abs(a - asp) > 0.01) setAsp(a); t.draw(th, viewOf(a)); return T < b.end + 0.1;
      },
    };
  }, n, fail);
  const v = viewOf(asp), at = (p: V3) => { const [x, y] = Table3D.seen(p, v, asp); return { left: `${x * 100}%`, top: `${y * 100}%` }; };
  return (
    <div className="cz-table mj3"><canvas ref={cv} className="cz-3d cards" aria-hidden />
      {s && <span className="mj3-mid" style={at([0, 0, 0.02])}><b>{s.wall.length}</b></span>}
      {words.map((w, k) => { if (!w) return null; const p = ([[-0.86, -0.97, 0.05], [1.2, 0.78, 0.1], [-0.72, 1.12, 0.1], [-1.2, 0.78, 0.1]] as V3[])[k]!; return <span key={k} className={'cz-word' + (s && !s.over && s.turn === k ? ' on' : '')} style={at(p)}>{w}</span>; })}
    </div>
  );
}
