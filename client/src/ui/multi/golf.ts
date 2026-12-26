// 찌리리공 골프 · 친구와 함께: the room (rules game/games/golfRoom.ts, the room itself party.ts). Every player steps their own ball; the others'
// balls are only drawn, from 'gf-ball' (x, y, about 12 a second while one rolls).
import { makeParty } from './party';
import { freshGolf, golfRank, golfStepRoom, golfTick, validGolf, type GolfState } from '../../game/games/golfRoom';
import { updateSlot } from '../save';
import { currentSlot } from '../store';
import { noteStat } from '../../game/stats';

export interface OtherBall { x: number; y: number; tx: number; ty: number; hole: number }
export const others = new Map<string, OtherBall>();
const counted = new Set<string>();
export const golfRoom = makeParty<GolfState>({
  kind: 'golf', tag: 'gf', fresh: freshGolf, step: golfStepRoom, tick: golfTick, valid: validGolf,
  hello: () => ({ ball: currentSlot().meta.golf?.ball ?? 0 }),
  onState(st, was, me) {
    if (st.match !== was?.match || st.hole !== was?.hole) others.clear();
    const note = (k: string, stat: string) => { if (counted.has(k)) return; counted.add(k); updateSlot(s => noteStat(s.meta, stat)); };
    if (st.phase === 'play' && st.scores[me]) note(st.match, 'golf:online');
    if (st.phase === 'end' && st.match && st.players.length > 1 && golfRank(st).some(r => r.p === me && r.place === 1)) note(st.match + ':w', 'golf:online:win');
  },
  onMsg(from, d, st) {
    if (d.t !== 'gf-ball' || d.hole !== st.hole || typeof d.x !== 'number' || typeof d.y !== 'number' || !Number.isFinite(d.x + d.y)) return;
    const o = others.get(from);
    if (o && o.hole === d.hole) { o.tx = d.x; o.ty = d.y; if (Math.hypot(o.x - d.x, o.y - d.y) > 4) { o.x = d.x; o.y = d.y; } } else others.set(from, { x: d.x, y: d.y, tx: d.x, ty: d.y, hole: st.hole });
  },
});
