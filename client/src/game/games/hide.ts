// 메타몽 숨바꼭질 (owner's pick 1, 2026-12): Ditto hide on a real outdoor map as things and Pokemon that are really there, one player seeks.
// The seeker is ALWAYS a player (owner's call); the computer only ever hides. Pure rules: the things standing about and the computer's
// hiders are worked out from the round's seed (the same on every device), players' own places come over the wire. No UI.
import { Rng } from '../rng';
import type { PartyMsg, PartyState } from '../../ui/multi/party';

/** `obj` = pictures in public/town/chars, `mon` = the town's walking Pokemon. */
export interface HideMap { id: string; name: string; bgm: string; obj: string[]; mon: string[] }
export const HIDE_MAPS: HideMap[] = [
  { id: 'forest', name: '초록 숲길', bgm: 'forest', obj: ['decor_g_bush_round', 'smash_rock', 'fallen_log', 'crop_bigmushroom'], mon: ['oddish', 'caterpie', 'pidgey', 'sentret'] },
  { id: 'beach', name: '물빛 해변', bgm: 'beach', obj: ['smash_rock', 'decor_g_ball', 'fallen_log', 'decor_g_fence'], mon: ['krabby', 'wingull', 'psyduck', 'staryu'] },
  { id: 'flowerhill', name: '꽃밭 언덕', bgm: 'tall_grass', obj: ['decor_g_flower_yellow', 'decor_g_flower_red', 'decor_g_bush_round', 'decor_g_flowerbox'], mon: ['hoppip', 'cottonee', 'sunkern', 'budew'] },
  { id: 'snowfield', name: '은빛 설원', bgm: 'snowy_forest', obj: ['smash_rock', 'fallen_log', 'decor_g_scarecrow', 'decor_g_ball'], mon: ['snorunt', 'spheal', 'swinub', 'snover'] },
  { id: 'desert', name: '모래바람 사막', bgm: 'desert', obj: ['smash_rock', 'crop_bamboo', 'decor_g_fence', 'decor_copper_lantern'], mon: ['sandshrew', 'trapinch', 'cacnea', 'baltoy'] },
  { id: 'ruins', name: '고대 유적', bgm: 'ruins', obj: ['smash_rock', 'decor_copper_lantern', 'decor_m_shield', 'home_cask'], mon: ['golett', 'yamask', 'natu', 'bronzor'] },
];
export const hideMap = (id: string) => HIDE_MAPS.find(m => m.id === id) ?? HIDE_MAPS[0]!;
/** 'o:<picture>' or 'm:<species>'. */
export const kindsOf = (m: HideMap) => [...m.obj.map(o => `o:${o}`), ...m.mon.map(s => `m:${s}`)];

export const HIDE_S = 20, SEEK_S = 120, SHOW_S = 7, MISS_S = 8, HIDE_PLAYERS = 8, MAX_BOTS = 7, TAUNT_CD = 8, TAUNT_MAX = 5;
/** Seconds a tile takes. */
export const PACE = { seek: 0.135, hide: 0.2, thing: 0.27 };
export type Dir = 'down' | 'up' | 'left' | 'right';
export const STEP: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const DIRS = Object.keys(STEP) as Dir[];
export interface Ground { w: number; h: number; walk: string[]; warps: { x: number; y: number }[]; spawn: { x: number; y: number } }

