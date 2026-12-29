// The Pokemon of 포켓몬 파티: SpriteCollab's sheets the maze, the tower defense and the boss fights already use, taken together (about 770 kinds). Rows = eight directions, durations in 1/60 s.
import maze from '../../../data/mazemons.json';
import front from '../../../data/frontmons.json';
import legend from '../../../data/legendmons.json';
type Data = Record<string, [number, Record<string, number[]>]>;
const SETS: [string, Data][] = [['maze/mons', maze as unknown as Data], ['front/mons', front as unknown as Data], ['legend/mons', legend as unknown as Data]];
const BASE = import.meta.env.BASE_URL, pics = new Map<string, HTMLImageElement>();
const from = (sp: string): [string, Data[string]] | null => { for (const [dir, d] of SETS) if (d[sp]) return [dir, d[sp]!]; return null; };
/** every kind that can take part (species ids; forms included) */
export const PARTY_IDS: string[] = [...new Set(SETS.flatMap(([, d]) => Object.keys(d)))];
export const inParty = (sp: string) => !!from(sp);
export function monPicOf(sp: string): HTMLImageElement { let im = pics.get(sp); if (!im) { const f = from(sp) ?? from('eevee')!; im = new Image(); im.src = `${BASE}${f[0]}/${from(sp) ? sp : 'eevee'}.png`; pics.set(sp, im); } return im; }
export const okPic = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
/** its cell for a gesture at a time (s): where in the picture, how big, where the foot stands in it */
export interface Cel { sx: number; sy: number; w: number; h: number; ax: number; ay: number; len: number }
const LIKE: Record<string, string[]> = { shoot: ['shoot', 'attack'], swing: ['swing', 'attack'], hop: ['hop', 'walk'], charge: ['charge', 'idle'], sleep: ['sleep', 'idle'], hurt: ['hurt', 'idle'], attack: ['attack', 'swing', 'charge'], rotate: ['rotate', 'walk'] };
export function celOf(sp: string, anim: string, time: number, face: number, loop = true): Cel {
  const S = (from(sp) ?? from('eevee')!)[1][1], q = (LIKE[anim] ?? [anim]).map(a => S[a]).find(Boolean) ?? S.idle ?? S.walk!, [w, h, ax, ay, rows, top] = q as [number, number, number, number, number, number], d = q.slice(7), sum = d.reduce((s, v) => s + v, 0);
  let u = Math.max(0, time * 60), i = 0; if (loop) u %= sum; else u = Math.min(u, sum - 1); while (i < d.length - 1 && u >= d[i]!) u -= d[i++]!;
  const row = rows === 1 ? 0 : ((Math.round((Math.PI / 2 - face) / (Math.PI / 4)) % 8) + 8) % 8; return { sx: i * w, sy: top + row * h, w, h, ax, ay, len: sum / 60 };
}
/** 1 small, 2 middle, 3 big: only for the ring at its feet and the names over its head */
export const bulk = (sp: string) => { const c = celOf(sp, 'idle', 0, Math.PI / 2); return Math.max(8, Math.min(18, c.w * 0.3)); };
export const tallOf = (sp: string) => celOf(sp, 'idle', 0, Math.PI / 2).ay;
/** it has this gesture of its own (else celOf shows the nearest) */
export const hasAnim = (sp: string, a: string) => !!(from(sp) ?? from('eevee')!)[1][1][a];
