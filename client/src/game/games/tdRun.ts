// 포켓몬 타워 디펜스, the roguelite run (owner's call, 2026-12: no box Pokemon any more). Two of four Pokemon to begin with, a branching
// map over the eight outdoor maps (battles / elites / shop / rest / events, the boss at the end), one of three things after every
// battle (a new Pokemon, a move, a held item, a relic), the same Pokemon again = it evolves, one stock of lives for the whole run, and
// 끝없는 물결 with the winning team afterwards. The battles themselves = defense.ts. No UI here. The run is kept on the device
// (Defense.tsx, `cleanRun`), records and pay in the save (`noteFight`, `fightPay`). Deterministic for its seed (`run.rng`).
import type { Meta, Mon } from '../types';
import { Dex, eggMoves, koItem, koMove, koSpecies, levelMoves, species, tmMoves } from '../dex';
import { eul, eun, iga, ro } from '../battle/josa';
import { createMon } from '../mon';
import { Rng } from '../rng';
import { LINES } from './autobattle';
import { LIVES, newTd, NO_MODS, place, STAGES, tdMove, type Fight, type Perk, type TdGame, type TdMods, type TdMove } from './defense';

export const TEAM_MAX = 6, MOVES_MAX = 4, ROWS = 11, COLS = 4, REROLL_COST = 15;
export type NodeType = 'battle' | 'elite' | 'shop' | 'rest' | 'event' | 'boss';
export interface TdNode { t: NodeType; stage?: string; ev?: string; to: number[] }
export interface TdMon { uid: string; line: string; s: 0 | 1 | 2; ab: 0 | 1 | 2; moves: string[]; item?: string; lv: number }
export type Offer = { k: 'mon'; line: string; s: 0 | 1 | 2 } | { k: 'move'; uid: string; id: string } | { k: 'item'; id: string } | { k: 'relic'; id: string } | { k: 'coins'; n: number } | { k: 'heal'; n: number } | { k: 'train'; uid: string };
export interface Ware { o: Offer; price: number; sold?: boolean }
/** A battle left in the middle: gone on with from the wave it was at (its towers, energy; the lives as they were lost). */
export interface Snap { wave: number; energy: number; ko: number; seed: number; towers: { uid: string; x: number; y: number; lv: number; move: string; paid: number }[] }
export interface TdRun {
  v: 1; seed: number; rng: number; id: number; asc: number;
  map: (TdNode | null)[][]; at: [number, number] | null;
  mons: TdMon[]; bag: string[]; relics: string[]; coins: number; lives: number; sash?: boolean;
  state: 'start' | 'map' | 'fight' | 'reward' | 'shop' | 'rest' | 'event' | 'won' | 'lost' | 'endless';
  offers: Offer[]; picks: number; rerolled?: boolean; shop: Ware[]; snap?: Snap; note?: string; /** lives when the battle began (its stars) */ lastLives?: number; fights: number; kos: number; earned: number;
}
export const lineOf = (id: string) => LINES.find(l => l.id === id);
export const speciesOf = (m: Pick<TdMon, 'line' | 's'>) => lineOf(m.line)!.st[m.s]!;
const rand = (r: TdRun) => { const x = new Rng(r.rng), v = x.next(); r.rng = x.state; return v; };
const pick = <T,>(r: TdRun, a: readonly T[]) => a[Math.floor(rand(r) * a.length)]!;

// ---------------- held items and relics ----------------
const T = (t: string) => (m: TdMove) => m.type === t;
const flag = (f: 'punch' | 'sound') => (m: TdMove) => !!Dex.moves.get(m.id).flags[f];
export const ITEMS: Record<string, Perk> = {
  choiceband: { ko: '물리 기술 ×1.35, 공격 속도 -8%', k: { dmg: 1.35, spd: 0.92 }, when: m => m.phys }, choicespecs: { ko: '특수 기술 ×1.35, 공격 속도 -8%', k: { dmg: 1.35, spd: 0.92 }, when: m => !m.phys }, choicescarf: { ko: '공격 속도 +28%', k: { spd: 1.28 } },
  lifeorb: { ko: '기술 ×1.2', k: { dmg: 1.2 } }, expertbelt: { ko: '효과가 굉장하면 ×1.3', k: { heat: 1.3 } }, scopelens: { ko: '급소에 맞을 확률 +20%', k: { critP: 0.2 } }, widelens: { ko: '닿는 거리 +15%', k: { range: 1.15 } },
  kingsrock: { ko: '12%로 멈칫하게 한다', proc: { stun: 0.12 } }, quickclaw: { ko: '공격 속도 +15%', k: { spd: 1.15 } }, metronome: { ko: '물결이 이어지는 동안 점점 빨라진다 (최대 ×1.5)', k: { ramp: 0.5 } }, loadeddice: { ko: '여러 번 때리는 기술 ×1.4', k: { dmg: 1.4 }, when: m => m.hits > 1 },
  punchingglove: { ko: '펀치 기술 ×1.35', k: { dmg: 1.35 }, when: flag('punch') }, throatspray: { ko: '소리 기술 ×1.4', k: { dmg: 1.4 }, when: flag('sound') }, shellbell: { ko: '쓰러뜨리면 기운 +2', k: { koE: 2 } }, leftovers: { ko: '물결이 끝날 때 기운 +12', k: { energy: 12 } },
  toxicorb: { ko: '25%로 독을 남긴다', proc: { psn: 0.25 } }, flameorb: { ko: '20%로 화상을 입힌다', proc: { brn: 0.2 } }, brightpowder: { ko: '둘레의 적이 12% 느려진다', k: { slow: 0.12, auraRange: 3 } }, eviolite: { ko: '아직 진화할 수 있으면 기술 ×1.4', young: true, k: { dmg: 1.4 } },
};
for (const [id, t, ko] of [['silkscarf', 'Normal', '노말'], ['charcoal', 'Fire', '불꽃'], ['mysticwater', 'Water', '물'], ['miracleseed', 'Grass', '풀'], ['magnet', 'Electric', '전기'], ['nevermeltice', 'Ice', '얼음'], ['blackbelt', 'Fighting', '격투'], ['poisonbarb', 'Poison', '독'], ['softsand', 'Ground', '땅'], ['sharpbeak', 'Flying', '비행'], ['twistedspoon', 'Psychic', '에스퍼'], ['silverpowder', 'Bug', '벌레'], ['hardstone', 'Rock', '바위'], ['spelltag', 'Ghost', '고스트'], ['dragonfang', 'Dragon', '드래곤'], ['blackglasses', 'Dark', '악'], ['metalcoat', 'Steel', '강철'], ['fairyfeather', 'Fairy', '페어리']] as const)
  ITEMS[id] = { ko: `${ko}타입 기술 ×1.3`, type: t, k: { dmg: 1.3 }, when: T(t) };
