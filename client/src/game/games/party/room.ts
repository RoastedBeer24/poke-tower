// The room round a match of 포켓몬 파티: who sits where, what is played, and the match itself (match.ts). Pure: the online room (ui/multi/partyRoom.ts, made with party.ts) and a game alone (ui/components/party/solo.ts) work the same messages.
//   'pt-hello' { name, mon, spec, look }   'pt-pick' { mon, spec, look }   'pt-set' { set, lv }   'pt-start'   'pt-again'   'pt-ans' { en, a }   'pt-plan' { a }   'pt-ready' { mini }   'pt-over' { mini, score, pt } (the host's own minigame)   'pt-bye' / 'pt-gone'
import { answer, miniOver, newMatch, plan, PRICES, ready, RULES0, SPEC, STARTS, tick, type Rules, type Answer, type Match, type MatchSet, type Piece, type Spec } from './match';
import { BOARD_IDS, type BoardId } from './boards';
import { MINI_LIST } from './minis';
import type { Level } from './core';

export const SEATS = 4, ROUNDS = [5, 8, 12] as const, DICE = ['dice', 'dicered', 'diceblue', 'dicegreen', 'dicegold', 'dicenight', 'diceviolet', 'dicepearl'] as const, FEET = ['none', 'leaf', 'flower', 'star', 'snow', 'note', 'spark', 'heart', 'crown'] as const;
export interface Look { dice: string; foot: string }
export interface Pick { mon: string; spec: Spec; look: Look }
export interface PartyRoom { players: string[]; names: Record<string, string>; v: number; phase: 'lobby' | 'match'; set: MatchSet; lv: Level; pick: Record<string, Pick>; /** the computer's Pokemon for the empty seats */ bots: Pick[]; m: Match | null; look: Look[]; /** which match of the room */ k: number }
export const SET0: MatchSet = { mode: 'board', board: 'plaza', rounds: 8, goal: 'five', count: 7, list: [], opt: { ...RULES0 } };
export const PICK0: Pick = { mon: 'pikachu', spec: 'warp', look: { dice: 'dice', foot: 'none' } };
const word = (v: unknown, n = 40) => (typeof v === 'string' ? v.slice(0, n) : ''), isMon = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{2,30}$/.test(v);
export function cleanPick(v: unknown, was: Pick = PICK0): Pick { const o = (v ?? {}) as Partial<Pick>, l = (o.look ?? {}) as Partial<Look>; return { mon: isMon(o.mon) ? o.mon : was.mon, spec: typeof o.spec === 'string' && o.spec in SPEC ? o.spec : was.spec, look: { dice: (DICE as readonly unknown[]).includes(l.dice) ? l.dice! : was.look.dice, foot: (FEET as readonly unknown[]).includes(l.foot) ? l.foot! : was.look.foot } }; }
export function cleanSet(v: unknown, was: MatchSet = SET0): MatchSet { const o = (v ?? {}) as Partial<MatchSet>, int = (x: unknown, a: number, b: number, d: number) => (typeof x === 'number' && Number.isInteger(x) && x >= a && x <= b ? x : d); return { mode: o.mode === 'mini' || o.mode === 'board' ? o.mode : was.mode, board: BOARD_IDS.includes(o.board as BoardId) ? o.board! : was.board, rounds: (ROUNDS as readonly unknown[]).includes(o.rounds) ? o.rounds! : was.rounds, goal: o.goal === 'five' || o.goal === 'count' ? o.goal : was.goal, count: int(o.count, 1, 20, was.count), list: Array.isArray(o.list) ? [...new Set(o.list.filter(i => MINI_LIST.some(g => g.id === i && g.kind !== 'duel')))] : was.list, opt: cleanRules(o.opt, was.opt) }; }
export function cleanRules(v: unknown, was: Rules = RULES0): Rules { const o = (v ?? {}) as Partial<Rules>, on = (k: 'foe' | 'gift' | 'mart' | 'last' | 'quick') => (typeof o[k] === 'boolean' ? o[k]! : was[k] ?? RULES0[k]); return { start: (STARTS as readonly unknown[]).includes(o.start) ? o.start! : was.start, price: (PRICES as readonly unknown[]).includes(o.price) ? o.price! : was.price, foe: on('foe'), gift: on('gift'), mart: on('mart'), last: on('last'), quick: on('quick') }; }
const BOT_MONS = ['snorlax', 'gengar', 'eevee', 'lucario', 'togekiss', 'greninja', 'lapras', 'gardevoir', 'meowth', 'psyduck', 'dragonite', 'umbreon', 'cinderace', 'mimikyu', 'jigglypuff', 'arcanine', 'garchomp', 'sylveon', 'charizard', 'bulbasaur'];
export const botPicks = (seed: number): Pick[] => { let r = seed >>> 0; const nx = (n: number) => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return Math.floor((r >>> 8) / 16777216 * n); }, l = [...BOT_MONS], sp = Object.keys(SPEC) as Spec[]; return [0, 1, 2, 3].map(() => ({ mon: l.splice(nx(l.length), 1)[0]!, spec: sp[nx(sp.length)]!, look: { dice: DICE[nx(4)]!, foot: 'none' } })); };
export const freshRoom = (me: string, name: string, seed = Date.now()): PartyRoom => ({ players: [me], names: { [me]: name }, v: 0, phase: 'lobby', set: { ...SET0 }, lv: 1, pick: { [me]: PICK0 }, bots: botPicks(seed), m: null, look: [], k: 0 });
export const validRoom = (s: unknown): s is PartyRoom => { const o = s as PartyRoom; return !!o && Array.isArray(o.players) && typeof o.names === 'object' && (o.phase === 'lobby' || o.phase === 'match') && !!o.set && Array.isArray(o.bots) && (o.m === null || (typeof o.m === 'object' && Array.isArray(o.m.p) && Array.isArray(o.m.ev))); };
export const seatIn = (st: PartyRoom, p: string) => (st.m ? st.m.p.findIndex(q => q.id === p) : -1);
/** who sits down when it starts: the players in the order they came, computers in the rest */
export function seatsOf(st: PartyRoom): (Pick & { id: string; name: string })[] { const l = st.players.slice(0, SEATS).map(p => ({ ...(st.pick[p] ?? PICK0), id: p, name: st.names[p] ?? p })), used = new Set(l.map(q => q.mon)), free = st.bots.filter(b => !used.has(b.mon)); let n = 0; while (l.length < SEATS) { const b = free[n] ?? st.bots[n % st.bots.length]!; l.push({ ...b, id: '', name: `컴퓨터 ${++n}` }); } return l; }

