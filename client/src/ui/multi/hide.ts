// 메타몽 숨바꼭질 · 친구와 함께: the room (rules game/games/hide.ts, the room itself party.ts). Where everybody stands goes straight between the
// players ('hd-at': tile, direction, what they are dressed as), one message a step.
import { makeParty } from './party';
import { freshHide, hideRank, hideStepRoom, hideTick, kindsOf, hideMap, PACE, seekerOf, STEP, validHide, type Dir, type HideState } from '../../game/games/hide';
import { newWalker, stepTo, type Walker } from '../components/games/hideWalk';
import { updateSlot } from '../save';
import { currentSlot } from '../store';
import { noteStat } from '../../game/stats';
import { heroOf } from '../avatars';

export const walkers = new Map<string, Walker>();
const counted = new Set<string>();
export const hideRoom = makeParty<HideState>({
  kind: 'hide', tag: 'hd', fresh: freshHide, step: hideStepRoom, tick: hideTick, valid: validHide,
  hello: () => ({ look: heroOf(currentSlot().meta) }),
  onState(st, was, me) {
    if (st.match !== was?.match || st.round !== was?.round) walkers.clear();
    const note = (k: string, stat: string) => { if (counted.has(k)) return; counted.add(k); updateSlot(s => noteStat(s.meta, stat)); };
    if (st.phase === 'seek' && me in st.score) note(st.match, 'hide:online');
    if (st.phase === 'end' && st.match && hideRank(st).length > 1 && hideRank(st).some(r => r.p === me && r.place === 1)) note(st.match + ':w', 'hide:online:win');
  },
  onMsg(from, d, st) {
    const { x, y, dir, kind } = d as Record<string, unknown>;
    if (d.t !== 'hd-at' || d.m !== st.match || d.r !== st.round || !Number.isInteger(x) || !Number.isInteger(y) || (x as number) < 0 || (y as number) < 0 || (x as number) > 99 || (y as number) > 99 || typeof dir !== 'string' || !(dir in STEP) || typeof kind !== 'string') return;
    const seeks = seekerOf(st) === from, k = seeks ? 'seek' : kindsOf(hideMap(st.map)).includes(kind) ? kind : null;
    if (!k) return;
    let w = walkers.get(from); if (!w) { w = newWalker(x as number, y as number, k); walkers.set(from, w); }
    w.kind = k; if (w.x !== x || w.y !== y) stepTo(w, x as number, y as number, dir as Dir, seeks ? PACE.seek : PACE.hide, performance.now()); else w.dir = dir as Dir;
  },
});