/** Every tile one can walk to from the way in (row by row). */
export function openGround(g: Ground): Set<number> {
  const at = (x: number, y: number) => y * g.w + x, ok = (x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.walk[y]![x] === '1' && !g.warps.some(w => w.x === x && w.y === y);
  const out = new Set<number>([at(g.spawn.x, g.spawn.y)]), q = [[g.spawn.x, g.spawn.y]];
  while (q.length) { const [x, y] = q.pop()!; for (const d of DIRS) { const a = x! + STEP[d][0], b = y! + STEP[d][1]; if (ok(a, b) && !out.has(at(a, b))) { out.add(at(a, b)); q.push([a, b]); } } }
  return out;
}

export interface Leg { t: number; x: number; y: number; dir: Dir }
/** A thing on the map: `legs` = every tile it steps onto and when (seconds of the search, 0 = the seeker opens their eyes). */
export interface Thing { id: string; kind: string; bot: boolean; legs: Leg[] }
export const OBJECTS = 20, MONS = 16;
/** Everything standing about, the `bots` computer hiders among it ('b0', 'b1'...; the rest 'd<n>'). */
export function layThings(map: HideMap, g: Ground, seed: number, bots: number): Thing[] {
  const r = new Rng(seed), open = openGround(g), at = (x: number, y: number) => y * g.w + x, near = (x: number, y: number, d: number) => Math.abs(x - g.spawn.x) + Math.abs(y - g.spawn.y) < d;
  // things never stand where they would shut a way: all eight tiles round them are open
  const roomy = [...open].filter(i => { const x = i % g.w, y = Math.floor(i / g.w); if (near(x, y, 4)) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!open.has(at(x + a, y + b)) || x + a < 0 || x + a >= g.w) return false; return true; }).sort((a, b) => a - b);
  r.shuffle(roomy);
  const taken = new Set<number>(), out: Thing[] = [], put = (id: string, kind: string, bot: boolean, gap: number) => {
    const i = roomy.findIndex(c => { for (let a = -gap; a <= gap; a++) for (let b = -gap; b <= gap; b++) if (taken.has(c + b * g.w + a)) return false; return true; });
    if (i < 0) return;
    const [c] = roomy.splice(i, 1); taken.add(c!); out.push({ id, kind, bot, legs: [{ t: -999, x: c! % g.w, y: Math.floor(c! / g.w), dir: kind[0] === 'o' ? 'down' : r.pick(DIRS) }] });
  };
  const kinds = kindsOf(map);
  for (let i = 0; i < bots; i++) put(`b${i}`, r.pick(kinds), true, 1);
  for (let i = 0; i < OBJECTS; i++) put(`d${i}`, `o:${map.obj[i % map.obj.length]}`, false, 1);
  for (let i = 0; i < MONS; i++) put(`d${OBJECTS + i}`, `m:${map.mon[i % map.mon.length]}`, false, 1);
  // the walking: Pokemon stroll round their own spot; a hider dressed as a thing now and then creeps a tile (its giveaway)
  const end = SEEK_S + 5, next = out.map(o => (o.kind[0] === 'm' ? -HIDE_S + r.next() * 4 : o.bot ? 6 + r.next() * 14 : Infinity));
  for (;;) {
    let i = 0; for (let k = 1; k < next.length; k++) if (next[k]! < next[i]!) i = k;
    const t = next[i]!; if (!(t < end)) break;
    const o = out[i]!, l = o.legs[o.legs.length - 1]!, home = o.legs[0]!, d = r.chance(0.45) ? l.dir : r.pick(DIRS), x = l.x + STEP[d][0], y = l.y + STEP[d][1], c = at(x, y);
    if (open.has(c) && !taken.has(c) && !near(x, y, 2) && Math.abs(x - home.x) + Math.abs(y - home.y) <= (o.kind[0] === 'm' ? 4 : 2)) { taken.delete(at(l.x, l.y)); taken.add(c); o.legs.push({ t, x, y, dir: o.kind[0] === 'm' ? d : 'down' }); }
    next[i] = t + (o.kind[0] === 'm' ? (r.chance(0.5) ? PACE.thing : 0.8 + r.next() * 3.5) : 9 + r.next() * 14);
  }
  return out;
}
/** Where a thing is at `t` (between two tiles while it steps). */
export function thingAt(o: Thing, t: number): { x: number; y: number; dir: Dir; moving: boolean; n: number } {
  let lo = 0, hi = o.legs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (o.legs[m]!.t <= t) lo = m; else hi = m - 1; }
  const l = o.legs[lo]!, p = o.legs[lo - 1], k = p ? Math.min(1, (t - l.t) / PACE.thing) : 1;
  return { x: p ? p.x + (l.x - p.x) * k : l.x, y: p ? p.y + (l.y - p.y) * k : l.y, dir: l.dir, moving: k < 1, n: lo };
}
/** Every hider (players too) can't help quivering now and then: every 14 s, every 7 in the last half minute. 0-1 while it shows, else 0. */
export const QUIVER_S = 0.9;
export function quiver(id: string, seed: number, t: number): number {
  if (t < 0) return 0;
  let h = seed >>> 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const every = t > SEEK_S - 30 ? 7 : 14, off = (h % 1000) / 1000 * every, k = (t + every - off) % every;
  return t >= off * 0.5 && k < QUIVER_S ? 1 - k / QUIVER_S : 0;
}