/** Relics work for the whole run. `mods` go into every battle, the rest is read by id below. */
export const RELICS: Record<string, { ko: string; mods?: Partial<TdMods> }> = {
  amuletcoin: { ko: '배틀에서 얻는 코인 +50%' }, luckyegg: { ko: '세운 포켓몬이 Lv.2부터 시작한다', mods: { startLv: 2 } }, expshare: { ko: '키우는 비용 -18%', mods: { upK: 0.82 } }, smokeball: { ko: '모든 적이 6% 느려진다', mods: { slow: 0.06 } },
  powerherb: { ko: '배틀을 기운 +90으로 시작한다', mods: { energy: 90 } }, bigroot: { ko: '적을 쓰러뜨릴 때마다 기운 +1', mods: { koE: 1 } }, soothebell: { ko: '물결을 막을 때마다 기운 +16', mods: { waveE: 16 } }, focussash: { ko: '지킬 힘이 다 떨어지는 순간 한 번, 5로 버틴다' },
  heatrock: { ko: '어디서나 햇살이 쨍쨍하다', mods: { weather: 'sun' } }, damprock: { ko: '어디서나 비가 내린다', mods: { weather: 'rain' } }, smoothrock: { ko: '어디서나 모래바람이 분다', mods: { weather: 'sand' } }, icyrock: { ko: '어디서나 눈이 내린다', mods: { weather: 'snow' } },
  safetygoggles: { ko: '보스가 울부짖어도 멈추지 않는다', mods: { steady: true } }, protectivepads: { ko: '접촉 기술 ×1.18', mods: { perks: [{ k: { dmg: 1.18 }, when: m => m.contact }] } }, zoomlens: { ko: '특수 기술이 닿는 거리 +12%', mods: { perks: [{ k: { range: 1.12 }, when: m => !m.phys }] } },
  ironball: { ko: '보스가 20% 느려진다', mods: { bossSlow: 0.2 } }, starpiece: { ko: '배틀이 끝나고 고를 것이 하나 더 나온다' }, berryjuice: { ko: '배틀에서 이길 때마다 지킬 힘 +1' }, linkingcord: { ko: '함께 있는 포켓몬이 더 자주 나와 진화시키기 쉽다' }, prettyfeather: { ko: '모두 불러들이면 기운을 전부 돌려받는다', mods: { refund: 1 } },
};
export const itemOk = (id: string) => !!ITEMS[id];

