// 포켓몬 콘테스트 (Emerald): Pokéblocks from berries raise a Pokémon's five conditions; a contest is the condition
// round, then five appeal turns judged by each move's contest data (pokeemerald src/data/contest_moves.h, made into
// data/gen/contestMoves.json by tools/contest.py): its category (matching the contest's excites the crowd), appeal and
// jam hearts, and combos. Four ranks; winning gives a ribbon and 원 (never BP). State: meta.asdal.blocks, mon.cond.
import type { Meta, Mon } from './types';
import { Dex, koSpecies, koMove } from './dex';
import { createMon } from './mon';
import { addMoney } from './asdalBag';
import CM from '../data/gen/contestMoves.json';

export const CATS = ['cool', 'beauty', 'cute', 'smart', 'tough'] as const;
export type Cat = (typeof CATS)[number];
export const CAT_KO: Record<Cat, string> = { cool: '멋짐', beauty: '아름다움', cute: '귀여움', smart: '슬기로움', tough: '강인함' };
export const RANKS = ['노멀', '슈퍼', '하이퍼', '마스터'];
export type Cond = Record<Cat, number> & { sheen: number };

// --- Pokéblocks ---
/** Berry flavours (Emerald src/berry.c): spicy, dry, sweet, bitter, sour, smoothness. */
export const FLAVOR: Record<string, [number, number, number, number, number, number]> = {
  cheriberry: [10, 0, 0, 0, 0, 25], chestoberry: [0, 10, 0, 0, 0, 25], pechaberry: [0, 0, 10, 0, 0, 25],
  rawstberry: [0, 0, 0, 10, 0, 25], oranberry: [10, 10, 10, 10, 10, 20], sitrusberry: [10, 10, 10, 10, 10, 20], lumberry: [10, 10, 10, 10, 10, 20],
  aspearberry: [0, 0, 0, 0, 10, 25], figyberry: [10, 0, 0, 0, 0, 25], magoberry: [0, 0, 10, 0, 0, 25], aguavberry: [0, 0, 0, 10, 0, 25],
  persimberry: [10, 10, 10, 0, 10, 20], razzberry: [10, 10, 0, 0, 0, 20], wepearberry: [0, 0, 0, 10, 10, 20],
};
export const blendable = (id: string) => id in FLAVOR;
export interface Block { color: string; cool: number; beauty: number; cute: number; smart: number; tough: number; feel: number }
const COLOR = ['red', 'blue', 'pink', 'green', 'yellow'];
/** Blend berries (yours and the helpers'): flavours add up, a faster spin (0-1, from the minigame) makes them
 * stronger and smoother. Spicy = cool, dry = beauty, sweet = cute, bitter = smart, sour = tough. */
export function blend(berries: string[], speed: number): Block {
  const sum = [0, 0, 0, 0, 0], k = 1 + speed * 1.5;
  let smooth = 0;
  for (const b of berries) { const f = FLAVOR[b]; for (let i = 0; i < 5; i++) sum[i] += f[i]; smooth += f[5]; }
  const v = sum.map(x => Math.round(x * k / Math.max(1, berries.length - 1)));
  const top = Math.max(...v);
  const lead = v.filter(x => x === top).length;
  const color = top === 0 ? 'black' : lead >= 4 ? 'gray' : lead > 1 ? (['purple', 'indigo', 'brown', 'liteblue', 'olive'][v.indexOf(top)]) : COLOR[v.indexOf(top)];
  return { color: speed > 0.9 && top >= 30 ? 'gold' : color, cool: v[0], beauty: v[1], cute: v[2], smart: v[3], tough: v[4], feel: Math.max(5, Math.round(smooth / berries.length - speed * 8)) };
}
export const condOf = (m: Mon): Cond => (m.cond ??= { cool: 0, beauty: 0, cute: 0, smart: 0, tough: 0, sheen: 0 });
/** Feed a block: conditions rise (up to 255) unless the Pokémon's sheen is full. */
export function feed(m: Mon, b: Block): boolean {
  const c = condOf(m);
  if (c.sheen >= 255) return false;
  for (const k of CATS) c[k] = Math.min(255, c[k] + b[k]);
  c.sheen = Math.min(255, c.sheen + b.feel);
  m.friendship = Math.min(255, (m.friendship ?? 70) + 3);
  return true;
}
export const blocksOf = (meta: Meta): Block[] => { const a = (meta.asdal ??= {}); return (a.blocks ??= []); };

// --- moves ---
type Row = [number, number, number, string, string, string[]];
const DATA = CM as unknown as Record<string, Row>;
const BY_TYPE: Record<string, Cat> = {
  Fire: 'cool', Electric: 'cool', Fighting: 'cool', Dragon: 'cool', Water: 'beauty', Ice: 'beauty', Flying: 'beauty', Fairy: 'beauty',
  Normal: 'cute', Grass: 'cute', Bug: 'cute', Psychic: 'smart', Ghost: 'smart', Dark: 'smart', Ground: 'tough', Rock: 'tough', Poison: 'tough', Steel: 'tough',
};
export interface ContestMove { id: string; cat: Cat; appeal: number; jam: number; effect: string; starter: string; combos: string[] }
/** A move's contest data (Gen 3 moves from Emerald; newer moves by type: 3 hearts, or 2 + 1 jam for status moves). */
export function contestMove(id: string): ContestMove {
  const r = DATA[id];
  if (r) return { id, cat: CATS[r[0]], appeal: r[1], jam: r[2], effect: r[3], starter: r[4], combos: r[5] };
  const mv = Dex.moves.get(id);
  return { id, cat: BY_TYPE[mv.type] ?? 'cute', appeal: mv.category === 'Status' ? 2 : 3, jam: mv.category === 'Status' ? 1 : 0, effect: '', starter: '', combos: [] };
}
const starterOf = (id: string) => DATA[id]?.[4] ?? '';
/** Categories next to each other excite less; the opposite ones bore the crowd. */
const OPPOSITE: Record<Cat, Cat[]> = { cool: ['cute', 'smart'], beauty: ['smart', 'tough'], cute: ['tough', 'cool'], smart: ['cool', 'beauty'], tough: ['beauty', 'cute'] };