// ---- alone: how a search counts ----
export const SOLO_BOTS = 6;
/** 10 a Ditto found, and all six found = half a point for every second left; 5 TP a point. */
export const soloPoints = (found: number, left: number) => found * 10 + (found >= SOLO_BOTS ? Math.floor(Math.max(0, left)) / 2 : 0);
export const HIDE_TP = 5;
export const soloPay = (found: number, left: number) => Math.round(soloPoints(found, left) * HIDE_TP);

// ---- with friends (ui/multi/hide.ts over party.ts) ----
export interface HideState extends PartyState {
  looks: Record<string, string>; /** 'any' = another one each round */ pick: string; map: string; bots: number; /** 0 = everybody seeks once */ rounds: number;
  phase: 'lobby' | 'hide' | 'seek' | 'show' | 'end'; order: string[]; round: number; seed: number;
  /** When the search starts / started, when this phase ends (host's clock). */ since: number; until: number;
  /** Hiders found this round: seconds into the search. */ found: Record<string, number>; score: Record<string, number>; /** points of this round */ got: Record<string, number>;
  taunt: Record<string, { n: number; at: number }>; match: string; away: string[];
}
export const freshHide = (me: string, name: string): HideState => ({ players: [me], names: { [me]: name }, looks: {}, pick: 'any', map: 'forest', bots: 4, rounds: 0, phase: 'lobby', order: [], round: 0, seed: 1, since: 0, until: 0, found: {}, score: {}, got: {}, taunt: {}, match: '', away: [], v: 0 });
export const seekerOf = (s: HideState): string | undefined => s.order[s.round];
/** The hiding players of this round. */
export const hidersOf = (s: HideState) => s.players.filter(p => p in s.score && p !== seekerOf(s));
export const hideRank = (s: HideState) => { const l = s.players.filter(p => p in s.score).map(p => ({ p, n: s.score[p]! })).sort((a, b) => b.n - a.n); return l.map(x => ({ ...x, place: 1 + l.filter(y => y.n > x.n).length })); };
const botIds = (s: HideState) => Array.from({ length: s.bots }, (_, i) => `b${i}`);
const live = (s: HideState) => s.phase === 'hide' || s.phase === 'seek' || s.phase === 'show';

function openRound(s: HideState, now: number, rnd: () => number) {
  s.phase = 'hide'; s.since = now + HIDE_S * 1000; s.until = s.since; s.found = {}; s.got = {}; s.taunt = {}; s.seed = 1 + Math.floor(rnd() * 2 ** 31);
  const l = HIDE_MAPS.map(m => m.id).filter(m => m !== s.map); s.map = s.pick === 'any' ? l[Math.floor(rnd() * l.length)]! : s.pick;
}
/** The search is over: seeker 2 a player and 1 a computer Ditto, +3 for all; a hider 1 for every 20 s, +3 for lasting, +1 a taunt. */
function closeRound(s: HideState, now: number) {
  const seeker = seekerOf(s)!, len = Math.max(0, Math.min(SEEK_S, (now - s.since) / 1000)), all = [...hidersOf(s), ...botIds(s)], n = all.filter(p => p in s.found);
  if (seeker in s.score) s.got[seeker] = n.reduce((a, p) => a + (/^b\d+$/.test(p) && !s.players.includes(p) ? 1 : 2), 0) + (all.length && n.length === all.length ? 3 : 0);
  for (const p of hidersOf(s)) s.got[p] = Math.floor((s.found[p] ?? len) / 20) + (p in s.found ? 0 : 3) + (s.taunt[p]?.n ?? 0);
  for (const p in s.got) s.score[p] = (s.score[p] ?? 0) + s.got[p]!;
  s.phase = 'show'; s.until = now + SHOW_S * 1000;
}
const allFound = (s: HideState) => [...hidersOf(s).filter(p => !s.away.includes(p)), ...botIds(s)].every(p => p in s.found);

