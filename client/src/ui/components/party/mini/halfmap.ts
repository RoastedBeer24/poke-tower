import { COLS, cx, HALF, LAST, midOf, PAUSE, ROWS, stoneAt, TOP, type Map2 } from '../../../../game/games/party/mini/halfmap';
import { hdSky } from '../../../scene/hdSky';
import { tallOf } from '../mons';
import type { View } from '../stage';
/** the quay and the stones stand this high over the water */
const H = 5, LIGHT = { ...hdSky(16.9, { glow: 0.3, shafts: 0 }), sun: [1.12, 0.88, 0.7] as [number, number, number], sky: [0.25, 0.28, 0.45] as [number, number, number], lamp: 0.55, haze: 0.04 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), COL = ['#ff9a3c', '#2fc4b2'], TURN = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** when a stone went down, as this screen saw it; when each side got its last flag */
const down = new Map<number, number>(), got = [-9, -9];
const view: View<Map2> = {
  stage: 'halfmap', kit: true, calm: true, light: () => LIGHT, cam: () => (innerWidth > innerHeight * 1.9 ? { x: 0, y: 2, w: 474, h: 264 } : { x: 0, y: -8, w: 424, h: 268 }),
  draw: (d, s, me) => {
    const n = s.n + d.frac, own = s.tm[me] ?? 0, guide = s.gd[own] === me, off = s.sw && n > s.sw && n < s.sw + 50; if (s.n < 0) down.clear();
    for (const t of [0, 1]) { const w = s.w[t]!, sees = guide && t === own; for (let i = 0; i < COLS * ROWS; i++) { const [x, y] = midOf(t, i), r = Math.floor(i / COLS), c = i % COLS, key = t * 100 + i, hole = w.hole.includes(i); if (hole && !down.has(key)) down.set(key, d.t); if (!hole) down.delete(key);
        const born = clamp((n - w.at - (ROWS - 1 - r) * 3 - c) / 14, 0, 1), u = hole ? clamp((d.t - down.get(key)!) / 0.35, 0, 1) : off ? clamp((n - s.sw - r * 3) / 16, 0, 1) : 1 - born, shook = s.cr[t]![0] === i ? Math.sin(n * 2.4) * 1.1 : 0, z = -15 * u * u + (born < 1 && born > 0.6 ? Math.sin((born - 0.6) * 7.85) * 1.6 : 0); if (u >= 1) continue; d.thing('s' + (i * 5 + t) % 3, x + shook, y, z); if (u > 0.3) continue;
        const at = w.p.indexOf(i); if (at >= 0 && at < w.on) d.thing('lit' + t, x, y, H + z, { glow: 0.22 }); else if (at >= 0 && sees) d.thing('safe', x, y, H + z, { glow: 0.06 + Math.max(0, Math.sin(d.t * 3 - at * 0.7)) * 0.16 }); }
      for (const [i, dir, at] of w.mk) { const [x, y] = midOf(t, i), a = clamp((n - at) / 9, 0, 1), left = LAST - (n - at); if (left < 70 && Math.floor(n / 6) % 2) continue; const k = a < 1 ? 0.4 + a * 0.9 : 1, bob = dir < 4 ? Math.sin(d.t * 5) * 1.6 : 0; d.thing(dir === 4 ? 'xx' : 'ar' + t, x + (dir < 4 ? Math.cos(TURN[dir]!) * bob : 0), y + (dir < 4 ? Math.sin(TURN[dir]!) * bob : 0), H + 1.5 + (1 - a) * 22, { k, turn: dir < 4 ? TURN[dir]! : 0, glow: 0.38 }); }
      for (let k = 0; k < Math.min(24, w.fl); k++) { const pop = k === w.fl - 1 ? clamp((d.t - got[t]!) / 0.3, 0, 1) : 1; d.thing('fl' + t, cx(t) - 72 + (k % 12) * 13, k < 12 ? -86 : -97, H, { kz: pop < 1 ? pop * 1.3 : 1, turn: Math.sin(d.t * 1.8 + k) * 0.14 }); } }
    const up = { ...s, g: s.g.map(g => ({ ...g, z: g.z + H })) };
    s.g.forEach((g, k) => { const t = s.tm[k]!, p = d.spot(k, g);
      if (s.gd[t] === k) { const c = stoneAt(t, p.x, p.y), bob = Math.sin(d.t * 2.4 + k) * 1.6; if (c >= 0 && !off) { const [x, y] = midOf(t, c); d.thing('cur' + t, x, y, H + 0.5, { k: 1.03 + Math.sin(d.t * 6) * 0.03 }); } up.g[k]!.z += bob; d.shade(p.x, p.y, 9, 5); d.thing('cloud', p.x, p.y + 1, p.z + H - 4.5 + bob, { k: 0.94, turn: 0 }); d.guy(up, k, { floor: p.z + H, ring: false }); return; }
      if (s.dn[k]) { const u = n - s.dn[k]!; if (u > 7) d.poke(d.mons[k] ?? 'eevee', p.x, p.y + 2, -2 + Math.sin(d.t * 9) * 1.2, 'hurt', d.t, g.f, { sink: tallOf(d.mons[k] ?? 'eevee') * 0.45, me: k === me }); if (s.n % 14 === 0) d.burst('ripple', p.x, p.y, 0, 0.7); return; }
      d.guy(up, k, { floor: H }); });
  },
  on: (d, e, s, me) => { const [, k, a, b, c, q] = e as [number, string, number, number, number, number], own = s.tm[me] ?? 0, L = (t: number) => (t === own ? 1 : 0.3);
    if (k === 'sign') { const t = s.tm[a]!; d.sound(b === 4 ? 'switch' : 'pop', L(t) * 0.7); d.burst('puff', c, q, H, 0.6); return true; } if (k === 'ok') { d.sound('rail', L(s.tm[a]!) * 0.4); d.burst('get', c, q, H + 2, 0.5); return true; } if (k === 'crack') { d.sound('crack', L(a) * 0.7); d.burst('dust', c, q, H, 0.7); return true; }
    if (k === 'splash') { d.sound('splash', L(s.tm[a]!) * 0.8); d.burst('bigsplash', b, c, 0, 0.8); d.word('풍덩!', b, c, 34, '#bfe6ff', 19); return true; } if (k === 'ask') { const g = s.g[a]!; d.sound('tick', L(s.tm[a]!) * 0.7); d.word('어디로?', g.x, g.y, 46, '#fff', 17, 1.2); return true; }
    if (k === 'flag') { const t = s.tm[a]!; got[t] = d.t; d.sound('ding', L(t) * 0.8); d.sound('fanfare', L(t) * 0.35); d.burst('confetti', c, q, 24, 1); d.word('건넜어요!', c, q, 40, COL[t]!, 21); return true; } if (k === 'again') { d.sound('stone', L(a) * 0.5); return true; } if (k === 'swap') { d.sound('whistle', 0.7); d.sound('rumble', 0.4); return true; } },
  over: (d, g, s, me) => {
    const n = s.n + d.frac, m = clamp(d.w / 950, 0.74, 1.35), own = s.tm[me] ?? 0, guide = s.gd[own] === me, w = s.w[own]!, off = s.sw && n > s.sw && n < s.sw + 58;
    for (const t of [0, 1]) { const p = d.at(cx(t), -118, 66); d.text(g, String(s.w[t]!.fl), p.x, Math.max(p.y, 62 * m), 27 * m, COL[t]!); }
    // the guide's own eyes: the way as a line, over everything that hides a stone
    if (guide && !off && !s.end && n > w.at + 24) { const P = w.p.slice(Math.max(0, w.on - 1)).map(i => { const [x, y] = midOf(own, i); return d.at(x, y, H); }), out = d.at(midOf(own, w.p[w.p.length - 1]!)[0], TOP - 10, H); P.push(out); g.lineJoin = 'round'; g.lineCap = 'round'; for (const [c, l] of [['#0b2a3ccc', 5], ['#d8fff6', 2.4]] as const) { g.strokeStyle = c; g.lineWidth = l * m; g.setLineDash(l < 4 ? [7 * m, 7 * m] : []); g.lineDashOffset = -d.t * 22; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); } g.setLineDash([]); }
    if (s.end) return; const since = s.sw && n > s.sw ? n - s.sw : n + 180, big = since < (s.sw && n > s.sw ? PAUSE + 60 : 300), q = d.at(0, 114, H), txt = guide ? '안내하기 · 나만 길이 보여요. 화살표로 알려 주세요!' : '탐험하기 · 짝꿍의 화살표를 따라 건너요!', short = guide ? '안내하기' : '탐험하기', px = (big ? 16 : 13) * m, y = Math.min(q.y, d.h - 20 * m); g.font = `800 ${px}px "Pretendard", system-ui, sans-serif`; const T = big ? txt : short, W = g.measureText(T).width + 26 * m; g.fillStyle = '#1b1230dd'; g.beginPath(); g.roundRect(d.w / 2 - W / 2, y - px, W, px * 2, px); g.fill(); g.strokeStyle = COL[own]!; g.lineWidth = 2; g.stroke(); d.text(g, T, d.w / 2, y + 1, px, '#fff');
    if (s.sw && n > s.sw && n < s.sw + PAUSE) { const u = clamp((n - s.sw) / 10, 0, 1); d.text(g, '역할 바꾸기!', d.w / 2, d.h * 0.46, (24 + 16 * u) * m, '#ffe14a'); } else if (!s.sw && HALF - n < 180 && n > 0) { const p = d.at(0, -20, 30); d.text(g, `곧 바꿔요 ${Math.ceil((HALF - n) / 60)}`, p.x, p.y, 15 * m, '#ffe14a'); }
  },
};
export default view;
