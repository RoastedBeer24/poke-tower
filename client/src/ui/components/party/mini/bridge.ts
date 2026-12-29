import { COLS, FALL, ROWS, SHOW, SIDE, again, dir, goAt, holds, shine, slabAt, type Bridge } from '../../../../game/games/party/mini/bridge';
import { hdSky } from '../../../scene/hdSky';
import { SEAT } from '../look';
import { tallOf } from '../mons';
import type { View } from '../stage';
const LIGHT = { ...hdSky(13.6, { glow: 0.6, shafts: 0, dull: 0.12 }), haze: 0.1 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const view: View<Bridge> = {
  stage: 'bridge', calm: true, light: () => LIGHT, cam: () => ({ x: 0, y: -12, w: 440, h: 262 }),
  draw: (d, s) => {
    const n = s.n + d.frac, up = again(s, n), wait = goAt(s) - n;
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const p = slabAt(s, c, r), b = s.br[c]![r]!, u = b ? n - b : 0, t = n - s.at, come = s.rd && t < 40 ? clamp((t - c * 2.4) / 16, 0, 1) : 1, name = 's' + (c * 3 + r * 5) % 3; if (b && u > 80) continue; if (come <= 0) continue;
      const z = b ? (u < 5 ? 0 : -((u - 5) ** 2) * 0.034) : -((1 - come) ** 2) * 46, q = b ? Math.min(0.5, u / 90) * (c & 1 ? 1 : -1) : 0; d.thing(name, p.x, p.y, z, b ? { q: [Math.sin(q / 2) * 0.6, Math.sin(q / 2), 0, Math.cos(q / 2)] } : {});
      if (b) { if (u < 26) d.thing('crk', p.x, p.y, z + 0.2); continue; } const l = Math.max(shine(s, c, r, n), holds(s, c, r) ? up : 0), by = s.td[c]![r]!; if (l > 0.02) { d.thing('lit', p.x, p.y, 0.3 - (1 - l) * 0.6, { glow: 0.08 + l * 0.2 }); if (l > 0.5) d.lamp(p.x, p.y, 16, 40, 0.16 * l, 0); } else if (by) d.thing('p' + (by - 1) % 4, p.x, p.y, 0.05, { glow: 0.25 }); }
    d.thing('lan', 0, -72); if (s.lit) { d.thing('f' + (s.lit - 1) % 4, 0, -72, 0, { glow: 0.9 }); d.lamp(0, -62, 30, 70, 0.8); }
    if (!s.over || s.rd === 2) { const h = wait > 0 ? 0 : clamp(-wait / 14, 0, 1); if (h < 1) d.thing('rope', -dir(s) * (SIDE + 5), 0, -h * 20); }
    s.g.forEach((g, k) => { const f = s.dn[k]!, u = f ? n - f : 0; if (f && (u > FALL - 4 || g.z < -118)) return; d.guy(s, k, { ring: !f, shadow: !f, alpha: f ? clamp((FALL - 12 - u) / 14, 0, 1) : 1, k: f ? 1 - Math.min(0.35, u / 170) : 1 }); });
  },
  on: (d, e, s, me) => { const [, k, a, b, c] = e as [number, string, number, number, number], own = a === me;
    if (k === 'show') { d.sound('charge', 0.7); return true; } if (k === 'open') { d.sound('go', 0.8); return true; } if (k === 'again') { d.sound('ding', 0.6); return true; }
    if (k === 'crack') { const p = slabAt(s, a, b); d.sound('crack', 0.8); d.burst('rocks', p.x, p.y, 0, 0.7); d.burst('puffbig', p.x, p.y, 2, 0.8); return true; }
    if (k === 'print') { const p = slabAt(s, a, b); if (c === me) d.sound('step', 0.8); d.burst('getblue', p.x, p.y, 3, 0.35); return true; }
    if (k === 'fell') { d.sound('whistle', own ? 0.8 : 0.35); d.word(own ? '으악!' : '앗!', b, c, 26, SEAT[a % 4]!.c, own ? 20 : 15); if (own) d.shake(3); return true; }
    if (k === 'back') { d.burst('warpin', b, c, 0, 0.7); if (own) d.sound('pop', 0.7); return true; } if (k === 'carry') { d.burst('puffbig', b, c, 0, 0.6); return true; }
    if (k === 'isle') { d.sound('ding'); d.burst('getgreen', 0, -66, 26, 1); d.word('+' + b, s.g[a]!.x, s.g[a]!.y, 34, SEAT[a % 4]!.c, 20, 1.2); d.word('섬에 1등!', 0, -50, 20, '#ffe27a', 15, 1.2); return true; }
    if (k === 'home') { const g = s.g[a]!; d.sound(own ? 'right' : 'coin', own ? 1 : 0.5); d.burst('get', g.x, g.y, 12, 1); d.word(`${b}등! +${c}`, g.x, g.y, 40, SEAT[a % 4]!.c, b === 1 ? 21 : 17, 1.3); return true; } if (k === 'done') { d.sound('cheer', 0.6); return true; } },
  over: (d, g, s, me) => {
    const n = s.n + d.frac, t = n - s.at, px = clamp(d.w / 32, 18, 30), y = d.h * 0.27; if (s.n <= 0 || s.end) return;
    for (let i = 0; i < 3; i++) { const x = d.w / 2 + (i - 1) * 18, yy = d.h - 16; g.beginPath(); g.arc(x, yy, 6, 0, 7); g.fillStyle = i < s.rd ? '#fff' : i === s.rd ? '#ffd84a' : 'rgba(255,255,255,.35)'; g.strokeStyle = '#1b1230'; g.lineWidth = 2.5; g.stroke(); g.fill(); }
    if (t < SHOW[s.rd]!) { const a = clamp(Math.min(t / 10, (SHOW[s.rd]! - t) / 10), 0, 1); g.globalAlpha = a; d.text(g, s.rd === 0 ? '빛나는 발판을 외우세요!' : `${s.rd + 1}번째 다리! 차례로 빛나요`, d.w / 2, y, px, '#c9fbff'); g.globalAlpha = 1; }
    else if (t < SHOW[s.rd]! + 46) { const u = t - SHOW[s.rd]!; g.globalAlpha = clamp((46 - u) / 14, 0, 1); d.text(g, '출발!', d.w / 2, y, px * (1.5 - Math.min(0.4, u / 20)), '#ffd84a'); g.globalAlpha = 1; } else if (again(s, n) > 0.2) d.text(g, '한 번 더 빛나요!', d.w / 2, y, px * 0.8, '#c9fbff');
    const q = s.g[me]; if (q && s.in[me] && !s.over) { const p = d.at(q.x, q.y, tallOf(d.mons[me] ?? 'eevee') + 24); d.text(g, `${s.in[me]}등`, p.x, p.y, 15, '#ffe27a'); }
  },
};
export default view;
