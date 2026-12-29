// 등대지기: one turns the light of a lighthouse over a night shore; the other three carry boxes from its foot (always dark) to the two boats. Rocks throw shadows one can hide in; running leaves tracks that the keeper sees, creeping does not.
// The knack: move right after the light has gone by, split up between the boats; the keeper reads fresh tracks and turns to where they lead.
import { bump, can, clamp, knock, luck, move, pose, rnd, sec, seat, tapB, tell, toward, walk, type Base, type Input, type Mem, type MiniDef } from '../core';

/** where the lamp stands (all light comes from here), its half width as an angle (wide, gathered), how near and far it reaches, how far it turns */ export const LAMP = [0, -122] as const, WIDE = 0.14, THIN = 0.07, NEAR = 84, FAR = 268, TURN = 1.02;
/** rocks: x, y, radius (tools/pixtown/party/beacon.mjs) */ export const ROCKS: readonly [number, number, number][] = [[-42, -6, 13], [42, -6, 13], [0, 22, 15], [-94, -10, 14], [94, -10, 14], [-62, 46, 14], [62, 46, 14], [-130, 28, 13], [130, 28, 13], [-14, 76, 11], [100, 74, 10], [-100, 74, 10]];
/** how far a rock's shadow falls */ export const SHADE = 50;
export const BOATS: readonly [number, number][] = [[-152, 84], [152, 84]], CAMP = [0, -52] as const, ROOM = [-172, -66, 172, 96] as const, BOXES = 10;
/** found and out for so long */ export const BACK = sec(4), FLARE = sec(1.3), CHARGE = sec(9);
export interface Beacon extends Base { one: number; /** where the light points (0 = south, + = east), how fast it turns, gathered? */ b: number; w: number; thin: boolean; /** how nearly each one is found (0-1), ticks until it is back, whether it carries */ ex: number[]; bk: number[]; box: number[]; /** creeping */ low: boolean[]; /** boxes in each boat */ in: [number, number]; /** tracks: x, y, tick */ tr: [number, number, number][]; /** the flare is up until, ready again at */ fl: number; fc: number; rc: number[]; rl: number[] }
export const angleOf = (x: number, y: number) => Math.atan2(x - LAMP[0], y - LAMP[1]);
/** in a rock's shadow */ export const shaded = (x: number, y: number) => ROCKS.some(([X, Y, r]) => { const R = Math.hypot(X - LAMP[0], Y - LAMP[1]), u = [(X - LAMP[0]) / R, (Y - LAMP[1]) / R], along = (x - LAMP[0]) * u[0]! + (y - LAMP[1]) * u[1]! - R, off = Math.abs((x - LAMP[0]) * u[1]! - (y - LAMP[1]) * u[0]!); return along > 0 && along < SHADE && off < r * 0.95; });
export const lit = (s: Beacon, x: number, y: number) => { const d = Math.hypot(x - LAMP[0], y - LAMP[1]); return d > NEAR && d < FAR && Math.abs(angleOf(x, y) - s.b) < (s.thin ? THIN : WIDE) + 3 / d && !shaded(x, y); };
/** what the keeper may see of somebody */ export const seen = (s: Beacon, k: number) => s.n < 0 || s.n < s.fl || !!s.end || s.bk[k]! > BACK - 50 || (!s.bk[k] && lit(s, s.g[k]!.x, s.g[k]!.y));
const three = (s: Beacon) => s.g.flatMap((_, k) => (k === s.one ? [] : [k])), done = (s: Beacon) => s.in[0] + s.in[1];
const def: MiniDef<Beacon> = {
  id: 'beacon', name: '등대지기', kind: '1v3', secs: 60, goal: '셋은 상자 10개를 배로, 하나는 불빛으로 찾아내요!',
  keys: { move: '걷기', a: '누르고 있으면 살금살금', b: '구르기' }, btn: { a: '살금', b: '구르기' }, one: { keys: { move: '불빛 돌리기', a: '빛 모으기', b: '조명탄' }, btn: { a: '빛 모으기', b: '조명탄' } },
  tips: ['등대 밑에서 상자를 들고 왼쪽이나 오른쪽 배까지 날라요. 불빛을 잠깐 넘게 맞으면 들켜요.', '바위 뒤 그늘에 숨으면 불빛이 닿지 않아요. 불빛이 지나간 바로 뒤가 기회예요!', '등대지기에게는 어둠 속 친구들이 안 보여요. 뛰면 발자국이 보이니 살금살금 걸으세요.', '등대지기: 빛을 모으면 좁아지지만 닿자마자 찾아내요. 조명탄은 해변 전체를 잠깐 밝혀요.'],
  init: b => { const z = b.g.map(() => 0), s: Beacon = { ...b, one: Math.max(0, b.tm.indexOf(0)), b: 0, w: 0, thin: false, ex: [...z], bk: [...z], box: [...z], low: z.map(() => false), in: [0, 0], tr: [], fl: 0, fc: sec(4), rc: [...z], rl: [...z] }; let i = 0; seat(s, s.g.map((_, k) => (k === s.one ? { x: 0, y: -90 } : { x: (i++ - 1) * 26, y: -46 })), Math.PI / 2); s.g[s.one]!.z = 14; three(s).forEach(k => { s.box[k] = 1; }); return s; },
  step: (s, I) => {
    const o = s.g[s.one]!, i = I[s.one]!; s.thin = i.a; s.w += (clamp(i.x, -1, 1) * (i.a ? 0.9 : 1.7) - s.w) * 0.13; s.b += s.w / 60; if (Math.abs(s.b) > TURN) { s.b = Math.sign(s.b) * TURN; s.w = 0; } o.f = Math.PI / 2 - s.b; o.z = 14; pose(s, o, s.n < s.fl ? 'shoot' : 'idle');
    if (tapB(o, i) && s.n >= s.fc) { s.fl = s.n + FLARE; s.fc = s.n + CHARGE; pose(s, o, 'shoot', true); tell(s, 'flare', s.one); }
    for (const k of three(s)) { const g = s.g[k]!, q = I[k]!; if (s.bk[k]) { s.bk[k]!--; g.vx *= 0.86; g.vy *= 0.86; move(g); if (s.bk[k] === BACK - 50) tell(s, 'gone', k, g.x, g.y); if (!s.bk[k]) { g.x = CAMP[0] + (rnd(s) - 0.5) * 50; g.y = CAMP[1]; g.z = 0; g.vx = g.vy = 0; g.st = 0; pose(s, g, 'idle'); tell(s, 'back', k, g.x, g.y); } continue; }
      s.low[k] = q.a; if (s.n < s.rl[k]!) { g.vx = Math.cos(g.f) * 205; g.vy = Math.sin(g.f) * 205; } else { walk(s, g, q, { speed: q.a ? 40 : s.box[k] ? 62 : 90 }); if (tapB(g, q) && s.n >= s.rc[k]! && can(s, g)) { s.rl[k] = s.n + 13; s.rc[k] = s.n + sec(1.7); pose(s, g, 'rotate', true); tell(s, 'roll', k, g.x, g.y); } }
      move(g); g.x = clamp(g.x, ROOM[0], ROOM[2]); g.y = clamp(g.y, ROOM[1], ROOM[3]); for (const [X, Y, r] of ROCKS) { const d = Math.hypot(g.x - X, g.y - Y), R = r + 5; if (d < R && d > 0.01) { const h = R - d; g.x += (g.x - X) / d * h; g.y += (g.y - Y) / d * h; } }
      if (Math.hypot(g.vx, g.vy) > 50 && (s.n + k * 5) % 15 === 0) { s.tr.push([Math.round(g.x), Math.round(g.y), s.n]); tell(s, 'run', k, g.x, g.y); }
      // the light on it
      const on = lit(s, g.x, g.y), was = s.ex[k]!; s.ex[k] = clamp(was + (on ? 1 / (s.thin ? 0.14 : 0.32) : -1.3) / 60, 0, 1); if (on && was < 0.05) tell(s, 'gleam', k); if (s.ex[k]! >= 1) { s.ex[k] = 0; s.bk[k] = BACK; s.rl[k] = 0; o.pt++; knock(s, g, g.x - LAMP[0], g.y - LAMP[1], 60, 60, 150); tell(s, 'found', k, g.x, g.y, s.box[k]!); s.box[k] = 0; continue; }
      if (!s.box[k] && Math.hypot(g.x - CAMP[0], g.y - CAMP[1]) < 34 && done(s) + three(s).filter(j => s.box[j]).length < BOXES + 2) { s.box[k] = 1; tell(s, 'take', k, g.x, g.y); }
      if (s.box[k]) BOATS.forEach(([X, Y], b) => { if (s.box[k] && Math.hypot(g.x - X, g.y - Y) < 21) { s.box[k] = 0; s.in[b]!++; g.pt++; tell(s, 'load', b, X, Y, done(s), k); } }); }
    { const back = three(s).filter(k => s.bk[k]), z = back.map(k => s.g[k]!.z); back.forEach(k => { s.g[k]!.z = 500; }); o.z = 900; bump(s, 7, 0.3); back.forEach((k, j) => { s.g[k]!.z = z[j]!; }); o.z = 14; o.x = 0; o.y = -90; o.vx = o.vy = 0; }
    s.tr = s.tr.filter(t => s.n - t[2] < 84); if (done(s) >= BOXES) s.end = s.n;
  },
  after: s => { s.g.forEach((g, k) => { g.vx *= 0.85; g.vy *= 0.85; if (k !== s.one) { move(g); pose(s, g, 'idle'); } }); s.w *= 0.9; },
  bot: (s, me, lv, m: Mem): Input => {
    const r: Input = { x: 0, y: 0, a: false, b: false }, g = s.g[me]!;
    if (me === s.one) {
      // only what the keeper's own screen shows: whoever is in the light, tracks, the flare
      const vis = three(s).filter(k => !s.bk[k] && seen(s, k)); let to: number | null = null, sure = false;
      if (vis.length) { const e = vis.map(k => s.g[k]!).sort((a, b) => Math.abs(angleOf(a.x, a.y) - s.b) - Math.abs(angleOf(b.x, b.y) - s.b))[0]!; if (!m.v) { m.v = s.n; } if (s.n - m.v > [24, 9, 5][lv]!) { to = angleOf(e.x + e.vx * 0.12, e.y + e.vy * 0.12); sure = Math.abs(to - s.b) < 0.13; m.last = to; m.lt = s.n; } } else m.v = 0;
      if (to === null && s.tr.length) { if (s.n > (m.u ?? 0)) { m.u = s.n + [54, 22, 15][lv]!; const T = s.tr.filter(t => Math.hypot(t[0] - LAMP[0], t[1] - LAMP[1]) > NEAR + 6 && !shaded(t[0], t[1])), t = lv ? T.sort((a, b) => (b[2] - Math.abs(angleOf(b[0], b[1]) - s.b) * 26) - (a[2] - Math.abs(angleOf(a[0], a[1]) - s.b) * 26))[0] : T[Math.floor(luck(m) * T.length)]; if (t) { const p = s.tr.filter(q => q[2] < t[2] && q[2] > t[2] - 40 && Math.hypot(q[0] - t[0], q[1] - t[1]) < 60).pop(), a = angleOf(t[0], t[1]); m.go = clamp(a + (p ? (a - angleOf(p[0], p[1])) * [0, 1.2, 1.6][lv]! : 0) + (luck(m) - 0.5) * [0.34, 0.09, 0.05][lv]!, -0.95, 0.95); m.gt = s.n; } } if (s.n - (m.gt ?? -999) < 80) to = m.go!; }
      if (to === null) { if (m.dir === undefined) m.dir = 1; if (Math.abs(s.b) > 0.8) m.dir = -Math.sign(s.b); r.x = m.dir * [0.7, 0.85, 0.9][lv]!; } else { r.x = clamp((to - s.b) * 7 - s.w * 0.6, -1, 1); }
      r.a = sure && lv > 0; if (lv > 0 && !vis.length && s.n >= s.fc && s.n > (m.f ?? 0)) { m.f = s.n + 60 + luck(m) * 160; if (luck(m) < 0.6) r.b = true; } return r;
    }
    if (s.bk[me]) return r;
    if (!m.t || s.box[me] !== m.b) { m.b = s.box[me]!; const free = [0, 1].map(b => Math.abs(angleOf(...BOATS[b]!) - s.b) * [0, 40, 70][lv]! - three(s).filter(k => k !== me && s.box[k] && Math.sign(s.g[k]!.x) === (b ? 1 : -1)).length * 35 + luck(m) * [80, 50, 30][lv]!); m.t = 1 + (free[1]! > free[0]! ? 1 : 0); m.w = 0; }
    const [X, Y] = s.box[me] ? BOATS[m.t - 1]! : CAMP, a = angleOf(g.x, g.y), gap = a - s.b, d = Math.hypot(g.x - LAMP[0], g.y - LAMP[1]), closing = s.w * gap > 0, eta = Math.abs(gap) / Math.max(0.05, Math.abs(s.w)), near = d > NEAR - 10, hid = shaded(g.x, g.y);
    let to: [number, number] = [X, Y]; const over = Math.hypot(g.x - X, g.y - Y) < 45;
    if (near && lv > 0 && !(over && Math.abs(gap) > 0.2)) { const bad = Math.abs(gap) < 0.2 || (closing && eta < [0, 0.22, 0.8][lv]!);
      if (hid && bad && s.n - (m.w || s.n) < 150) { m.w ||= s.n; r.x = -g.vx / 160; r.y = -g.vy / 160; return r; } if (!bad) m.w = 0;
      if (bad && !hid) { let best = 1e9; for (const [x, y, q] of ROCKS) { const R = Math.hypot(x - LAMP[0], y - LAMP[1]), hx = x + (x - LAMP[0]) / R * (q + 13), hy = y + (y - LAMP[1]) / R * (q + 13), c = Math.hypot(hx - g.x, hy - g.y); if (c < best && c < 62) { best = c; to = [hx, hy]; } } if (best > 100) { /* no cover: run on ahead of it, or let it pass */ const side = Math.abs(gap) < 0.16 ? Math.sign(gap || 1) : 0; if (side) to = [g.x + Math.cos(a) * side * 60, g.y - Math.sin(a) * side * 60]; } if (s.ex[me]! > 0.15 && s.n >= s.rc[me]! && luck(m) < [0, 0.04, 0.3][lv]!) r.b = true; } }
    // the way there runs from shadow to shadow a little: round rocks by themselves
    const t = toward(g, to[0], to[1], 6); let { x, y } = t; for (const [rx, ry, q] of ROCKS) { const c = Math.hypot(rx - g.x, ry - g.y); if (c < q + 13 && (rx - g.x) * x + (ry - g.y) * y > 0) { const nx = (g.x - rx) / c, ny = (g.y - ry) / c, turn = nx * y - ny * x > 0 ? 1 : -1; x = x * 0.35 - ny * turn * 0.95 + nx * 0.15; y = y * 0.35 + nx * turn * 0.95 + ny * 0.15; } }
    const l = Math.max(1, Math.hypot(x, y)); r.x = x / l; r.y = y / l; if (lv === 2 && near && Math.abs(gap) > 0.25 && Math.abs(gap) < 0.6 && !closing) r.a = false; return r;
  },
  score: s => { const won = done(s) >= BOXES; return s.g.map((_, k) => ((k === s.one) !== won ? 1 : 0)); },
  show: s => `${done(s)}/${BOXES}`,
};
export default def;
