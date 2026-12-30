// 포켓몬 리듬 스테이지 · 친구와 함께: 2-4 players on the same song at once, each at a level of their own; the most points win. Pure rules for ui/multi/party.ts:
// lobby → load (everybody's device fetches the song) → play (it starts for all at `at` of the host's clock) → end.
import { songOf, SONG_IDS, type Level, type RhythmResult } from './rhythm';
import type { PartyMsg, PartyState } from '../../ui/multi/party';

export interface RhythmState extends PartyState {
  phase: 'lobby' | 'load' | 'play' | 'end'; song: string; levels: Record<string, Level>; /** who dances for each */ mons: Record<string, { sp: string; shiny?: boolean }>;
  match: string; at: number; until: number; ready: string[]; away: string[]; /** those in the match */ in: string[]; done: Record<string, RhythmResult>;
}
export const RHYTHM_PLAYERS = 4, LOAD_MS = 20_000, LEAD_MS = 3500, GRACE_MS = 9000;
export const freshRhythm = (me: string, name: string): RhythmState => ({ players: [me], names: { [me]: name }, v: 0, phase: 'lobby', song: SONG_IDS[0]!, levels: { [me]: 1 }, mons: {}, match: '', at: 0, until: 0, ready: [], away: [], in: [], done: {} });
const busy = (s: RhythmState) => s.phase === 'load' || s.phase === 'play';
export const rhythmRank = (s: RhythmState) => { const l = s.in.filter(p => s.done[p]).map(p => ({ p, r: s.done[p]! })).sort((a, b) => b.r.score - a.r.score); return l.map(x => ({ ...x, place: 1 + l.filter(y => y.r.score > x.r.score).length })); };
const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
export function cleanResult(x: unknown, song: string, level: Level): RhythmResult | null {
  const r = x as RhythmResult; if (!r || r.song !== song || r.level !== level || !num(r.score, 0, 1_000_000) || !num(r.acc, 0, 1) || !num(r.combo, 0, 5000) || !num(r.notes, 1, 5000) || !r.tally || !(['perfect', 'great', 'good', 'miss'] as const).every(k => num(r.tally[k], 0, 5000))) return null;
  return { song, level, score: Math.round(r.score), acc: r.acc, combo: r.combo, notes: r.notes, tally: { perfect: r.tally.perfect, great: r.tally.great, good: r.tally.good, miss: r.tally.miss } };
}
const go = (s: RhythmState, now: number) => { s.phase = 'play'; s.at = now + LEAD_MS; s.until = s.at + songOf(s.song)!.end * 1000 + GRACE_MS; };
const settle = (s: RhythmState, now: number) => {
  const on = s.in.filter(p => !s.away.includes(p));
  if (s.phase === 'load' && on.length && on.every(p => s.ready.includes(p))) go(s, now);
  else if (s.phase === 'play' && on.every(p => s.done[p])) s.phase = 'end';
};
export function rhythmStep(st: RhythmState, host: string, from: string, d: PartyMsg, here: string[], now: number, rnd = Math.random): RhythmState | null {
  const s = structuredClone(st);
  switch (d.t) {
    case 'ry-hello': {
      if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20);
      const m = d.mon as { sp?: unknown; shiny?: unknown } | undefined; if (m && typeof m.sp === 'string' && /^[a-z0-9]{2,40}$/.test(m.sp)) s.mons[from] = { sp: m.sp, ...(m.shiny ? { shiny: true } : {}) };
      s.away = s.away.filter(p => p !== from); if (!s.players.includes(from) && s.players.length < RHYTHM_PLAYERS && !busy(s)) { s.players.push(from); s.levels[from] ??= 1; } return s;
    }
    case 'ry-song': if (from !== host || busy(s) || typeof d.id !== 'string' || !songOf(d.id)) return null; s.song = d.id; if (s.phase === 'end') s.phase = 'lobby'; return s;
    case 'ry-level': if (busy(s) || !s.players.includes(from) || ![0, 1, 2].includes(d.n as number)) return null; s.levels[from] = d.n as Level; return s;
    case 'ry-start':
      if (from !== host || busy(s)) return null; s.players = s.players.filter(p => here.includes(p)); if (s.players.length < 2) return null;
      s.phase = 'load'; s.in = [...s.players]; s.ready = []; s.away = []; s.done = {}; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.until = now + LOAD_MS; return s;
    case 'ry-ready': if (s.phase !== 'load' || d.m !== s.match || !s.in.includes(from) || s.ready.includes(from)) return null; s.ready.push(from); settle(s, now); return s;
    case 'ry-done': { if (s.phase !== 'play' || d.m !== s.match || !s.in.includes(from) || s.done[from]) return null; const r = cleanResult(d.r, s.song, s.levels[from] ?? 1); if (!r) return null; s.done[from] = r; settle(s, now); return s; }
    case 'ry-gone': if (from !== host || typeof d.who !== 'string') return null; if (busy(s)) { s.away.push(d.who); settle(s, now); } else s.players = s.players.filter(p => p !== d.who); return s;
    case 'ry-bye': if (!s.players.includes(from)) return null; s.players = s.players.filter(p => p !== from); s.in = s.in.filter(p => p !== from || s.done[p]); settle(s, now); return s;
    default: return null;
  }
}
/** Whoever could not fetch the song in time starts late; a song over for longer than `GRACE_MS` is over for all. */
export function rhythmTick(st: RhythmState, _here: string[], now: number): RhythmState | null { if (!busy(st) || now < st.until) return null; const s = structuredClone(st); if (s.phase === 'load') go(s, now); else s.phase = 'end'; return s; }
export const validRhythm = (x: unknown): x is RhythmState => { const s = x as RhythmState; return !!s && Array.isArray(s.players) && Array.isArray(s.in) && Array.isArray(s.ready) && Array.isArray(s.away) && !!s.names && !!s.levels && !!s.mons && !!s.done && typeof s.at === 'number' && typeof s.until === 'number' && !!songOf(s.song) && ['lobby', 'load', 'play', 'end'].includes(s.phase); };
