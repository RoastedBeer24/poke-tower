// 포켓몬 카드 배틀: where everything lies on the table (table units, my side at the bottom) and how it gets there. Pure; both pictures (3D and flat) ask here.
export interface Lay { key: string; /** the card it is; null = face down */ id: string | null; shiny?: boolean; /** the species it looks like now */ look?: string; x: number; y: number; k: number; /** degrees it lies turned */ turn?: number; /** height over the cloth */ z?: number }
export interface Pose { x: number; y: number; z: number; k: number; turn: number }
export const CW = 0.47, CH = CW * 1.4;
/** the six places of a side: 0 = in front, 1-5 = the bench behind it; the other side's lie the same way round (the bench fills from the middle) */
export const PLACES: [number, number, number][] = [[0, -0.312, 0.79], ...[0, -1, 1, -2, 2].map((i): [number, number, number] => [i * 0.36, -0.835, 0.52])];
export const spotOf = (mine: boolean, at: number): [number, number, number] => { const [x, y, k] = PLACES[at]!; return [x, mine ? y : -y, k]; };
export const PILE_K = 0.52, DECK_AT = (mine: boolean): [number, number] => [1.24, mine ? -0.835 : 0.835], TRASH_AT = (mine: boolean): [number, number] => [1.6, mine ? -0.835 : 0.835];
/** where the weather and the field are written, where the other's hand lies */
export const SKY_AT: [number, number] = [1.38, -0.12], HAND_AT: [number, number] = [1.12, 0.33];
const smooth = (u: number) => u * u * (3 - 2 * u);
export class Ways {
  private m = new Map<string, { a: Pose; b: Pose; t0: number; t1: number; lay: Lay }>(); private bumps: { key: string; dx: number; dy: number; t0: number; kind: 'go' | 'shake' }[] = []; end = 0;
  /** Lay it out anew: what is new comes from `from(key)`. */
  set(list: Lay[], now: number, from: (l: Lay) => Partial<Pose> | null, still: boolean) {
    const next = new Map<string, { a: Pose; b: Pose; t0: number; t1: number; lay: Lay }>();
    for (const l of list) { const b: Pose = { x: l.x, y: l.y, z: l.z ?? 0, k: l.k, turn: l.turn ?? 0 }, was = this.m.get(l.key), f = was ? this.at(l.key, now, true)! : { ...b, ...(from(l) ?? {}) }, same = Math.abs(f.x - b.x) + Math.abs(f.y - b.y) + Math.abs(f.k - b.k) + Math.abs(f.turn - b.turn) + Math.abs(f.z - b.z) < 1e-3; if (still || same) next.set(l.key, { a: b, b, t0: now, t1: now, lay: l }); else if (was && Math.abs(was.b.x - b.x) + Math.abs(was.b.y - b.y) < 1e-6 && was.t1 > now) next.set(l.key, { ...was, b, lay: l }); else { next.set(l.key, { a: f, b, t0: now, t1: now + 0.38, lay: l }); this.end = Math.max(this.end, now + 0.38); } }
    this.m = next;
  }
  /** a lunge at the other side (`go`) or a jolt (`shake`) */
  bump(key: string, kind: 'go' | 'shake', now: number, dy: number, dx = 0) { this.bumps = this.bumps.filter(b => now - b.t0 < 0.6); this.bumps.push({ key, kind, dx, dy, t0: now }); this.end = Math.max(this.end, now + 0.55); }
  lays() { return [...this.m.values()].map(x => x.lay); }
  at(key: string, now: number, plain = false): Pose | null {
    const w = this.m.get(key); if (!w) return null; const u = w.t1 > w.t0 ? Math.min(1, Math.max(0, (now - w.t0) / (w.t1 - w.t0))) : 1, v = smooth(u), p: Pose = { x: w.a.x + (w.b.x - w.a.x) * v, y: w.a.y + (w.b.y - w.a.y) * v, z: w.a.z + (w.b.z - w.a.z) * v + Math.sin(u * Math.PI) * 0.22 * (Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) > 0.05 ? 1 : 0), k: w.a.k + (w.b.k - w.a.k) * v, turn: w.a.turn + (w.b.turn - w.a.turn) * v };
    if (!plain) for (const b of this.bumps) if (b.key === key) { const q = (now - b.t0) / (b.kind === 'go' ? 0.42 : 0.4); if (q < 0 || q > 1) continue; if (b.kind === 'go') { const s = q < 0.45 ? smooth(q / 0.45) : 1 - smooth((q - 0.45) / 0.55); p.x += b.dx * s; p.y += b.dy * s; p.z += 0.2 * s; } else { p.x += Math.sin(q * 26) * 0.035 * (1 - q); p.z += 0.03 * (1 - q); } }
    return p;
  }
}
