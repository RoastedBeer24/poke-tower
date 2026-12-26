// 포켓몬 오토배틀 (게임기, owner's pick 14): eight trainers, each with a small team. Between fights you buy Pokemon in a shop, three of
// the same evolve into the next stage, types on the field together give bonuses (SYNERGY), and the fights run by themselves.
// Everything is deterministic for a seed: the computer trainers shop with the same rules (`botShop`), fights are stepped by
// `stepFight`. No UI here.
import type { Meta } from '../types';
import { bst, Dex, species } from '../dex';
import { Rng } from '../rng';

export const COLS = 8, ROWS = 6, HALF = 3, BENCH = 8, SHOP = 5, MAX_LEVEL = 8, START_HP = 100, STEP = 20; // STEP = fight steps a second
export type Kind = 'hit' | 'area' | 'line' | 'stun' | 'heal' | 'shield' | 'rage';
/** One evolution line: three stages, price, reach (1 = beside), its move when the gauge is full and what the move does. */
export interface Line { id: string; st: [string, string, string]; cost: 1 | 2 | 3 | 4 | 5; range: number; move: string; kind: Kind }
const L = (cost: Line['cost'], a: string, b: string, c: string, range: number, move: string, kind: Kind): Line => ({ id: a, st: [a, b, c], cost, range, move, kind });
export const LINES: Line[] = [
  L(1, 'caterpie', 'metapod', 'butterfree', 3, 'sleeppowder', 'stun'), L(1, 'weedle', 'kakuna', 'beedrill', 1, 'twineedle', 'hit'), L(1, 'pidgey', 'pidgeotto', 'pidgeot', 3, 'gust', 'line'), L(1, 'geodude', 'graveler', 'golem', 1, 'rockthrow', 'area'),
  L(1, 'poliwag', 'poliwhirl', 'poliwrath', 1, 'waterfall', 'hit'), L(1, 'hoppip', 'skiploom', 'jumpluff', 2, 'synthesis', 'heal'), L(1, 'whismur', 'loudred', 'exploud', 2, 'hypervoice', 'area'), L(1, 'seedot', 'nuzleaf', 'shiftry', 2, 'leafblade', 'hit'),
  L(1, 'spheal', 'sealeo', 'walrein', 1, 'iceball', 'area'), L(1, 'venipede', 'whirlipede', 'scolipede', 1, 'poisontail', 'hit'), L(1, 'fletchling', 'fletchinder', 'talonflame', 1, 'flamecharge', 'rage'), L(1, 'nidoranm', 'nidorino', 'nidoking', 1, 'earthpower', 'hit'),
  L(2, 'machop', 'machoke', 'machamp', 1, 'dynamicpunch', 'stun'), L(2, 'magnemite', 'magneton', 'magnezone', 3, 'flashcannon', 'line'), L(2, 'mareep', 'flaaffy', 'ampharos', 3, 'discharge', 'area'), L(2, 'oddish', 'gloom', 'vileplume', 2, 'gigadrain', 'heal'),
  L(2, 'swinub', 'piloswine', 'mamoswine', 1, 'iciclecrash', 'stun'), L(2, 'shinx', 'luxio', 'luxray', 1, 'crunch', 'hit'), L(2, 'sandile', 'krokorok', 'krookodile', 1, 'earthquake', 'area'), L(2, 'aron', 'lairon', 'aggron', 1, 'irondefense', 'shield'),
  L(2, 'trapinch', 'vibrava', 'flygon', 2, 'dragonbreath', 'line'), L(2, 'tinkatink', 'tinkatuff', 'tinkaton', 1, 'gigatonhammer', 'hit'), L(2, 'rolycoly', 'carkol', 'coalossal', 1, 'tarshot', 'shield'),
  L(2, 'budew', 'roselia', 'roserade', 3, 'sludgebomb', 'area'),
  L(3, 'rowlet', 'dartrix', 'decidueye', 4, 'spiritshackle', 'hit'), L(3, 'bulbasaur', 'ivysaur', 'venusaur', 2, 'petalblizzard', 'area'), L(3, 'charmander', 'charmeleon', 'charizard', 2, 'flamethrower', 'line'), L(3, 'squirtle', 'wartortle', 'blastoise', 2, 'withdraw', 'shield'), L(3, 'abra', 'kadabra', 'alakazam', 4, 'psychic', 'hit'),
  L(3, 'gastly', 'haunter', 'gengar', 3, 'shadowball', 'area'), L(3, 'litwick', 'lampent', 'chandelure', 3, 'hex', 'hit'), L(3, 'hatenna', 'hattrem', 'hatterene', 3, 'healpulse', 'heal'), L(3, 'timburr', 'gurdurr', 'conkeldurr', 1, 'hammerarm', 'hit'), L(3, 'rhyhorn', 'rhydon', 'rhyperior', 1, 'rockwrecker', 'stun'), L(3, 'impidimp', 'morgrem', 'grimmsnarl', 1, 'spiritbreak', 'hit'), L(3, 'togepi', 'togetic', 'togekiss', 3, 'airslash', 'stun'),
  L(4, 'froakie', 'frogadier', 'greninja', 2, 'watershuriken', 'hit'), L(4, 'honedge', 'doublade', 'aegislash', 1, 'kingsshield', 'shield'), L(4, 'larvitar', 'pupitar', 'tyranitar', 1, 'stoneedge', 'area'), L(4, 'ralts', 'kirlia', 'gardevoir', 3, 'moonblast', 'area'), L(4, 'gible', 'gabite', 'garchomp', 1, 'dragonclaw', 'rage'), L(4, 'goomy', 'sliggoo', 'goodra', 2, 'bodyslam', 'shield'), L(4, 'frigibax', 'arctibax', 'baxcalibur', 1, 'glaiverush', 'hit'),
  L(4, 'litten', 'torracat', 'incineroar', 1, 'darkestlariat', 'rage'), L(4, 'piplup', 'prinplup', 'empoleon', 2, 'hydropump', 'line'),
  L(5, 'dratini', 'dragonair', 'dragonite', 2, 'hurricane', 'area'), L(5, 'beldum', 'metang', 'metagross', 1, 'meteormash', 'rage'), L(5, 'deino', 'zweilous', 'hydreigon', 3, 'darkpulse', 'line'), L(5, 'dreepy', 'drakloak', 'dragapult', 4, 'dragondarts', 'hit'), L(5, 'bagon', 'shelgon', 'salamence', 1, 'dragondance', 'rage'),
];
export const lineOf = (id: string) => LINES.find(l => l.id === id)!;
/** A line's types = its last stage's, from the start (so a team doesn't change its bonuses by evolving). */
export const typesOf = (id: string) => species(lineOf(id).st[2]).types as string[];

