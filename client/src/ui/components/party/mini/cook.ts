import { BAKE, BOARD, BURN, CHOPS, FOOD, FRESH, mir, ON, stage, STOVE, WINDOW, type Cook, type Food } from '../../../../game/games/party/mini/cook';
import { hdSky } from '../../../scene/hdSky';
import { tallOf } from '../mons';
import type { View } from '../stage';
const LIGHT = { ...hdSky(13.4, { glow: 0.35, shafts: 0 }), haze: 0 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), COL = ['#ff9a3c', '#2fc4b2'], NAME = ['토마토 샐러드', '군감자', '버섯볶음', '갓 구운 빵'];
/** how a thing looks now */
const lookOf = (f: Food) => { const F = FOOD[f.k]!, st = stage(f); return st === 'x' ? 'x' : st === '' ? 'd' + f.k : F.c && f.c >= CHOPS ? 'c' + f.k : 'r' + f.k; };
/** the two things done to it, as small pictures: a knife, a flame (dim = done or not asked for) */
function knife(g: CanvasRenderingContext2D, x: number, y: number, k: number) { g.save(); g.translate(x, y); g.rotate(-0.7); g.scale(k, k); g.fillStyle = '#6d7f94'; g.beginPath(); g.moveTo(-1, -2.6); g.lineTo(8, -2.6); g.quadraticCurveTo(8, 2.4, 3, 2.6); g.lineTo(-1, 2.6); g.fill(); g.fillStyle = '#7a4526'; g.fillRect(-7, -2.4, 6, 3.2); g.restore(); }
function fire(g: CanvasRenderingContext2D, x: number, y: number, k: number) { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = '#ff5a2a'; g.beginPath(); g.moveTo(0, -8); g.bezierCurveTo(2, -4, 6, -2, 5, 3); g.bezierCurveTo(4, 8, -4, 8, -5, 3); g.bezierCurveTo(-6, -1, -2, -2, 0, -8); g.fill(); g.fillStyle = '#ffd23c'; g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(3, 2, 3, 6, 0, 6); g.bezierCurveTo(-3, 6, -3, 2, 0, -1); g.fill(); g.restore(); }
/** a dish as it leaves by the window: when, what, which side */
let gone: { t: number; k: number; s: number }[] = [];
/** where the orders hang */
const CARD = [-179, -141, -103];
const view: View<Cook> = {
  stage: 'cook', calm: true, light: () => LIGHT, cam: () => (innerWidth > innerHeight * 1.9 ? { x: 0, y: 6, w: 480, h: 262 } : { x: 0, y: -12, w: 440, h: 262 }),
  draw: (d, s, me) => {
    const n = s.n + d.frac, own = s.tm[me] ?? 0; d.mark(g => { s.g.forEach((q, k) => { const p = d.spot(k, q); g.globalAlpha = 0.5; g.fillStyle = COL[s.tm[k]!]!; g.beginPath(); g.ellipse(p.x, p.y, 13, 9, 0, 0, 7); g.fill(); }); g.globalAlpha = 1; });
    const mine = s.it[own]!.find(f => f.w === me);
    for (const t of [0, 1]) { d.thing('awn' + t, mir(t, -47), -72, 42); s.or[t]!.forEach((o, i) => { const u = clamp((n - o[1]) / 16, 0, 1), q = o[1] ? 1 - u : 0, x = mir(t, CARD[i]!), z = 28 + q * q * 40, F = s.list[o[0]]!, want = t === own && mine?.k === F; d.thing('card' + t, x, -63, z, { turn: Math.sin(d.t * 1.4 + i * 2) * 0.05 * (1 + q * 6), glow: want ? 0.25 : 0 }); d.thing('r' + F, x - 6.5, -61, z + (F === 3 ? 5 : 7), { k: F === 3 ? 1 : 0.95 }); }); const bd = s.it[t]!.find(f => f.w === ON.board); d.thing('knife', mir(t, BOARD[0]) + (bd ? 9 : 0), 82, 10 + (bd && stage(bd) === 'c' && s.g.some((g, k) => s.tm[k] === t && g.an === 'attack' && s.n - g.a0 < 9 && g.y > 40) ? 7 : 0));
      for (const f of s.it[t]!) { const q = lookOf(f); if (f.w < 4) { const g = s.g[f.w]!, p = d.spot(f.w, g), h = Math.min(36, tallOf(d.mons[f.w] ?? 'eevee')); d.thing(q, p.x, p.y + 1, p.z + h * 0.94 + Math.abs(Math.sin(n * 0.16)) * (Math.hypot(g.vx, g.vy) > 20 ? 1.6 : 0.4), { k: 0.86 }); }
        else if (f.w === ON.board) d.thing(q, mir(t, BOARD[0]) - 4, BOARD[1], 10);
        else if (f.w === ON.s0 || f.w === ON.s1) { const p = STOVE[f.w - 20]!, x = mir(t, p[0]); d.thing(q, x, p[1], 9 + (f.g >= BAKE && f.g < BURN ? Math.abs(Math.sin(d.t * 8)) * 2.4 : 0)); if (f.g >= BURN || f.g > BURN - 150) d.flame(`cs${t}${f.w}`, 'smoke', x, p[1] - 1, 16, 0.8); else if (s.n % 34 === 0) d.burst('steam', x, p[1], 16, 0.5); }
        else if (f.w === ON.floor) d.thing(q, mir(t, f.x), f.y, 0); else { const u = d.frac / 60, x = mir(t, f.x + f.vx * u), y = f.y + f.vy * u; d.shade(x, y, 6, 3.4); d.thing(q, x, y, Math.max(0, f.z + f.vz * u), { turn: n * 0.16 }); } } }
    gone = gone.filter(o => d.t - o.t < 0.9 && d.t >= o.t); for (const o of gone) { const u = (d.t - o.t) / 0.9; d.thing('d' + o.k, mir(o.s, WINDOW[0]), -59 - u * 24, 16 + Math.sin(u * 3.14) * 6, { k: 1 - u * 0.3 }); }
    // what one holds: where it has to go
    if (mine && !s.end && n > 0) { const st = stage(mine), z = 32 + Math.abs(Math.sin(d.t * 4)) * 5, free = STOVE.filter((_, e) => !s.it[own]!.some(f => f.w === 20 + e)); if (st === '') d.common('point', mir(own, WINDOW[0]), WINDOW[1] + 8, z + 4); else if (st === 'c') d.common('point', mir(own, BOARD[0]), BOARD[1], z); else if (st === 'g') for (const p of free.length ? free : STOVE) d.common('point', mir(own, p[0]), p[1], z); }
    d.guys(s, {});
  },
  on: (d, e, s, me) => { const [, k, a, b, c, q] = e as [number, string, number, number, number, number], t = s.tm[me] ?? 0, far = (x: number) => (x === t ? 1 : 0.3), L = (k0: number) => far(s.tm[k0]!); const at = (w: number, side: number): [number, number] => (w === ON.board ? [mir(side, BOARD[0]), BOARD[1]] : [mir(side, STOVE[w === 21 ? 1 : 0]![0]), 78]);
    if (k === 'take') { d.sound('item', L(a) * 0.45); return true; } if (k === 'put') { const p = at(b, s.tm[a]!); d.sound(b === ON.board ? 'step' : 'sizzle', L(a) * 0.6); d.burst(b === ON.board ? 'puff' : 'ember', p[0], p[1], 12, 0.6); return true; } if (k === 'down') { d.sound('step', L(a) * 0.4); return true; }
    if (k === 'chop') { const p = at(ON.board, s.tm[a]!); d.sound('chop', L(a) * 0.6); d.burst('hit', p[0], p[1], 14, 0.45); return true; } if (k === 'cut') { const p = at(ON.board, a); d.sound('ding', far(a) * 0.5); d.burst('getgreen', p[0], p[1], 14, 0.7); return true; }
    if (k === 'toss') { d.sound('throw', L(a) * 0.6); return true; } if (k === 'catch') { d.sound('hit', L(a) * 0.4); const g = s.g[a]!; d.burst('get', g.x, g.y, 32, 0.5); return true; } if (k === 'in') { const p = at(b, a); d.sound('hook', far(a) * 0.6); d.word('쏙!', p[0], p[1], 34, '#fff', 16); d.burst(b === ON.board ? 'puff' : 'ember', p[0], p[1], 12, 0.8); return true; } if (k === 'flop') { d.sound('land', 0.35); d.burst('puff', b, c, 0, 0.7); return true; }
    if (k === 'done') { const p = at(b, a); d.sound('ding', far(a) * 0.7); d.word('다 익었어요!', p[0], p[1], 36, '#ffe14a', a === t ? 16 : 12); return true; } if (k === 'burn') { const p = at(b, a); d.sound('wrong', far(a) * 0.6); d.word('탔어요!', p[0], p[1], 36, '#ff8a6a', a === t ? 18 : 13); return true; } if (k === 'ash' || k === 'gone') { d.sound('shatter', 0.2); const p = k === 'gone' ? at(b, a) : [s.g[a]!.x, s.g[a]!.y] as [number, number]; d.burst('smoke', p[0], p[1], 14, 0.8); return true; }
    if (k === 'no') { if (a === me) d.sound('wrong', 0.5); d.word('?', b, c, 40, '#fff', 16); return true; }
    if (k === 'serve') { const side = s.tm[a]!, x = mir(side, WINDOW[0]); gone.push({ t: d.t, k: q, s: side }); d.sound('coins', far(side) * 0.7); d.sound('ding', far(side) * 0.6); d.burst('get', x, -60, 26, 1); d.word(`+${b}${c ? ' 빨라요!' : ''}`, x, -50, 30, COL[side]!, 19); return true; } },
  over: (d, g, s, me) => {
    const n = s.n + d.frac, m = clamp(d.w / 950, 0.74, 1.35), own = s.tm[me] ?? 0; g.lineJoin = 'round';
    for (const t of [0, 1]) { // what each order asks for, how long it still counts as a quick one
      s.or[t]!.forEach((o, i) => { if (n - o[1] < 14 && o[1]) return; const f = FOOD[s.list[o[0]]!]!, both = f.c && f.g, x = mir(t, CARD[i]!), k = d.at(x + 10, -62, both ? 48 : 43), h = d.at(x + 10, -62, both ? 37 : 42), b = d.at(x, -62, 29.5), W = 46 * m, left = clamp(1 - (n - o[1]) / FRESH, 0, 1); if (f.c) knife(g, k.x, k.y, m); if (f.g) fire(g, h.x, h.y, m); g.fillStyle = '#1b123030'; g.fillRect(b.x - W / 2, b.y - 2 * m, W, 3 * m); g.fillStyle = COL[t]!; g.fillRect(b.x - W / 2, b.y - 2 * m, W * left, 3 * m); });
      const w = d.at(mir(t, WINDOW[0]), -72, 57); d.text(g, String(s.sc[t]), w.x, Math.max(w.y, 62 * m), 27 * m, COL[t]!);
      // how far the chopping and the baking are
      for (const f of s.it[t]!) { const c = f.w === ON.board && stage(f) === 'c' ? f.c / CHOPS : 0, b = f.w === ON.s0 || f.w === ON.s1 ? f.g : 0; if (!c && !b) continue; const P = f.w === ON.board ? BOARD : STOVE[f.w - 20]!, p = d.at(mir(t, P[0]), P[1] + 15, 0), W = 34 * m, H = 6 * m; g.fillStyle = '#1b1230'; g.beginPath(); g.roundRect(p.x - W / 2 - 2, p.y - 2, W + 4, H + 4, 4); g.fill(); const u = c || Math.min(1, b / BAKE), over = b > BAKE ? clamp((b - BAKE) / (BURN - BAKE), 0, 1) : 0; g.fillStyle = c ? '#8fe05a' : '#ffb03c'; g.fillRect(p.x - W / 2, p.y, W * u, H); if (over) { g.fillStyle = '#ff4a3a'; g.fillRect(p.x - W / 2, p.y, W * over, H); } } }
    if (n < 0 || s.end) return; const q = s.g[me]; if (!q) return; const mine = s.it[own]!.find(f => f.w === me); if (mine && n < 1500) { const st = stage(mine), p = d.at(q.x, q.y, 62), wants = s.or[own]!.some(o => s.list[o[0]] === mine.k); d.text(g, st === 'x' ? '다 탔어요' : st === 'c' ? '썰어요!' : st === 'g' ? '구워요!' : wants ? `${NAME[mine.k]}! 창구로!` : '주문을 기다려요', p.x, p.y, 13, '#ffe14a'); }
  },
};
export default view;
