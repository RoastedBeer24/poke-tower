// Three ways of playing a whole game by the player's rules, for the balance run and the tests: `careful` (collects pairs and one or
// two 유대, raises the shop in time, holds the road and stands the others where they reach it, hands out the items), `casual`
// (buys what it sees, takes any pick, then presses 「자동 배치」) and `random` (the same, standing them anywhere, facing any way).
// The screen borrows two things of the careful one: 「자동 배치」 (`autoLay`) and the way a Pokemon set down on a cell faces (`faceFor`).
import { Rng } from '../../rng';
import { mapH, mapW, MONS, routeCells, SUBS } from '../front';
import { canStand, mapOf, reachOf, type Dir, type Result } from './arena';
import { bondOf } from './bonds';
import { cardOf } from './cards';
import { itemOf, ITEM_PRICE } from './items';
import { planOf, proShape } from './plans';
import { lineOf, typesOf, type Pos } from './roster';
import {
  BAG, beginFight, benchOf, buy, buyItem, equip, fieldCap, fieldOf, fightRound, likeRound, newAuto, place, planBlock, planCost, priceOf, reroll, sell, settle, stepIn, takePick, toBench, toss, upgrade, usePlan,
  type Auto, type Unit,
} from './game';
import { boardOf, duoGame, duoStep, freshDuo, syncDuo, type DuoState } from './coop';

export type How = 'careful' | 'casual' | 'random';
const GRADE = [0, 1, 1.25, 1.55, 1.9, 2.4, 3];
const power = (u: { id: string; up: boolean }) => GRADE[lineOf(u.id).grade]! * (u.up ? 1.85 : 1);
/** Those who stand on the road and hold it, in the order they are lined up from the front. */
const ROW: Pos[] = ['defender', 'guard', 'vanguard', 'specialist'];
const subOf = (id: string) => SUBS[MONS[id]!.sub]!;
const isMelee = (id: string) => subOf(id).where !== 'high';
const mends = (id: string) => subOf(id).dmg === 'heal';

