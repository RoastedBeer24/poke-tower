// The Game Corner's slot machine as a solid thing (table3d.ts draws, game/games/machineMotion.ts moves): three drums, a lever one pulls down by hand (owner's call, 2026-12-29), bulbs, coins in the tray. It only SHOWS what corner.ts drew before; without 3D the flat reels of
// Corner.tsx stay. The pictures on the drums are the game's own icons.
import { useRef } from 'react';
import { mini } from '../../miniFx';
import type { Reel } from '../../../game/corner';
import { coinAt, Lever, leverAt, reelAt, reelsTo, SPUN, STEP, STRIP, symbols, type Reels } from '../../../game/games/machineMotion';
import type { V3 } from '../../../game/games/tableMotion';
import { BRASS, useScene } from './Casino3d';
import { Build, norm, rgb, Table3D, type Mesh, type Thing, type View } from './table3d';

const far = (src: string) => new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const RAW = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/', ICON = (n: number) => `${RAW}pokemon/versions/generation-vii/icons/${n}.png`;
const SRC: Partial<Record<Reel, [string, string]>> = { pikachu: [ICON(25), '피카츄'], marill: [ICON(183), '마릴'], oddish: [ICON(43), '뚜벅쵸'], cherry: [`${RAW}items/cheri-berry.png`, '버치'] };
const CW = 200, CH = 140, SW = CW * 3, SH = CH * 3;
/** The drums' pictures (3 x 2) and the sign (the row below). */
function sheet(pics: Partial<Record<Reel, HTMLImageElement | null>>) {
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; const g = cv.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle';
  symbols.forEach((s, i) => {
    const x = i % 3 * CW, y = Math.floor(i / 3) * CH, mx = x + CW / 2, my = y + CH / 2; g.fillStyle = '#fff9ea'; g.fillRect(x, y, CW, CH); g.fillStyle = '#e6dabb'; g.fillRect(x, y, CW, 2); g.fillRect(x, y + CH - 2, CW, 2);
    const word = (t: string, px: number, a: string, b: string, line: string) => { g.font = `900 ${px}px Georgia, "Times New Roman", serif`; const q = g.createLinearGradient(0, my - px / 2, 0, my + px / 2); q.addColorStop(0, a); q.addColorStop(1, b); g.lineJoin = 'round'; g.strokeStyle = line; g.lineWidth = 11; g.strokeText(t, mx, my + 5); g.strokeStyle = '#ffe7a0'; g.lineWidth = 4; g.strokeText(t, mx, my + 5); g.fillStyle = q; g.fillText(t, mx, my + 5); };
    if (s === 'seven') word('7', 128, '#ff5a4d', '#b80f22', '#5d0713');
    else if (s === 'bar') { g.fillStyle = '#1c2340'; g.beginPath(); g.roundRect(x + 18, my - 34, CW - 36, 68, 12); g.fill(); g.strokeStyle = '#d9a93f'; g.lineWidth = 5; g.stroke(); word('BAR', 50, '#fff3c0', '#f0b93c', '#1c2340'); }
    else { const im = pics[s]; if (im) { g.imageSmoothingEnabled = false; const cw = im.width, ch = im.height, k = Math.max(1, Math.min(5, Math.floor(Math.min((CW - 16) / cw * (s === 'cherry' ? 1 : 1.25), (CH + 6) / ch * (s === 'cherry' ? 1 : 1.25))))); g.save(); g.beginPath(); g.rect(x + 2, y + 2, CW - 4, CH - 4); g.clip(); g.drawImage(im, Math.round(mx - cw * k / 2), Math.round(my - ch * k / 2), cw * k, ch * k); g.restore(); } else { g.fillStyle = '#5b4a7a'; g.font = '800 38px system-ui, sans-serif'; g.fillText(SRC[s]![1], mx, my); } }
  });
  const y = CH * 2; g.fillStyle = '#7c1430'; g.fillRect(0, y, SW, CH); const q = g.createLinearGradient(0, y, 0, y + CH); q.addColorStop(0, '#b3264a'); q.addColorStop(1, '#6d0f29'); g.fillStyle = q; g.fillRect(0, y, SW, CH);
  g.font = '900 74px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'; g.lineJoin = 'round'; g.strokeStyle = '#4a0719'; g.lineWidth = 14; g.strokeText('슬롯머신', SW / 2, y + CH / 2 + 4); g.fillStyle = '#ffe08a'; g.fillText('슬롯머신', SW / 2, y + CH / 2 + 4);
  g.fillStyle = '#ffe08a'; for (const sx of [70, SW - 70]) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 13 : 30; g.lineTo(sx + Math.cos(a) * r, y + CH / 2 + Math.sin(a) * r); } g.fill(); }
  return cv;
}
const R = 0.65, W = 0.42, GAPX = 0.455, HUB: V3 = [0, R + 0.05, 0.12], TOP = 0.46, LOW = -0.22, SIDE = 0.72, X = 0.98;
const RED = rgb('#8f1a36'), RED2 = rgb('#6c1029'), DARK = rgb('#1a1326'), NAVY = rgb('#28294f'), CREAM = rgb('#fff4d6');
/** Build.lathe about any axis: up, or lying along x / y. */
function turned(into: Build, line: [number, number][], paint: (i: number, u: number) => [V3, number], at: V3, axis: 'x' | 'y' | 'z', n = 32) {
  const b = new Build(); b.lathe(line, paint, n); const q = (x: number, y: number, z: number): V3 => (axis === 'z' ? [x, y, z] : axis === 'x' ? [z, x, y] : [x, -z, y]);
  for (let i = 0; i < b.v.length; i += 12) { const v = b.v, p = q(v[i]!, v[i + 1]!, v[i + 2]!), m = q(v[i + 3]!, v[i + 4]!, v[i + 5]!); into.v.push(p[0] + at[0], p[1] + at[1], p[2] + at[2], ...m, ...v.slice(i + 6, i + 12)); }
}
const ball = (r: number, n = 12): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r]; });
function meshes(t: Table3D) {
  const b = new Build(), D = 1.42;
  b.quad([[-9, 2.4, -3], [9, 2.4, -3], [9, 2.4, 4], [-9, 2.4, 4]], [0, -1, 0], rgb('#2c2350')); b.quad([[-9, -3, -1.02], [9, -3, -1.02], [9, 3, -1.02], [-9, 3, -1.02]], [0, 0, 1], rgb('#3a2a4c'));
  // the case round the window
  b.box(-X, 0, TOP, X, D, 0.62, RED, 0.45); b.box(-X, 0, -1, X, D, LOW, RED, 0.45); b.box(-X, 0, LOW, -SIDE, D, TOP, RED, 0.45); b.box(SIDE, 0, LOW, X, D, TOP, RED, 0.45); b.box(-SIDE, D - 0.05, LOW, SIDE, D, TOP, DARK);
  for (const s of [-1, 1]) { b.box(s * GAPX / 2 - 0.012, 0.03, LOW, s * GAPX / 2 + 0.012, 0.5, TOP, BRASS, 0.8); b.box(s * X - 0.03, -0.03, -1, s * X + 0.03, 0.05, 0.62, BRASS, 0.9); }
  // a brass frame, the line one plays and its two pointers
  const F = 0.045; for (const [x0, z0, x1, z1] of [[-SIDE - F, TOP, SIDE + F, TOP + F], [-SIDE - F, LOW - F, SIDE + F, LOW], [-SIDE - F, LOW, -SIDE, TOP], [SIDE, LOW, SIDE + F, TOP]] as const) b.box(x0, -0.035, z0, x1, 0.02, z1, BRASS, 0.92);
  for (const s of [-1, 1]) { const z = HUB[2], p: [V3, V3, V3] = [[s * (SIDE - 0.05), -0.045, z], [s * (SIDE + 0.09), -0.045, z + 0.075], [s * (SIDE + 0.09), -0.045, z - 0.075]]; b.tri(Build.at(p[0], [0, -1, 0], rgb('#ffd23f'), 0.4), Build.at(p[1], [0, -1, 0], rgb('#ffd23f'), 0.4), Build.at(p[2], [0, -1, 0], rgb('#ffd23f'), 0.4)); }
  // the sign on top
  b.box(-X + 0.06, 0.02, 0.62, X - 0.06, 0.5, 1.06, RED2, 0.4); b.quad([[-X + 0.14, 0, 0.68], [X - 0.14, 0, 0.68], [X - 0.14, 0, 1.0], [-X + 0.14, 0, 1.0]], [0, -1, 0], [1, 1, 1], 0.15, [[0.02, (CH * 3 - 4) / SH], [0.98, (CH * 3 - 4) / SH], [0.98, (CH * 2 + 4) / SH], [0.02, (CH * 2 + 4) / SH]]);
  for (const [x0, z0, x1, z1] of [[-X + 0.06, 0.62, X - 0.06, 0.66], [-X + 0.06, 1.02, X - 0.06, 1.06], [-X + 0.06, 0.62, -X + 0.12, 1.06], [X - 0.12, 0.62, X - 0.06, 1.06]] as const) b.box(x0, -0.03, z0, x1, 0.03, z1, BRASS, 0.9);
  // below: a panel with the coin slot, the tray
  b.box(-SIDE, -0.02, -0.58, SIDE, 0.01, -0.32, NAVY, 0.3); b.box(0.42, -0.045, -0.52, 0.62, -0.01, -0.38, BRASS, 0.9); b.box(0.512, -0.05, -0.5, 0.528, -0.04, -0.4, DARK); turned(b, [[0.085, 0], [0.085, 0.03], [0.065, 0.045], [0, 0.045]], () => [rgb('#ffcf4a'), 0.5], [-0.52, -0.02, -0.45], 'y'); turned(b, [[0.085, 0], [0.085, 0.03], [0.065, 0.045], [0, 0.045]], () => [rgb('#58c48b'), 0.5], [-0.26, -0.02, -0.45], 'y');
  b.box(-0.6, -0.02, -0.76, 0.6, 0.01, -0.62, DARK); b.box(-0.66, -0.42, -1, 0.66, 0, -0.95, BRASS, 0.8); b.box(-0.66, -0.44, -1, 0.66, -0.4, -0.8, BRASS, 0.92); for (const s of [-1, 1]) b.box(s * 0.64 - 0.02, -0.42, -1, s * 0.64 + 0.02, 0, -0.8, BRASS, 0.92);
  turned(b, [[0.1, 0], [0.1, 0.07], [0.07, 0.1], [0, 0.1]], () => [BRASS, 0.92], [X, 0.3, -0.1], 'x');
  const drum = new Build(), K = 5; for (let k = 0; k < STRIP.length; k++) for (let i = 0; i < K; i++) {
    const s = symbols.indexOf(STRIP[k]!), a = (k - 0.5 + i / K) * STEP, c = (k - 0.5 + (i + 1) / K) * STEP, P = (q: number, x: number): V3 => [x, -Math.cos(q) * R, Math.sin(q) * R], N = (q: number): V3 => [0, -Math.cos(q), Math.sin(q)], u = (s % 3) * CW / SW, v = Math.floor(s / 3) * CH / SH, e = 1 / SW, vy = (j: number) => v + (1 - j / K) * CH / SH;
    drum.quad([P(a, -W / 2), P(a, W / 2), P(c, W / 2), P(c, -W / 2)], [N(a), N(a), N(c), N(c)], [1, 1, 1], 0.12, [[u + e, vy(i)], [u + CW / SW - e, vy(i)], [u + CW / SW - e, vy(i + 1)], [u + e, vy(i + 1)]]);
  }
  const arm = new Build(); turned(arm, [[0.028, 0], [0.024, 0.62]], () => [rgb('#d8dbe6'), 0.95], [0, 0, 0], 'z', 20); turned(arm, ball(0.095), () => [rgb('#d3202f'), 0.75], [0, 0, 0.68], 'z', 28);
  const bulb = new Build(); turned(bulb, ball(0.032, 8), () => [CREAM, -1], [0, 0, 0], 'z', 14);
  const coin = new Build(); coin.lathe([[0.058, -0.008], [0.062, 0], [0.058, 0.008], [0.046, 0.008], [0.043, 0.004], [0, 0.004]], i => [i > 2 ? rgb('#f0bf45') : rgb('#e0a52f'), 0.9], 24); coin.lathe([[0, -0.008], [0.058, -0.008]], () => [rgb('#c98f22'), 0.9], 24);
  const line = new Build(); line.quad([[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]], [0, -1, 0], rgb('#ffd23f'), -1);
  return { body: t.mesh(b), drum: t.mesh(drum), arm: t.mesh(arm), bulb: t.mesh(bulb), coin: t.mesh(coin), line: t.mesh(line) } satisfies Record<string, Mesh>;
}
const BULBS: V3[] = Array.from({ length: 11 }, (_, i): V3 => [(i / 10 - 0.5) * 1.72, -0.045, 1.04]).concat(Array.from({ length: 11 }, (_, i): V3 => [(i / 10 - 0.5) * 1.72, -0.045, 0.64]));
const EYE = (d: number, sh = 0): View => ({ eye: [0.32 + sh, -3.55 * d, 0.85 * d], look: [0.06 + sh, 0, 0.02], fov: 0.6 }), PIVOT: V3 = [X + 0.13, 0.3, -0.1], armAt = (l: number) => 0.12 + l * 1.75, topOf = (l: number): V3 => [PIVOT[0], PIVOT[1] - Math.sin(armAt(l)) * 0.68, PIVOT[2] + Math.cos(armAt(l)) * 0.68];
/** `round` goes up by one for every pull (0 = none yet), `reels` = what it ends on, `coins` = how many fall into the tray once it has; `pull` = the lever has been pulled down by hand (false = it can't turn now). */
export function SlotStage({ round, reels, coins, pull, idle, still, fail }: { round: number; reels: readonly Reel[]; coins: number; pull: () => boolean; /** it waits to be pulled */ idle: boolean; still: boolean; fail: () => void }) {
  const st = useRef({ lever: new Lever(), /** this round was begun by hand */ hand: 0, y: 0, span: 100, at: 0, go: () => { /* until it stands */ } }).current, grip = useRef<HTMLDivElement>(null), cb = useRef(pull); cb.current = pull;
  const now = useRef({ round, reels, coins, still }); now.current = { round, reels, coins, still };
  const cv = useScene((t, again) => {
    const M = meshes(t); st.go = () => { st.at = performance.now(); again(); }; t.reach = 2.1; t.sun = norm([-0.45, -0.95, 1.05]);
    const redo = (p: Partial<Record<Reel, HTMLImageElement | null>>) => { try { t.sheet(sheet(p), true); again(); } catch { /* the machine is gone */ } }; redo({});
    void Promise.all(Object.entries(SRC).map(async ([k, v]) => [k, await far(v[0])] as const)).then(l => redo(Object.fromEntries(l)));
    let q: Reels | null = null, seen = 0, at = reelsTo(now.current.reels, [0, 0, 0], () => 0).a1.map(a => a % (Math.PI * 2));
    return {
      free() { /* with the table */ },
      frame(time) {
        const ms = performance.now(), L = st.lever, dt = Math.min(0.05, Math.max(0.001, (ms - (st.at || ms)) / 1000)); st.at = ms; if (L.step(dt)) { mini.sound('hammer', 0.5); if (cb.current()) st.hand = now.current.round + 1; }
        const n = now.current; if (n.round !== seen) { seen = n.round; q = reelsTo(n.reels, at, Math.random); at = q.a1.map(a => a % (Math.PI * 2)); }
        const T = !seen ? -1 : n.still ? 99 : time, won = n.coins > 0 && T > SPUN, th: Thing[] = [{ mesh: M.body, at: { p: [0, 0, 0] } }];
        for (let i = 0; i < 3; i++) { const a = q ? reelAt(q, i, T) : at[i]!, c = Math.cos(a), s = Math.sin(a), lit = won && Math.floor(T * 5) % 2 === 0 && !n.still; th.push({ mesh: M.drum, at: { p: [(i - 1) * GAPX, HUB[1], HUB[2]], m: [[1, 0, 0], [0, c, s], [0, -s, c]] }, ...(lit ? { tint: [1, 0.86, 0.35, 0.16] as [number, number, number, number] } : {}) }); }
        const l = n.still || st.hand === n.round || L.held || L.l ? L.l : leverAt(T), a = armAt(l), c = Math.cos(a), s = Math.sin(a); th.push({ mesh: M.arm, at: { p: PIVOT, m: [[1, 0, 0], [0, c, s], [0, -s, c]] } });
        BULBS.forEach((p, i) => { const run = T >= 0 && T < SPUN && !n.still ? (i % 11 + Math.floor(T * 12)) % 4 === 0 : won && !n.still ? (i + Math.floor(T * 7)) % 2 === 0 : i % 2 === 0; th.push({ mesh: M.bulb, at: { p }, tint: run ? [1, 0.93, 0.6, 0.4] : [0.5, 0.2, 0.14, 0.72] }); });
        if (won) { const z = STEP * R * 0.5, B = 0.016; for (const [x, y, sx, sz] of [[0, HUB[2] + z, SIDE * 2, B], [0, HUB[2] - z, SIDE * 2, B]] as const) th.push({ mesh: M.line, at: { p: [x, -0.03, y], m: [[sx, 0, 0], [0, 1, 0], [0, 0, sz]] } }); }
        let left = false; if (won) for (let i = 0; i < n.coins; i++) { const k = coinAt(i, T - SPUN, 0.5); if (!k) { left = true; continue; } if (T - SPUN < i * 0.055 + 0.7) left = true; const ct = Math.cos(k.tilt), st = Math.sin(k.tilt), cz = Math.cos(k.turn), sz = Math.sin(k.turn); th.push({ mesh: M.coin, at: { p: [k.p[0], k.p[1] - 0.2, k.p[2] - 0.94], m: [[cz, sz * ct, sz * st], [-sz, cz * ct, cz * st], [0, -st, ct]] } }); }
        const w = t.canvas.width / t.canvas.height, d = Math.max(1, 1.28 / w), shake = !n.still && T > 0 && T < 0.5 ? Math.sin(T * 60) * 0.006 * (1 - T * 2) : 0;
        t.draw(th, EYE(d, shake));
        { const e = grip.current, box = t.canvas.getBoundingClientRect(); if (e) { const [x, y] = Table3D.seen(topOf(l), EYE(d), w), [x1] = Table3D.seen([topOf(l)[0] + 0.24, topOf(l)[1], topOf(l)[2]], EYE(d), w); e.style.left = `${x * 100}%`; e.style.top = `${y * 100}%`; e.style.width = e.style.height = `${Math.max(56, (x1 - x) * 2 * box.width)}px`; st.span = Math.max(40, (Table3D.seen(topOf(1), EYE(d), w)[1] - Table3D.seen(topOf(0), EYE(d), w)[1]) * box.height); } }
        return L.held || L.l !== 0 || L.v !== 0 || !!seen && !n.still && (T < SPUN + 0.1 || (won && (left || T < SPUN + 3)));
      },
    };
  }, round, fail);
  const end = () => { if (st.lever.held) { st.lever.free(); st.go(); } };
  return <div className="slot-stage"><canvas ref={cv} className="cz-3d slot" aria-hidden />
    <div ref={grip} className={'slot-grip' + (idle ? ' rest' : '')} aria-hidden onPointerDown={e => { if (st.lever.held) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); st.lever.grab(); st.y = e.clientY; st.go(); }} onPointerMove={e => { if (!st.lever.held) return; st.lever.pull((e.clientY - st.y) / st.span); st.y = e.clientY; }} onPointerUp={end} onPointerCancel={end}>
      <svg viewBox="0 0 100 100"><path d="M50 58 V92 M34 76 L50 93 L66 76" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></svg></div></div>;
}