// ---------------- your Pokemon ----------------
export const canEvolve = (m: TdMon) => m.s < 2;
const abilityOf = (sp: string, k: number) => { const a = species(sp).abilities as unknown as Record<string, string>; return Dex.abilities.get(a[k === 2 ? 'H' : String(k)] ?? a['0']!).id; };
export const abOf = (m: TdMon) => abilityOf(speciesOf(m), m.ab);
/** The Pokemon as the battle knows it. Same nature and full IVs for all: only what the run gives makes a difference. */
export function monOf(m: TdMon): Mon {
  const x = createMon(speciesOf(m), { level: 50, ability: abOf(m), moves: m.moves, rng: new Rng(7) });
  return { ...x, uid: m.uid, nature: 'hardy', shiny: false, item: m.item ?? '', perks: perksOf(m) } as Mon & { perks: Perk[] };
}
export function perksOf(m: TdMon): Perk[] {
  const out: Perk[] = m.lv ? [{ k: { dmg: 1 + 0.14 * m.lv } }] : [], it = m.item ? ITEMS[m.item] : undefined;
  if (it && (!it.young || canEvolve(m))) out.push(it);
  return out;
}
const cache = new Map<string, string[]>();
/** Damaging moves a species may use here (level-up, machines, eggs), weakest first. */
export function movePool(sp: string): string[] {
  let l = cache.get(sp);
  if (!l) {
    l = [...new Set([...levelMoves(sp).map(x => x[1]), ...tmMoves(sp), ...eggMoves(sp)])].filter(id => { const t = tdMove(id); return t && !['struggle', 'dreameater', 'terablast', 'hiddenpower'].includes(id); });
    l.sort((a, b) => tdMove(a)!.bp / tdMove(a)!.cd - tdMove(b)!.bp / tdMove(b)!.cd);
    cache.set(sp, l);
  }
  return l;
}
const own = (sp: string, id: string) => species(sp).types.includes(tdMove(id)!.type as never);
/** The strongest move a stage may start with / be taught. */
const CAP = [62, 88, 135], FLOOR = [0, 45, 70];
const inBand = (id: string, tier: number) => { const b = tdMove(id)!.bp; return b <= CAP[tier]! && b >= FLOOR[tier]!; };
function moveFor(r: TdRun, sp: string, known: string[], tier: number, stab: boolean | null): string | null {
  const all = movePool(sp).filter(id => !known.includes(id));
  for (let t = tier; t >= 0; t--) for (const s of [stab, null]) {
    const l = all.filter(id => inBand(id, t) && (s === null || own(sp, id) === s));
    if (l.length) return pick(r, l);
  }
  return all[0] ?? null;
}
function newMon(r: TdRun, line: string, s: 0 | 1 | 2): TdMon {
  const sp = lineOf(line)!.st[s]!, m: TdMon = { uid: `td${r.id++}`, line, s, ab: abilityOf(sp, 1) !== abilityOf(sp, 0) && rand(r) < 0.45 ? 1 : rand(r) < 0.12 ? 2 : 0, moves: [], lv: 0 };
  for (const stab of [true, null]) { const id = moveFor(r, sp, m.moves, s, stab); if (id) m.moves.push(id); }
  if (!m.moves.length) m.moves.push('struggle');
  return m;
}
/** Evolve (or train a last stage). A new stage brings a stronger move of its own when there is room or a weak one to forget. */
export function growMon(r: TdRun, m: TdMon): { evolved: boolean; move?: string } {
  if (!canEvolve(m)) { m.lv++; return { evolved: false }; }
  m.s++;
  const sp = speciesOf(m), id = moveFor(r, sp, m.moves, m.s, true);
  if (!id) return { evolved: true };
  if (m.moves.length < MOVES_MAX) m.moves.push(id);
  else { const w = m.moves.map((x, i) => [tdMove(x)?.bp ?? 0, i] as const).sort((a, b) => a[0] - b[0])[0]!; if (w[0] >= tdMove(id)!.bp) return { evolved: true }; m.moves[w[1]] = id; }
  return { evolved: true, move: id };
}

// ---------------- the map ----------------
const EVENT_IDS = ['tree', 'stray', 'tutor', 'gamble', 'egg', 'peddler', 'moonstone', 'swap', 'spring', 'ruin'];
export function newRun(seed: number, asc = 0): TdRun {
  const r: TdRun = { v: 1, seed, rng: seed >>> 0, id: 1, asc, map: [], at: null, mons: [], bag: [], relics: [], coins: 40, lives: LIVES, state: 'start', offers: [], picks: 2, shop: [], fights: 0, kos: 0, earned: 0 };
  // the ways: four walks from the first row to the last, one column at most to the side, never crossing
  const on: boolean[][] = Array.from({ length: ROWS - 1 }, () => Array(COLS).fill(false)), links = new Map<string, Set<number>>();
  for (let w = 0; w < 4; w++) {
    let c = w === 0 ? 0 : w === 1 ? COLS - 1 : Math.floor(rand(r) * COLS);
    for (let i = 0; i < ROWS - 1; i++) {
      on[i]![c] = true;
      if (i === ROWS - 2) break;
      const steps = [-1, 0, 1].map(d => c + d).filter(x => x >= 0 && x < COLS && !(x !== c && links.get(`${i}:${x}`)?.has(c)));
      const to = pick(r, steps); (links.get(`${i}:${c}`) ?? links.set(`${i}:${c}`, new Set()).get(`${i}:${c}`)!).add(to); c = to;
    }
  }
  for (let i = 0; i < ROWS - 1; i++) r.map.push(on[i]!.map((x, c) => (x ? { t: typeAt(r, i), to: i === ROWS - 2 ? [0] : [...(links.get(`${i}:${c}`) ?? [])].sort((a, b) => a - b) } : null)));
  r.map.push([{ t: 'boss', to: [] }]);
  // no two shops / rests / elites in a row on one way
  for (let i = 1; i < ROWS - 2; i++) for (const n of r.map[i]!) if (n && n.t !== 'battle' && n.t !== 'event') for (const p of r.map[i - 1]!) if (p?.t === n.t && p.to.includes(r.map[i]!.indexOf(n))) { n.t = 'battle'; break; }
  for (let i = 0; i < ROWS; i++) for (const n of r.map[i]!) if (n) {
    if (n.t === 'battle' || n.t === 'elite' || n.t === 'boss') { const k = i === ROWS - 1 ? 5 + Math.floor(rand(r) * 3) : Math.max(0, Math.min(7, Math.round((i / (ROWS - 2)) * 6 + (rand(r) - 0.5) * 4))); n.stage = STAGES[k]!.id; }
    if (n.t === 'event') n.ev = pick(r, EVENT_IDS);
  }
  const firsts = [...LINES].filter(l => l.cost <= 3);
  while (r.offers.length < 4) { const l = pick(r, firsts); if (!r.offers.some(o => o.k === 'mon' && (o.line === l.id || species(l.st[0]).types[0] === species(o.line).types[0]))) r.offers.push({ k: 'mon', line: l.id, s: 0 }); }
  return r;
}
function typeAt(r: TdRun, i: number): NodeType {
  if (i === 0) return 'battle';
  if (i === ROWS - 2) return 'rest';
  if (i === 5) return rand(r) < 0.5 ? 'shop' : 'event';
  const x = rand(r);
  return x < 0.47 ? 'battle' : x < 0.62 && i >= 3 ? 'elite' : x < 0.86 ? 'event' : x < 0.94 && i >= 2 ? 'shop' : i >= 4 ? 'rest' : 'battle';
}
export const nodeAt = (r: TdRun): TdNode | null => (r.at ? r.map[r.at[0]]![r.at[1]]! : null);
/** Columns of the next row you may go to. */
export const nextCols = (r: TdRun): number[] => (r.at ? (nodeAt(r)?.to ?? []) : r.map[0]!.map((n, c) => (n ? c : -1)).filter(c => c >= 0));
export const rowOf = (r: TdRun) => (r.at ? r.at[0] : -1);