// --- the contest ---
export interface Entrant { name: string; trainer: string; mon: Mon; cond: number; appeal: number; last?: string; lastStarter?: string; total: number; you?: boolean; nervous?: boolean }
export interface ContestState { cat: Cat; rank: number; turn: number; excite: number; entrants: Entrant[]; log: string[] }
const RIVALS: [string, string[]][] = [
  ['예린', ['skitty', 'plusle', 'minun', 'azurill']], ['도윤', ['zigzagoon', 'marill', 'shroomish', 'whismur']], ['하은', ['roselia', 'spinda', 'swablu', 'castform']],
  ['지호', ['electrike', 'meditite', 'numel', 'spoink']], ['서아', ['milotic', 'altaria', 'gardevoir', 'ninetales']], ['민준', ['absol', 'breloom', 'manectric', 'flygon']],
  ['수아', ['wailord', 'banette', 'dusclops', 'medicham']], ['주원', ['salamence', 'metagross', 'blaziken', 'swampert']],
];
export function startContest(you: Mon, yourName: string, cat: Cat, rank: number, rnd: () => number = Math.random): ContestState {
  const lv = [20, 35, 50, 70][rank];
  const pool = [...RIVALS].sort(() => rnd() - 0.5).slice(0, 3);
  const entrants: Entrant[] = [{ name: you.nickname ?? koSpecies(you.species), trainer: yourName, mon: you, cond: condOf(you)[cat], appeal: 0, total: 0, you: true }];
  for (const [trainer, list] of pool) {
    const sp = list[Math.min(list.length - 1, rank + Math.floor(rnd() * 2))];
    const mon = createMon(sp, { level: lv });
    entrants.push({ name: koSpecies(sp), trainer, mon, cond: Math.round(40 + rank * 55 + rnd() * 40), appeal: 0, total: 0 });
  }
  // The condition round: up to 5 hearts' worth (1 heart = 10 points).
  for (const e of entrants) e.total = Math.round(e.cond / 6);
  return { cat, rank, turn: 0, excite: 0, entrants, log: [] };
}
/** One appeal turn: everyone appeals in order (the player picks `yourMove`), jams hit those who went before. */
export function appealTurn(st: ContestState, yourMove: string, rnd: () => number = Math.random): string[] {
  const log: string[] = [];
  const order = [...st.entrants].sort((a, b) => a.total - b.total);   // the trailing ones go first
  const done: Entrant[] = [];
  for (const e of order) {
    const id = e.you ? yourMove : e.mon.moves[Math.floor(rnd() * e.mon.moves.length)].id;
    const mv = contestMove(id);
    let gain = mv.appeal * 10;
    const notes: string[] = [];
    if (e.last === id && mv.effect !== 'repetition_not_boring') { gain -= 10; notes.push('같은 기술이라 관객이 지루해했다'); }
    if (e.lastStarter && mv.combos.includes(e.lastStarter)) { gain += mv.appeal * 10; notes.push('콤보! 앞 기술과 이어졌다'); }
    if (mv.cat === st.cat) {
      st.excite++;
      notes.push('관객이 달아올랐다');
      if (st.excite >= 5) { gain += 50; st.excite = 0; notes.push('대열광! 관객의 시선을 독차지했다'); }
    } else if (OPPOSITE[st.cat].includes(mv.cat)) { st.excite = Math.max(0, st.excite - 1); notes.push('관객의 반응이 식었다'); }
    if (mv.jam) for (const d of done) { const j = Math.min(d.appeal, mv.jam * 10); d.appeal -= j; d.total -= j; }
    if (mv.jam && done.length) notes.push('앞의 포켓몬들을 방해했다');
    e.appeal = Math.max(0, gain);
    e.total += e.appeal;
    e.last = id;
    e.lastStarter = starterOf(id) || undefined;
    done.push(e);
    log.push(`${e.trainer}의 ${e.name}: ${koMove(id)}${notes.length ? ` — ${notes.join(', ')}` : ''} (+${e.appeal / 10})`);
  }
  st.turn++;
  st.log.push(...log);
  return log;
}
export const TURNS = 5;
export const standings = (st: ContestState) => [...st.entrants].sort((a, b) => b.total - a.total);

/** Win: a ribbon for the Pokémon, 원 for you, and the next rank opens. */
export function finishContest(meta: Meta, mon: Mon, st: ContestState): { place: number; prize: number; ribbon?: string } {
  const place = standings(st).findIndex(e => e.you) + 1;
  const a = (meta.asdal ??= {});
  const prize = place === 1 ? [3000, 6000, 10000, 15000][st.rank] : place === 2 ? [800, 1500, 2500, 4000][st.rank] : 0;
  addMoney(meta, prize);
  let ribbon: string | undefined;
  if (place === 1) {
    ribbon = `${CAT_KO[st.cat]} ${RANKS[st.rank]} 리본`;
    if (!(mon.ribbons ?? []).includes(ribbon)) mon.ribbons = [...(mon.ribbons ?? []), ribbon];
    const won = (a.contest ??= {});
    won[st.cat] = Math.max(won[st.cat] ?? 0, st.rank + 1);
  }
  return { place, prize, ribbon };
}
/** The highest rank this category is open at (win a rank to open the next). */
export const openRank = (meta: Meta, cat: Cat) => Math.min(3, meta.asdal?.contest?.[cat] ?? 0);