// ---------------- bonuses ----------------
export interface Syn { at: number[]; ko: string[]; who: string }
/** Different lines of a type on the field: 2 / 4 / 6 of them open a stronger step. */
export const SYNERGY: Record<string, Syn> = {
  Normal: { at: [1, 2], who: '모두', ko: ['최대 HP +6%', '최대 HP +14%'] }, Fire: { at: [2, 4], who: '불꽃', ko: ['공격하면 화상 (초당 2%)', '공격하면 화상 (초당 4%)'] }, Water: { at: [2, 4], who: '모두', ko: ['기술 게이지 +20%', '기술 게이지 +45%'] },
  Electric: { at: [2, 3], who: '전기', ko: ['공격 속도 +30%', '공격 속도 +65%'] }, Grass: { at: [2, 4, 6], who: '모두', ko: ['초당 HP 1% 회복', '초당 HP 2% 회복', '초당 HP 3.5% 회복'] }, Ice: { at: [2, 3], who: '얼음', ko: ['맞은 적이 25% 느려짐', '맞은 적이 45% 느려짐'] },
  Fighting: { at: [2, 3], who: '격투', ko: ['공격 +25%, 준 피해의 15% 회복', '공격 +50%, 준 피해의 25% 회복'] }, Poison: { at: [2, 4, 6], who: '독', ko: ['공격하면 독 (초당 1.5%)', '공격하면 독 (초당 3%)', '공격하면 독 (초당 5%)'] }, Ground: { at: [2, 4, 6], who: '땅', ko: ['방어 +30%', '방어 +60%', '방어 +100%'] },
  Flying: { at: [2, 4, 6], who: '비행', ko: ['15% 회피', '28% 회피', '40% 회피'] }, Psychic: { at: [2, 3], who: '모두', ko: ['기술 위력 +20%', '기술 위력 +45%'] }, Bug: { at: [2, 3], who: '벌레', ko: ['공격 속도 +35%, HP +15%', '공격 속도 +70%, HP +35%'] },
  Rock: { at: [2, 4], who: '바위', ko: ['HP 20%의 보호막으로 시작', 'HP 45%의 보호막으로 시작'] }, Ghost: { at: [2, 4], who: '고스트', ko: ['적의 방어 30% 무시', '적의 방어 60% 무시'] }, Dragon: { at: [2, 4, 6], who: '드래곤', ko: ['공격 +15%, HP +10%', '공격 +35%, HP +25%', '공격 +70%, HP +50%'] },
  Dark: { at: [2, 4, 6], who: '악', ko: ['급소 25%', '급소 45%', '급소 70%'] }, Steel: { at: [2, 4], who: '강철', ko: ['받는 피해 15% 감소', '받는 피해 30% 감소'] }, Fairy: { at: [2, 4], who: '페어리', ko: ['기술을 쓰면 온 팀 HP 5% 회복', '기술을 쓰면 온 팀 HP 11% 회복'] },
};
export const synCount = (ids: string[]): Record<string, number> => { const n: Record<string, number> = {}; for (const id of new Set(ids)) for (const t of typesOf(id)) n[t] = (n[t] ?? 0) + 1; return n; };
/** The step reached (0 = none) for a count. */
export const synStep = (t: string, n: number) => SYNERGY[t]!.at.filter(a => n >= a).length;

/** Held items (one each), a pick of three after the wild rounds. */
export const ITEMS: Record<string, string> = {
  leftovers: '초당 HP 2% 회복', lifeorb: '공격 +30%, 때릴 때마다 HP 1%', choicescarf: '공격 속도 +35%', choiceband: '공격 +25%', choicespecs: '기술 위력 +50%', assaultvest: '받는 피해 20% 감소', rockyhelmet: '옆에서 때린 적에게 HP 4%', focussash: '한 번은 HP 1로 버틴다', shellbell: '준 피해의 20% 회복', scopelens: '급소 +30%', eviolite: '아직 진화할 수 있으면 받는 피해 35% 감소', powerherb: '기술 게이지가 가득 찬 채 시작',
};

