// 오토배틀: the fields a game is played on, in the shared battle's own form (front maps.ts: `.` ground one stands on and foes walk
// over, `:` road only, `^` 언덕 for those who stand high, R where foes come in, B what is defended). The cells come from
// tools/autoplaces/maps.mjs, which also draws the pictures (public/front/auto/<id>.png) with the tower defense's painter, so the
// picture and the cells are one thing. The first is the shared `meadow`, cell for cell.
import data from '../../../data/automaps.json';
import { mapProblem, type FrontMap } from '../front';

export const FIELDS = data as unknown as FrontMap[];
for (const f of FIELDS) { const why = mapProblem(f); if (why) throw new Error(`auto field ${f.id}: ${why}`); }
export const FIELD_IDS = FIELDS.map(f => f.id);
export const fieldOfId = (id: string): FrontMap => FIELDS.find(f => f.id === id) ?? FIELDS[0]!;
