// 포켓몬 카드 배틀: where everything lies on the table (table units, my side at the bottom) and how it gets there. Pure; both pictures (3D and flat) ask here.
export interface Lay { key: string; /** the card it is; null = face down */ id: string | null; shiny?: boolean; /** the species it looks like now */ look?: string; x: number; y: number; k: number; /** degrees it lies turned */ turn?: number; /** height over the cloth */ z?: number }
export interface Pose { x: number; y: number; z: number; k: number; turn: number }
export const CW = 0.47, CH = CW * 1.4;
/** How the table is laid: `wide` (a PC, a phone held sideways) or `tall` (a phone held upright: the bench as wide as the screen, the piles beside the one in front). The other side's lie the same way round. */
export interface Table { /** 0 = in front, 1-5 = the bench behind it (it fills from the middle): x, y, size */ places: [number, number, number][]; pileK: number; deck: [number, number]; trash: [number, number]; /** where the weather and the field are written */ sky: [number, number]; /** where the other's hand lies; null = not drawn */ hand: [number, number] | null; /** half of what must be seen: width, height */ half: [number, number] }
const row = (step: number, y: number, k: number): [number, number, number][] => [0, -1, 1, -2, 2].map(i => [i * step, y, k]);
export const TABLES: Record<'wide' | 'tall', Table> = {
  wide: { places: [[0, -0.3, 0.75], ...row(0.36, -0.855, 0.52)], pileK: 0.52, deck: [1.2, -0.8], trash: [1.56, -0.8], sky: [1.38, -0.12], hand: [1.12, 0.33], half: [1.86, 1.1] },
  tall: { places: [[0, -0.388, 0.94], ...row(0.375, -1.09, 0.7)], pileK: 0.58, deck: [0.72, -0.44], trash: [-0.72, -0.44], sky: [0.64, 0], hand: null, half: [0.95, 1.37] },
};
export const spotOf = (T: Table, mine: boolean, at: number): [number, number, number] => { const [x, y, k] = T.places[at]!; return [x, mine ? y : -y, k]; };
/** a pile's middle, and where its number stands: below it, never on it */
export const deckAt = (T: Table, mine: boolean): [number, number] => [T.deck[0], mine ? T.deck[1] : -T.deck[1]], trashAt = (T: Table, mine: boolean): [number, number] => [T.trash[0], mine ? T.trash[1] : -T.trash[1]], underPile = (T: Table, p: [number, number]): [number, number] => [p[0], p[1] - CH * T.pileK / 2 - 0.015];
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
