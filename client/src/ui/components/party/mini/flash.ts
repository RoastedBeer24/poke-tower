import { BLUE, DRUM, HOME, PASS, VIOLET, type Flash } from '../../../../game/games/party/mini/flash';
import { hdSky, type HdSky } from '../../../scene/hdSky';

import type { View } from '../stage';
const NIGHT = hdSky(21.4, { glow: 0.9 }), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), FX = 0, FY = -20;
let gold = 0; const S0: HdSky = { ...NIGHT };
/** how long a feint's light lasts */ const HOLD = 42;
const view: View<Flash> = {
  stage: 'flash', light: () => { S0.expo = (NIGHT.expo ?? 1) * (1.18 + gold * 0.25); return S0; }, cam: s => { const u = s.at === 0 ? clamp((s.n - s.t0) / 240, 0, 1) : 1; return { x: 0, y: -14, w: 286 - u * 24, h: 176 - u * 14, z: 10 }; },
  draw: (d, s) => { const t = s.n + d.frac, lit = s.at === 1 || (s.at === 2 && !s.fault && t - s.t0 < 80), f = s.fk && t - s.ft < HOLD && s.at === 0 ? s.fk : 0; gold += ((lit ? 1 : 0) - gold) * Math.min(1, d.dt * 14);
    // the flower: shut and breathing, half open at a feint, wide open in gold
    const shiver = s.at === 0 && s.nx - t < 20 ? Math.sin(t * 2.1) * 0.03 : 0, b = lit ? 1.12 : 1 + Math.sin(d.t * 1.7) * 0.015, name = lit ? 'open' : f === BLUE ? 'blue' : f === VIOLET ? 'violet' : f ? 'half' : 'shut';
    d.thing(name, FX, FY, 0, { k: 1.15 * b, turn: shiver }); d.shade(FX, FY, 20, 9);
    if (lit) { d.lamp(FX, FY + 12, 34, 190, 0.95, 1); d.lamp(FX, FY + 16, 20, 80, 0.6, 1); } else if (f === BLUE || f === VIOLET) d.lamp(FX, FY + 12, 30, 90, 0.5, 0); else d.lamp(FX, FY + 14, 30, 60, 0.16, 0);
    d.thing('drum', 92, -52, 0, f === DRUM ? { k: 1 + 0.08 * Math.max(0, Math.sin((t - s.ft) * 0.5)) } : {});
    // somebody trots past behind the flower
    if (s.fk === PASS && t - s.ft < 110) { const u = (t - s.ft) / 110, w = s.round % 2 ? 1 : -1, x = w * (-150 + u * 300); d.poke('hoothoot', x, -56, Math.abs(Math.sin(u * 24)) * 7, 'walk', d.t, w > 0 ? 0 : Math.PI, { loop: true }); d.shade(x, -56, 8, 4); }
    d.guys(s); },
  on: (d, e, s, me) => { const [, k, a, b, c] = e as [number, string, number, number, number];
    if (k === 'feint') { if (a === BLUE || a === VIOLET) { d.sound(a === BLUE ? 'freeze' : 'curse', 0.7); d.burst(a === BLUE ? 'getblue' : 'curse', FX, FY + 4, 34, 1); } else if (a === DRUM) { d.sound('stomp', 0.9); d.burst('dust', 92, -40, 6, 0.7); } else d.sound('step', 0.8); return true; }
    if (k === 'gold') { d.sound('ding'); d.sound('fill', 0.6); d.burst('heal', FX, FY + 6, 26, 1.7); d.burst('get', FX, FY + 8, 36, 1.7); return true; }
    if (k === 'win') { d.sound('dash'); d.sound('swing'); const g = s.g[a]!; d.burst('swipe', 0, g.y, 12, 1.8); d.word(`${(b / 60).toFixed(2)}초!`, a ? HOME : -HOME, 8, 52, '#ffe27a', 30, 1.8); d.shake(4); return true; }
    if (k === 'cut') { d.sound('bighit'); d.burst('bighit', b, c, 12, 1.2); d.shake(6); return true; } if (k === 'clash') { d.sound('hit'); d.sound('switch', 0.7); d.burst('sparks', 0, 8, 14, 1.6); d.shake(4); return true; }
    if (k === 'tie') { d.word('동시예요! 다시', 0, 0, 74, '#a8f4ff', 26, 1.6); d.sound('dash'); return true; } if (k === 'both') { d.sound('wrong', 0.7); d.word('무승부! 다시', 0, 0, 74, '#c8d0ff', 26, 1.4); return true; }
    if (k === 'fault') { const g = s.g[a]!; d.sound('wrong'); if (a === me) d.shake(3); d.burst('smoke', g.x, g.y, 18, 0.8); d.word('속았어요!', g.x, g.y, 52, '#ff9a8a', 26, 1.8); return true; } },
  over: (d, g, s) => { const t = s.n + d.frac, big = (txt: string, c: string, px: number, z = 82) => { const p = d.at(0, FY, z); d.text(g, txt, p.x, p.y, px, c); };
    // the rounds won, as petals over each
    s.g.forEach((q, k) => { const p = d.at(k ? HOME : -HOME, 34, 0); for (let i = 0; i < 2; i++) { const x = p.x + (i - 0.5) * 26, y = p.y + 6; g.beginPath(); for (let j = 0; j < 5; j++) { const a = j * 1.2566 - 1.57; g.moveTo(x, y); g.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 5, 3.4, a, 0, 6.2832); } g.fillStyle = i < s.win[k]! ? '#ffd35a' : 'rgba(20,26,54,.75)'; g.strokeStyle = '#0d1230'; g.lineWidth = 4; g.stroke(); g.fill(); } void q; });
    if (s.n < 0 || s.end) return; if (s.at === 0 && t - s.t0 < 70 && s.round > 1) big(`${s.round}번째 판`, '#c8d8ff', 24); else if (s.at === 0 && t - s.t0 < 100) big('금빛을 기다려요…', '#c8d8ff', 24); if (s.at === 1) big('지금!', '#ffe27a', 56 + Math.sin(d.t * 26) * 4); },
};
export default view;
