// 거대해진 한 명: the one alone is giant and leaps on the others; the three have to wake four stone plates, two of them slow ones. The knack: every blow leaves the giant standing for a moment, and its tail can be jumped over;
// the giant itself lands where somebody WILL be. All three knocked out at once = the giant has won.
import { apart, bump, can, clamp, hop, inBox, knock, luck, mixed, move, pose, sec, seat, tapB, tell, toward, turnTo, walk, type Base, type Input, type Mem, type MiniDef } from '../core';

/** the four plates (tools/pixtown/party/giant.mjs draws their beds) */ export const PLATES: readonly [number, number][] = [[-96, -44], [96, -44], [-96, 58], [96, 58]];
export const PLATE_R = 19, QUICK = 5, SLOW = 10;
/** the leap: how far at least and at most, how long it is drawn, how long it flies, how wide it lands */ export const NEAR = 34, FAR = 128, DRAW = sec(0.85), FLY = sec(0.52), LAND = 41;
/** the tail: shown first, then it sweeps */ export const WIND = sec(0.62), SWEEP = 7, TAIL = 64;
/** how long one lies there: longer towards the end */ export const downAt = (n: number) => Math.round(200 + n / 60 * 2.4); export const REST = sec(0.5), ROOM = [-132, -76, 132, 84] as const;
export interface Giant extends Base { /** the seat alone */ one: number; /** each plate: how far (0-1), when it woke (0 = not), seconds it takes */ pr: number[]; lit: number[]; need: number[]; /** ticks each one still lies there (0 = up), since when, and unhurt until */ ko: number[]; kt: number[]; safe: number[]; /** its roll goes on until, and may be used again */ rl: number[]; rc: number[];
  /** the giant: 0 free, 1 drawing the leap, 2 in the air, 3 tail raised, 4 standing after a blow; since when; where the leap goes; the tail may be used again */ at: number; t0: number; ax: number; ay: number; tc: number }