// ---------------- a team and the game ----------------
export interface Unit { u: number; id: string; s: 0 | 1 | 2; x: number; y: number; item?: string } // y 0-2 = the field (0 = front), 3 = the bench
export interface Player { name: string; who: string; hp: number; gold: number; lv: number; xp: number; units: Unit[]; shop: (string | null)[]; lock?: boolean; streak: number; place: number; items: string[]; love?: string[]; skill: number }
export type Grade = 'poke' | 'great' | 'ultra';
export const GRADES: Record<Grade, { name: string; skill: number; coins: number; pay: number[] }> = { // coins = the computer trainers' extra a round
  poke: { name: '몬스터볼급', skill: 0.35, coins: -1, pay: [3250, 2130, 1500, 1000, 630, 380, 200, 100] }, great: { name: '슈퍼볼급', skill: 0.7, coins: 0, pay: [5750, 3750, 2500, 1750, 1000, 550, 300, 150] }, ultra: { name: '하이퍼볼급', skill: 1, coins: 2, pay: [9000, 5750, 3750, 2500, 1380, 750, 400, 200] },
};
export interface AutoGame { v: 1; grade: Grade; seed: number; rng: number; round: number; id: number; p: Player[]; foe: number; ghost?: boolean; pick?: string[]; busy?: boolean; over: boolean } // busy = the fight has begun (a reload goes on with it)
const RIVALS: [string, string, string][] = [['웅', 'brock', 'Rock'], ['이슬', 'misty', 'Water'], ['마티스', 'surge', 'Electric'], ['민화', 'erika', 'Grass'], ['초련', 'sabrina', 'Psychic'], ['독수', 'koga', 'Poison'], ['강연', 'blaine', 'Fire'], ['비주기', 'giovanni', 'Ground'], ['유빈', 'morty', 'Ghost'], ['사도', 'chuck', 'Fighting'], ['규리', 'jasmine', 'Steel'], ['류옹', 'pryce', 'Ice'], ['이향', 'clair', 'Dragon']]; // name, bust, their type
export const isWild = (round: number) => round <= 2 || round % 5 === 0;
/** Chance (%) of each price by level. */
export const ODDS: number[][] = [[100, 0, 0, 0, 0], [100, 0, 0, 0, 0], [75, 25, 0, 0, 0], [55, 33, 12, 0, 0], [40, 35, 22, 3, 0], [25, 34, 31, 9, 1], [17, 26, 34, 19, 4], [12, 20, 28, 28, 12]];
export const XP_FOR = [0, 2, 4, 8, 16, 28, 44, 999]; // from level n to n + 1 (index n - 1 ... level 1 -> 2 costs 2)
export const xpNeed = (lv: number) => (lv >= MAX_LEVEL ? 0 : XP_FOR[lv]!);
export const REROLL = 2, XP_COST = 4;
const rand = (g: AutoGame) => { const r = new Rng(g.rng); const x = r.next(); g.rng = r.state; return x; };
const pickOf = <T,>(g: AutoGame, a: T[]) => a[Math.floor(rand(g) * a.length)]!;
export function newAuto(name: string, grade: Grade, seed: number): AutoGame {
  const g: AutoGame = { v: 1, grade, seed, rng: seed >>> 0, round: 1, id: 1, p: [], foe: -1, over: false };
  const mk = (n: string, who: string, skill: number): Player => ({ name: n, who, hp: START_HP, gold: 4, lv: 2, xp: 0, units: [], shop: [], streak: 0, place: 0, items: [], skill });
  g.p.push(mk(name, '', 1));
  const left = [...RIVALS];
  for (let i = 0; i < 7; i++) { const [n, w, t] = left.splice(Math.floor(rand(g) * left.length), 1)[0]!; const b = mk(n, w, Math.min(1, GRADES[grade].skill * (0.8 + rand(g) * 0.4))); const ts = Object.keys(SYNERGY); b.love = [t, pickOf(g, ts)]; g.p.push(b); }
  for (const p of g.p) rollShop(g, p);
  startRound(g);
  return g;
}
export function rollShop(g: AutoGame, p: Player) {
  const o = ODDS[p.lv - 1]!;
  p.shop = Array.from({ length: SHOP }, () => { let r = rand(g) * 100, c = 0; while (c < 4 && r >= o[c]!) r -= o[c++]!; return pickOf(g, LINES.filter(l => l.cost === c + 1)).id; });
}
export const onField = (p: Player) => p.units.filter(u => u.y < HALF);
export const copies = (u: Unit) => 3 ** u.s;
export const sellPrice = (u: Unit) => { const c = lineOf(u.id).cost * copies(u); return u.s && lineOf(u.id).cost > 1 ? c - 1 : c; };
const freeBench = (p: Player) => { for (let x = 0; x < BENCH; x++) if (!p.units.some(u => u.y === HALF && u.x === x)) return x; return -1; };
/** Three of a stage become one of the next (the one on the field, or holding an item, stays where it is). Returns what evolved. */
export function evolve(p: Player): Unit[] {
  const done: Unit[] = [];
  for (let again = true; again; ) {
    again = false;
    for (const u of p.units) {
      if (u.s === 2) continue;
      const same = p.units.filter(x => x.id === u.id && x.s === u.s);
      if (same.length < 3) continue;
      same.sort((a, b) => Number(a.y === HALF) - Number(b.y === HALF) || Number(!a.item) - Number(!b.item));
      const [keep, ...used] = same.slice(0, 3) as [Unit, Unit, Unit];
      for (const x of used) if (x.item) { if (!keep.item) keep.item = x.item; else p.items.push(x.item); }
      keep.s = (keep.s + 1) as 1 | 2; p.units = p.units.filter(x => !used.includes(x)); done.push(keep); again = true; break;
    }
  }
  return done;
}
export function buy(g: AutoGame, p: Player, i: number): Unit | 'gold' | 'full' | null {
  const id = p.shop[i]; if (!id) return null;
  const cost = lineOf(id).cost; if (p.gold < cost) return 'gold';
  const x = freeBench(p), pair = p.units.filter(u => u.id === id && u.s === 0).length >= 2;
  if (x < 0 && !pair && onField(p).length >= p.lv) return 'full'; // no place on the bench, but the caller finds one on the field
  p.gold -= cost; p.shop[i] = null;
  const u: Unit = { u: g.id++, id, s: 0, x: x < 0 ? 99 : x, y: HALF };
  p.units.push(u); const e = evolve(p); return e[e.length - 1] ?? u;
}
export function sell(p: Player, u: Unit) { if (!p.units.includes(u)) return; p.gold += sellPrice(u); if (u.item) p.items.push(u.item); p.units = p.units.filter(x => x !== u); }
export function reroll(g: AutoGame, p: Player): boolean { if (p.gold < REROLL) return false; p.gold -= REROLL; rollShop(g, p); return true; }
const addXp = (p: Player, n: number) => { if (p.lv >= MAX_LEVEL) return; p.xp += n; while (p.lv < MAX_LEVEL && p.xp >= xpNeed(p.lv)) { p.xp -= xpNeed(p.lv); p.lv++; } if (p.lv >= MAX_LEVEL) p.xp = 0; };
export function buyXp(p: Player): boolean { if (p.gold < XP_COST || p.lv >= MAX_LEVEL) return false; p.gold -= XP_COST; addXp(p, 4); return true; }
/** Move to a cell (swapping with whoever stands there). The field holds as many as the level. */
export function move(p: Player, u: Unit, x: number, y: number): boolean {
  if (x < 0 || x >= COLS || y < 0 || y > HALF) return false;
  const o = p.units.find(q => q !== u && q.x === x && q.y === y);
  if (!o && y < HALF && u.y === HALF && onField(p).length >= p.lv) return false;
  if (o) { o.x = u.x; o.y = u.y; }
  u.x = x; u.y = y; return true;
}
export function give(p: Player, u: Unit, i: number): boolean { const it = p.items[i]; if (!it) return false; p.items.splice(i, 1); if (u.item) p.items.push(u.item); u.item = it; return true; }
export const income = (p: Player) => 5 + Math.min(5, Math.floor(p.gold / 10)) + Math.min(3, Math.max(0, Math.abs(p.streak) - 1));