// ---------------- what is offered ----------------
/** Chance (%) of a line's price by row (prices 1-5). */
const COST_ODDS = [[45, 35, 18, 2, 0], [30, 35, 27, 8, 0], [18, 28, 32, 17, 5], [10, 20, 32, 26, 12]];
function monOffer(r: TdRun, better = 0): Offer {
  const row = Math.max(0, rowOf(r)), grow = r.mons.filter(m => canEvolve(m) || row >= 6);
  if (grow.length && rand(r) < (r.relics.includes('linkingcord') ? 0.55 : 0.36)) { const m = pick(r, grow); return { k: 'mon', line: m.line, s: m.s }; }
  const o = COST_ODDS[Math.min(3, Math.floor(row / 3) + better)]!;
  let x = rand(r) * 100, c = 0; while (c < 4 && x >= o[c]!) x -= o[c++]!;
  const l = pick(r, LINES.filter(z => z.cost === c + 1));
  return { k: 'mon', line: l.id, s: row >= 7 && rand(r) < 0.35 ? 2 : row >= 3 && rand(r) < 0.35 + row * 0.05 ? 1 : 0 };
}
function moveOffer(r: TdRun): Offer | null {
  const m = pick(r, r.mons); if (!m) return null;
  const id = moveFor(r, speciesOf(m), m.moves, Math.min(2, Math.max(m.s, Math.floor(rowOf(r) / 4))), rand(r) < 0.6 ? true : null);
  return id ? { k: 'move', uid: m.uid, id } : null;
}
function itemOffer(r: TdRun): Offer {
  const types = r.mons.flatMap(m => m.moves.map(x => tdMove(x)?.type));
  const l = Object.keys(ITEMS).filter(id => !r.bag.includes(id) && !r.mons.some(m => m.item === id) && (!ITEMS[id]!.type || types.includes(ITEMS[id]!.type)) && (id !== 'eviolite' || r.mons.some(canEvolve)));
  return { k: 'item', id: pick(r, l) };
}
function relicOffer(r: TdRun, not: Offer[] = []): Offer {
  const l = Object.keys(RELICS).filter(id => !r.relics.includes(id) && !not.some(o => o.k === 'relic' && o.id === id) && !(RELICS[id]!.mods?.weather && r.relics.some(x => RELICS[x]?.mods?.weather)));
  return l.length ? { k: 'relic', id: pick(r, l) } : { k: 'coins', n: 60 };
}
const sameOffer = (a: Offer, b: Offer) => a.k === b.k && ('line' in a ? a.line === (b as typeof a).line : 'uid' in a ? a.uid === (b as typeof a).uid && (a as { id?: string }).id === (b as { id?: string }).id : 'id' in a ? a.id === (b as typeof a).id : true);
export function rollRewards(r: TdRun, elite: boolean): Offer[] {
  const n = 3 + (r.relics.includes('starpiece') ? 1 : 0), out: Offer[] = [];
  const kinds: ('mon' | 'move' | 'item' | 'relic')[] = r.mons.length < 4 ? ['mon', 'mon', 'move', 'item'] : ['mon', 'move', 'item', 'mon'];
  for (let guard = 0; out.length < n && guard < 40; guard++) {
    const k = rand(r) < (elite ? 0 : 0.07) ? 'relic' : kinds[out.length] ?? 'item';
    const o = k === 'mon' ? monOffer(r, elite ? 1 : 0) : k === 'move' ? moveOffer(r) : k === 'item' ? itemOffer(r) : relicOffer(r);
    if (o && !out.some(x => sameOffer(x, o))) out.push(o);
  }
  return out;
}
/** What must be chosen before an offer can be taken: who leaves a full team, which move is forgotten, who holds it. */
export function asks(r: TdRun, o: Offer): 'leave' | 'forget' | null {
  if (o.k === 'mon' && r.mons.length >= TEAM_MAX && !r.mons.some(m => m.line === o.line)) return 'leave';
  if (o.k === 'move' && (r.mons.find(m => m.uid === o.uid)?.moves.length ?? 0) >= MOVES_MAX) return 'forget';
  return null;
}
export interface Took { mon?: TdMon; evolved?: boolean; trained?: boolean; move?: string }
export function take(r: TdRun, o: Offer, drop?: number): Took | null {
  switch (o.k) {
    case 'mon': {
      const same = r.mons.find(m => m.line === o.line);
      if (same) {
        if (o.s > same.s) { const g = growMon(r, same); while (same.s < o.s) growMon(r, same); return { mon: same, evolved: g.evolved, move: g.move }; }
        const g = growMon(r, same); return { mon: same, evolved: g.evolved, trained: !g.evolved, move: g.move };
      }
      const m = newMon(r, o.line, o.s);
      if (r.mons.length >= TEAM_MAX) { const out = drop === undefined ? undefined : r.mons[drop]; if (!out) return null; if (out.item) r.bag.push(out.item); r.mons[drop!] = m; } else r.mons.push(m);
      return { mon: m };
    }
    case 'move': {
      const m = r.mons.find(x => x.uid === o.uid); if (!m || m.moves.includes(o.id)) return null;
      if (m.moves.length < MOVES_MAX) m.moves.push(o.id); else { if (drop === undefined || !m.moves[drop]) return null; m.moves[drop] = o.id; }
      return { mon: m, move: o.id };
    }
    case 'item': r.bag.push(o.id); return {};
    case 'relic': if (!r.relics.includes(o.id)) r.relics.push(o.id); return {};
    case 'coins': r.coins += o.n; return {};
    case 'heal': r.lives = Math.min(LIVES, r.lives + o.n); return {};
    default: { const m = r.mons.find(x => x.uid === o.uid); if (!m) return null; m.lv++; return { mon: m, trained: true }; }
  }
}
/** Give a held item from the bag (the old one goes back), or take one off (`id` null). Between battles. */
export function equip(r: TdRun, uid: string, id: string | null): boolean {
  const m = r.mons.find(x => x.uid === uid);
  if (!m || r.state === 'fight' || (id && !r.bag.includes(id))) return false;
  if (id) r.bag.splice(r.bag.indexOf(id), 1);
  if (m.item) r.bag.push(m.item);
  if (id) m.item = id; else delete m.item;
  return true;
}

