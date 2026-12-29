// 낚시꾼과 물고기: three swim in a pond and eat the berries that float on it; the one alone drops berries that look just the same, with a hook inside. Bitten = he strikes, then both pull; caught = in the tub for a while.
// The knack: a false berry twitches now and then, and a nudge (B) shows what it is; friends who dash into a hooked one help it off. The one alone drops his where they are about to go, among the real ones.
import { apart, bump, clamp, luck, pose, range, rnd, sec, seat, tapA, tapB, tell, toward, turnTo, walk, type Base, type Input, type Mem, type MiniDef } from '../core';

/** the water: an oval; the footbridge the one alone stands on */ export const POND = { x: 0, y: 22, rx: 158, ry: 78 } as const, BRIDGE = -74, GOAL = 52, HOOKS = 4, FOOD = 9;
export const FLIGHT = sec(0.55), STRIKE = sec(0.85), TUB = sec(5), CHEW = sec(1.9), TWITCH = sec(2.6);
/** a berry on the water */ export interface Berry { x: number; y: number; vx: number; vy: number; id: number; n: number; /** a hook inside */ hook: boolean }
export interface Angler extends Base { one: number; /** where he aims */ cx: number; cy: number; f: Berry[]; id: number; /** on its way: from where it was thrown */ fly: { x: number; y: number; n: number } | null; cc: number; /** each one: bitten since (0 = no), struck?, the pull (0 = free, 1 = caught), ticks in the tub */ bit: number[]; on: boolean[]; pull: number[]; tub: number[]; dc: number[]; nc: number[]; /** still chewing until */ ch: number[]; ate: number; got: number; sp: number }
const three = (s: Angler) => s.g.flatMap((_, k) => (k === s.one ? [] : [k]));
export const wet = (x: number, y: number, m = 0) => ((x - POND.x) / (POND.rx - m)) ** 2 + ((y - POND.y) / (POND.ry - m)) ** 2 < 1;
const keep = (g: { x: number; y: number }, m: number) => { const u = (g.x - POND.x) / (POND.rx - m), v = (g.y - POND.y) / (POND.ry - m), r = Math.hypot(u, v); if (r > 1) { g.x = POND.x + u / r * (POND.rx - m); g.y = POND.y + v / r * (POND.ry - m); } };
/** a false berry's twitch: 0-1 within it, else -1 */ export const twitch = (s: Angler, b: Berry) => { const t = (s.n - b.n + b.id * 37) % TWITCH; return b.hook && t < 22 && s.n - b.n > 30 ? t / 22 : -1; };
const drop = (s: Angler) => { for (let i = 0; i < 12; i++) { const a = range(s, 0, 6.283), r = Math.sqrt(rnd(s)), x = Math.round(POND.x + Math.cos(a) * r * (POND.rx - 22)), y = Math.round(POND.y + Math.sin(a) * r * (POND.ry - 18)); if (s.f.some(b => Math.hypot(b.x - x, b.y - y) < 24) && i < 11) continue; s.f.push({ x, y, vx: 0, vy: 0, id: s.id++, n: s.n, hook: false }); tell(s, 'plop', s.id, x, y); return; } };
const def: MiniDef<Angler> = {
  id: 'angler', name: '낚시꾼과 물고기', kind: '1v3', secs: 58, goal: `셋은 열매 ${GOAL}개를 먹고, 하나는 낚아 올려요!`,
  keys: { move: '셋: 헤엄치기 / 낚시꾼: 노릴 곳 고르기', a: '셋: 돌진, 걸리면 마구 눌러 버티기 / 낚시꾼: 미끼 던지기, 물면 낚아채기', b: '셋: 톡 건드리기 / 낚시꾼: 미끼 모두 거두기' }, btn: { a: '돌진', b: '톡!' },
  tips: ['열매 가운데 바늘이 든 가짜가 섞여 있어요. 가짜는 가끔 움찔거려요! 하나 먹으면 잠깐 오물거려요.', '수상하면 톡 건드려 보세요. 가짜라면 뒤집혀서 가라앉아요.', '걸렸다면 돌진 버튼을 마구 눌러요. 친구가 돌진으로 부딪쳐 주면 훨씬 빨리 풀려나요.', '낚시꾼: 물고기가 가려는 곳에 미리 던지고, 물면 바로 눌러 낚아채세요.'],
  init: b => { const z = b.g.map(() => 0), s: Angler = { ...b, one: Math.max(0, b.tm.indexOf(0)), cx: 0, cy: 10, f: [], id: 1, fly: null, cc: 0, bit: [...z], on: z.map(() => false), pull: [...z], tub: [...z], dc: [...z], nc: [...z], ch: [...z], ate: 0, got: 0, sp: 0 }; let i = 0; seat(s, s.g.map((_, k) => (k === s.one ? { x: 0, y: BRIDGE } : { x: (i++ - 1) * 60, y: 62 })), -Math.PI / 2); s.g[s.one]!.f = Math.PI / 2; s.g[s.one]!.z = 11.6; for (let j = 0; j < FOOD; j++) drop(s); s.f.forEach(q => { q.n = -99; }); s.ev = []; return s; },
  step: (s, I) => {
    const o = s.g[s.one]!, i = I[s.one]!, press = tapA(o, i), held = three(s).filter(k => s.bit[k]);
    // the one alone
    s.cx += clamp(i.x, -1, 1) * 175 / 60; s.cy += clamp(i.y, -1, 1) * 150 / 60; { const c = { x: s.cx, y: s.cy }; keep(c, 16); s.cx = c.x; s.cy = c.y; } o.vx = clamp((s.cx * 0.62 - o.x) * 4, -90, 90); o.x += o.vx / 60; o.y = BRIDGE; o.f = turnTo(o.f, Math.atan2(s.cy - o.y, s.cx - o.x), 0.2); if (s.n > o.a0 + 20) pose(s, o, Math.abs(o.vx) > 14 ? 'walk' : 'idle');
    if (press) { if (held.length) { const k = held[0]!; if (!s.on[k]) { s.on[k] = true; s.pull[k] = 0.5; pose(s, o, 'attack', true); tell(s, 'strike', k, s.g[k]!.x, s.g[k]!.y); } else { s.pull[k] = Math.min(1, s.pull[k]! + 0.075); tell(s, 'reel', k); } } else if (!s.fly && s.n >= s.cc && s.f.filter(b => b.hook).length < HOOKS) { s.fly = { x: Math.round(s.cx), y: Math.round(s.cy), n: s.n }; s.cc = s.n + sec(1.3); pose(s, o, 'shoot', true); tell(s, 'cast', s.one); } }
    if (tapB(o, i) && !held.length && s.f.some(b => b.hook)) { s.f = s.f.filter(b => !b.hook); s.cc = s.n + sec(0.5); pose(s, o, 'swing', true); tell(s, 'wind', s.one); }
    if (s.fly && s.n >= s.fly.n + FLIGHT) { const { x, y } = s.fly; s.fly = null; s.f.push({ x, y, vx: 0, vy: 0, id: s.id++, n: s.n, hook: true }); tell(s, 'plop', s.id, x, y); }
    // the berries: new ones float up, more of them towards the end
    if (s.f.filter(b => !b.hook).length < FOOD && s.n >= s.sp) { drop(s); s.sp = s.n + sec(range(s, 0.65, 1)); } for (const b of s.f) { b.x += b.vx / 60; b.y += b.vy / 60; b.vx *= 0.93; b.vy *= 0.93; keep(b, 12); }
    // the three
    for (const k of three(s)) { const g = s.g[k]!, q = I[k]!; if (s.tub[k]) { s.tub[k]!--; if (!s.tub[k]) { g.x = range(s, -60, 60); g.y = -20; g.vx = 0; g.vy = 40; g.st = 0; pose(s, g, 'idle'); tell(s, 'splash', k, g.x, g.y); } continue; }
      if (s.bit[k]) { const tap = tapA(g, q), d = Math.max(1, Math.hypot(o.x - g.x, BRIDGE + 18 - g.y)); if (!s.on[k]) { g.vx *= 0.9; g.vy *= 0.9; if (s.n >= s.bit[k]! + STRIKE) { s.bit[k] = 0; tell(s, 'slip', k, g.x, g.y); } }
        else { if (tap) { s.pull[k]! -= 0.075; tell(s, 'thrash', k, g.x, g.y); } s.pull[k]! += 0.055 / 60; const v = 22 + s.pull[k]! * 46; g.vx = (o.x - g.x) / d * v + Math.cos(s.n * 0.5 + k) * 26; g.vy = (BRIDGE + 18 - g.y) / d * v; g.f = Math.atan2(g.y - BRIDGE, g.x - o.x); pose(s, g, 'hurt');
          if (s.pull[k]! >= 1 || d < 30) { s.bit[k] = 0; s.on[k] = false; s.tub[k] = TUB; s.got++; o.pt++; { const n = Math.min(2, s.ate); s.ate -= n; tell(s, 'caught', k, g.x, g.y, n); } continue; } if (s.pull[k]! <= 0) { s.bit[k] = 0; s.on[k] = false; g.vx = -(o.x - g.x) / d * 150; g.vy = -(BRIDGE - g.y) / d * 150; g.st = s.n + 12; pose(s, g, 'hop', true); s.nc[k] = s.n + 40; tell(s, 'loose', k, g.x, g.y); } }
        g.x += g.vx / 60; g.y += g.vy / 60; keep(g, 8); continue; }
      walk(s, g, q, { speed: 88, grip: 0.12 }); if (tapA(g, q) && s.n >= s.dc[k]!) { s.dc[k] = s.n + sec(1.1); const f = Math.hypot(q.x, q.y) > 0.2 ? Math.atan2(q.y, q.x) : g.f; g.f = f; g.vx = Math.cos(f) * 225; g.vy = Math.sin(f) * 225; g.st = s.n + 10; pose(s, g, 'attack', true); tell(s, 'dash', k, g.x, g.y); }
      if (s.n < s.dc[k]! - sec(0.8)) for (const j of held) if (j !== k && s.on[j] && apart(g, s.g[j]!) < 22 && s.nc[j]! < s.n) { s.pull[j]! -= 0.25; s.nc[j] = s.n + 24; g.pt++; tell(s, 'help', j, s.g[j]!.x, s.g[j]!.y); }
      if (tapB(g, q) && s.n >= s.nc[k]!) { s.nc[k] = s.n + 26; pose(s, g, 'swing', true); const b = s.f.filter(b => Math.hypot(b.x - g.x, b.y - g.y) < 36 && Math.hypot(b.x - g.x - Math.cos(g.f) * 14, b.y - g.y - Math.sin(g.f) * 14) < 22).sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0]; tell(s, 'poke', k, g.x, g.y); if (b) { if (b.hook) { s.f = s.f.filter(c => c !== b); tell(s, 'bared', k, b.x, b.y); } else { const d = Math.hypot(b.x - g.x, b.y - g.y) || 1; b.vx = (b.x - g.x) / d * 60; b.vy = (b.y - g.y) / d * 60; } } }
      g.x += g.vx / 60; g.y += g.vy / 60; keep(g, 8);
      if (s.n < s.ch[k]!) for (const b of s.f) { const d = Math.hypot(b.x - g.x, b.y - g.y); if (d < 15 && d > 0.1) { b.vx = (b.x - g.x) / d * 46; b.vy = (b.y - g.y) / d * 46; } }
      if (s.n >= s.ch[k]! && (s.n > s.nc[k]! - 16 || s.nc[k] === 0)) { const b = s.f.find(b => s.n - b.n > 12 && Math.hypot(b.x - g.x, b.y - g.y) < 12); if (b) { s.f = s.f.filter(c => c !== b); if (b.hook) { s.bit[k] = s.n; s.on[k] = false; tell(s, 'bite', k, b.x, b.y); } else { s.ate++; g.pt++; s.ch[k] = s.n + CHEW; tell(s, 'eat', k, b.x, b.y); } } } }
    { const t = three(s).filter(k => s.tub[k]).concat(s.one), z = t.map(k => s.g[k]!.z); t.forEach(k => { s.g[k]!.z = 400 + k * 99; }); bump(s, 8, 0.4); t.forEach((k, j) => { s.g[k]!.z = z[j]!; }); }
    if (s.ate >= GOAL) s.end = s.n;
  },
  after: s => { s.g.forEach((g, k) => { g.vx *= 0.9; g.vy *= 0.9; if (k !== s.one && !s.tub[k]) { g.x += g.vx / 60; g.y += g.vy / 60; } pose(s, g, 'idle'); }); },
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, r: Input = { x: 0, y: 0, a: false, b: false }, mash = () => { const p = [11, 9, me === s.one ? 7 : 9][lv]!; r.a = s.n % p < p / 2 && (s.n % p !== 0); };
    if (me === s.one) { const held = three(s).filter(k => s.bit[k]); if (held.length) { const k = held[0]!; if (s.on[k]) mash(); else if (s.n - s.bit[k]! > [30, 16, 7][lv]! + (m.e ?? 0)) r.a = true; if (m.bn !== s.bit[k]) { m.bn = s.bit[k]!; m.e = luck(m) * [34, 16, 6][lv]!; } return r; }
      if (s.n > (m.u ?? 0)) { m.u = s.n + sec((lv === 2 ? 0.7 : 1.2) + luck(m)); const F = three(s).filter(k => !s.tub[k] && !s.bit[k]), k = F[Math.floor(luck(m) * F.length)], e = k === undefined ? null : s.g[k]!; if (e) { const L = [0.2, 0.7, 0.9][lv]!, real = s.f.filter(b => !b.hook && Math.hypot(b.x - e.x - e.vx, b.y - e.y - e.vy) < 70)[0], w = lv && real ? 0.45 : 0; m.x = (e.x + e.vx * L) * (1 - w) + (real?.x ?? 0) * w + (luck(m) - 0.5) * 30; m.y = (e.y + e.vy * L) * (1 - w) + (real?.y ?? 0) * w + (luck(m) - 0.5) * 24; } else { m.x = (luck(m) - 0.5) * 150; m.y = 20 + luck(m) * 40; } }
      const dx = (m.x ?? 0) - s.cx, dy = (m.y ?? 20) - s.cy, d = Math.hypot(dx, dy); if (d > 7) { r.x = dx / Math.max(d, 20); r.y = dy / Math.max(d, 20); } else if (s.n >= s.cc && !s.fly && !g.ba) r.a = true; const old = s.f.filter(b => b.hook); if (old.length >= HOOKS && old.every(b => s.n - b.n > sec(7)) && lv) r.b = true; return r; }
    if (s.tub[me]) return r; if (s.bit[me]) { if (s.on[me]) mash(); return r; }
    // what it takes for false: whatever it saw twitch near by; a doubtful one gets a nudge
    for (const b of s.f) if (twitch(s, b) > 0.4 && twitch(s, b) < 0.5 && Math.hypot(b.x - g.x, b.y - g.y) < [50, 110, 130][lv]! && luck(m) < [0.15, 0.34, 0.5][lv]!) m['h' + (b.id % 24)] = b.id;
    const sus = (b: Berry) => m['h' + (b.id % 24)] === b.id, friend = three(s).find(k => k !== me && s.on[k] && s.bit[k] && apart(s.g[k]!, g) < [0, 90, 90][lv]!);
    if (friend !== undefined) { const e = s.g[friend]!, t = toward(g, e.x, e.y); r.x = t.x; r.y = t.y; r.a = apart(e, g) < 46 && s.n >= s.dc[me]!; return r; }
    let best: Berry | null = null, q = 1e9; for (const b of s.f) { const d = Math.hypot(b.x - g.x, b.y - g.y); if (sus(b)) continue; const c = d + three(s).filter(k => k !== me && !s.tub[k] && Math.hypot(b.x - s.g[k]!.x, b.y - s.g[k]!.y) < d).length * 40 + (m.id === b.id ? -25 : 0); if (c < q) { q = c; best = b; } } if (!best) return r; m.id = best.id;
    const near = Math.hypot(best.x - g.x, best.y - g.y), fresh = s.n - best.n < TWITCH + 20 && best.n > 0; if (lv === 2 && near < 30 && near > 13 && fresh && s.n >= s.nc[me]! && m.pk !== best.id) { m.pk = best.id; if (luck(m) < 0.16) { r.b = true; r.x = (best.x - g.x) / near; r.y = (best.y - g.y) / near; return r; } }
    let t = toward(g, best.x, best.y, 5); for (const b of s.f) if (sus(b)) { const d = Math.hypot(b.x - g.x, b.y - g.y); if (d < 26) t = { x: t.x + (g.x - b.x) / d * 1.3, y: t.y + (g.y - b.y) / d * 1.3 }; } const l = Math.max(1, Math.hypot(t.x, t.y)); r.x = t.x / l; r.y = t.y / l; if (near > 60 && s.n >= s.dc[me]! && luck(m) < [0.005, 0.02, 0.025][lv]!) r.a = true; return r;
  },
  score: s => s.g.map((_, k) => ((k === s.one) === (s.ate < GOAL) ? 1 : 0)), show: (s, me) => (me === s.one ? `${s.got}마리` : `${s.ate}/${GOAL}`),
};
export default def;