/** What a team is worth to the careful bot: its Pokemon and the 유대 they wake. */
function worth(g: Auto, team: Unit[]): number {
  let v = 0; const kinds = new Map<string, Set<string>>();
  for (const m of g.duo?.mate ?? []) for (const t of [...typesOf(m.id).filter(t => g.types.includes(t)), lineOf(m.id).pos]) { let s = kinds.get(t); if (!s) kinds.set(t, (s = new Set())); s.add(m.id); }
  for (const u of team) { v += power(u) * (1 + 0.12 * u.items.length); for (const t of [...typesOf(u.id).filter(t => g.types.includes(t)), lineOf(u.id).pos]) { let s = kinds.get(t); if (!s) kinds.set(t, (s = new Set())); s.add(u.id); } }
  for (const [id, s] of kinds) { const st = stepIn(g, id, s.size); if (st) v += (bondOf(id).kind === 'type' ? 1.5 : 0.8) * st * (1 + Math.min(1, (g.stacks[id] ?? 0) / 40)); }
  const melee = team.filter(u => isMelee(u.id)).length + (g.duo ? Math.floor(g.duo.mate.filter(u => isMelee(u.id)).length / 2) : 0); if (melee < 2) v -= (2 - melee) * 2.5; if (melee > 4) v -= (melee - 4) * 0.8;
  if (!team.some(u => mends(u.id)) && team.length >= 6) v -= 0.6;
  return v;
}
/** The best field of the Pokemon owned (greedy, then swaps). */
function chooseTeam(g: Auto): Unit[] {
  const all = [...g.units], cap = fieldCap(g); let team = [...all].sort((a, b) => power(b) - power(a)).slice(0, cap);
  for (let pass = 0; pass < 12; pass++) {
    let best = worth(g, team), swap: [Unit, Unit] | null = null;
    for (const out of team) for (const inn of all) if (!team.includes(inn)) { const w = worth(g, team.map(u => (u === out ? inn : u))); if (w > best + 1e-6) { best = w; swap = [out, inn]; } }
    if (!swap) break; team = team.map(u => (u === swap![0] ? swap![1] : u));
  }
  return team;
}
/** Where everybody stands: those who hold the road in a row on it, facing the foes, where all the ways in have met; the others on the 언덕 from which they reach the most of the stretch in front of that row (those who mend: the most of the row). */
export function layOut(g: Auto, team: Unit[]) {
  for (const u of fieldOf(g)) toBench(g, u);
  const m = mapOf(g.map), w = mapW(m), h = mapH(m), key = (x: number, y: number) => y * w + x, lanes = m.routes.map(r => routeCells(r)), main = lanes[0]!;
  const shared = main.map((c, i) => ({ c, i })).filter(({ c }) => lanes.every(l => l.some(q => q[0] === c[0] && q[1] === c[1])));
  const melee = team.filter(u => isMelee(u.id)).sort((a, b) => ROW.indexOf(lineOf(a.id).pos) - ROW.indexOf(lineOf(b.id).pos) || subOf(b.id).block[2]! - subOf(a.id).block[2]! || power(b) - power(a));
  const rest = team.filter(u => !melee.includes(u)), taken = new Set<number>((g.duo?.mate ?? []).map(m => key(m.x, m.y))), spots: { u: Unit; x: number; y: number; d: Dir }[] = [];
  // the row starts where the ways in have met (one way in: 40% along it) and goes on toward what is defended; if that is too short, it grows backward
  const joinAt = lanes.length > 1 ? (shared[0]?.i ?? 2) + 1 : Math.round(main.length * 0.12), start = Math.max(2, Math.min(main.length - 3, joinAt));
  const order = [...main.map((_, i) => i).slice(start), ...main.map((_, i) => i).slice(1, start).reverse()];
  for (const u of melee) {
    const at = order.find(i => !taken.has(key(main[i]![0], main[i]![1])) && canStand(g.map, u.id, main[i]![0], main[i]![1])); if (at === undefined) continue;
    const [x, y] = main[at]!, [px, py] = main[Math.max(0, at - 1)]!, d: Dir = px > x ? 0 : py > y ? 1 : px < x ? 2 : 3; spots.push({ u, x, y, d }); taken.add(key(x, y));
  }
  const zone = new Map<number, number>(), front = Math.min(...spots.map(s => main.findIndex(c => c[0] === s.x && c[1] === s.y)).filter(i => i >= 0), start); // what a road cell is worth to somebody who shoots
  for (const l of lanes) l.forEach(([x, y], i) => { const k = key(x, y), j = l === main ? i : main.findIndex(c => c[0] === x && c[1] === y), near = j < 0 ? -4 : j - front; zone.set(k, Math.max(zone.get(k) ?? 0, near >= -1 && near <= melee.length ? 3 : near >= -4 && near < -1 ? 2 : near > melee.length ? 0.8 : 1)); });
  for (const u of rest.sort((a, b) => Number(mends(a.id)) - Number(mends(b.id)) || power(b) - power(a))) {
    let best = -1, at: [number, number, Dir] | null = null;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (taken.has(key(x, y)) || !canStand(g.map, u.id, x, y)) continue;
      for (const d of [0, 1, 2, 3] as Dir[]) {
        const cells = reachOf(g.map, u.id, u.up, x, y, d); let s = 0;
        if (mends(u.id) || subOf(u.id).dmg === 'none') { for (const a of spots) if (cells.some(c => c[0] === a.x && c[1] === a.y)) s += isMelee(a.u.id) ? 3 : 1; }
        else for (const [cx, cy] of cells) s += zone.get(key(cx, cy)) ?? 0;
        if (s > best) { best = s; at = [x, y, d]; }
      }
    }
    if (at) { spots.push({ u, x: at[0], y: at[1], d: at[2] }); taken.add(key(at[0], at[1])); }
  }
  for (const s of spots) place(g, s.u, s.x, s.y, s.d);
}
/** The way a Pokemon set down here had best face: at the most road it can reach, for those on the road the stretch the foes come along first; those who mend, at the most allies. */
export function faceFor(g: Auto, id: string, up: boolean, x: number, y: number): Dir {
  const m = mapOf(g.map), w = mapW(m), road = new Map<number, number>(); for (const r of m.routes) routeCells(r).forEach(([cx, cy], i) => road.set(cy * w + cx, Math.max(road.get(cy * w + cx) ?? 0, i)));
  const here = road.get(y * w + x), support = mends(id) || subOf(id).dmg === 'none'; let best: Dir = 2, top = -1;
  for (const d of [2, 3, 0, 1] as Dir[]) {
    const cells = reachOf(g.map, id, up, x, y, d); let s = 0;
    for (const [cx, cy] of cells) { const i = road.get(cy * w + cx); if (support) { if (fieldOf(g).some(a => a.x === cx && a.y === cy) || g.duo?.mate.some(a => a.x === cx && a.y === cy)) s += 3; if (i !== undefined) s += 0.05; } else if (i !== undefined) s += 1 + (here !== undefined && i < here ? 0.5 : 0); }
    if (s > top) { top = s; best = d; }
  }
  return best;
}
/** 「자동 배치」: whoever is on the field stays in the team, the strongest of the bench fill it, and all are stood as the careful bot would. */
export function autoLay(g: Auto) { const team = [...fieldOf(g)]; for (const u of benchOf(g).sort((a, b) => power(b) - power(a))) if (team.length < fieldCap(g)) team.push(u); layOut(g, team); }
function mainTypes(g: Auto): string[] {
  const sum: Record<string, number> = {}; for (const u of g.units) for (const t of typesOf(u.id)) if (g.types.includes(t)) sum[t] = (sum[t] ?? 0) + power(u) + (g.stacks[t] ?? 0) * 0.05;
  for (const m of g.duo?.mate ?? []) for (const t of typesOf(m.id)) if (g.types.includes(t)) sum[t] = (sum[t] ?? 0) + power(m) * 0.7;
  const own = planOf(g.plan)?.type; if (own) sum[own] = (sum[own] ?? 0) + 3;
  return Object.keys(sum).sort((a, b) => sum[b]! - sum[a]!).slice(0, 2);
}
/** How much the careful bot wants a Pokemon in the shop. */
function want(g: Auto, id: string): number {
  const l = lineOf(id), same = g.units.filter(u => u.id === id && !u.up).length, mine = mainTypes(g), ts = typesOf(id);
  let w = l.grade * 0.6; if (same) w += 3 + same; if (ts.some(t => mine.includes(t))) w += 2.2; if (g.units.length < fieldCap(g)) w += 2.5;
  if (isMelee(id) && g.units.filter(u => isMelee(u.id)).length < 3) w += 1.5; if (mends(id) && !g.units.some(u => mends(u.id))) w += 1.2;
  const weakest = Math.min(...fieldOf(g).map(power), 9); if (GRADE[l.grade]! > weakest * 1.2) w += 1.5;
  return w;
}
const spare = (g: Auto) => benchOf(g).filter(u => !u.items.length).sort((a, b) => keepWorth(g, a) - keepWorth(g, b))[0];
const keepWorth = (g: Auto, u: Unit) => power(u) + (g.units.filter(o => o.id === u.id && !o.up).length >= 2 && !u.up ? 3 : 0) + (typesOf(u.id).some(t => mainTypes(g).includes(t)) ? 1 : 0);
function shopOnce(g: Auto): boolean {
  let bought = false;
  for (;;) {
    const c = g.shop.map((id, i) => ({ id, i })).filter(s => s.id && priceOf(g, s.id) <= g.funds).map(s => ({ ...s, w: want(g, s.id!) })).sort((a, b) => b.w - a.w)[0];
    if (!c || c.w < 3.4) break;
    let r = buy(g, c.i);
    if (r === 'full') { const s = spare(g); if (!s || keepWorth(g, s) >= c.w) break; sell(g, s); r = buy(g, c.i); }
    if (typeof r === 'string') break; bought = true; picks(g, 'careful');
  }
  return bought;
}
function picks(g: Auto, how: How, rng?: Rng) {
  for (let n = 0; g.picks.length && n < 12; n++) {
    const p = g.picks[0]!; let i = 0;
    if (how !== 'careful' && rng) i = rng.int(0, p.opts.length - 1);
    else if (p.kind === 'card') { const mine = mainTypes(g), score = (id: string) => { const c = cardOf(id); if (c.up) return (c.up.some(t => mine.includes(t)) ? 6 : 1) - (c.down?.some(t => mine.includes(t)) ? 8 : 0); return ({ friend: 5, tool: 4.5, coins: 4, study: 4.2, rolls: 3, rest: g.hp < g.hpMax * 0.6 ? 7 : 2, sale: g.upCost >= 3 ? 4.4 : 1, storm: 2.5, fog: 2.5, horde: g.hp > g.hpMax * 0.8 ? 2.8 : 0 } as Record<string, number>)[id] ?? 1; }; i = p.opts.map((o, k) => [score(o), k] as const).sort((a, b) => b[0] - a[0])[0]![1]; }
    else if (p.kind !== 'plan') i = p.opts.map((o, k) => [want(g, o), k] as const).sort((a, b) => b[0] - a[0])[0]![1];
    const r = takePick(g, i);
    if (r === 'full') { const s = how !== 'careful' ? benchOf(g)[0] : spare(g); if (!s) break; sell(g, s); }
    else if (typeof r === 'string') break;
  }
}
function hand(g: Auto, how: How, rng: Rng) {
  for (let n = 0; n < 12 && g.bag.length; n++) {
    const i = 0, h = g.bag[i]!, def = itemOf(h.id), field = fieldOf(g);
    if (h.id === 'nugget' || h.id === 'amuletcoin') { toss(g, null, i); continue; }
    if (def.use === 'promote') { const u = [...field].filter(u => !u.up).sort((a, b) => power(b) - power(a))[0]; if (u) equip(g, i, u); else break; continue; }
    const free = field.filter(u => u.items.length < 2 && !(h.id === 'choiceband' && !['guard', 'sniper', 'specialist'].includes(lineOf(u.id).pos)) && !(h.id === 'lifeorb' && isMelee(u.id)) && !(h.id === 'eviolite' && u.up));
    const u = how !== 'careful' ? free[rng.int(0, Math.max(0, free.length - 1))] : free.sort((a, b) => power(b) - power(a) + (isMelee(b.id) && ['assaultvest', 'leftovers', 'rockyhelmet', 'focussash', 'maxrevive'].includes(h.id) ? 2 : 0) - (isMelee(a.id) && ['assaultvest', 'leftovers', 'rockyhelmet', 'focussash', 'maxrevive'].includes(h.id) ? 2 : 0))[0];
    if (!u) { if (g.bag.length >= BAG) toss(g, null, i); else break; continue; }
    equip(g, i, u);
    if (h.id === 'blankplate') toss(g, u, u.items.findIndex(x => x.id === 'blankplate'));
  }
}
/** One 준비 phase played out. */
export function botPrep(g: Auto, how: How, rng: Rng) {
  picks(g, how, rng);
  if (how !== 'careful') {
    for (let n = 0; n < 20 && g.funds > 0; n++) {
      if (rng.chance(0.12) && g.tier < 6 && g.funds >= g.upCost) { upgrade(g); continue; }
      const can = g.shop.map((id, i) => ({ id, i })).filter(s => s.id && priceOf(g, s.id) <= g.funds);
      if (can.length && rng.chance(0.75)) { const c = rng.pick(can); if (buy(g, c.i) === 'full') { const s = benchOf(g)[0]; if (s) sell(g, s); } picks(g, how, rng); continue; }
      if (g.shopItem && rng.chance(0.4) && buyItem(g) !== 'funds') continue;
      if (reroll(g) !== true) break;
    }
    if (how === 'random') { // anywhere, facing any way: what the game is worth with no thought at all
      const team = rng.shuffle([...g.units]).slice(0, fieldCap(g)); for (const u of fieldOf(g)) if (!team.includes(u)) toBench(g, u);
      const m = mapOf(g.map), cells: [number, number][] = []; for (let y = 0; y < mapH(m); y++) for (let x = 0; x < mapW(m); x++) cells.push([x, y]);
      for (const u of fieldOf(g)) toBench(g, u);
      for (const u of team) { const c = rng.shuffle(cells.filter(c => canStand(g.map, u.id, c[0], c[1]) && !fieldOf(g).some(o => o.x === c[0] && o.y === c[1])))[0]; if (c) place(g, u, c[0], c[1], rng.int(0, 3) as Dir); }
    } else { for (const u of fieldOf(g)) toBench(g, u); autoLay(g); } // casual: buys whatever, then presses 「자동 배치」
    hand(g, how, rng); return;
  }
  // careful: the plan's own rule, then the shop until the funds are gone
  const plan = planOf(g.plan);
  if (plan.kind !== 'on' && !planBlock(g)) {
    if (g.plan === 'fast' && likeRound(g) >= 4) { const u = [...g.units].filter(u => !u.up).sort((a, b) => power(b) - power(a))[0]; if (u) usePlan(g, u); }
    else if (g.plan === 'twin' && likeRound(g) >= 5) { const u = [...g.units].sort((a, b) => power(b) - power(a))[0]; if (u) usePlan(g, u); }
    else if (g.plan === 'sweep' && planCost(g) <= g.shop.filter(Boolean).reduce((a, id) => a + priceOf(g, id!), 0) - 3 && planCost(g) <= g.funds) usePlan(g);
  }
  for (let n = 0; n < 40; n++) {
    picks(g, how);
    if (proShape(g.plan) === 'b' && !planBlock(g) && planCost(g) <= 3 && g.funds >= planCost(g) + 2) { usePlan(g); continue; }
    if (g.tier < 6 && g.funds >= g.upCost && ((g.upCost <= 1 && (g.units.length >= 2 || g.funds - g.upCost >= 6)) || (g.upCost <= g.funds * 0.5 && g.units.length >= Math.min(8, 3 + likeRound(g))))) { upgrade(g); continue; }
    if (shopOnce(g)) continue;
    if (g.shopItem && g.bag.length < BAG && ITEM_PRICE[itemOf(g.shopItem).tier]! <= g.funds && (g.units.length >= 5 || g.funds >= 6)) { buyItem(g); continue; }
    if (g.free > 0 || g.funds >= 1) { if (reroll(g) !== true) break; continue; }
    break;
  }
  picks(g, how);
  const team = chooseTeam(g); layOut(g, team); hand(g, how, rng);
  while (benchOf(g).length > 8) { const s = spare(g); if (!s) break; sell(g, s); }
}
export interface Played { g: Auto; rounds: number }
/** A whole game. `plan` = the 작전 to take (else one at random from those offered). */
export function playAuto(level: number, seed: number, how: How, plan?: string, each?: (g: Auto, r: Result, lost: number) => void, quick?: boolean): Auto {
  const g = newAuto(level, seed, quick), rng = new Rng((seed ^ 0x5bd1e995) >>> 0), opts = g.picks[0]!.opts;
  takePick(g, Math.max(0, plan && opts.includes(plan) ? opts.indexOf(plan) : rng.int(0, opts.length - 1)));
  for (let n = 0; n < 20 && !g.over; n++) {
    botPrep(g, how, rng);
    if (beginFight(g) !== true) { // nothing to field (or a choice it could not take): stand anybody anywhere, else give the round away
      picks(g, 'casual', rng); if (!fieldOf(g).length && g.units.length) layOut(g, [g.units[0]!]);
      if (beginFight(g) !== true) { g.picks = []; g.busy = true; }
    }
    const r = fightRound(g), note = settle(g, r); each?.(g, r, note.lost);
  }
  return g;
}
/** A whole 협동 game by the room's own rules, two bots at the table. `leave` = the second one goes at the start of that round. */
export function playDuo(level: number, seed: number, hows: [How, How], quick?: boolean, each?: (s: DuoState) => void, leave = 0): { s: DuoState; gs: Auto[] } {
  let s = freshDuo('a', 'A'), n = 1; const say = (from: string, d: Record<string, unknown> & { t: string }) => { const x = duoStep(s, 'a', from, d, ['a', 'b'], 0, () => 0.5); if (x) s = x; return !!x; };
  say('a', { t: 'ad-hello', name: 'A', top: level }); say('b', { t: 'ad-hello', name: 'B', top: level }); say('a', { t: 'ad-set', level, quick: !!quick }); say('a', { t: 'ad-start' }); s.seed = seed;
  const ids = ['a', 'b'], gs = ids.map(p => duoGame(s, p)), rngs = gs.map((_, i) => new Rng((seed ^ (0x5bd1e995 + i * 77)) >>> 0));
  gs.forEach((g, i) => say(ids[i]!, { t: 'ad-plan', m: s.match, id: rngs[i]!.pick(g.picks[0]!.opts) }));
  for (let k = 0; k < 20 && s.phase === 'prep'; k++) {
    if (leave && s.team!.round === leave) say('b', { t: 'ad-bye' });
    ids.forEach((p, i) => { if (s.gone.includes(p)) return; const g = gs[i]!; syncDuo(g, s, p, n); botPrep(g, hows[i]!, rngs[i]!); if (!say(p, { t: 'ad-board', m: s.match, board: boardOf(g, ++n) })) throw new Error(`board refused: ${JSON.stringify(boardOf(g, n))}`); });
    for (const p of ids) if (!s.gone.includes(p)) say(p, { t: 'ad-ready', m: s.match, on: true }); // the last one starts the fight
    each?.(s); for (const p of ids) say(p, { t: 'ad-seen', m: s.match, r: s.team!.round });
  }
  ids.forEach((p, i) => syncDuo(gs[i]!, s, p, n)); return { s, gs };
}