// ---------------- going on ----------------
export function pickStart(r: TdRun, k: number): boolean {
  const o = r.offers[k]; if (r.state !== 'start' || !o) return false;
  take(r, o); r.offers.splice(k, 1);
  if (--r.picks <= 0) { r.offers = []; r.state = 'map'; }
  return true;
}
/** 끝없는 물결 with the team that won, on the boss's map, with full lives. */
export function goEndless(r: TdRun): boolean { if (r.state !== 'won' || r.note) return false; r.state = 'endless'; r.lives = r.lastLives = LIVES; delete r.snap; return true; }
export const fightOf = (r: TdRun): Fight | null => { const n = nodeAt(r); return r.state === 'endless' && n?.stage ? { stage: n.stage, kind: 'endless', row: ROWS - 1, asc: r.asc } : n?.stage && r.state === 'fight' ? { stage: n.stage, kind: n.t === 'boss' ? 'boss' : n.t === 'elite' ? 'elite' : 'battle', row: rowOf(r), asc: r.asc } : null; };
export function enter(r: TdRun, c: number): boolean {
  if (r.state !== 'map' || !nextCols(r).includes(c)) return false;
  r.at = [rowOf(r) + 1, c]; r.lastLives = r.lives; delete r.snap; delete r.note; r.offers = [];
  const n = nodeAt(r)!;
  if (n.t === 'battle' || n.t === 'elite' || n.t === 'boss') r.state = 'fight';
  else if (n.t === 'shop') { r.state = 'shop'; r.shop = rollShop(r); } else r.state = n.t;
  return true;
}
/** The battle to play now (gone on with from the snapshot after a reload). */
export function openFight(r: TdRun, f: Fight, open?: (x: number, y: number) => boolean): TdGame {
  const g = newTd(f, r.snap?.seed ?? Math.floor(rand(r) * 2 ** 31), modsOf(r));
  g.lives = r.lives;
  const s = r.snap;
  if (s) {
    for (const t of s.towers) { const m = r.mons.find(x => x.uid === t.uid); if (!m || (open && !open(t.x, t.y))) continue; g.energy = 1e6; const x = place(g, monOf(m), t.x, t.y, t.move); if (x) { x.lv = t.lv; x.paid = t.paid; } }
    g.wave = s.wave; g.energy = s.energy; g.ko = s.ko;
  } else r.snap = snapOf(g);
  return g;
}
/** Between two waves: what a reload goes on from. */
export const snapOf = (g: TdGame): Snap => ({ wave: g.wave, energy: g.energy, ko: g.ko, seed: g.seed, towers: g.towers.map(t => ({ uid: t.mon.uid, x: t.x, y: t.y, lv: t.lv, move: t.move.id, paid: t.paid })) });
export function modsOf(r: TdRun): TdMods {
  const m: TdMods = { ...NO_MODS, perks: [] };
  for (const id of r.relics) { const x = RELICS[id]?.mods; if (!x) continue; m.energy += x.energy ?? 0; m.koE += x.koE ?? 0; m.waveE += x.waveE ?? 0; m.upK *= x.upK ?? 1; m.slow += x.slow ?? 0; m.bossSlow += x.bossSlow ?? 0; m.startLv = Math.max(m.startLv, x.startLv ?? 1); m.steady ||= !!x.steady; m.refund = Math.max(m.refund, x.refund ?? 0); m.weather = x.weather ?? m.weather; m.perks.push(...(x.perks ?? [])); }
  return m;
}
/** The lives a battle takes away as it goes (written at once, so a reload never gives them back). The 기합의띠 catches one fall. */
export function lose(r: TdRun, g: TdGame): boolean {
  if (g.lives <= 0 && r.relics.includes('focussash') && !r.sash) { r.sash = true; g.lives = 5; g.over = ''; g.running = true; }
  r.lives = g.lives;
  return g.lives > 0;
}
export const COINS: Record<'battle' | 'elite' | 'boss' | 'endless', number> = { battle: 34, elite: 58, boss: 0, endless: 0 };
/** A battle is over: coins and offers, or the end of the run. */
export function endFight(r: TdRun, g: TdGame): void {
  delete r.snap; r.kos += g.ko; r.lives = g.lives;
  if (g.fight.kind === 'endless') { r.state = 'won'; r.note = 'endless'; return; }
  if (g.over !== 'win') { r.state = 'lost'; r.lives = 0; return; }
  r.fights++;
  if (r.relics.includes('berryjuice')) r.lives = Math.min(LIVES, r.lives + 1);
  if (g.fight.kind === 'boss') { r.state = 'won'; return; }
  const c = Math.round(COINS[g.fight.kind] * (r.relics.includes('amuletcoin') ? 1.5 : 1)); r.coins += c; r.earned = c;
  r.offers = rollRewards(r, g.fight.kind === 'elite'); r.picks = 1; r.rerolled = false; r.state = 'reward';
  if (g.fight.kind === 'elite') { const o: Offer[] = []; for (let i = 0; i < 3; i++) o.push(relicOffer(r, o)); r.shop = o.map(x => ({ o: x, price: 0 })); } else r.shop = [];
}
/** After an elite: one of three relics first (`shop` holds them). */
export function pickRelic(r: TdRun, k: number): boolean { const w = r.shop[k]; if (r.state !== 'reward' || !w) return false; take(r, w.o); r.shop = []; return true; }
export function pickReward(r: TdRun, k: number, drop?: number): Took | null {
  const o = r.offers[k]; if (r.state !== 'reward' || !o || r.shop.length) return null; // an elite's relic comes first
  const t = take(r, o, drop); if (t) goOn(r); return t;
}
export const SKIP_COINS = 15;
export function skipReward(r: TdRun) { if (r.state !== 'reward' || r.shop.length) return; r.coins += SKIP_COINS; goOn(r); }
export function rerollRewards(r: TdRun): boolean { if (r.state !== 'reward' || r.rerolled || r.coins < REROLL_COST) return false; r.coins -= REROLL_COST; r.rerolled = true; r.offers = rollRewards(r, nodeAt(r)?.t === 'elite'); return true; }
export function goOn(r: TdRun) { r.offers = []; r.shop = []; delete r.note; r.state = 'map'; }