/** A computer trainer's turn: pairs first, then what fits its field and its favourite types; levels on a curve. */
export function botShop(g: AutoGame, p: Player) {
  const want = (id: string) => { const n = p.units.filter(u => u.id === id && u.s < 2).length, have = synCount(p.units.map(u => u.id)); return n * 3 + typesOf(id).reduce((a, t) => a + (have[t] ?? 0) * 0.5 + (p.love?.includes(t) ? 1.2 : 0), 0) + lineOf(id).cost * 0.55; };
  const smart = p.skill, target = Math.min(MAX_LEVEL, 2 + Math.floor((g.round + smart * 5 - 2.5) / 2.6));
  for (let k = 0; k < 14; k++) {
    if (p.lv < target && p.gold >= XP_COST + 2 && rand(g) < 0.35 + smart * 0.6) { buyXp(p); continue; }
    const need = onField(p).length < p.lv, best = p.shop.map((id, i) => ({ i, id, w: id ? want(id) + rand(g) * (1 - smart) * 11 : -1 })).filter(x => x.id && lineOf(x.id).cost <= p.gold).sort((a, b) => b.w - a.w)[0];
    if (best && (best.w > 3 || need || p.units.length < p.lv + 1)) {
      if (freeBench(p) < 0) { const w = p.units.filter(u => u.y === HALF).sort((a, b) => a.s - b.s || want(a.id) - want(b.id))[0]; if (w) sell(p, w); }
      if (buy(g, p, best.i) !== 'full') continue;
    }
    const keep = smart > 0.6 && p.hp > 45 ? Math.min(30, g.round * 3) : p.hp < 35 ? 0 : 8;
    if (p.gold >= keep + REROLL + 2 && rand(g) < 0.75) { reroll(g, p); continue; }
    break;
  }
  arrange(p);
  while (p.items.length) { const u = onField(p).filter(x => !x.item).sort((a, b) => power(b) - power(a))[0]; if (!u) break; give(p, u, 0); }
}
export const power = (u: Unit) => lineOf(u.id).cost * (1 + 0.15 * lineOf(u.id).cost) * [1, 2.6, 6.5][u.s]!;
/** Put the strongest on the field: short reach in front, long reach behind. Also the player's 「자동 배치」. */
export function arrange(p: Player) {
  const pool = [...p.units], team: Unit[] = [];
  while (team.length < p.lv && pool.length) {
    const have = synCount(team.map(u => u.id));
    pool.sort((a, b) => score(b) - score(a));
    function score(u: Unit) { const dup = team.some(t => t.id === u.id); return power(u) * (dup ? 0.75 : 1) + (dup ? 0 : typesOf(u.id).reduce((s, t) => s + (synStep(t, (have[t] ?? 0) + 1) > synStep(t, have[t] ?? 0) ? 2.5 : (have[t] ?? 0) * 0.3), 0)); }
    team.push(pool.shift()!);
  }
  let b = 0; const cells: Record<number, number> = { 0: 0, 1: 0, 2: 0 }, order = [3, 4, 2, 5, 1, 6, 0, 7];
  for (const u of pool) { u.y = HALF; u.x = b++; }
  for (const u of [...team].sort((a, c) => lineOf(a.id).range - lineOf(c.id).range)) { let y = lineOf(u.id).range <= 1 ? 0 : lineOf(u.id).range === 2 ? 1 : 2; while (cells[y]! >= COLS) y = (y + 1) % 3; u.y = y; u.x = order[cells[y]!]!; cells[y]!++; }
}
/** The wild team of a round. */
export function wildTeam(round: number): Unit[] {
  const sets: [string, 0 | 1 | 2][][] = [[['caterpie', 0]], [['pidgey', 0], ['geodude', 0]], [['seedot', 1], ['nidoranm', 0], ['weedle', 1], ['pidgey', 1]], [['mareep', 1], ['rhyhorn', 1], ['machop', 1], ['gastly', 1], ['oddish', 1], ['aron', 1]], [['larvitar', 1], ['gible', 1], ['dratini', 1], ['charmander', 2], ['squirtle', 1], ['bulbasaur', 1]], [['larvitar', 2], ['gible', 2], ['dratini', 2], ['beldum', 1], ['ralts', 2], ['honedge', 1], ['deino', 1]]];
  const s = sets[round <= 2 ? round - 1 : Math.min(5, 1 + round / 5)]!;
  const w: Player = { name: '', who: '', hp: 1, gold: 0, lv: 8, xp: 0, units: s.map(([id, st], i) => ({ u: -1 - i, id, s: st, x: i, y: HALF })), shop: [], streak: 0, place: 0, items: [], skill: 1 };
  arrange(w); return w.units;
}
/** Everyone's computer turn and who you meet. */
function startRound(g: AutoGame) {
  for (const p of g.p.slice(1)) if (!p.place) botShop(g, p);
  const alive = g.p.map((_, i) => i).filter(i => i && !g.p[i]!.place);
  g.foe = isWild(g.round) || !alive.length ? -1 : (() => { const o = alive.filter(i => i !== g.foe); return pickOf(g, o.length ? o : alive); })();
}
/** Damage a lost fight costs: the round and what still stands. */
export const lossOf = (round: number, left: number) => Math.min(30, 2 + Math.floor(round * 0.7) + left * 2);
export const fightSeed = (g: AutoGame, i: number) => (g.seed ^ (g.round * 7919 + i * 104729)) >>> 0;
/** The player's fight this round. */
export const myFight = (g: AutoGame) => newFight(onField(g.p[0]!), g.foe < 0 ? wildTeam(g.round) : onField(g.p[g.foe]!), fightSeed(g, 0));
/** Settle the round after the player's fight (`f` finished): the others' fights, HP, places, income, the next shop. */
export function endRound(g: AutoGame, f: Fight): { won: boolean; hurt: number; out: string[]; pick: boolean; gold: number } {
  const me = g.p[0]!, won = f.win === 0, wild = g.foe < 0, before = g.p.filter(p => !p.place).length, left = f.units.filter(u => u.side === 1 && u.hp > 0).length;
  const hurt = won ? 0 : lossOf(g.round, left) >> (wild ? 1 : 0);
  me.hp -= hurt; note(me, won, wild);
  const others = g.p.map((_, i) => i).filter(i => i && !g.p[i]!.place), met = new Set<number>();
  if (!wild) { const o = g.p[g.foe]!; met.add(g.foe); if (won) o.hp -= lossOf(g.round, f.units.filter(u => u.side === 0 && u.hp > 0).length); note(o, !won, false); }
  const rest = others.filter(i => !met.has(i));
  if (wild) for (const i of rest) { const r = run(newFight(onField(g.p[i]!), wildTeam(g.round), fightSeed(g, i))); if (r.win !== 0) g.p[i]!.hp -= lossOf(g.round, r.units.filter(u => u.side === 1 && u.hp > 0).length) >> 1; note(g.p[i]!, r.win === 0, true); if (r.win === 0) g.p[i]!.items.push(pickOf(g, Object.keys(ITEMS))); }
  else while (rest.length) {
    const a = rest.splice(Math.floor(rand(g) * rest.length), 1)[0]!, b = rest.length ? rest.splice(Math.floor(rand(g) * rest.length), 1)[0]! : -1, foe = b < 0 ? pickOf(g, others.filter(i => i !== a).concat(0)) : b;
    const r = run(newFight(onField(g.p[a]!), onField(g.p[foe]!), fightSeed(g, a)));
    const l = r.units.filter(u => u.hp > 0).length;
    if (r.win !== 0) g.p[a]!.hp -= lossOf(g.round, l); else if (b >= 0) g.p[b]!.hp -= lossOf(g.round, l);
    note(g.p[a]!, r.win === 0, false); if (b >= 0) note(g.p[b]!, r.win !== 0, false);
  }
  const fallen = g.p.filter(p => !p.place && p.hp <= 0).sort((a, b) => a.hp - b.hp);
  let place = before; for (const p of fallen) { p.hp = 0; p.place = place--; }
  const alive = g.p.filter(p => !p.place);
  if (alive.length === 1) alive[0]!.place = 1;
  if (!alive.length) fallen[fallen.length - 1]!.place = 1;
  g.over = me.place > 0;
  const gold = income(me) + (me.streak > 0 ? 1 : 0), pick = wild && won && !g.over;
  if (!g.over) {
    for (const p of g.p) if (!p.place) { p.gold += Math.max(0, income(p) + (p.streak > 0 ? 1 : 0) + (p === me ? 0 : GRADES[g.grade].coins)); addXp(p, 2); if (p.lock) p.lock = false; else rollShop(g, p); }
    if (pick) { const l = Object.keys(ITEMS); g.pick = [0, 1, 2].map(() => l.splice(Math.floor(rand(g) * l.length), 1)[0]!); }
    g.round++; startRound(g);
  }
  return { won, hurt, out: fallen.map(p => p.name), pick, gold };
}
const note = (p: Player, won: boolean, wild: boolean) => { if (!wild) p.streak = won ? Math.max(1, p.streak + 1) : Math.min(-1, p.streak - 1); };
export const takePick = (g: AutoGame, i: number) => { const it = g.pick?.[i]; if (it) { g.p[0]!.items.push(it); delete g.pick; } };
export const autoPay = (g: AutoGame) => GRADES[g.grade].pay[g.p[0]!.place - 1] ?? 0;