export const reachOf = (held: number) => NEAR + (FAR - NEAR) * clamp(held / DRAW, 0, 1);
export const aimOf = (s: Giant) => { const g = s.g[s.one]!, r = reachOf(s.n - s.t0); return { x: clamp(g.x + Math.cos(g.f) * r, ROOM[0] + 14, ROOM[2] - 14), y: clamp(g.y + Math.sin(g.f) * r, ROOM[1] + 14, ROOM[3] - 14) }; };
const down = (s: Giant, k: number) => { const g = s.g[k]!, o = s.g[s.one]!; if (s.ko[k] || s.n < s.safe[k]!) return; s.ko[k] = downAt(s.n); s.rl[k] = 0; s.kt[k] = s.n; knock(s, g, g.x - o.x, g.y - o.y, 150, 20, 130); tell(s, 'ko', k, g.x, g.y); };
const three = (s: Giant) => s.g.flatMap((_, k) => (k === s.one ? [] : [k]));
const def: MiniDef<Giant> = {
  id: 'giant', name: '거대해진 한 명', kind: '1v3', secs: 60, goal: '셋은 발판 4개를 켜고, 거대한 하나는 막으세요!',
  keys: { move: '걷기', a: '뛰기', b: '구르기' }, btn: { a: '뛰기', b: '구르기' }, one: { keys: { move: '걷기', a: '누르고 있다가 떼면 내려찍기', b: '꼬리 휘두르기' }, btn: { a: '내려찍기', b: '꼬리' } },
  tips: ['발판 위에 서 있으면 불빛이 차올라요. 둘이 함께 서면 두 배로 빨라요.', '맞으면 5초 동안 쓰러져요. 친구가 곁에 있으면 훨씬 빨리 일어나요. 셋이 한꺼번에 쓰러지면 져요!', '꼬리는 뛰어서 넘을 수 있고, 거대한 하나는 공격한 뒤에 잠깐 멈춰요. 그때가 기회예요.', '거대한 하나는 오래 누를수록 멀리 뛰어요. 도망갈 곳을 미리 노리세요.'],
  init: b => { const s: Giant = { ...b, one: Math.max(0, b.tm.indexOf(0)), pr: [0, 0, 0, 0], lit: [0, 0, 0, 0], need: [], ko: b.g.map(() => 0), kt: b.g.map(() => 0), safe: b.g.map(() => 0), rl: b.g.map(() => 0), rc: b.g.map(() => 0), at: 0, t0: 0, ax: 0, ay: 0, tc: 0 };
    s.need = mixed(s, [QUICK, QUICK, SLOW, SLOW]); const at = [[-72, 72], [0, 78], [72, 72]]; let i = 0; seat(s, s.g.map((_, k) => (k === s.one ? { x: 0, y: -30 } : { x: at[i]![0]!, y: at[i++]![1]! })), -Math.PI / 2); s.g[s.one]!.f = Math.PI / 2; return s; },
  step: (s, I) => {
    const o = s.g[s.one]!, i = I[s.one]!, u = s.n - s.t0;
    // the giant
    if (s.at === 0) { walk(s, o, i, { speed: 80, grip: 0.16 }); if (i.a && !o.ba) { s.at = 1; s.t0 = s.n; pose(s, o, 'charge', true); tell(s, 'draw', s.one); } else if (tapB(o, i) && s.n >= s.tc) { s.at = 3; s.t0 = s.n; pose(s, o, 'charge', true); tell(s, 'wind', s.one); } }
    else if (s.at === 1) { walk(s, o, { ...i, x: i.x * 0.12, y: i.y * 0.12 }, { speed: 80, grip: 0.2 }); if (Math.hypot(i.x, i.y) > 0.1) o.f = turnTo(o.f, Math.atan2(i.y, i.x), 0.09); pose(s, o, 'charge'); if (!i.a && u > 6 || u > DRAW + sec(1.2)) { const p = aimOf(s); s.ax = p.x; s.ay = p.y; s.at = 2; s.t0 = s.n; o.vx = (p.x - o.x) / FLY * 60; o.vy = (p.y - o.y) / FLY * 60; pose(s, o, 'hop', true); tell(s, 'leap', s.one, o.x, o.y); } }
    else if (s.at === 2) { const q = Math.min(1, u / FLY); o.z = Math.sin(q * Math.PI) * 58 * (q > 0.5 ? 1 : 1) + 0.01; o.vz = 0; if (q >= 1) { o.x = s.ax; o.y = s.ay; o.z = 0; o.vx = o.vy = 0; s.at = 4; s.t0 = s.n; pose(s, o, 'attack', true); tell(s, 'slam', s.one, o.x, o.y); three(s).forEach(k => { if (apart(s.g[k]!, o) < LAND + 5) down(s, k); }); } }
    else if (s.at === 3) { walk(s, o, { ...i, x: i.x * 0.25, y: i.y * 0.25 }, { speed: 80, grip: 0.2 }); pose(s, o, 'charge'); if (u >= WIND) { if (u === WIND) { pose(s, o, 'swing', true); tell(s, 'sweep', s.one, o.x, o.y); } three(s).forEach(k => { if (s.g[k]!.z < 7 && apart(s.g[k]!, o) < TAIL + 4) down(s, k); }); if (u >= WIND + SWEEP) { s.at = 4; s.t0 = s.n; s.tc = s.n + sec(3.4); } } }
    else { walk(s, o, { ...i, x: 0, y: 0 }, { grip: 0.2 }); if (u >= REST) { s.at = 0; pose(s, o, 'idle'); } }
    if (s.at !== 2) { o.x += o.vx / 60; o.y += o.vy / 60; } else { o.x += (s.ax - o.x) / Math.max(1, FLY - u + 1); o.y += (s.ay - o.y) / Math.max(1, FLY - u + 1); } inBox(o, ROOM[0] + 14, ROOM[1] + 14, ROOM[2] - 14, ROOM[3] - 14);
    // the three
    for (const k of three(s)) { const g = s.g[k]!, q = I[k]!;
      if (s.ko[k]) { const help = three(s).some(j => j !== k && !s.ko[j] && apart(s.g[j]!, g) < 26); s.ko[k] = Math.max(0, s.ko[k]! - (help ? 3 : 1)); g.vx *= 0.93; g.vy *= 0.93; g.st = s.n + 2; if (!s.ko[k]) { g.st = 0; s.safe[k] = s.n + sec(1.5); pose(s, g, 'idle'); tell(s, 'up', k, g.x, g.y); } else if (s.n > s.kt[k]! + 26) pose(s, g, 'sleep'); }
      else if (s.n < s.rl[k]!) { g.vx = Math.cos(g.f) * 232; g.vy = Math.sin(g.f) * 232; }
      else { walk(s, g, q, { speed: 100 }); if (q.a && !g.ba) hop(s, g, 182); if (tapB(g, q) && s.n >= s.rc[k]! && g.z < 0.5 && can(s, g)) { s.rl[k] = s.n + 13; s.rc[k] = s.n + sec(2.6); pose(s, g, 'rotate', true); tell(s, 'roll', k, g.x, g.y); } }
      if (move(g)) tell(s, 'land', k); const d = apart(g, o); if (!s.ko[k] && o.z < 6 && d < 24 && d > 0.1) { const h = 24 - d; g.x += (g.x - o.x) / d * h; g.y += (g.y - o.y) / d * h; } inBox(g, ROOM[0], ROOM[1], ROOM[2], ROOM[3]); }
    { const z = o.z; o.z = 999; bump(s, 8, 0.4); o.z = z; }
    PLATES.forEach(([x, y], p) => { if (s.lit[p]) return; const on = three(s).filter(k => !s.ko[k] && s.g[k]!.z < 5 && Math.hypot(s.g[k]!.x - x, s.g[k]!.y - y) < PLATE_R).length, was = s.pr[p]!; s.pr[p] = clamp(was + (on ? on / s.need[p]! : -0.08) / 60, 0, 1); if (on && was === 0) tell(s, 'touch', p, x, y); if (s.pr[p]! >= 1) { s.lit[p] = s.n; tell(s, 'lit', p, x, y); } });
    if (s.lit.every(Boolean)) { s.end = s.n; tell(s, 'shrink', s.one, o.x, o.y); } else if (three(s).every(k => s.ko[k])) s.end = s.n;
  },
  after: s => { s.g.forEach((g, k) => { g.vx *= 0.86; g.vy *= 0.86; if (k === s.one && s.at === 2) { s.at = 0; } move(g, { fall: 500 }); if (!s.ko[k] && Math.hypot(g.vx, g.vy) < 8) pose(s, g, 'idle'); }); },
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o = s.g[s.one]!, r: Input = { x: 0, y: 0, a: false, b: false }, them = three(s);
    if (me === s.one) {
      if (s.at === 2 || s.at === 4) return r;
      // whom: whoever is on a plate or near
      if (s.n > (m.u ?? 0) || s.ko[m.t!]) { let w = -1, q = 1e9; for (const k of them) { if (s.ko[k] || s.n < s.safe[k]! - 20) continue; const e = s.g[k]!, p = PLATES.findIndex(([x, y], j) => !s.lit[j] && Math.hypot(e.x - x, e.y - y) < 26), c = apart(g, e) - (p >= 0 ? 50 + s.pr[p]! * 90 : 0) + luck(m) * [90, 45, 20][lv]!; if (c < q) { q = c; w = k; } } m.t = w; m.u = s.n + 40 + luck(m) * 60; }
      const e = s.g[m.t!]; if (!e) { const t = toward(g, 0, 10, 20); return { ...r, x: t.x, y: t.y }; }
      const lead = [0.15, 0.5, 0.8][lv]! * (FLY / 60), sit = PLATES.some(([x, y]) => Math.hypot(e.x - x, e.y - y) < PLATE_R) ? 0.4 : 1, X = e.x + e.vx * lead * sit + (m.ex ?? 0), Y = e.y + e.vy * lead * sit + (m.ey ?? 0), d = Math.hypot(X - g.x, Y - g.y), a = Math.atan2(Y - g.y, X - g.x);
      if (s.at === 1) { r.x = Math.cos(a); r.y = Math.sin(a); const p = aimOf(s); r.a = Math.hypot(p.x - X, p.y - Y) > [30, 22, 15][lv]! && s.n - s.t0 < DRAW + 40; return r; }
      if (s.at === 3) { const t = toward(g, e.x, e.y); return { ...r, ...t }; }
      const close = them.filter(k => !s.ko[k] && apart(s.g[k]!, g) < TAIL - 10).length;
      if (close && s.n >= s.tc && s.n > (m.go ?? 0) && luck(m) < [0.015, 0.03, 0.06][lv]! * close) { r.b = true; m.go = s.n + 40; return r; }
      if (d < FAR + 14 && s.n > (m.go ?? 0) && luck(m) < [0.02, 0.05, 0.12][lv]!) { r.a = true; r.x = Math.cos(a); r.y = Math.sin(a); m.go = s.n + [60, 24, 6][lv]! + luck(m) * 50; const z = [52, 22, 6][lv]!; m.ex = (luck(m) - 0.5) * z; m.ey = (luck(m) - 0.5) * z; return r; }
      const t = toward(g, X, Y, 30); r.x = t.x; r.y = t.y; return r;
    }
    if (s.ko[me]) return r; const u = s.n - s.t0, late = [16, 13, 8][lv]!, flee = (x: number, y: number, need: number) => { let dx = g.x - x, dy = g.y - y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; /* not into a wall */ if (g.x + dx * 40 > ROOM[2] - 8 || g.x + dx * 40 < ROOM[0] + 8) { dx *= 0.2; dy = Math.sign(dy || -g.y || 1); } if (g.y + dy * 40 > ROOM[3] - 8 || g.y + dy * 40 < ROOM[1] + 8) { dy *= 0.2; dx = Math.sign(dx || -g.x || 1); } const l = Math.hypot(dx, dy) || 1; r.x = dx / l; r.y = dy / l; if (need - d > 12 && lv > 0 && s.n >= s.rc[me]!) r.b = u > late + 3; };
    if (m.s !== s.t0) { m.s = s.t0; m.w = luck(m); }
    if (s.at === 2 && u > late && Math.hypot(g.x - s.ax, g.y - s.ay) < LAND + 14) { flee(s.ax, s.ay, LAND + 10); return r; }
    if (s.at === 1 && lv > 0 && u > late) { const p = aimOf(s); if (Math.hypot(g.x - p.x, g.y - p.y) < LAND + (lv === 2 ? 12 : 0) && m.w! < [0, 0.6, 0.9][lv]!) { flee(p.x, p.y, LAND); r.b = false; return r; } }
    if (s.at === 3 && apart(g, o) < TAIL + 12) { const at = WIND - 9 + Math.round((m.w! - 0.5) * [44, 24, 10][lv]!); if (u >= at && u < at + 4) r.a = true; else if (u > late && apart(g, o) > 40 && u < WIND - 14) flee(o.x, o.y, TAIL); return r; }
    // which plate: near, far from the giant, not one a friend already has (a slow one may be shared)
    if (!(m.p! >= 0) || s.lit[m.p!] || s.n > (m.u ?? 0)) { let w = -1, q = 1e9; PLATES.forEach(([x, y], p) => { if (s.lit[p]) return; const f = them.filter(k => k !== me && !s.ko[k] && Math.hypot(s.g[k]!.x - x, s.g[k]!.y - y) < 60).length, c = Math.hypot(g.x - x, g.y - y) * 0.7 + Math.max(0, 120 - Math.hypot(o.x - x, o.y - y)) * [0.3, 0.9, 1.5][lv]! + f * 45 - s.pr[p]! * 60 + luck(m) * [80, 40, 15][lv]!; if (c < q) { q = c; w = p; } }); m.p = w; m.u = s.n + 70 + luck(m) * 70; }
    const hurt = them.find(k => k !== me && s.ko[k]! > 90 && apart(s.g[k]!, g) < [0, 90, 170][lv]! && apart(s.g[k]!, o) > 50); if (hurt !== undefined && them.filter(k => s.ko[k]).length > (lv === 2 ? 0 : 1)) { const t = toward(g, s.g[hurt]!.x, s.g[hurt]!.y, 18); r.x = t.x; r.y = t.y; return r; }
    const p = PLATES[m.p!]; if (!p) return r; let t = toward(g, p[0], p[1], 6); const D = apart(g, o); if (D < 62 && s.at !== 4) { const k = (62 - D) / 62 * [0.6, 1.2, 1.7][lv]!; t = { x: t.x + (g.x - o.x) / D * k, y: t.y + (g.y - o.y) / D * k }; } const l = Math.max(1, Math.hypot(t.x, t.y)); r.x = t.x / l; r.y = t.y / l; return r;
  },
  score: s => { const won = s.lit.every(Boolean); return s.g.map((_, k) => ((k === s.one) !== won ? 1 : 0)); },
  show: (s, me) => (me === s.one ? '' : `발판 ${s.lit.filter(Boolean).length}/4`),
};
export default def;