// ---------------- shop, rest ----------------
const priceOf = (o: Offer) => (o.k === 'mon' ? 26 + (lineOf(o.line)!.cost) * 7 + o.s * 16 : o.k === 'move' ? 34 : o.k === 'item' ? 44 : o.k === 'relic' ? 88 : o.k === 'heal' ? 26 : 48);
export function rollShop(r: TdRun): Ware[] {
  const l: (Offer | null)[] = [monOffer(r, 1), monOffer(r, 1), moveOffer(r), itemOffer(r), itemOffer(r), relicOffer(r), { k: 'heal', n: 4 }], out: Ware[] = [];
  for (const o of l) if (o && !out.some(w => sameOffer(w.o, o))) out.push({ o, price: Math.round(priceOf(o) * (0.88 + rand(r) * 0.24)) });
  return out;
}
export function buy(r: TdRun, k: number, drop?: number): Took | null {
  const w = r.shop[k]; if (r.state !== 'shop' || !w || w.sold || r.coins < w.price) return null;
  const t = take(r, w.o, drop); if (t) { w.sold = true; r.coins -= w.price; } return t;
}
export const REST_HEAL = 7;
export function rest(r: TdRun, how: 'heal' | 'train', uid?: string): Took | null {
  if (r.state !== 'rest') return null;
  const t = take(r, how === 'heal' ? { k: 'heal', n: REST_HEAL } : { k: 'train', uid: uid ?? '' }); if (t) goOn(r); return t;
}

