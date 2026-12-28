// 타워 디펜스: players made of rules, for the tests and the balance runs (they use only what a player can). `battleBot` plays one 작전: who holds goes on the road where the routes meet, who shoots
// goes where it reaches the most road, who mends goes where it reaches those who hold. `playRun` plays a whole run. `careful` = a player who knows the game; without it, one who places by eye and forgets 기술.
import { MONS, SUBS, cellAt, mapH, mapW, newBattle, place, placeProblem, priceOf, reachCells, ready, result, retreat, routeCells, step, useSkill, type Battle, type Pos, type Result } from '../front';
import { EVENT } from './data';
import { RELICS } from './relics';
import { battleCfg, buy, buyBalls, canChoose, capOf, choose, drawOffer, endBattle, enter, goOn, leak, limitOf, moveMember, nextNodes, nodeOf, offerCost, promoCost, promote, recruit, rest, squadOf, take, takeGift, type Run } from './run';

const rng = (seed: number) => () => { let t = (seed = (seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
interface Road { at: Map<number, { p: number; n: number }>; }
const roads = new WeakMap<object, Road>();
function roadOf(b: Battle): Road {
  let r = roads.get(b.map); if (r) return r; const at = new Map<number, { p: number; n: number }>();
  for (const rt of b.routes) { const cs = routeCells(rt); cs.forEach(([x, y], i) => { const k = y * b.w + x, q = at.get(k), p = i / (cs.length - 1); if (q) { q.n++; q.p = Math.max(q.p, p); } else at.set(k, { p, n: 1 }); }); }
  r = { at }; roads.set(b.map, r); return r;
}
/** The best cell and facing for a member, and how good it is. */
export function bestSpot(b: Battle, i: number, R?: () => number): { x: number; y: number; dir: number; s: number } | null {
  const c = b.bench[i]!, sub = c.sub, road = roadOf(b).at, routes = b.routes.length, holds = sub.block[c.m.e]! > 0, mends = sub.dmg === 'heal' || sub.dmg === 'none'; let best: { x: number; y: number; dir: number; s: number } | null = null;
  const held = b.units.filter(u => !u.high && u.block > 0);
  for (let y = 0; y < mapH(b.map); y++) for (let x = 0; x < mapW(b.map); x++) {
    if (placeProblem(b, i, x, y, true)) continue; const high = cellAt(b.map, x, y).put === 'high', on = road.get(y * b.w + x); if (!high && holds && !on) continue;
    for (let dir = 0; dir < 4; dir++) {
      const cells = reachCells(b.map, sub, c.m.e, x, y, dir); let s = 0;
      for (const [cx, cy] of cells) { const q = road.get(cy * b.w + cx); if (mends) { if (b.units.some(u => u.x === cx && u.y === cy)) s += 3; else if (q && q.n >= routes) s += 0.5; } else if (q) s += 0.6 + 0.4 * q.n + (held.some(u => Math.abs(u.x - cx) + Math.abs(u.y - cy) <= 1) ? 1.2 : 0); }
      if (!high && holds && on) { s += on.n >= routes ? 4 : 1; s += 3 - Math.abs(on.p - (sub.pos === 'vanguard' ? 0.5 : 0.68)) * 6; if (held.some(u => Math.abs(u.x - x) + Math.abs(u.y - y) === 1)) s += 0.8; }
      if (!high && !holds && on) s -= 1.5; // one who cannot hold stands in the way of nobody
      if (R) s += R() * 3; if (!best || s > best.s) best = { x, y, dir, s };
    }
  }
  return best;
}
const ORDER: Record<Pos, number> = { vanguard: 0, defender: 1, guard: 2, sniper: 3, caster: 4, medic: 5, supporter: 6, specialist: 7 };
/** One step of a player: call before every `step`. */
export function battleBot(b: Battle, careful = true, R?: () => number) {
  const tick = Math.round(b.t * 30); if (tick % (careful ? 12 : 40) === 0 && b.units.length < b.limit) {
    // a careful player opens with who brings 배치 코스트 and who holds, then makes sure something reaches the air before the rest
    const air = b.units.some(u => u.sub.air), hold = b.units.filter(u => !u.high && u.block > 0).length, want = (i: number) => { const sb = b.bench[i]!.sub; return !careful ? 0 : sb.pos === 'vanguard' && hold < 1 ? -3 : sb.air && !air && hold >= 1 ? -2 : ORDER[sb.pos]; };
    const list = b.bench.map((_, i) => i).filter(i => b.bench[i]!.state === 'ready').sort((p, q) => want(p) - want(q) || priceOf(b, p) - priceOf(b, q));
    const medicFirst = careful && b.units.length >= 3 && !b.units.some(u => u.sub.pos === 'medic'), first = medicFirst ? list.find(i => b.bench[i]!.sub.pos === 'medic') : undefined;
    for (const i of first !== undefined ? [first, ...list] : list) { if (b.cost < priceOf(b, i)) { if (careful && (!b.foes.length || priceOf(b, i) - b.cost <= 3)) break; continue; } /* a careful player waits for who should come first, but not while foes walk in and somebody else could stand there now */ const s = bestSpot(b, i, careful ? undefined : R); if (s && place(b, i, s.x, s.y, s.dir)) break; }
  }
  if (careful) { for (const u of b.units) { for (const slot of [3, 4] as const) if (ready(u, slot) && b.foes.some(f => Math.abs(f.x - u.x) + Math.abs(f.y - u.y) <= 4)) useSkill(b, u.id, slot); if (u.hp < u.max * 0.12 && u.block > 0 && b.t - u.born > 12 && (!b.units.some(q => q.sub.pos === 'medic') || u.hp < u.max * 0.06)) retreat(b, u.id); } }
  else if (tick % 240 === 0) for (const u of b.units) if (ready(u, 4) && b.foes.length && (R ?? Math.random)() < 0.5) useSkill(b, u.id, 4); /* it forgets them: now and then, at whoever is about */
}
/** Plays the battle of the node the run stands on, to its end. */
export function playBattle(r: Run, careful = true, R?: () => number, maxT = 400, leaks?: string[]): Result | null {
  const cfg = battleCfg(r); if (!cfg) return null; const b = newBattle(cfg); let lives = b.lives;
  while (!b.over && b.t < maxT) { battleBot(b, careful, R); const ev = step(b); if (leaks) for (const e of ev) { if (e.k === 'leak' && e.n) leaks.push(`${e.sp}@${Math.round(b.t)}s/${b.units.length}u/${Math.floor(b.cost)}c`); else if (e.k === 'retreat' && e.down) leaks.push(`!${e.form}@${Math.round(b.t)}s`); } if (b.lives < lives) { lives = b.lives; leak(r, lives); } }
  const res = result(b); if (!b.over) res.win = false; return res;
}
const WANT: Pos[] = ['vanguard', 'defender', 'sniper', 'medic', 'guard', 'caster', 'supporter', 'specialist'];
const posOf = (id: string) => SUBS[MONS[id]!.sub]!.pos;
function settle(r: Run, careful: boolean, R: () => number) { // the 영입권 on the table, then 승급 with what balls are left
  let guard = 40; drawOffer(r);
  while (r.offer && guard-- > 0) { const have = new Set(r.team.map(m => posOf(m.mon))), full = r.team.length >= (careful ? Math.min(capOf(r) + 1, limitOf(r) + 2) : capOf(r) + 1); /* a careful player keeps the balls for 승급 once the field can be filled */ let best = -1, top = -1;
    r.offer.cands.forEach((id, k) => { const cost = offerCost(r, k); if (cost > r.balls) return; const p = posOf(id), air = r.team.filter(m => SUBS[MONS[m.mon]!.sub]!.air).length, s = (have.has(p) ? 1 : 6 - WANT.indexOf(p) * 0.4) + (careful && SUBS[MONS[id]!.sub]!.air && air < 3 ? 4 - air : 0) + MONS[id]!.rare * (careful ? 1.2 : 0.4) - cost * (careful ? 0.6 : 0.35) + R() * (careful ? 0.5 : 4); if (s > top) { top = s; best = k; } });
    count(r, () => recruit(r, full ? -1 : best)); }
  if (careful) { const worth = (m: Run['team'][number]) => m.e * 10 + MONS[m.mon]!.rare; for (let n = 0; n < r.team.length; n++) for (let i = r.team.length - 1; i > 0; i--) if (worth(r.team[i]!) > worth(r.team[i - 1]!) + 9) moveMember(r, i, -1); } // the ones brought up go first
  guard = 40; const keep = r.team.length < capOf(r) ? 2 : 0;
  while (guard-- > 0) { const sq = squadOf(r); let best = -1, top = 1e9; r.team.forEach((m, i) => { if (!sq.includes(m) || (careful && sq.indexOf(m) > limitOf(r))) return; const c = promoCost(r, i); if (c < 0 || c > r.balls - keep) return; const pos = posOf(m.mon), s = careful ? c * 0.3 - m.e * 2.5 - (pos === 'sniper' || pos === 'caster' ? 3 : pos === 'guard' || pos === 'defender' ? 2 : pos === 'vanguard' ? 1 : 0) + R() : c + R() * 3; if (s < top) { top = s; best = i; } }); if (best < 0 || !count(r, () => promote(r, best))) break; }
}
/** 몬스터볼 that came in and went out while a bot played (for the balance run). */
const BALLS = { in: 0, out: 0 };
function count<T>(r: Run, f: () => T): T { const b0 = r.balls, out = f(), d = r.balls - b0; if (d > 0) BALLS.in += d; else BALLS.out -= d; return out; }
export interface Played { balls: { in: number; out: number; left: number; held: number[] }; win: boolean; end: string; floor: number; lives: number; lv: number; battles: { kind: string; floor: number; t: number; win: boolean; lost: number; leaks: string[]; map: string; team: string }[]; relics: number; team: number; tp: number; nodes: number }
/** Plays a run from where it stands to its end. */
export function playRun(r: Run, careful = true, seed = 1): Played {
  const R = rng(seed), battles: Played['battles'] = [], held: number[] = []; let guard = 200, nodes = 0; BALLS.in = 0; BALLS.out = 0;
  while (r.stage.k !== 'over' && guard-- > 0) {
    settle(r, careful, R); const s = r.stage;
    if (s.k === 'map') { const next = nextNodes(r); if (!next.length) break; const low = r.lives <= Math.max(2, r.maxLives - 3);
      const strong = r.team.filter(m => m.e >= 1).length >= 3 && r.lives >= 4; /* a 긴급 작전 only with a team brought up */ const score = (id: number) => { const k = nodeOf(r, id)!.kind; return (k === 'battle' ? 5 : k === 'elite' ? (low || !careful ? 2 : strong ? 5.5 : 3) : k === 'event' ? 4 : k === 'shop' ? (r.coins >= 7 ? 4.5 : 2.5) : k === 'rest' ? (low ? 7 : 3) : k === 'gift' ? 6 : k === 'boss' ? 9 : 1) + R(); };
      enter(r, next.reduce((a, c) => (score(c) > score(a) ? c : a))); nodes++; }
    else if (s.k === 'battle') { const n = nodeOf(r)!, l0 = r.lives, leaks: string[] = [], team = squadOf(r).map(m => `${m.mon}${m.e}`).join(','), res = playBattle(r, careful, R, 400, leaks)!; battles.push({ kind: n.kind, floor: r.floor, t: res.t, win: res.win, lost: l0 - Math.max(0, res.lives), leaks, map: n.map!, team }); held.push(r.balls); count(r, () => endBattle(r, res)); }
    else if (s.k === 'reward') { s.picks.forEach((p, pi) => { if (!p.length) return; const val = (k: number) => { const o = p[k]!; return (o.k === 'relic' ? 4 + RELICS[o.id]!.tier * (RELICS[o.id]!.tier === 4 ? 0.2 : 1) : o.k === 'ticket' ? (r.team.length < capOf(r) ? 6 : 1) + (o.t.high ? 1 : 0) : o.k === 'balls' ? 3.5 : o.k === 'life' ? (r.lives < r.maxLives - 1 ? 7 : 2) : 2) + R(); }; let best = 0; p.forEach((_, k) => { if (val(k) > val(best)) best = k; }); if (r.stage.k === 'reward') count(r, () => take(r, pi, best)); }); }
    else if (s.k === 'event') { const e = EVENT[nodeOf(r)!.ev!]!; if (!s.said) { const ok = e.choices.map((c, k) => [c, k] as const).filter(([c]) => canChoose(r, c)); const val = ([c]: readonly [typeof e.choices[number], number]) => { const g = c.get ?? {}; return (g.relic !== undefined || g.id ? 4 : 0) + (g.ticket ? 3 : 0) + (g.promote ? 4 : 0) + (g.exp ?? 0) / 12 + (g.lives ?? 0) * (r.lives < r.maxLives ? 2.5 : 0.3) + (g.maxLives ?? 0) * 3 + (g.balls ?? 0) * 0.8 + (g.coins ?? 0) * 0.45 + (c.roll ? 0.8 : 0) - (g.lose ? 2 : 0) + R(); };
        const pick = ok.length ? ok.reduce((a, c) => (val(c) > val(a) ? c : a)) : null; if (!pick || !count(r, () => choose(r, pick[1]))) goOn(r); } else goOn(r); }
    else if (s.k === 'shop') { const l = s.wares.map((w, k) => [w, k] as const).filter(([w]) => w.o.k === 'relic' || (w.o.k === 'ticket' && r.team.length < capOf(r))).sort((a, c) => c[0].price - a[0].price); for (const [, k] of l) buy(r, k); const n = Math.min(s.balls, Math.floor(r.coins / 2 / 2)); if (n > 0) count(r, () => buyBalls(r, n)); settle(r, careful, R); goOn(r); }
    else if (s.k === 'rest') { if (r.lives <= r.maxLives - 2 && rest(r, 'heal')) continue; const i = r.team.findIndex(m => m.e < 2 && squadOf(r).includes(m)); if (i < 0 || !rest(r, 'train', i)) count(r, () => rest(r, 'balls')); }
    else if (s.k === 'gift') count(r, () => takeGift(r, 0));
    else goOn(r);
  }
  const st = r.stage; return { balls: { in: BALLS.in, out: BALLS.out, left: r.balls, held }, win: st.k === 'over' && st.win, end: st.k === 'over' ? st.end : '?', floor: r.floor, lives: r.lives, lv: r.lv, battles, relics: r.relics.length, team: r.team.length, tp: r.stats.tp, nodes };
}
