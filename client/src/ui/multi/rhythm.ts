// 포켓몬 리듬 스테이지 · 친구와 함께: the room (rules game/games/rhythmRoom.ts, the room itself party.ts). Everybody plays the song on their own device; the others' points
// come by 'ry-now' four times a second and are only shown.
import { makeParty } from './party';
import { freshRhythm, rhythmRank, rhythmStep, rhythmTick, validRhythm, type RhythmState } from '../../game/games/rhythmRoom';
import { updateSlot } from '../save';
import { currentSlot } from '../store';
import { noteStat } from '../../game/stats';
import { teamOf } from '../../game/games/rhythmTeam';

export const live = new Map<string, { score: number; combo: number }>();
const hello = () => { const m = teamOf(currentSlot().meta)[0]!; return { mon: { sp: m.sp, ...(m.shiny ? { shiny: true } : {}) } }; };
const counted = new Set<string>();
export const rhythmRoom = makeParty<RhythmState>({
  kind: 'rhythm', tag: 'ry', fresh: freshRhythm, step: rhythmStep, tick: rhythmTick, valid: validRhythm,
  hello,
  onState(st, was, me) {
    if (st.match !== was?.match) live.clear();
    // one who came in the middle of a song takes a place as it ends
    if (was && (was.phase === 'play' || was.phase === 'load') && (st.phase === 'end' || st.phase === 'lobby') && !st.players.includes(me)) rhythmRoom.send({ t: 'ry-hello', name: st.names[me] ?? currentSlot().character.name, ...hello() });
    const note = (k: string, stat: string) => { if (counted.has(k)) return; counted.add(k); updateSlot(s => noteStat(s.meta, stat)); };
    if (st.phase === 'end' && st.match && st.done[me] && st.in.length > 1) { note(st.match, 'rhythm:online'); if (rhythmRank(st).some(r => r.p === me && r.place === 1)) note(st.match + ':w', 'rhythm:online:win'); }
  },
  onMsg(from, d, st) { if (d.t === 'ry-now' && d.m === st.match && typeof d.s === 'number' && typeof d.c === 'number' && Number.isFinite(d.s + d.c)) live.set(from, { score: Math.max(0, Math.min(1_000_000, Math.round(d.s))), combo: Math.max(0, Math.round(d.c)) }); },
});