// ---------------- events ----------------
export interface EventChoice { label: string; note: string; off?: (r: TdRun) => boolean; run: (r: TdRun) => string }
export interface TdEventDef { title: string; text: string; choices: EventChoice[] }
const sp = koSpecies, it = koItem;
const weakest = (r: TdRun) => [...r.mons].sort((a, b) => a.s - b.s || lineOf(a.line)!.cost - lineOf(b.line)!.cost)[0]!;
const joins = (r: TdRun, o: Offer): string => { const t = take(r, o, r.mons.indexOf(weakest(r)))!, n = sp(speciesOf(t.mon!)); return t.evolved ? `${ro(n)} 진화했다!` : t.trained ? `${n}의 기술이 더 세졌다!` : `${iga(n)} 동료가 되었다!`; };
export const EVENTS: Record<string, TdEventDef> = {
  tree: { title: '열매가 가득한 나무', text: '길가의 큰 나무에 나무열매가 주렁주렁 열려 있다.', choices: [{ label: '모두 나눠 먹는다', note: `지킬 힘 +4`, run: r => { take(r, { k: 'heal', n: 4 }); return '배불리 먹고 기운을 차렸다. 지킬 힘 +4'; } }, { label: '따서 판다', note: '코인 +35', run: r => { r.coins += 35; return '지나가던 상인에게 팔았다. 코인 +35'; } }] },
  stray: { title: '길 잃은 포켓몬', text: '풀숲에서 포켓몬 한 마리가 이쪽을 보고 있다. 갈 곳이 없는 것 같다.', choices: [{ label: '함께 가자고 한다', note: '포켓몬 한 마리 (자리가 없으면 가장 어린 포켓몬과 바꾼다)', run: r => joins(r, monOffer(r)) }, { label: '먹이를 주고 보낸다', note: '코인 +20, 지킬 힘 +1', run: r => { r.coins += 20; take(r, { k: 'heal', n: 1 }); return '고맙다는 듯 코인을 두고 갔다. 코인 +20, 지킬 힘 +1'; } }] },
  tutor: { title: '기술가르침 할아버지', text: '「젊은이, 기술 하나 배워 보겠나? 고르는 건 내가 하네.」', choices: [{ label: '가르침을 받는다', note: '무작위 포켓몬이 강한 기술을 배운다 (자리가 없으면 가장 약한 기술을 잊는다)', run: r => { const m = pick(r, r.mons), id = moveFor(r, speciesOf(m), m.moves, 2, true); if (!id) return '가르칠 것이 없구먼. 할아버지는 웃으며 떠났다.'; const weak = m.moves.map((x, i) => [tdMove(x)?.bp ?? 0, i] as const).sort((a, b) => a[0] - b[0])[0]![1]; take(r, { k: 'move', uid: m.uid, id }, weak); return `${eun(sp(speciesOf(m)))} ${eul(koMove(id))} 배웠다!`; } }, { label: '정중히 거절한다', note: '아무 일도 없다', run: () => '할아버지는 다음 제자를 찾아 떠났다.' }] },
  gamble: { title: '수상한 상자', text: '길 한가운데 상자가 놓여 있다. 안에서 덜컹거리는 소리가 난다.', choices: [{ label: '연다', note: '55% 보물, 45% 지킬 힘 -4', run: r => { if (rand(r) < 0.55) { const o = relicOffer(r); take(r, o); return o.k === 'relic' ? `${eul(it(o.id))} 손에 넣었다!` : '코인이 쏟아졌다! 코인 +60'; } r.lives = Math.max(1, r.lives - 4); return '속에서 자폭한 찌리리공이 튀어나왔다! 지킬 힘 -4'; } }, { label: '그냥 지나간다', note: '아무 일도 없다', run: () => '괜한 욕심은 부리지 않기로 했다.' }] },
  egg: { title: '포켓몬 알', text: '따뜻한 알 하나가 둥지에서 떨어져 있다. 금방이라도 깨어날 것 같다.', choices: [{ label: '품에 안고 간다 (코인 30)', note: '드문 포켓몬이 태어난다', off: r => r.coins < 30, run: r => { r.coins -= 30; const l = pick(r, LINES.filter(x => x.cost >= 4)); return joins(r, { k: 'mon', line: l.id, s: 0 }); } }, { label: '둥지에 돌려놓는다', note: '지킬 힘 +2', run: r => { take(r, { k: 'heal', n: 2 }); return '어미 포켓몬이 고마워하며 배웅했다. 지킬 힘 +2'; } }] },
  peddler: { title: '떠돌이 상인', text: '「좋은 물건 있습니다! 뭐가 나올지는 저도 모르지만요.」', choices: [{ label: '꾸러미를 산다 (코인 30)', note: '무작위 지닌 도구', off: r => r.coins < 30, run: r => { r.coins -= 30; const o = itemOffer(r) as { k: 'item'; id: string }; take(r, o); return `${iga(it(o.id))} 들어 있었다!`; } }, { label: '구경만 한다', note: '아무 일도 없다', run: () => '상인은 손을 흔들며 떠났다.' }] },
  moonstone: { title: '빛나는 바위', text: '포켓몬들이 바위의 빛에 이끌린다. 손대면 큰 힘이 깨어날 것 같지만 몸에 부담이 될 것이다.', choices: [{ label: '바위에 손을 댄다', note: '가장 어린 포켓몬이 진화한다, 지킬 힘 -3', off: r => r.lives <= 3 || !r.mons.some(canEvolve), run: r => { const m = [...r.mons].filter(canEvolve).sort((a, b) => a.s - b.s)[0]!; growMon(r, m); r.lives -= 3; return `${ro(sp(speciesOf(m)))} 진화했다! 지킬 힘 -3`; } }, { label: '조각만 떼어 간다', note: '코인 +25', run: r => { r.coins += 25; return '빛나는 조각을 팔았다. 코인 +25'; } }] },
  swap: { title: '포켓몬 교환', text: '「내 포켓몬이랑 바꾸지 않을래? 네 막내가 마음에 들어!」', choices: [{ label: '바꾼다', note: '가장 어린 포켓몬이 떠나고 더 드문 포켓몬이 온다', off: r => r.mons.length < 2, run: r => { const m = weakest(r), i = r.mons.indexOf(m), c = Math.min(5, lineOf(m.line)!.cost + 1), l = pick(r, LINES.filter(x => x.cost >= c && !r.mons.some(y => y.line === x.id))); if (m.item) r.bag.push(m.item); const n = newMon(r, l.id, m.s); r.mons[i] = n; return `${eul(sp(speciesOf(m)))} 보내고 ${eul(sp(speciesOf(n)))} 맞이했다!`; } }, { label: '거절한다', note: '아무 일도 없다', run: () => '정든 포켓몬을 보낼 수는 없다.' }] },
  spring: { title: '숲속 온천', text: '김이 모락모락 나는 온천을 찾았다.', choices: [{ label: '푹 쉰다', note: '지킬 힘 +5', run: r => { take(r, { k: 'heal', n: 5 }); return '피로가 풀렸다. 지킬 힘 +5'; } }, { label: '물속에서 특훈한다', note: '무작위 포켓몬의 기술이 더 세진다', run: r => { const m = pick(r, r.mons); m.lv++; return `${sp(speciesOf(m))}의 기술이 더 세졌다!`; } }] },
  ruin: { title: '무너진 유적', text: '벽 틈에 보물이 끼어 있다. 억지로 꺼내면 천장이 무너질지도 모른다.', choices: [{ label: '보물을 꺼낸다', note: '보물 하나, 지킬 힘 -5', off: r => r.lives <= 5, run: r => { r.lives -= 5; const o = relicOffer(r); take(r, o); return o.k === 'relic' ? `${eul(it(o.id))} 손에 넣었다! 지킬 힘 -5` : '코인 +60, 지킬 힘 -5'; } }, { label: '떨어진 것만 줍는다', note: '코인 +20', run: r => { r.coins += 20; return '바닥에 흩어진 코인을 주웠다. 코인 +20'; } }] },
};
export function choose(r: TdRun, k: number): boolean {
  const e = EVENTS[nodeAt(r)?.ev ?? ''], c = e?.choices[k];
  if (r.state !== 'event' || r.note || !c || c.off?.(r)) return false;
  r.note = c.run(r); return true;
}

