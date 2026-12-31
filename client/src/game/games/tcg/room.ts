// 포켓몬 카드 배틀 · 친구와 함께: two players, one table. The host keeps the match and works every step through the engine; each device plays the same steps on its own copy (the engine is the same everywhere), so what is seen moves alike. Pure rules for ui/multi/party.ts.
import type { PartyMsg, PartyState } from '../../../ui/multi/party';
import { act, deckProblem, newGame, type Act, type Game, type Side } from './engine';
import { think } from './bot';
import { isCard } from './cards';
import { deco } from './deco';

export interface TcgSeat { name: string; cards: string[]; shiny: string[]; deck: string; look: string; /** looks from the PCB 상점 (deco.ts ids) */ back?: string; plate?: string }
export interface TcgRoomState extends PartyState { phase: 'lobby' | 'play' | 'end'; ready: string[]; seat: Record<string, TcgSeat>; /** who sits where in the match */ in: string[]; match: string; /** as it began, and every step since: anybody can play it over */ from: Game | null; acts: { s: Side; a: Act }[]; game: Game | null; /** whoever has to act loses the step then (host's clock) */ until: number; /** gave up or left */ gave: string | null }
export const TCG_PLAYERS = 2, STEP_MS = 60_000;
export const freshTcg = (me: string, name: string): TcgRoomState => ({ players: [me], names: { [me]: name }, v: 0, phase: 'lobby', ready: [], seat: {}, in: [], match: '', from: null, acts: [], game: null, until: 0, gave: null });
export const cleanSeat = (d: unknown, name: string): TcgSeat | null => { const q = d as Partial<TcgSeat> | undefined; if (!q || !Array.isArray(q.cards) || !q.cards.every(c => typeof c === 'string' && isCard(c)) || deckProblem(q.cards)) return null; return { name, cards: [...q.cards], shiny: (Array.isArray(q.shiny) ? q.shiny : []).filter(c => typeof c === 'string' && q.cards!.includes(c)).slice(0, 20), deck: String(q.deck ?? '덱').slice(0, 14), look: typeof q.look === 'string' && /^[a-z0-9_]{1,24}$/.test(q.look) ? q.look : 'hero_m', ...(typeof q.back === 'string' && deco(q.back)?.k === 'back' ? { back: q.back } : {}), ...(typeof q.plate === 'string' && deco(q.plate)?.k === 'name' ? { plate: q.plate } : {}) }; };
/** whose step it is now (setting up: both) */
export const toAct = (g: Game): Side[] => (g.ph === 'end' ? [] : g.ph === 'setup' ? ([0, 1] as Side[]).filter(s => !g.sd[s].ready) : g.ph === 'pro' ? [g.pro[0]!] : [g.who]);
const stop = (s: TcgRoomState, loser: string | null) => { s.phase = 'end'; s.gave = loser; s.ready = []; s.until = 0; };
const step = (s: TcgRoomState, k: Side, a: Act, now: number) => { if (!s.game || !act(s.game, k, a)) return false; s.acts.push({ s: k, a }); s.until = now + STEP_MS; if (s.game.ph === 'end') stop(s, null); return true; };
export function tcgStep(st: TcgRoomState, host: string, from: string, d: PartyMsg, here: string[], now: number, rnd = Math.random): TcgRoomState | null {
  const s = structuredClone(st), k = s.in.indexOf(from) as Side | -1;
  switch (d.t) {
    case 'tc-hello': { if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20); if (!s.players.includes(from) && s.players.length < TCG_PLAYERS && s.phase !== 'play') s.players.push(from); const q = cleanSeat(d.seat, s.names[from] ?? from); if (q && s.phase !== 'play') { s.seat[from] = q; s.ready = s.ready.filter(p => p !== from); } return s; }
    case 'tc-ready': if (s.phase === 'play' || !s.players.includes(from) || !s.seat[from]) return null; s.ready = s.ready.filter(p => p !== from); if (d.on) s.ready.push(from);
      if (s.players.length === TCG_PLAYERS && s.players.every(p => s.ready.includes(p) && here.includes(p))) { s.phase = 'play'; s.in = [...s.players]; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.gave = null; s.acts = []; const q = s.in.map(p => s.seat[p]!); s.game = newGame([q[0]!.cards, q[1]!.cards], Math.floor(rnd() * 2 ** 32)); s.from = structuredClone(s.game); s.until = now + STEP_MS; } return s;
    case 'tc-act': if (s.phase !== 'play' || d.m !== s.match || k < 0 || (d.n !== s.acts.length && s.game?.ph !== 'setup')) return null; return typeof d.a === 'object' && d.a && step(s, k as Side, d.a as Act, now) ? s : null;
    case 'tc-give': if (s.phase !== 'play' || k < 0) return null; stop(s, from); return s;
    case 'tc-gone': if (from !== host || typeof d.who !== 'string') return null; if (s.phase === 'play') { if (!s.in.includes(d.who)) return null; stop(s, d.who); } s.players = s.players.filter(p => p !== d.who); s.ready = s.ready.filter(p => p !== d.who); return s;
    case 'tc-bye': if (!s.players.includes(from)) return null; if (s.phase === 'play' && k >= 0) stop(s, from); s.players = s.players.filter(p => p !== from); s.ready = s.ready.filter(p => p !== from); return s;
    default: return null;
  }
}
/** Too long at one step: the computer takes it for them (one step, so nobody loses a turn by a phone call). */
export function tcgTick(st: TcgRoomState, _here: string[], now: number): TcgRoomState | null { if (st.phase !== 'play' || !st.game || now < st.until) return null; const s = structuredClone(st); let ok = false; for (const k of toAct(s.game!)) ok = step(s, k, s.game!.ph === 'play' ? { k: 'end' } : think(s.game!, k, 1, Math.random), now) || ok; return ok ? s : null; }
/** the winner's name: by the match, or by the other's leaving; '' = a draw */
export const tcgWinner = (st: TcgRoomState): string => (st.gave ? st.in.find(p => p !== st.gave) ?? '' : st.game?.win === 0 || st.game?.win === 1 ? st.in[st.game.win] ?? '' : '');
export const validTcg = (x: unknown): x is TcgRoomState => { const s = x as TcgRoomState; return !!s && Array.isArray(s.players) && Array.isArray(s.ready) && Array.isArray(s.in) && Array.isArray(s.acts) && !!s.names && !!s.seat && typeof s.match === 'string' && ['lobby', 'play', 'end'].includes(s.phase) && (s.phase !== 'play' || (s.game?.v === 2 && !!s.from)); };
