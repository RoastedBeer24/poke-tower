// How the tiles lie and move on the 3D 마작 table (ui/components/games/Mahjong3d.tsx). Pure: the rules (mahjong.ts) have already decided everything; `mjLay` says where each tile of a state lies, a `MjBoard` works out the ways
// from the last state. A tile nobody may see has no face here (`t` is missing until it is turned).
import type { MjState } from './mahjong';

export const TW = 0.084, TH = 0.114, TD = 0.066, GAP = 0.003;
/** where things lie, from the table's middle outward */
export const RIVER = 0.352, WALL = 0.79, HAND = 0.95, EDGE = 1.08;
/** `u`, `v`: along the seat's side to its right, and from the middle toward it; `tip`: 0 = lies face up, a quarter turn = stands with its face to its owner, half a turn = lies face down; `turn`: turned on the table */
export interface TilePose { x: number; y: number; z: number; tip: number; turn: number }
export interface Piece { id: string; t?: number; at: TilePose; /** where it is born (else it is simply there) */ from?: TilePose; /** seconds it waits */ wait?: number }
const UP = Math.PI / 2;
/** seat 0 = me (south), 1 = to my right, 2 = across, 3 = to my left */
export function seatPose(seat: number, u: number, v: number, z: number, tip: number, turn = 0): TilePose { const a = seat * UP, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return { x: c * u + s * v, y: s * u - c * v, z, tip, turn: a + turn }; }
const flat = TD / 2, stand = TH / 2;
/** The `i`-th tile in the order they are drawn, of 136 in four walls of 17 pairs; the last 14 = the dead wall. */
export function wallPose(i: number): TilePose { const st = Math.floor(i / 2) + 9, side = Math.floor(st / 17) % 4, k = st % 17; return seatPose((4 - side) % 4, (8 - k) * (TW + GAP) - 0.05, WALL, flat + (i % 2 ? 0 : TD + 0.002), Math.PI); }
export const LIVE = 122;
/** the tile that shows the dora: on top, the third pair from the end */
export const DORA_AT = 130;
/** A seat's discards: six to a row, the riichi tile across; whatever comes after the third row goes on in it. */
export function riverPose(seat: number, i: number, riichi: number | null): TilePose {
  const row = Math.min(2, Math.floor(i / 6)), k = i - row * 6, r0 = row * 6, across = riichi !== null && riichi >= r0 && Math.min(2, Math.floor(riichi / 6)) === row, me = riichi === i, w = TW + GAP;
  const push = across && riichi! < i ? TH - TW : across && me ? (TH - TW) / 2 : 0;
  return seatPose(seat, (k - 2.5) * w + push, RIVER + row * (TH + GAP) + (me ? (TH - TW) / 2 : 0), flat, 0, me ? UP : 0);
}
export const handPose = (seat: number, i: number, open = false): TilePose => seatPose(seat, (i - 6) * (TW + GAP) + (i > 12 ? 0.03 : 0), HAND + (open ? 0.02 : 0), open ? flat : stand, open ? 0 : UP);
/** my own hand is held in front of the table: tiles come from there and go there */
export const minePose = (i: number): TilePose => seatPose(0, (i - 6) * 0.1, EDGE + 0.1, 0.14, 0.5);
/** the stick laid down for a riichi */
export const stickPose = (seat: number): TilePose => seatPose(seat, 0, 0.23, 0.008, 0);

/** Everything on the table for a state (`null` = the walls alone). */
export function mjLay(s: MjState | null): Piece[] {
  const out: Piece[] = [], drawn = s ? LIVE - s.wall.length : 0;
  for (let i = drawn; i < 136; i++) { const at = wallPose(i); out.push(s && i === DORA_AT ? { id: `w${i}`, t: s.dora[0]!, at: { ...at, tip: 0 } } : { id: `w${i}`, at }); }
  if (!s) return out;
  for (let seat = 1; seat < 4; seat++) { const o = s.over, open = o ? (o.winner === seat ? o.hand! : s.hands[seat]!) : null; for (let i = 0; i < (open?.length ?? 13); i++) out.push({ id: `h${seat}:${i}`, ...(open ? { t: open[i]! } : {}), at: handPose(seat, i, !!open) }); }
  for (let seat = 0; seat < 4; seat++) s.rivers[seat]!.forEach((t, i) => out.push({ id: `r${seat}:${i}`, t, at: riverPose(seat, i, s.riichi[seat]!) }));
  s.riichi.forEach((r, seat) => { if (r !== null) out.push({ id: `s${seat}`, at: stickPose(seat) }); });
  return out;
}