// ---------------- a fight ----------------
export interface FU { k: number; side: 0 | 1; id: string; s: number; sp: string; types: string[]; line: Line; x: number; y: number; px: number; py: number; mv: number; hp: number; max: number; shield: number; atk: number; def: number; rate: number; range: number; cd: number; pp: number; crit: number; dodge: number; cut: number; pierce: number; skill: number; gain: number; regen: number; steal: number; burn: number; poison: number; chill: number; fairy: number; sash: boolean; item?: string; stun: number; slow: number; dots: { pct: number; t: number; type: string }[]; rage: number; act: number; dir: number; dealt: number }
export type FightEvent = { k: 'atk'; from: number; to: number; type: string } | { k: 'hit'; to: number; dmg: number; crit: boolean; mult: number; type: string; skill?: boolean } | { k: 'miss'; to: number } | { k: 'skill'; from: number; move: string; type: string } | { k: 'heal'; to: number; n: number } | { k: 'ko'; to: number } | { k: 'end'; win: 0 | 1 };
export interface Fight { units: FU[]; t: number; win: -1 | 0 | 1; r: Rng }
export const FIGHT_MAX = STEP * 45;
/** Stats on the field: the species' own base stats, a step up per stage, a little more for dear lines. */
export function statsOf(id: string, s: number): { hp: number; atk: number; def: number; rate: number } {
  const l = lineOf(id), b = species(l.st[s]!).baseStats, k = [1, 1.45, 2.15][s]! * (0.86 + 0.14 * l.cost) * Math.sqrt(510 / bst(l.st[2])); // lines of one price stand close to each other
  return { hp: Math.round((150 + b.hp * 2.4) * k), atk: Math.round((16 + Math.max(b.atk, b.spa) * 0.32) * k), def: Math.round(20 + (b.def + b.spd) * 0.34 + s * 6), rate: 0.55 + b.spe / 260 };
}
export function newFight(a: Unit[], b: Unit[], seed: number): Fight {
  const units: FU[] = [];
  [a, b].forEach((team, side) => {
    const n = synCount(team.map(u => u.id)), st = (t: string) => synStep(t, n[t] ?? 0), v = (t: string, ...x: number[]) => (st(t) ? x[st(t) - 1]! : 0);
    for (const u of team) {
      const l = lineOf(u.id), q = statsOf(u.id, u.s), types = typesOf(u.id), is = (t: string) => types.includes(t), it = u.item;
      const hp = Math.round(q.hp * (1 + v('Normal', 0.06, 0.14) + (is('Bug') ? v('Bug', 0.15, 0.35) : 0) + (is('Dragon') ? v('Dragon', 0.1, 0.25, 0.5) : 0)));
      const x = side ? COLS - 1 - u.x : u.x, y = side ? HALF - 1 - u.y : HALF + u.y;
      units.push({ k: units.length, side: side as 0 | 1, id: u.id, s: u.s, sp: l.st[u.s]!, types: species(l.st[u.s]!).types as string[], line: l, x, y, px: x, py: y, mv: 0, hp, max: hp, shield: is('Rock') ? Math.round(hp * v('Rock', 0.2, 0.45)) : 0,
        atk: q.atk * (1 + (is('Fighting') ? v('Fighting', 0.25, 0.5) : 0) + (is('Dragon') ? v('Dragon', 0.15, 0.35, 0.7) : 0) + (it === 'lifeorb' ? 0.3 : it === 'choiceband' ? 0.25 : 0)), def: q.def * (1 + (is('Ground') ? v('Ground', 0.3, 0.6, 1) : 0)),
        rate: q.rate * (1 + (is('Electric') ? v('Electric', 0.3, 0.65) : 0) + (is('Bug') ? v('Bug', 0.35, 0.7) : 0) + (it === 'choicescarf' ? 0.35 : 0)), range: l.range, cd: 4 + (units.length % 5), pp: it === 'powerherb' ? 100 : 0, crit: 0.06 + (is('Dark') ? v('Dark', 0.25, 0.45, 0.7) : 0) + (it === 'scopelens' ? 0.3 : 0), dodge: is('Flying') ? v('Flying', 0.15, 0.28, 0.4) : 0,
        cut: 1 - (1 - (is('Steel') ? v('Steel', 0.15, 0.3) : 0)) * (1 - (it === 'assaultvest' ? 0.2 : it === 'eviolite' && u.s < 2 ? 0.35 : 0)), pierce: is('Ghost') ? v('Ghost', 0.3, 0.6) : 0, skill: 1 + v('Psychic', 0.2, 0.45) + (it === 'choicespecs' ? 0.5 : 0), gain: 1 + v('Water', 0.2, 0.45), regen: v('Grass', 0.01, 0.02, 0.035) + (it === 'leftovers' ? 0.02 : 0),
        steal: (is('Fighting') ? v('Fighting', 0.15, 0.25) : 0) + (it === 'shellbell' ? 0.2 : 0), burn: is('Fire') ? v('Fire', 0.02, 0.04) : 0, poison: is('Poison') ? v('Poison', 0.015, 0.03, 0.05) : 0, chill: is('Ice') ? v('Ice', 0.25, 0.45) : 0, fairy: is('Fairy') ? v('Fairy', 0.05, 0.11) : 0, sash: it === 'focussash', item: it, stun: 0, slow: 0, dots: [], rage: 1, act: 0, dir: side ? 0 : 1, dealt: 0 });
    }
  });
  return { units, t: 0, win: a.length ? (b.length ? -1 : 0) : 1, r: new Rng(seed) };
}
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Type match-ups, softened: x1.5 / x2 double, x0.7 / x0.5, no effect = x0.35. */
export const autoMult = (type: string, foe: string[]) => { if (!Dex.getImmunity(type, foe)) return 0.35; const e = Dex.getEffectiveness(type, foe); return e >= 2 ? 2 : e === 1 ? 1.5 : e === 0 ? 1 : e === -1 ? 0.7 : 0.5; };
function strike(f: Fight, a: FU, b: FU, base: number, type: string, ev: FightEvent[], skill: boolean) {
  if (b.hp <= 0) return;
  if (!skill && f.r.next() < b.dodge) { ev.push({ k: 'miss', to: b.k }); return; }
  const mult = autoMult(type, b.types), crit = f.r.next() < a.crit, d = b.def * (1 - a.pierce);
  let n = Math.max(1, Math.round(base * a.rage * mult * (crit ? 1.6 : 1) * (100 / (100 + d)) * (1 - b.cut) * (0.92 + f.r.next() * 0.16)));
  a.dealt += n; ev.push({ k: 'hit', to: b.k, dmg: n, crit, mult, type, skill });
  if (b.shield > 0) { const s = Math.min(b.shield, n); b.shield -= s; n -= s; }
  b.hp -= n; b.pp = Math.min(100, b.pp + (skill ? 5 : 4) * b.gain);
  if (a.steal) a.hp = Math.min(a.max, a.hp + n * a.steal);
  if (b.item === 'rockyhelmet' && !skill && dist(a, b) <= 1) a.hp = Math.max(1, a.hp - a.max * 0.04);
  if (b.hp <= 0 && b.sash) { b.sash = false; b.hp = 1; }
  if (b.hp <= 0) { b.hp = 0; ev.push({ k: 'ko', to: b.k }); return; }
  for (const [p, t] of [[a.burn, 'Fire'], [a.poison, 'Poison']] as const) if (p) { const o = b.dots.find(z => z.type === t); if (o) { o.t = STEP * 3; o.pct = Math.max(o.pct, p); } else b.dots.push({ pct: p, t: STEP * 3, type: t }); }
  if (a.chill) b.slow = Math.max(b.slow, a.chill);
}
function cast(f: Fight, u: FU, foe: FU, ev: FightEvent[]) {
  const l = u.line, type = Dex.moves.get(l.move).type as string, foes = f.units.filter(x => x.side !== u.side && x.hp > 0), mates = f.units.filter(x => x.side === u.side && x.hp > 0), P = u.atk * u.skill;
  ev.push({ k: 'skill', from: u.k, move: l.move, type });
  const heal = (m: FU, n: number) => { const h = Math.min(m.max - m.hp, Math.round(n)); if (h > 0) { m.hp += h; ev.push({ k: 'heal', to: m.k, n: h }); } };
  if (l.kind === 'hit') strike(f, u, foe, P * 3.6, type, ev, true);
  else if (l.kind === 'area') { for (const x of foes) if (dist(x, foe) <= 1) strike(f, u, x, P * 2.2, type, ev, true); }
  else if (l.kind === 'line') { const same = Math.abs(foe.y - u.y) >= Math.abs(foe.x - u.x); for (const x of foes) if (same ? Math.abs(x.x - foe.x) <= 0 : x.y === foe.y) strike(f, u, x, P * 3, type, ev, true); if (foes.filter(x => (same ? x.x === foe.x : x.y === foe.y)).length === 1) strike(f, u, foe, P * 0.7, type, ev, true); }
  else if (l.kind === 'stun') { strike(f, u, foe, P * 2.2, type, ev, true); if (foe.hp > 0) foe.stun = Math.max(foe.stun, STEP * 1.2); }
  else if (l.kind === 'heal') { strike(f, u, foe, P * 1.2, type, ev, true); for (const m of [...mates].sort((a, b) => a.hp / a.max - b.hp / b.max).slice(0, 3)) heal(m, P * 2); }
  else if (l.kind === 'shield') { for (const m of mates) if (m === u || dist(m, u) <= 1) m.shield = Math.min(m.max * 0.6, m.shield + (m === u ? u.max * 0.34 : u.max * 0.12) * u.skill); for (const x of foes) if (dist(x, u) <= 1) strike(f, u, x, P * 1.5, type, ev, true); }
  else { u.rage = Math.min(2.6, u.rage + 0.28 * u.skill); strike(f, u, foe, P * 2, type, ev, true); }
  if (u.fairy) for (const m of mates) heal(m, m.max * u.fairy);
}
/** One step (1/STEP s). */
export function stepFight(f: Fight): FightEvent[] {
  const ev: FightEvent[] = [];
  if (f.win >= 0) return ev;
  f.t++;
  const taken = new Set(f.units.filter(u => u.hp > 0).map(u => u.y * COLS + u.x)), tired = 1 + Math.max(0, f.t - STEP * 25) / (STEP * 5);
  const order = f.t % 2 ? f.units : [...f.units].reverse();
  for (const u of order) {
    if (u.hp <= 0) continue;
    if (u.act > 0) u.act--;
    if (u.mv > 0) { u.mv--; if (!u.mv) { u.px = u.x; u.py = u.y; } }
    if (f.t % STEP === 0) {
      if (u.regen) u.hp = Math.min(u.max, u.hp + u.max * u.regen);
      for (const d of u.dots) { const n = Math.max(1, Math.round(u.max * d.pct * tired)); u.hp -= n; ev.push({ k: 'hit', to: u.k, dmg: n, crit: false, mult: 1, type: d.type }); }
      if (u.hp <= 0) { u.hp = 0; ev.push({ k: 'ko', to: u.k }); taken.delete(u.y * COLS + u.x); continue; }
    }
    u.dots = u.dots.filter(d => --d.t > 0); if (!u.dots.length && u.slow && f.t % (STEP * 2) === 0) u.slow = 0;
    if (u.stun > 0) { u.stun--; continue; }
    if (u.mv > 0) continue;
    const foes = f.units.filter(x => x.side !== u.side && x.hp > 0); if (!foes.length) break;
    let foe = foes[0]!; for (const x of foes) if (dist(u, x) < dist(u, foe) || (dist(u, x) === dist(u, foe) && Math.abs(u.x - x.x) + Math.abs(u.y - x.y) < Math.abs(u.x - foe.x) + Math.abs(u.y - foe.y))) foe = x;
    const face = () => { const dx = foe.x - u.x, dy = foe.y - u.y; u.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : dy < 0 ? 1 : 0; };
    if (dist(u, foe) <= u.range) {
      if (u.cd > 0) { u.cd--; continue; }
      face(); u.act = 6;
      if (u.pp >= 100) { u.pp = 0; cast(f, u, foe, ev); u.cd = Math.round(STEP * 0.7); }
      else { ev.push({ k: 'atk', from: u.k, to: foe.k, type: u.types[0]! }); strike(f, u, foe, u.atk * tired, u.types[0]!, ev, false); u.pp = Math.min(100, u.pp + 15 * u.gain); if (u.item === 'lifeorb') u.hp = Math.max(1, u.hp - u.max * 0.01); u.cd = Math.round(STEP / (u.rate * (1 - u.slow))); }
      taken.clear(); for (const x of f.units) if (x.hp > 0) taken.add(x.y * COLS + x.x);
      continue;
    }
    const step = towards(u, foe, taken); if (!step) continue;
    taken.delete(u.y * COLS + u.x); u.px = u.x; u.py = u.y; [u.x, u.y] = step; taken.add(u.y * COLS + u.x); u.mv = Math.round(6 / (1 - u.slow * 0.6)); const dx = u.x - u.px, dy = u.y - u.py; u.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : dy < 0 ? 1 : 0;
  }
  const a = f.units.some(u => u.side === 0 && u.hp > 0), b = f.units.some(u => u.side === 1 && u.hp > 0);
  if (!a || !b) f.win = a ? 0 : 1;
  else if (f.t >= FIGHT_MAX) { const s = (k: number) => f.units.filter(u => u.side === k).reduce((n, u) => n + u.hp / u.max, 0); f.win = s(0) > s(1) ? 0 : 1; }
  if (f.win >= 0) ev.push({ k: 'end', win: f.win as 0 | 1 });
  return ev;
}
/** The first step of the shortest way round the others until in reach. */
function towards(u: FU, foe: FU, taken: Set<number>): [number, number] | null {
  const from = new Map<number, number>([[u.y * COLS + u.x, -1]]), q = [[u.x, u.y] as [number, number]];
  while (q.length) {
    const [x, y] = q.shift()!;
    if (Math.max(Math.abs(x - foe.x), Math.abs(y - foe.y)) <= u.range && (x !== u.x || y !== u.y)) { let c = y * COLS + x, p = from.get(c)!; while (p !== u.y * COLS + u.x) { c = p; p = from.get(c)!; } return [c % COLS, Math.floor(c / COLS)]; }
    const dir: [number, number][] = [[0, Math.sign(foe.y - y) || 1], [Math.sign(foe.x - x) || 1, 0], [0, -(Math.sign(foe.y - y) || 1)], [-(Math.sign(foe.x - x) || 1), 0]];
    for (const [dx, dy] of dir) { const a = x + dx, b = y + dy, c = b * COLS + a; if (a < 0 || b < 0 || a >= COLS || b >= ROWS || from.has(c) || taken.has(c)) continue; from.set(c, y * COLS + x); q.push([a, b]); }
  }
  return null;
}
export function run(f: Fight): Fight { while (f.win < 0) stepFight(f); return f; }

