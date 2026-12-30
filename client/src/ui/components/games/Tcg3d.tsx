// 포켓몬 카드 배틀's table in 3D: the Game Corner's own table (Cards3d.tsx) with this game's cards on it (faces by tcgFace.ts on one sheet), moved by tcgWays.ts.
import { useEffect, useRef } from 'react';
import { tableMesh } from './Cards3d';
import { tcgView } from './tcgView';
import { useScene } from './Casino3d';
import { Build, norm, rgb, type Mesh, type Table3D, type Thing } from './table3d';
import { CH, CW, deckAt, type Table, type Ways } from './tcgWays';
import { drawBack, drawFace, facePics } from './tcgFace';

const COLS = 8, ROWS = 6, PW = 256, PH = 341;
const OUT: [number, number][] = (() => { const r = 0.032, o: [number, number][] = [], w = CW / 2, h = CH / 2; for (const [cx, cy, a0] of [[w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2], [w - r, -h + r, 3]] as const) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; })();
/** a card, `n` cards thick */
function cardMesh(t: Table3D, cell: number, n = 1): Mesh {
  const b = new Build(), z = 0.012 * n, x0 = (cell % COLS) * PW, y0 = Math.floor(cell / COLS) * PH, uv = (p: [number, number]): [number, number] => [(x0 + 2 + (p[0] / CW + 0.5) * (PW - 4)) / (COLS * PW), (y0 + 2 + (0.5 - p[1] / CH) * (PH - 4)) / (ROWS * PH)], at = (p: [number, number]) => Build.at([p[0], p[1], z], [0, 0, 1], [0.8, 0.8, 0.82], 0.08, uv(p));
  OUT.forEach((p, i) => { const q = OUT[(i + 1) % OUT.length]!; b.tri(at([0, 0]), at(p), at(q)); b.flat([[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], z], [p[0], p[1], z]], [0.9, 0.87, 0.78]); }); return t.mesh(b);
}
/** the places drawn on the cloth: a thin brass frame each */
function matMesh(t: Table3D, places: [number, number, number][]) { const b = new Build(), c = rgb('#b99a4c'), W = 0.008; for (const [x, y, k] of places) { const w = CW * k / 2 + 0.02, h = CH * k / 2 + 0.02; for (const [x0, y0, x1, y1] of [[x - w, y - h, x + w, y - h + W], [x - w, y + h - W, x + w, y + h], [x - w, y - h, x - w + W, y + h], [x + w - W, y - h, x + w, y + h]] as const) b.quad([[x0, y0, 0.002], [x1, y0, 0.002], [x1, y1, 0.002], [x0, y1, 0.002]], [0, 0, 1], c, 0.25); } return t.mesh(b); }
/** held upright the table is all cloth: the round one ends before the benches do */
const feltMesh = (t: Table3D) => { const b = new Build(); b.quad([[-9, -9, 0], [9, -9, 0], [9, 9, 0], [-9, 9, 0]], [0, 0, 1], rgb('#17624a')); return t.mesh(b); };
const barMesh = (t: Table3D) => { const b = new Build(); b.quad([[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]], [0, 0, 1], rgb('#ffd97a'), -1); return t.mesh(b); };

export default function TcgStage({ ways, lay, decks, lit, places, n, fail }: { ways: Ways; /** how the table is laid (one stage a layout: the board gives it a key) */ lay: Table; /** cards left in mine and theirs */ decks: [number, number]; lit: [number, number, number][]; places: [number, number, number][]; /** counts up when something changed */ n: number; fail: () => void }) {
  const now = useRef({ decks, lit }), again = useRef<() => void>(() => undefined); now.current = { decks, lit };
  const cv = useScene((t, go) => {
    again.current = go; t.reach = 2.2; t.sun = norm([-0.34, 0.36, 1]); const sheet = document.createElement('canvas'); sheet.width = COLS * PW; sheet.height = ROWS * PH; const g = sheet.getContext('2d')!; drawBack(g, 0, 0, PW);
    const cells = new Map<string, number>(), meshes = new Map<string, Mesh>(); let dirty = true, dead = false; const table = lay.hand ? tableMesh(t) : feltMesh(t), mat = matMesh(t, places), bar = barMesh(t);
    const cellOf = (id: string | null, shiny?: boolean, look?: string) => { if (!id) return 0; const key = id + (shiny ? '*' : '') + (look ? `/${look}` : ''); let c = cells.get(key); if (c === undefined) { c = 1 + cells.size % (COLS * ROWS - 1); cells.set(key, c); const x = (c % COLS) * PW, y = Math.floor(c / COLS) * PH, draw = () => { if (dead) return; g.clearRect(x, y, PW, PH); g.save(); g.translate(x, y); g.scale(1, PH / (PW * 1.4)); drawFace(g, 0, 0, PW, id, shiny, look); g.restore(); dirty = true; go(); }; draw(); void facePics(id, shiny, look).then(draw); } return c; };
    const mesh = (cell: number, k = 1) => { const key = `${cell}:${k}`; let m = meshes.get(key); if (!m) { m = cardMesh(t, cell, k); meshes.set(key, m); } return m; };
    return {
      free() { dead = true; },
      frame() {
        const T = performance.now() / 1000, th: Thing[] = [{ mesh: table, at: { p: [0, 0, 0] } }, { mesh: mat, at: { p: [0, 0, 0] } }], q = now.current;
        q.decks.forEach((k, i) => { if (k > 0) { const [x, y] = deckAt(lay, !i); th.push({ mesh: mesh(0, Math.max(1, Math.ceil(k / 2))), at: { p: [x, y, 0.001], k: lay.pileK } }); } });
        for (const l of ways.lays()) { const p = ways.at(l.key, T)!, c = Math.cos(p.turn * Math.PI / 180), s = Math.sin(p.turn * Math.PI / 180); th.push({ mesh: mesh(cellOf(l.id, l.shiny, l.look)), at: { p: [p.x, p.y, p.z + 0.001], m: [[c, s, 0], [-s, c, 0], [0, 0, 1]], k: p.k } }); }
        for (const [x, y, k] of q.lit) { const w = CW * k / 2 + 0.02, h = CH * k / 2 + 0.02, B = 0.02; for (const [px, py, sx, sy] of [[x, y - h, w * 2 + B, B], [x, y + h, w * 2 + B, B], [x - w, y, B, h * 2], [x + w, y, B, h * 2]] as const) th.push({ mesh: bar, at: { p: [px, py, 0.016], m: [[sx, 0, 0], [0, sy, 0], [0, 0, 1]] } }); }
        if (dirty) { t.sheet(sheet, true); dirty = false; }
        t.draw(th, tcgView(t.canvas.width / t.canvas.height, lay.half[0] < 1)); return T < ways.end + 0.1;
      },
    };
  }, 0, fail);
  useEffect(() => { again.current(); }, [n]);
  return <canvas ref={cv} className="tc-3d" aria-hidden />;
}
