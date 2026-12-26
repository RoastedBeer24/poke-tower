// 찌리리공 골프 · 친구와 함께: 2-6 players on the same hole at once, each hitting their own ball (nobody waits for a turn; the balls don't
// touch). The host moves everybody on when all are in, given up or the hole's time is over; fewest strokes over the course wins. Pure rules
// for ui/multi/party.ts; no TP.
import { COURSES, courseOf, GOLF_BALLS, maxStrokes } from './golf';
import type { PartyMsg, PartyState } from '../../ui/multi/party';

export interface GolfState extends PartyState { balls: Record<string, number>; course: string; phase: 'lobby' | 'play' | 'show' | 'end'; hole: number; /** strokes by hole; null = still playing it */ scores: Record<string, (number | null)[]>; /** the hole's end, or the end of the pause after it */ until: number; match: string; away: string[] }
export const GOLF_PLAYERS = 6, HOLE_MS = 120_000, SHOW_MS = 4500;
export const freshGolf = (me: string, name: string): GolfState => ({ players: [me], names: { [me]: name }, balls: { [me]: 0 }, course: 'green', phase: 'lobby', hole: 0, scores: {}, until: 0, match: '', away: [], v: 0 });
export const golfTotal = (st: GolfState, p: string) => (st.scores[p] ?? []).reduce<number>((s, n) => s + (n ?? 0), 0);
/** Places, best first (equal strokes share one). */
export const golfRank = (st: GolfState) => { const l = st.players.filter(p => st.scores[p]).map(p => ({ p, n: golfTotal(st, p) })).sort((a, b) => a.n - b.n); return l.map(x => ({ ...x, place: 1 + l.filter(y => y.n < x.n).length })); };

export function golfStepRoom(st: GolfState, host: string, from: string, d: PartyMsg, here: string[], now: number, rnd = Math.random): GolfState | null {
  const s = structuredClone(st), par = () => courseOf(s.course).holes;
  const closeHole = () => { const h = par()[s.hole]!; for (const p of s.players) { const l = (s.scores[p] ??= par().map(() => null)); for (let i = 0; i <= s.hole; i++) l[i] ??= maxStrokes(i === s.hole ? h : par()[i]!); } s.phase = 'show'; s.until = now + SHOW_MS; };
  const settle = () => { if (s.phase === 'play' && s.players.every(p => s.scores[p]?.[s.hole] != null || s.away.includes(p))) closeHole(); };
  switch (d.t) {
    case 'gf-hello': {
      if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20);
      if (Number.isInteger(d.ball) && GOLF_BALLS[d.ball as number]) s.balls[from] = d.ball as number;
      s.away = s.away.filter(p => p !== from);
      if (!s.players.includes(from) && s.players.length < GOLF_PLAYERS && (s.phase === 'lobby' || s.phase === 'end')) s.players.push(from);
      return s;
    }
    case 'gf-course': if (from !== host || s.phase === 'play' || s.phase === 'show' || !COURSES.some(c => c.id === d.id)) return null; s.course = d.id as string; return s;
    case 'gf-start':
      if (from !== host || s.phase === 'play' || s.phase === 'show') return null;
      s.players = s.players.filter(p => here.includes(p)); s.away = [];
      if (s.players.length < 2) return null;
      s.phase = 'play'; s.hole = 0; s.until = now + HOLE_MS; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.scores = Object.fromEntries(s.players.map(p => [p, par().map(() => null)]));
      return s;
    case 'gf-done': {
      const h = par()[s.hole], l = s.scores[from];
      if (s.phase !== 'play' || d.m !== s.match || d.hole !== s.hole || !h || !l || l[s.hole] != null || !Number.isInteger(d.n) || (d.n as number) < 1 || (d.n as number) > maxStrokes(h)) return null;
      l[s.hole] = d.n as number; settle();
      return s;
    }
    case 'gf-gone': if (from !== host || typeof d.who !== 'string') return null; if (s.phase === 'play' || s.phase === 'show') { s.away.push(d.who); settle(); } else s.players = s.players.filter(p => p !== d.who); return s;
    case 'gf-bye':
      if (!s.players.includes(from)) return null;
      s.players = s.players.filter(p => p !== from); delete s.scores[from];
      if (s.players.length < 2 && (s.phase === 'play' || s.phase === 'show')) s.phase = 'end'; else settle();
      return s;
    default: return null;
  }
}
export function golfTick(st: GolfState, _here: string[], now: number): GolfState | null {
  if ((st.phase !== 'play' && st.phase !== 'show') || now < st.until) return null;
  const s = structuredClone(st), holes = courseOf(s.course).holes;
  if (s.phase === 'play') { for (const p of s.players) if (s.scores[p]) s.scores[p]![s.hole] ??= maxStrokes(holes[s.hole]!); s.phase = 'show'; s.until = now + SHOW_MS; return s; }
  if (s.hole + 1 >= holes.length) { s.phase = 'end'; return s; }
  s.hole++; s.phase = 'play'; s.until = now + HOLE_MS;
  return s;
}
export const validGolf = (x: unknown): x is GolfState => { const s = x as GolfState; return !!s && Array.isArray(s.players) && typeof s.names === 'object' && typeof s.scores === 'object' && COURSES.some(c => c.id === s.course) && Number.isInteger(s.hole) && s.hole >= 0 && s.hole < 9 && typeof s.until === 'number' && ['lobby', 'play', 'show', 'end'].includes(s.phase); };