interface Way { t?: number; a: TilePose; b: TilePose; t0: number; t1: number; arc: number; /** gone when it is there */ last?: boolean }
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** the short way round */
const turnTo = (a: number, b: number) => { const T = Math.PI * 2; let d = (b - a) % T; if (d > Math.PI) d -= T; if (d < -Math.PI) d += T; return a + d; };
const same = (a: TilePose, b: TilePose) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) + Math.abs(a.tip - b.tip) + Math.abs(a.turn - b.turn) < 1e-4;
const FLY = 0.2, DEAL = 0.055;
export class MjBoard {
  tiles = new Map<string, Way>(); end = 0; /** when tiles are put down (for the sound) */ lands: number[] = [];
  private hand = 0;
  pose(id: string, now: number): TilePose | null { const w = this.tiles.get(id); if (!w) return null; const u = w.t1 > w.t0 ? Math.max(0, Math.min(1, (now - w.t0) / (w.t1 - w.t0))) : 1, k = ease(u); return { x: mix(w.a.x, w.b.x, k), y: mix(w.a.y, w.b.y, k), z: mix(w.a.z, w.b.z, k) + Math.sin(u * Math.PI) * w.arc, tip: mix(w.a.tip, w.b.tip, k), turn: mix(w.a.turn, turnTo(w.a.turn, w.b.turn), k) }; }
  /** has it lain down where it was to go and vanished (a drawn tile that is part of a hand now) */
  gone(id: string, now: number) { const w = this.tiles.get(id); return !w || (!!w.last && now >= w.t1); }
  /** What is to lie there now; `deal` = a new hand is dealt out. Returns when everything lies still. */
  set(list: Piece[], now: number, o: { still?: boolean; deal?: boolean; /** whose turn it was / is: who draws */ turn?: number } = {}): number {
    this.lands = []; const keep = new Set(list.map(p => p.id)); let end = now;
    for (const [id, w] of this.tiles) if (w.last && now >= w.t1) this.tiles.delete(id);
    if (o.still || o.deal || !this.tiles.size) this.tiles.clear();
    if (!this.tiles.size) {
      for (const p of list) this.tiles.set(p.id, { ...(p.t === undefined ? {} : { t: p.t }), a: p.at, b: p.at, t0: now, t1: now, arc: 0 });
      if (o.deal && !o.still) {
        // four tiles at a time out of the wall, seat after seat, three rounds and one more each
        const slot = (seat: number, i: number) => (i === 12 ? 12 : Math.floor(i / 4) * 4) + seat;
        for (const p of list) if (p.id[0] === 'h') { const seat = +p.id[1]!, i = +p.id.slice(3), t0 = now + 0.15 + slot(seat, i) * DEAL; this.tiles.set(p.id, { a: wallPose(slot(seat, i) * 3 % 52), b: p.at, t0, t1: t0 + 0.24, arc: 0.12 }); end = Math.max(end, t0 + 0.24); }
        for (let k = 0; k < 13; k++) { const t0 = now + 0.15 + (k === 12 ? 12 : Math.floor(k / 4) * 4) * DEAL; this.tiles.set(`m${k}`, { a: wallPose(k * 3), b: minePose(k), t0, t1: t0 + 0.24, arc: 0.12, last: true }); }
        this.lands.push(...[0, 4, 8, 12].map(k => now + 0.35 + k * DEAL));
      }
      this.end = end; return end;
    }
    const taken = [...this.tiles.keys()].filter(id => id[0] === 'w' && !keep.has(id) && !this.tiles.get(id)!.last), put = list.find(p => p.id[0] === 'r' && !this.tiles.has(p.id)), seat = put ? +put.id[1]! : -1; let t0 = now;
    // a drawn tile goes from the wall to whoever drew it (an AI's into the gap its discard leaves)
    this.hand = (this.hand * 5 + 3) % 13;
    for (const id of taken) { const w = this.tiles.get(id)!, who = o.turn ?? seat, b = who > 0 ? handPose(who, put && seat === who ? this.hand : 13) : minePose(13); this.tiles.set(id, { a: w.b, b, t0, t1: t0 + FLY, arc: 0.1, last: true }); end = Math.max(end, t0 + FLY); if (put && seat === who) t0 += FLY * 0.8; }
    for (const id of [...this.tiles.keys()]) if (!keep.has(id) && !this.tiles.get(id)!.last) this.tiles.delete(id);
    for (const p of list) {
      const w = this.tiles.get(p.id);
      if (!w) {
        const s = +p.id[1]!, i = +p.id.slice(3), a = p.id[0] === 'h' ? handPose(s, i) : s === 0 ? minePose(p.id[0] === 's' ? 6 : 9) : handPose(s, p.id[0] === 's' ? 6 : this.hand);
        this.tiles.set(p.id, { ...(p.t === undefined ? {} : { t: p.t }), a, b: p.at, t0, t1: t0 + 0.24, arc: 0.09 }); end = Math.max(end, t0 + 0.24); if (p.id[0] === 'r') this.lands.push(t0 + 0.2); continue;
      }
      if (p.t !== undefined) w.t = p.t;
      if (!same(w.b, p.at)) { const a = this.pose(p.id, now)!, open = p.id[0] === 'h' ? 0.25 + +p.id.slice(3) * 0.03 : 0; this.tiles.set(p.id, { ...(w.t === undefined ? {} : { t: w.t }), a, b: p.at, t0: t0 + open, t1: t0 + open + 0.3, arc: 0.03 }); end = Math.max(end, t0 + open + 0.3); }
    }
    return (this.end = Math.max(this.end, end));
  }
}
