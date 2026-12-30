// The card table as a solid thing: a padded rim, cloth with its lines, cards dealt out of the shoe and turned over, chips pushed in and out (game/games/cardMotion.ts says how; table3d.ts draws). It only SHOWS what the rules
// decided. Without 3D the flat cards of Cards.tsx stay. A card nobody may see has no face here either: `c` is missing until it is turned.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PCard, Suit } from '../../../game/games/cards';
import { rankText } from '../../../game/games/cards';
import { Board, CARD_H, CARD_W, SHOE, THICK, type TState } from '../../../game/games/cardMotion';
import type { V3 } from '../../../game/games/tableMotion';
import { chipMeshes, chipsOf, grain, useScene } from './Casino3d';
import { Build, norm, rgb, Table3D, type Mesh, type Thing, type View } from './table3d';
import { cornerCard } from './frame';
import type { TLabel } from './cardTable';

// ---- the faces ----
const SW = 2048, SH = 1100, CW = 146, CH = 209, SUITS: Suit[] = ['s', 'h', 'd', 'c'];
const SHAPE: Record<Suit, string> = {
  h: 'M0 .95C-.35 .55-.95 .2-.95-.35C-.95-.95-.2-1.02 0-.45C.2-1.02 .95-.95 .95-.35C.95 .2 .35 .55 0 .95Z', d: 'M0-1L.72 0L0 1L-.72 0Z',
  s: 'M0-1C.3-.55 .92-.2 .92 .28C.92 .78 .3 .82 .1 .45C.12 .72 .2 .86 .36 .98L-.36 .98C-.2 .86-.12 .72-.1 .45C-.3 .82-.92 .78-.92 .28C-.92-.2-.3-.55 0-1Z',
  c: 'M.13 .3C.17 .66 .24 .84 .42 .98L-.42 .98C-.24 .84-.17 .66-.13 .3C-.35 .68-.98 .58-.95 .08C-.93-.32-.5-.4-.3-.24C-.62-.6-.4-1 0-1C.4-1 .62-.6 .3-.24C.5-.4 .93-.32 .95 .08C.98 .58 .35 .68 .13 .3Z',
};
const PIPS: Record<number, [number, number][]> = (() => { const L = -1, R = 1, a: Record<number, [number, number][]> = { 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[L, -1], [R, -1], [L, 1], [R, 1]] }; const c4 = a[4]!, s6: [number, number][] = [...c4, [L, 0], [R, 0]], c8: [number, number][] = [...c4, [L, -0.34], [R, -0.34], [L, 0.34], [R, 0.34]]; a[5] = [...c4, [0, 0]]; a[6] = s6; a[7] = [...s6, [0, -0.5]]; a[8] = [...s6, [0, -0.5], [0, 0.5]]; a[9] = [...c8, [0, 0]]; a[10] = [...c8, [0, -0.67], [0, 0.67]]; return a; })();
const cellOf = (i: number): [number, number] => [(i % 14) * CW, Math.floor(i / 14) * CH], faceOf = (c: PCard) => SUITS.indexOf(c.s) * 14 + c.r - 2, BACK = 13, DISC = 27;
function sheetOf() {
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; const g = cv.getContext('2d')!, path = Object.fromEntries(SUITS.map(s => [s, new Path2D(SHAPE[s])])) as Record<Suit, Path2D>;
  const mark = (s: Suit, x: number, y: number, r: number, turned = false) => { g.save(); g.translate(x, y); g.scale(r, turned ? -r : r); g.fill(path[s]); g.restore(); };
  for (const s of SUITS) for (let r = 2; r <= 14; r++) {
    const [x, y] = cellOf(faceOf({ r, s })), ink = s === 'h' || s === 'd' ? '#c3182b' : '#1d1c2c'; g.fillStyle = '#fdfaf1'; g.fillRect(x, y, CW, CH); g.strokeStyle = '#a59c8a'; g.lineWidth = 5; g.beginPath(); g.roundRect(x + 1, y + 1, CW - 2, CH - 2, 12); g.stroke(); g.fillStyle = ink;
    const corner = () => { g.font = `900 ${r === 10 ? 40 : 46}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; if (r === 10) { g.save(); g.translate(x + 25, y + 44); g.scale(0.82, 1.08); g.fillText('10', 0, 0); g.restore(); } else g.fillText(rankText(r), x + 24, y + 44); mark(s, x + 24, y + 65, 13); };
    corner(); g.save(); g.translate(2 * x + CW, 2 * y + CH); g.rotate(Math.PI); corner(); g.restore();
    const mx = x + CW / 2, my = y + CH / 2;
    if (r <= 10) for (const [px, py] of PIPS[r]!) mark(s, mx + px * 25, my + py * 66, r > 8 ? 13.5 : 16, py > 0.01);
    else if (r === 14) mark(s, mx, my, 40);
    else { // a court card: a framed letter and its suit, no person drawn
      g.strokeStyle = '#c79a3c'; g.lineWidth = 2.5; g.strokeRect(x + 44, y + 34, CW - 88, CH - 68); g.lineWidth = 1; g.strokeRect(x + 48, y + 38, CW - 96, CH - 76);
      g.font = '900 58px Georgia, "Times New Roman", serif'; g.textBaseline = 'middle'; g.fillText(rankText(r), mx, my - 22); mark(s, mx, my + 36, 19);
    }
  }
  { // the back: a lattice in navy and brass
    const [x, y] = cellOf(BACK); g.fillStyle = '#f3ecd9'; g.fillRect(x, y, CW, CH); g.save(); g.beginPath(); g.rect(x + 9, y + 9, CW - 18, CH - 18); g.clip(); g.fillStyle = '#22356f'; g.fillRect(x, y, CW, CH); g.strokeStyle = '#5a77c4'; g.lineWidth = 2.4;
    for (let k = -14; k < 26; k++) for (const d of [1, -1]) { g.beginPath(); g.moveTo(x + k * 16, y); g.lineTo(x + k * 16 + d * CH, y + CH); g.stroke(); }
    g.restore(); g.strokeStyle = '#d2a954'; g.lineWidth = 3; g.strokeRect(x + 11, y + 11, CW - 22, CH - 22);
    g.fillStyle = '#22356f'; g.beginPath(); g.ellipse(x + CW / 2, y + CH / 2, 27, 37, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#d2a954'; mark('d', x + CW / 2, y + CH / 2, 20);
  }
  { const [x, y] = cellOf(DISC); g.fillStyle = '#fbf6e6'; g.fillRect(x, y, CW, CW); g.strokeStyle = '#1d1c2c'; g.lineWidth = 5; g.beginPath(); g.arc(x + CW / 2, y + CW / 2, 56, 0, 7); g.stroke(); g.fillStyle = '#1d1c2c'; g.font = '900 84px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', x + CW / 2, y + CW / 2 + 5); }
  return cv;
}
// ---- the things ----
const OUT: [number, number][] = (() => { const r = 0.034, o: [number, number][] = [], w = CARD_W / 2, h = CARD_H / 2; for (const [cx, cy, a0] of [[w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2], [w - r, -h + r, 3]] as const) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; })();
/** One card: `face` / the back in the sheet, rounded corners, a thin edge. */
function cardMesh(t: Table3D, face: number): Mesh {
  const b = new Build(), z = THICK / 2, side = (cell: number, up: 1 | -1) => { const [cx, cy] = cellOf(cell), uv = (p: [number, number]): [number, number] => [(cx + 1 + (up * p[0] / CARD_W + 0.5) * (CW - 2)) / SW, (cy + 1 + (0.5 - p[1] / CARD_H) * (CH - 2)) / SH], at = (p: [number, number]) => Build.at([p[0], p[1], z * up], [0, 0, up], [1, 1, 1], 0.1, uv(p)); OUT.forEach((p, i) => { const q = OUT[(i + 1) % OUT.length]!; b.tri(at([0, 0]), at(p), at(q)); }); };
  side(face, 1); side(BACK, -1); OUT.forEach((p, i) => { const q = OUT[(i + 1) % OUT.length]!; b.flat([[p[0], p[1], -z], [q[0], q[1], -z], [q[0], q[1], z], [p[0], p[1], z]], [0.93, 0.9, 0.82]); }); return t.mesh(b);
}
const FELT = rgb('#17624a'), FELT2 = rgb('#1b7155'), GOLD = rgb('#c9a24a'), PAD = rgb('#5b2230'), PAD2 = rgb('#73303f'), RX = 2.2, RY = 1.36;
/** Build.lathe drawn out sideways to the table's long shape. */
function oval(b: Build, line: [number, number][], paint: (i: number, u: number) => [V3, number], n = 144) { const o = new Build(); o.lathe(line, paint, n); const k = RX / RY; for (let i = 0; i < o.v.length; i += 12) { const v = o.v; v[i]! *= k; const m = norm([v[i + 3]! / k, v[i + 4]!, v[i + 5]!]); v[i + 3] = m[0]; v[i + 4] = m[1]; v[i + 5] = m[2]; } for (const x of o.v) b.v.push(x); }
export function tableMesh(t: Table3D) {
  const b = new Build(); b.quad([[-9, -9, -0.3], [9, -9, -0.3], [9, 9, -0.3], [-9, 9, -0.3]], [0, 0, 1], rgb('#2a1a2c'));
  oval(b, [[RY + 0.05, 0], [RY - 0.18, 0], [RY - 0.195, 0], [0, 0]], i => (i === 1 ? [GOLD, 0.1] : i ? [FELT2, 0] : [FELT, 0]));
  oval(b, [[RY + 0.2, -0.3], [RY + 0.22, -0.02], [RY + 0.2, 0.06], [RY + 0.15, 0.1], [RY + 0.1, 0.105], [RY + 0.055, 0.08], [RY + 0.035, 0.03], [RY + 0.03, 0]], (i, u) => (i === 0 ? [grain(u, i), 0.5] : [Math.floor(u * 48) % 2 ? PAD : PAD2, 0.35]));
  return t.mesh(b);
}
/** the shoe the cards come out of, its mouth toward the table's middle */
function shoeMesh(t: Table3D) {
  const b = new Build(), w = CARD_W / 2 + 0.05, dark = rgb('#241a2e'), body = rgb('#3a2438'); b.box(-w, -0.1, 0, -w + 0.035, 0.62, 0.3, body, 0.5); b.box(w - 0.035, -0.1, 0, w, 0.62, 0.3, body, 0.5); b.box(-w, 0.585, 0, w, 0.62, 0.34, body, 0.5); b.box(-w, -0.1, 0, w, 0.62, 0.02, dark, 0.2);
  b.flat([[-w + 0.035, -0.06, 0.16], [w - 0.035, -0.06, 0.16], [w - 0.035, 0.585, 0.27], [-w + 0.035, 0.585, 0.27]], rgb('#3c4f86')); b.flat([[-w + 0.035, -0.06, 0.02], [w - 0.035, -0.06, 0.02], [w - 0.035, -0.06, 0.16], [-w + 0.035, -0.06, 0.16]], rgb('#e6dcc2'));
  b.box(-w - 0.004, -0.112, 0, w + 0.004, -0.085, 0.07, GOLD, 0.9); b.flat([[-w, -0.1, 0.302], [-w + 0.035, -0.1, 0.302], [-w + 0.035, 0.6, 0.302], [-w, 0.6, 0.302]], GOLD, 0.9); b.flat([[w - 0.035, -0.1, 0.302], [w, -0.1, 0.302], [w, 0.6, 0.302], [w - 0.035, 0.6, 0.302]], GOLD, 0.9); return t.mesh(b);
}
function discMesh(t: Table3D) { const b = new Build(), [cx, cy] = cellOf(DISC), R = 0.1, N = 28; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, c = (k + 1) / N * Math.PI * 2, at = (q: number, r: number) => Build.at([Math.cos(q) * r, Math.sin(q) * r, 0.035], [0, 0, 1], [1, 1, 1], 0.3, [(cx + CW / 2 + Math.cos(q) * r / R * 66) / SW, (cy + CW / 2 - Math.sin(q) * r / R * 66) / SH]); b.tri(at(a, 0), at(a, R), at(c, R)); } b.lathe([[R + 0.004, 0], [R, 0.035]], () => [[0.95, 0.92, 0.85], 0.4], N); return t.mesh(b); }
/** a bright line round the hand whose turn it is, half sizes 1 x 1: drawn as four bars set out for each */
const barMesh = (t: Table3D) => { const b = new Build(); b.quad([[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]], [0, 0, 1], rgb('#ffd97a'), -1); return t.mesh(b); };

/** the camera takes in `w` x `h` (half sizes) of the table */
function viewOf(asp: number, w: number, h: number): View { const fov = 0.62, T = Math.tan(fov / 2), d = Math.max(w / (T * asp) + 0.35, h * 0.93 / T + 0.25), e = norm([0, -0.56, 1]); return { eye: [e[0] * d, e[1] * d - 0.03, e[2] * d], look: [0, -0.03, 0], fov }; }

/** The table. `state` = what lies there now; the words of `labels` stand still while cards move. */
export function CardStage({ state, labels, w, h, still, fresh, fail, onBusy }: { state: TState; labels: TLabel[]; w: number; h: number; still: boolean; /** what is there when the table comes up is dealt too (else it already lies there) */ fresh?: boolean; fail: () => void; onBusy: (b: boolean) => void }) {
  const key = JSON.stringify(state), ver = useRef({ key: '', n: 0 }), board = useRef<Board>(); board.current ??= new Board();
  if (ver.current.key !== key) ver.current = { key, n: ver.current.n + 1 };
  const n = ver.current.n, now = useRef({ state, w, h, still }); now.current = { state, w, h, still };
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // before the picture: the ways are worked out, and whoever waits for the cards is told
  useLayoutEffect(() => {
    const b = board.current!, t = performance.now() / 1000, first = b.round < 0 && !fresh, end = b.set(state, t, still || first); timers.current.forEach(clearTimeout); timers.current = [];
    if (end - t < 0.02) { onBusy(false); return; }
    onBusy(true); timers.current.push(setTimeout(() => onBusy(false), (end - t) * 1000 + 60)); for (const l of b.lands) timers.current.push(setTimeout(cornerCard, (l - t) * 1000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, still]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); onBusy(false); }, [onBusy]);
  const [asp, setAsp] = useState(2);
  const cv = useScene((t) => {
    t.reach = 2.5; t.sun = norm([-0.3, 0.34, 1]); t.sheet(sheetOf(), true); const table = tableMesh(t), shoe = shoeMesh(t), disc = discMesh(t), bar = barMesh(t), chips = chipMeshes(t), faces = new Map<number, Mesh>(), face = (c?: PCard) => { const k = c ? faceOf(c) : BACK; let m = faces.get(k); if (!m) { m = cardMesh(t, k); faces.set(k, m); } return m; };
    const pile = (into: Thing[], amount: number, x: number, y: number, k: number) => chipsOf(amount).forEach((v, i) => into.push({ mesh: chips.get(v)!, at: { p: [x + ((i * 37) % 5 - 2) * 0.004, y + ((i * 23) % 5 - 2) * 0.004, 0.001 + i * 0.13 * 0.24 * k], m: [[Math.cos(i * 1.7), Math.sin(i * 1.7), 0], [-Math.sin(i * 1.7), Math.cos(i * 1.7), 0], [0, 0, 1]], k: 0.24 * k } }));
    return {
      free() { /* with the table */ },
      frame() {
        const b = board.current!, q = now.current, T = performance.now() / 1000, th: Thing[] = [{ mesh: table, at: { p: [0, 0, 0] } }, { mesh: shoe, at: { p: [SHOE[0] + 0.02, SHOE[1], 0], m: [[Math.cos(-1.4), Math.sin(-1.4), 0], [-Math.sin(-1.4), Math.cos(-1.4), 0], [0, 0, 1]], k: 0.78 } }];
        for (const [id, c] of b.cards) { const p = b.pose(id, T); if (!p) continue; const f = (1 - p.up) * Math.PI, cs = Math.cos(p.turn), sn = Math.sin(p.turn), cf = Math.cos(f), sf = Math.sin(f); th.push({ mesh: face(c.c), at: { p: [p.x, p.y, p.z], m: [[cs * cf, sn * cf, -sf], [-sn, cs, 0], [cs * sf, sn * sf, cf]], k: p.k }, ...(p.dim > 0 ? { tint: [0.08, 0.3, 0.24, p.dim * 0.62] as [number, number, number, number] } : {}) }); }
        for (const id of b.piles.keys()) { const p = b.pileAt(id, T); if (p.n > 0) pile(th, p.n, p.x, p.y, p.k); }
        for (const m of b.movers) { const p = Board.along(m, T); if (p) pile(th, m.n, p[0], p[1], m.k); }
        if (b.button) { const { a, b: e, t0, t1 } = b.button, u = t1 > t0 ? Math.min(1, (T - t0) / (t1 - t0)) : 1, v = u * u * (3 - 2 * u); th.push({ mesh: disc, at: { p: [a[0] + (e[0] - a[0]) * v, a[1] + (e[1] - a[1]) * v, 0.001] } }); }
        if (q.state.on && T >= b.end) { const [x, y, hw, hh] = q.state.on, B = 0.022; for (const [px, py, sx, sy] of [[x, y - hh, hw * 2 + B, B], [x, y + hh, hw * 2 + B, B], [x - hw, y, B, hh * 2], [x + hw, y, B, hh * 2]] as const) th.push({ mesh: bar, at: { p: [px, py, 0.004], m: [[sx, 0, 0], [0, sy, 0], [0, 0, 1]] } }); }
        const a = t.canvas.width / t.canvas.height; if (Math.abs(a - asp) > 0.01) setAsp(a);
        t.draw(th, viewOf(a, q.w, q.h)); return T < b.end + 0.1;
      },
    };
  }, n, fail);
  const v = viewOf(asp, w, h);
  return (
    <div className="cz-table">
      <canvas ref={cv} className="cz-3d cards" aria-hidden />
      {labels.map(l => { const [x, y] = Table3D.seen([l.x, l.y, 0], v, asp); return <span key={l.id} className={'cz-word' + (l.on ? ' on' : '') + (l.side ? ' ' + l.side : '')} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>{l.text.map((s, i) => <span key={i}>{s}</span>)}</span>; })}
    </div>
  );
}