export function roomStep(st0: PartyRoom, host: string, from: string, d: Record<string, unknown> & { t: string }, _here: string[], now: number): PartyRoom | null {
  const st = structuredClone(st0), k = seatIn(st, from), m = st.m, mine = st.players.includes(from);
  switch (d.t) {
    case 'pt-hello': { if (!mine) { if (st.players.length >= SEATS) return null; st.players.push(from); } st.names[from] = word(d.name) || from; if (!st.pick[from] || !mine || d.mon) st.pick[from] = cleanPick(d, st.pick[from]); if (m && k >= 0 && m.p[k]!.away) delete m.p[k]!.away; return st; }
    case 'pt-pick': if (!mine) return null; st.pick[from] = cleanPick(d, st.pick[from]); return st;
    case 'pt-bye': case 'pt-gone': { const who = d.t === 'pt-gone' ? (from === host ? String(d.who) : '') : from; if (!st.players.includes(who)) return null; const s = seatIn(st, who); if (st.phase === 'match' && s >= 0 && m && m.phase !== 'end') { if (m.p[s]!.away) return null; m.p[s]!.away = true; if (d.t === 'pt-bye') st.players = st.players.filter(p => p !== who); return st; } st.players = st.players.filter(p => p !== who); delete st.pick[who]; return st; }
    case 'pt-set': if (from !== host || st.phase !== 'lobby') return null; st.set = cleanSet(d.set, st.set); if (d.lv === 0 || d.lv === 1 || d.lv === 2) st.lv = d.lv; return st;
    case 'pt-bots': if (from !== host || st.phase !== 'lobby') return null; st.bots = botPicks(now); return st;
    case 'pt-start': { if (from !== host || st.phase !== 'lobby') return null; const l = seatsOf(st); st.k++; st.m = newMatch(((now ^ (st.k * 7919)) >>> 0) || 1, st.set, l.map((q): Pick2 => ({ id: q.id, name: q.name, mon: q.mon, lv: st.lv, spec: q.spec })), now + 1500); st.look = l.map(q => q.look); st.phase = 'match'; return st; }
    case 'pt-again': if (from !== host || !m || m.phase !== 'end') return null; st.m = null; st.phase = 'lobby'; return st;
    case 'pt-stop': /* alone: given up */ if (from !== host || !m) return null; st.m = null; st.phase = 'lobby'; return st;
    case 'pt-ans': return m && k >= 0 && m.ask && (d.en === undefined || d.en === m.en) && answer(m, k, d.a as Answer, Math.max(now, m.free - 1200)) ? st : null;
    case 'pt-plan': return m && k >= 0 && plan(m, k, d.a as Answer) ? st : null;
    case 'pt-ready': return m && k >= 0 && d.mini === m.past.length && ready(m, k) ? st : null;
    case 'pt-over': { const l = d.score as number[], pt = d.pt as number[]; if (from !== host || !m || d.mini !== m.past.length || !Array.isArray(l) || l.some(v => !Number.isFinite(v))) return null; return miniOver(m, l.map(Number), Array.isArray(pt) ? pt.map(v => Number(v) || 0) : l.map(() => 0), now) ? st : null; }
    default: return null;
  }
}
type Pick2 = { id: string; name: string; mon: string; lv: Level; spec: Piece['spec'] };
export function roomTick(st0: PartyRoom, _here: string[], now: number): PartyRoom | null { if (!st0.m || st0.phase !== 'match' || st0.m.phase === 'end') return null; if (!st0.m.ask && now < st0.m.free) return null; const st = structuredClone(st0); return tick(st.m!, now) ? st : null; }

// ---- what a match pays
const PLACE = [1.3, 1.1, 0.95, 0.82], WITH = [0, 0.5, 0.8, 0.9, 1];
/** TP for a seat at the end: by how much was played, a little by the place, less the more computers there were */
export function partyPay(m: Match, seat: number, place: number): number { const humans = m.p.filter(p => p.id).length, n = m.mode === 'board' ? m.round * 390 : m.hist.length * 220; void seat; return Math.round(n * (PLACE[place - 1] ?? 0.82) * (WITH[humans] ?? 1) / 10) * 10; }