// ---------------- records and pay ----------------
export interface TdSave { /** best stars of a map's battles */ normal?: Record<string, number>; /** of its elites / the boss */ hard?: Record<string, number>; /** most waves */ endless?: Record<string, number>; /** runs cleared */ clears?: number; /** highest 난이도 cleared + 1 */ top?: number; /** farthest row reached */ best?: number; team?: string[] }
export const MAX_ASC = 5;
/** Stars of one battle: 3 = nobody got through, 2 = two lives at most, else 1. */
export const starsFor = (lost: number) => (lost <= 0 ? 3 : lost <= 2 ? 2 : 1);
export const PAY = { battle: 340, elite: 620, boss: 1900 };
export const ENDLESS_PAY = 100;
export function fightPay(g: TdGame): number {
  const k = 1 + 0.2 * g.fight.asc;
  if (g.fight.kind === 'endless') return Math.max(0, g.wave - 1) * ENDLESS_PAY;
  if (g.over === 'win') return Math.round((PAY[g.fight.kind] * k) / 10) * 10;
  return Math.round((PAY[g.fight.kind] * k * 0.4 * Math.max(0, g.wave - 1)) / g.waves / 10) * 10;
}
export function noteFight(meta: Meta, g: TdGame, lost: number): void {
  const s = (meta.td ??= {}), up = (k: 'normal' | 'hard' | 'endless', n: number) => { const r = (s[k] ??= {}); r[g.stage.id] = Math.max(r[g.stage.id] ?? 0, n); };
  if (g.fight.kind === 'endless') { up('endless', Math.max(0, g.wave - 1)); return; }
  s.best = Math.max(s.best ?? 0, g.fight.row + 1);
  if (g.over !== 'win') return;
  up(g.fight.kind === 'battle' ? 'normal' : 'hard', starsFor(lost));
  if (g.fight.kind === 'boss') { s.clears = (s.clears ?? 0) + 1; s.top = Math.max(s.top ?? 0, g.fight.asc + 1); }
}
export const ascOpen = (meta: Meta, a: number) => a <= (meta.td?.top ?? 0);

/** A run read from the device (null = not one, or from an older version). */
export function cleanRun(v: unknown): TdRun | null {
  const r = v as TdRun | null;
  if (!r || r.v !== 1 || !Array.isArray(r.map) || r.map.length !== ROWS || !Array.isArray(r.mons) || !Array.isArray(r.relics) || !Array.isArray(r.bag) || !Array.isArray(r.offers) || !Array.isArray(r.shop)) return null;
  if (!r.mons.every(m => lineOf(m.line) && [0, 1, 2].includes(m.s) && Array.isArray(m.moves) && m.moves.every(x => tdMove(x)) && (!m.item || ITEMS[m.item]))) return null;
  if (!r.relics.every(x => RELICS[x]) || !r.bag.every(x => ITEMS[x]) || ![r.lives, r.coins, r.rng, r.asc].every(Number.isFinite)) return null;
  if (r.at && !r.map[r.at[0]]?.[r.at[1]]) return null;
  return r;
}
