// 시공의 미궁 · 둘이서: the room (party.ts) keeps who plays which Pokemon at which difficulty; the run itself goes straight between the two (`mz-h` from whoever runs it, `mz-g` from the friend: game/games/maze/net.ts).
// Whoever is left when the other goes (8-10 s away, or 나가기) plays on alone: the runner drops its friend; the friend goes on from its own copy, at the start of the room it was in, and leaves the room
// (so a host that comes back finds nobody waiting, and nothing it does touches the run going on elsewhere).
import { makeParty, type PartyMsg, type PartyState } from './party';
import { getRoom } from '../../net/room';
import { Guest, Host, Solo, type Drive, type GuestMsg, type HostMsg } from '../../game/games/maze/net';
import { lineOf, lineOk } from '../../game/games/maze/boons';
import { MAX_ASC, newRun } from '../../game/games/maze/run';
import { openHeroes, ascOpen } from '../../game/games/maze/run';
import { currentSlot } from '../store';
import { edition, gameId, mazeOf, setEdition, type Ed } from '../../game/games/maze/edition';

export interface MazeState extends PartyState { phase: 'lobby' | 'play'; lines: Record<string, string>; asc: number; tops: Record<string, number>; runner: string; match: string; seed: number }
const line = lineOk;
export const freshMaze = (me: string, name: string): MazeState => ({ players: [me], names: { [me]: name }, phase: 'lobby', lines: {}, asc: 0, tops: {}, runner: '', match: '', seed: 1, v: 0 });
export function mazeStep(st: MazeState, host: string, from: string, d: PartyMsg, here: string[], _now: number, rnd = Math.random): MazeState | null {
  const s = structuredClone(st), out = (p: string) => { s.players = s.players.filter(q => q !== p); if (s.phase === 'play') { if (!s.players.length) s.phase = 'lobby'; else if (s.runner === p) s.runner = s.players[0]!; } return s; };
  switch (d.t) {
    case 'mz-hello': if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20); if (line(d.line)) s.lines[from] ??= d.line; if (typeof d.top === 'number' && Number.isFinite(d.top)) s.tops[from] = Math.max(0, Math.min(MAX_ASC, Math.floor(d.top))); if (!s.players.includes(from) && s.players.length < 2 && s.phase === 'lobby') s.players.push(from); return s;
    case 'mz-line': if (s.phase !== 'lobby' || !s.players.includes(from) || !line(d.line)) return null; s.lines[from] = d.line; return s;
    case 'mz-asc': if (s.phase !== 'lobby' || from !== host || typeof d.n !== 'number' || !Number.isInteger(d.n) || d.n < 0 || d.n > Math.max(0, ...s.players.map(p => s.tops[p] ?? 0))) return null; s.asc = d.n; return s;
    case 'mz-start': if (s.phase !== 'lobby' || from !== host || s.players.length < 2 || !s.players.every(p => (p === host || here.includes(p)) && s.lines[p])) return null; s.players = [host, ...s.players.filter(p => p !== host)]; s.phase = 'play'; s.runner = host; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.seed = 1 + Math.floor(rnd() * 2 ** 30); return s;
    case 'mz-over': if (s.phase !== 'play' || d.m !== s.match || !s.players.includes(from)) return null; s.phase = 'lobby'; s.runner = ''; return s;
    case 'mz-bye': return out(from); case 'mz-gone': return from === host && typeof d.who === 'string' ? out(d.who) : null;
    default: return null;
  }
}
export const validMaze = (x: unknown): x is MazeState => { const s = x as MazeState; return !!s && Array.isArray(s.players) && [s.names, s.lines, s.tops].every(o => !!o && typeof o === 'object') && ['lobby', 'play'].includes(s.phase) && typeof s.v === 'number' && typeof s.asc === 'number'; };

/** The run in hand: what this device plays, for which match. */
export const link: { match: string; drive: Drive | null; mate: string } = { match: '', drive: null, mate: '' };
export function onMazeState(st: MazeState, me: string, ed: Ed = 1) {
  setEdition(ed);
  if (st.phase === 'play' && st.players.includes(me) && link.match !== st.match) {
    link.match = st.match; link.mate = st.players.find(p => p !== me) ?? '';
    const to = link.mate; if (st.runner === me) { if (to) link.drive = new Host(newRun(st.seed, st.players.map(p => st.lines[p]!), st.asc), m => { getRoom()?.send({ t: 'mz-h', m: st.match, d: m }, to); }); } else link.drive = new Guest(m => { getRoom()?.send({ t: 'mz-g', m: st.match, d: m }, st.runner); });
  } else if (st.phase === 'play' && link.match === st.match && link.mate && !st.players.includes(link.mate)) alone();
  else if (st.phase === 'play' && link.match === st.match && link.mate && !st.players.includes(me)) alone();
  else if (st.phase === 'lobby' && link.mate && link.drive instanceof Guest && link.drive.on && link.drive.r.state === 'room') alone();   // its runner started afresh (a reload)
}
/** The friend is gone for good. */
export function alone() {
  const d = link.drive, at = edition(); link.mate = ''; if (d instanceof Host) d.drop(); else if (d instanceof Guest) { if (!d.on) { link.drive = null; return; } const r = structuredClone(d.r); r.ps = [r.ps[1] ?? r.ps[0]!]; for (const w of r.shop) if (w.by) w.by = [w.by[1] ?? false]; link.drive = new Solo(r); setTimeout(() => { if (roomOf(at).get().code) roomOf(at).leave(); }); }
}
let missing = 0;
/** Four times a second on the screen: the friend of a run whose runner is not there (or who is cut off itself) doesn't wait for the server to hand the room over. */
export function watchMate(there: boolean, now = Date.now()) { if (!(link.drive instanceof Guest) || !link.mate || there) { missing = 0; return; } missing ||= now; if (now - missing >= 10000) { missing = 0; alone(); } }
const open = (ed: Ed) => makeParty<MazeState>({
  kind: gameId(ed), tag: ed === 2 ? 'mz2' : 'mz', fresh: freshMaze, step: mazeStep, valid: validMaze,
  hello: () => { setEdition(ed); const m = currentSlot().meta, z = mazeOf(m), l = openHeroes(m); return { line: lineOk(z.start) && l.some(h => h.id === lineOf(z.start!)[0]) ? z.start : l[0]!.id, top: z.top ?? 0 }; },
  onState: (st, _was, me) => onMazeState(st, me, ed),
  onMsg(from, d, st) {
    if (d.m !== st.match || d.m !== link.match || from !== link.mate) return;
    if (d.t === 'mz-g' && link.drive instanceof Host) link.drive.hear(d.d as GuestMsg); else if (d.t === 'mz-h' && link.drive instanceof Guest) link.drive.hear(d.d as HostMsg);
  },
});
export const mazeRoom = open(1), maze2Room = open(2), roomOf = (ed: Ed) => (ed === 2 ? maze2Room : mazeRoom);
export function leaveMaze(ed: Ed = 1) { link.match = ''; link.drive = null; link.mate = ''; roomOf(ed).leave(); }
void ascOpen;