// ---------------- records ----------------
export interface AutoSave { best?: Record<string, number>; wins?: Record<string, number>; plays?: number }
/** `best` = 9 - the best place per grade (so a bigger number is better: saveSync 'max'). */
export function noteAuto(meta: Meta, g: AutoGame) { const s = (meta.auto ??= {}), pl = g.p[0]!.place; s.best = { ...s.best, [g.grade]: Math.max(s.best?.[g.grade] ?? 0, 9 - pl) }; s.plays = (s.plays ?? 0) + 1; if (pl === 1) s.wins = { ...s.wins, [g.grade]: (s.wins?.[g.grade] ?? 0) + 1 }; }
/** A game kept on this device between fights, if it still fits the rules. */
export function cleanAuto(x: unknown): AutoGame | null {
  const g = x as AutoGame; try {
    if (!g || g.v !== 1 || g.over || !GRADES[g.grade] || !Array.isArray(g.p) || g.p.length !== 8 || !Number.isInteger(g.round) || typeof g.rng !== 'number') return null;
    for (const p of g.p) if (!Array.isArray(p.units) || !p.units.every(u => lineOf(u.id) && u.s >= 0 && u.s <= 2 && (!u.item || ITEMS[u.item])) || !p.shop.every(s => s === null || lineOf(s)) || !p.items.every(i => ITEMS[i]) || onField(p).length > MAX_LEVEL) return null;
    return g;
  } catch { return null; }
}