export function hideStepRoom(st: HideState, host: string, from: string, d: PartyMsg, here: string[], now: number, rnd = Math.random): HideState | null {
  const s = structuredClone(st), idle = !live(s), mine = d.m === s.match && d.r === s.round;
  switch (d.t) {
    case 'hd-hello':
      if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20);
      if (d.look === 'm' || d.look === 'f') s.looks[from] = d.look;
      s.away = s.away.filter(p => p !== from);
      if (!s.players.includes(from) && s.players.length < HIDE_PLAYERS && idle) s.players.push(from);
      return s;
    case 'hd-set':
      if (from !== host || !idle) return null;
      if (d.pick === 'any' || HIDE_MAPS.some(m => m.id === d.pick)) s.pick = d.pick as string;
      if (Number.isInteger(d.bots)) s.bots = Math.max(0, Math.min(MAX_BOTS, d.bots as number));
      if (Number.isInteger(d.rounds)) s.rounds = Math.max(0, Math.min(HIDE_PLAYERS, d.rounds as number));
      return s;
    case 'hd-start': {
      if (from !== host || !idle) return null;
      s.players = s.players.filter(p => here.includes(p)); s.away = [];
      if (s.players.length < 2) return null;
      s.order = [...s.players]; for (let i = s.order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [s.order[i], s.order[j]] = [s.order[j]!, s.order[i]!]; }
      if (s.rounds) s.order = s.order.slice(0, s.rounds);
      s.round = 0; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.score = Object.fromEntries(s.players.map(p => [p, 0])); openRound(s, now, rnd);
      return s;
    }
    case 'hd-found': {
      const id = d.id as string;
      if (!mine || s.phase !== 'seek' || from !== seekerOf(s) || typeof id !== 'string' || id in s.found || !(hidersOf(s).includes(id) || botIds(s).includes(id))) return null;
      s.found[id] = Math.round((now - s.since) / 100) / 10; if (allFound(s)) closeRound(s, now);
      return s;
    }
    case 'hd-miss': if (!mine || s.phase !== 'seek' || from !== seekerOf(s)) return null; s.until -= MISS_S * 1000; if (s.until <= now) closeRound(s, now); return s;
    case 'hd-taunt': {
      const was = s.taunt[from];
      if (!mine || s.phase !== 'seek' || !hidersOf(s).includes(from) || from in s.found || (was && (was.n >= TAUNT_MAX || now - was.at < TAUNT_CD * 1000))) return null;
      s.taunt[from] = { n: (was?.n ?? 0) + 1, at: now }; return s;
    }
    case 'hd-gone': case 'hd-bye': {
      const who = d.t === 'hd-bye' ? from : from === host && typeof d.who === 'string' ? d.who : null;
      if (!who || !s.players.includes(who)) return null;
      const seeking = live(s) && s.phase !== 'show' && seekerOf(s) === who;
      if (idle || d.t === 'hd-bye') { s.players = s.players.filter(p => p !== who); if (live(s)) delete s.score[who]; } else s.away.push(who);
      if (live(s) && s.players.filter(p => !s.away.includes(p)).length < 2) { s.phase = 'end'; return s; }
      if (seeking || (s.phase === 'seek' && allFound(s))) closeRound(s, Math.max(now, s.since));
      return s;
    }
    default: return null;
  }
}
export function hideTick(st: HideState, _here: string[], now: number, rnd = Math.random): HideState | null {
  if (!live(st) || now < st.until) return null;
  const s = structuredClone(st);
  if (s.phase === 'hide') { s.phase = 'seek'; s.until = s.since + SEEK_S * 1000; if (allFound(s)) closeRound(s, now); return s; }
  if (s.phase === 'seek') { closeRound(s, now); return s; }
  // seekers who left are passed over
  do s.round++; while (s.round < s.order.length && (!s.players.includes(s.order[s.round]!) || s.away.includes(s.order[s.round]!)));
  if (s.round >= s.order.length) s.phase = 'end'; else openRound(s, now, rnd);
  return s;
}
const rec = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x);
export const validHide = (x: unknown): x is HideState => { const s = x as HideState; return !!s && Array.isArray(s.players) && Array.isArray(s.order) && Array.isArray(s.away) && [s.names, s.looks, s.found, s.score, s.got, s.taunt].every(rec) && HIDE_MAPS.some(m => m.id === s.map) && [s.round, s.seed, s.since, s.until, s.bots].every(n => typeof n === 'number' && Number.isFinite(n)) && s.bots >= 0 && s.bots <= MAX_BOTS && ['lobby', 'hide', 'seek', 'show', 'end'].includes(s.phase); };
