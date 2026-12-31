// The catch screen's place in the round (owner's call 2026-12-31: 포획 화면의 3D화): the very spot of the map where the Pokemon was met (game/catchSpot.ts), seen by an eye that looks along the ground (ui/scene/low.ts), the Pokemon and the balls as bodies.
// The throw's rules stay flat (game/catchThrow.ts: 180 x 320 units, z = 0 the player, 1 the Pokemon). `world` puts a point of that flat stage where the eye sees it at the depth the rules mean, so what is drawn and what is judged are one thing.
import { clutter, standSpot, EYE_ROWS, type SpotMap } from '../../../game/catchSpot';
import { CX, CY } from '../../../game/catchThrow';
import { heightCm } from '../../../game/catch';
import { DEN_AT } from '../../../game/raid/dens';
import { placeWeather, type WildPlace } from '../../../game/townLife';
import { gfxLevel } from '../../gfx';
import { HD_LEVEL, dimSky, hdSky } from '../../scene/hdSky';
import { hasBody, heldUp, layersOf, modelOf, mon3dOn, monId, type Layer, type Model } from '../../scene/mon3d';
import { newBody, type Body } from '../../scene/monBody';
import type { SceneLow } from '../../scene/low';
import { Ball3d, picOf } from '../../scene/ball3d';
import { getState } from '../../store';

export interface P3 { x: number; y: number; z: number }
/** a ball to draw: its middle in the world */
export interface BallShow extends P3 { item: string; rot: readonly [number, number, number]; open?: number; a?: number; light?: [number, number, number, number]; k?: number }
export interface MonShow { /** a ball is on its way, or it is over: it stays where it is */ still?: boolean; /** units of the stage */ up: number; side: number; sx: number; sy: number; /** ms since an attack / a jump began (null = none) */ attack: number | null; /** into the ball (1 = all of it) and where that is */ into: number; to: P3 | null; /** it runs off: 0-1 */ gone: number; hidden: boolean; asleep: boolean; /** what it looks at */ look: P3 | null; /** a cry, ms since */ cry: number | null; fed: number | null }
/** how fast it walks aside, units a second */
const WALK = 17, TILT = 13, FAR = 1.4, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ease = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3, S0 = Math.sin(TILT * Math.PI / 180), C0 = Math.cos(TILT * Math.PI / 180);

export const canStage3d = (sp: string) => HD_LEVEL > 0 && gfxLevel() >= 0 && !getState().settings.lowFx && mon3dOn() && hasBody(monId(sp));
/** how high one of so many metres stands on the stage, units: a mouse stays small, a sea serpent fills it */
export const unitsOf = (metres: number) => clamp(60 + 21 * Math.log2(Math.max(0.05, metres) / 0.3), 54, 138);
/** px of the world to a unit: the larger it is, the further off the eye stands */
export const worldK = (units: number) => clamp(0.24 + (units - 58) * 0.0021, 0.24, (EYE_ROWS * 16 - 6) / (FAR * 320 * C0));
/** how many rows of ground lie between it and the eye */
export const rowsOf = (units: number) => Math.ceil((worldK(units) * 320 * FAR * C0 + 6) / 16);

export class Stage3d {
  /** the Pokemon's height, units; where its feet stand on the stage */ units = 88; high = 88; feet = CY + 44;
  private body: Body; private k = 1; private w1 = 0.3; private far = 140; private floor = 0; private X = 0; private Y = 0; private HU = 320; private oy = 0; private balls = new Map<string, Ball3d[]>(); private used = new Map<string, number>(); private now = 0; private at = { x: 0, up: 0, far: 1, tilt: TILT }; private quirk = 3;
  /** what it is doing of its own accord: it never just stands there (owner's call). `h` = how far its body is turned off you, `s` = how far it has walked aside (units; the circle goes with it) */
  private own = { kind: '', t: 0, len: 0, h: 0, s: 0, wantH: 0, wantS: 0, look: 0, nod: 0, next: 0.8, dir: 1 };
  private constructor(private S: SceneLow, private place: WildPlace, private m: Model, spot: { x: number; y: number }, private shiny: boolean, units: number, private season: string) {
    this.X = spot.x * 16 + 8; this.Y = spot.y * 16 + 12; this.floor = S.heightAt(this.X, this.Y); const high = (m.top - Math.min(0, m.low)) * m.k, wide = m.wide * m.k; this.units = units; this.w1 = worldK(units); const reach = Math.max(4, high, wide * 0.84); this.far = this.w1 * 320 * FAR;
    this.k = m.k * (this.units * this.w1) / reach; this.high = high * this.k / m.k / this.w1; this.feet = CY + this.high * 0.5; this.body = newBody(spot.x, spot.y, 0, 0, Math.random);
  }
  /** everything it needs, or null where there is no such drawing (then the flat stage) */
  static balls(items: string[]) { for (const i of items) void picOf(i); }
  static async open(cv: HTMLCanvasElement, o: { sp: string; shiny: boolean; place: WildPlace; at?: { x: number; y: number } | null; n: number; big?: number; raid?: boolean }): Promise<Stage3d | null> {
    if (!canStage3d(o.sp)) return null; let S: SceneLow | null = null;
    try {
      const [{ loadMap, seasonNow }, { SceneLow, eachFace }, { loadHd, HD_MAPS }] = await Promise.all([import('../../screens/Town'), import('../../scene/low'), import('../../scene/hd')]); if (!HD_MAPS.has(o.place)) return null;
      const map = await loadMap(o.place); if (!map.scene) return null; const d = await loadHd(o.place, map.scene, HD_LEVEL); let m: Model | null = null; for (let i = 0; i < 80 && !(m = modelOf(monId(o.sp))); i++) await new Promise(r => setTimeout(r, 50)); if (!m) return null;
      const units = Math.min(148, unitsOf(heightCm(o.sp, 128) / 100) * (o.big ?? 1)); S = new SceneLow(cv); S.show(d); const den = o.raid ? DEN_AT[o.place] : null, at = o.at ?? (den ? { x: den[0], y: den[1] + 3 } : null), z = (x: number, y: number) => S!.heightAt(x * 16 + 8, y * 16 + 10), spot = standSpot(map as unknown as SpotMap, { z, up: clutter(map.w, map.h, z, f => eachFace(d, f)) }, at, o.n, rowsOf(units)); if (!spot) { S.destroy(); return null; }
      return new Stage3d(S, o.place, m, spot, o.shiny, units, seasonNow());
    } catch (e) { console.warn(e); S?.destroy(); return null; }
  }
  /** the picture is so many units high, its first row is at -oy */
  fit(HU: number, oy: number) { this.HU = HU; this.oy = oy; }
  private get mid() { return this.HU / 2 - this.oy; }
  private get aim() { return (this.feet - this.mid) * this.w1; }
  /** a point of the stage (units) at the rules' depth z, in the world */
  world(sx: number, sy: number, z: number): P3 { const d = this.far * 0.5 * (1 + Math.max(-0.45, z)), u = this.w1 * d / this.far, x = (sx - CX) * u, e = this.far - d, up = -(sy - this.mid) * u; return { x: this.X + x, y: this.Y + e * C0 - up * S0, z: this.floor + this.aim + (e * S0 + up * C0) * C0 }; }
  /** where the eye sees a point of the world now (units of the stage), and how large (1 = at the Pokemon) */
  see(p: P3): { x: number; y: number; k: number } { const a = this.at, t = a.tilt * Math.PI / 180, s = Math.sin(t), c = Math.cos(t), far = this.far * a.far, x = p.x - this.X - a.x, y = p.y - this.Y, z = (p.z - this.floor - a.up) / c, d = far - y * c - z * s, k = this.far * a.far / Math.max(1, d); return { x: CX + x * k / (this.w1 * a.far), y: this.mid - (-y * s + z * c) * k / (this.w1 * a.far), k }; }
  /** a ball's radius, px of the world (30 units across in the hand) */
  get r() { return 7.5 * this.w1; }
  ground(p: P3): number { return Math.max(this.floor, this.S.heightAt(p.x, p.y)); }
  /** where a ball lies before the Pokemon's feet, under p */
  lie(p: P3): P3 { return { x: p.x, y: this.Y + 5, z: this.floor + this.r }; }
  get spot(): P3 { return { x: this.X, y: this.Y, z: this.floor }; }
  /** the middle of its body */
  get heart(): P3 { return { x: this.X, y: this.Y, z: this.floor + this.high * this.w1 * 0.5 }; }

  /** one picture. `intro` 0-1 = the eye coming down to its place; `close` 0-1 = near the ball at `on` */
  draw(o: { w: number; h: number; dpr: number; dt: number; intro: number; close: number; on: P3 | null; mon: MonShow; balls: BallShow[] }) {
    const S = this.S, n = new Date(), hr = n.getHours() + n.getMinutes() / 60, wx = placeWeather(this.place), dim = dimSky(this.place, hr), dt = Math.min(0.06, o.dt); this.now += dt; S.quality = Math.max(0, gfxLevel()); S.season = ['spring', 'summer', 'autumn', 'winter'].indexOf(this.season); S.surf = /beach|island/.test(this.place) ? 1 : 0;
    const sky = dim ?? hdSky(hr, { shafts: 0.8, dull: wx === 'rain' || wx === 'snow' ? 0.7 : wx === 'fog' ? 0.3 : 0 }); S.sky = { ...sky, haze: Math.max(sky.haze, dim ? 0.55 : wx === 'fog' || wx === 'sand' ? 0.5 : 0.2) }; S.dome = true; S.cave = !!dim;
    const i = 1 - ease(o.intro), q = o.close * o.close * (3 - 2 * o.close), on = o.on ?? this.spot, breath = Math.sin(this.now * 0.7) * 0.25; this.at = { x: (on.x - this.X) * q, up: this.aim * (1 - q) + (on.z - this.floor + 1.5 + (this.mid - CY - 30) * this.w1 * 0.55) * q + i * 22 + breath * (1 - q), far: 1 + i * 0.28 - q * 0.45, tilt: TILT + i * 9 };
    S.shot({ x: this.X + this.at.x, y: this.Y, up: this.at.up, tilt: this.at.tilt, far: this.far * this.at.far, tall: this.HU * this.w1 * this.at.far }, o.w, o.h, o.dpr, () => {
      if (sky.night > 0.05 || dim) S.more.push([this.X, this.Y + this.far * 0.42, this.floor + this.far * 0.24, this.far * 0.8, 0.2, 1]); this.mon(o.mon, dt); this.used.clear();
      for (const b of o.balls) { const l = this.balls.get(b.item) ?? [], n = this.used.get(b.item) ?? 0; this.used.set(b.item, n + 1); this.balls.set(b.item, l); const B = l[n] ??= new Ball3d(b.item), r = this.r * (b.k ?? 1), q = B.beast(b.x, b.y, b.z, r, b.rot, b.open, b.light); if (!q) continue; S.mon(q); const g = this.ground(b), h = b.z - r - g; if (h < 90) S.blob(b.x - 8, b.y - 13, r * 1.5 * (1 - h / 130), r * 0.8 * (1 - h / 130)); }
    });
  }
  get aside() { return this.own.s; }
  /** a new thing to do every second or so */
  private stir(o: MonShow, dt: number, calm: boolean): { up: number; squash: number; go: number } {
    const w = this.own; w.t += dt; let up = 0, sq = 0; const u = w.len ? clamp(w.t / w.len, 0, 1) : 1;
    if (!calm) { w.kind = ''; w.wantH = 0; w.wantS = w.s; w.look = 0; w.nod = 0; w.len = 0; w.next = Math.max(w.next, 0.35); }
    else if (u >= 1 && (w.next -= dt) <= 0) {
      const r = Math.random(); w.kind = r < 0.36 ? 'step' : r < 0.52 ? 'turn' : r < 0.68 ? 'glance' : r < 0.82 ? 'sniff' : r < 0.93 ? 'bounce' : 'stretch'; w.t = 0; w.dir = Math.random() < 0.5 ? -1 : 1; w.next = 0.2 + Math.random() * 0.8; w.look = 0; w.nod = 0; w.wantH = 0;
      if (w.kind === 'step') { if (Math.abs(w.s) > 6) w.dir = w.s > 0 ? -1 : 1; w.wantS = clamp(w.s + w.dir * (12 + Math.random() * 14), -19, 19); w.wantH = -w.dir * 1.15; w.len = 0.35 + Math.abs(w.wantS - w.s) / WALK; } else if (w.kind === 'turn') { w.wantH = w.dir * (0.6 + Math.random() * 0.75); w.len = 1.5 + Math.random(); } else if (w.kind === 'glance') w.len = 1.9; else if (w.kind === 'sniff') w.len = 1.6; else if (w.kind === 'bounce') w.len = 0.85; else w.len = 1.1;
    }
    if (u < 1) { const bell = Math.sin(u * Math.PI); if (w.kind === 'glance') { w.look = Math.sin(u * Math.PI * 2) * w.dir * 0.9; w.wantH = this.m.head < 0 ? Math.sin(u * Math.PI * 2) * w.dir * 0.7 : Math.sin(u * Math.PI * 2) * w.dir * 0.2; } else if (w.kind === 'sniff' && this.m.head < 0) sq = bell * 0.1 + Math.sin(w.t * 13) * 0.02; else if (w.kind === 'sniff') w.nod = -(bell * 0.42 + Math.sin(w.t * 13) * 0.05 * bell); else if (w.kind === 'bounce') { up = Math.abs(Math.sin(u * Math.PI * 2)) * 5; sq = up < 1 ? 0.07 : -0.03; } else if (w.kind === 'stretch') sq = -Math.sin(u * Math.PI) * 0.07 + (u < 0.25 ? Math.sin(u * 4 * Math.PI) * 0.08 : 0); } else { w.look *= 0.9; w.nod *= 0.9; w.wantH = 0; }
    const s0 = w.s, h0 = w.h; if (w.kind !== 'step' || w.t > 0.25) w.s += clamp(w.wantS - w.s, -WALK * dt, WALK * dt); w.h += clamp(w.wantH - w.h, -3.6 * dt, 3.6 * dt); const go = o.gone > 0 ? 0 : Math.min(1, Math.abs(w.s - s0) / Math.max(1e-4, WALK * dt) + Math.abs(w.h - h0) / Math.max(1e-4, 3.6 * dt) * 0.8);
    return { up, squash: sq + Math.sin(this.now * 2.3) * 0.012, go };
  }
  private mon(o: MonShow, dt: number) {
    const b = this.body, m = this.m, A = m.anims; b.t += dt; if (b.blink >= 0) { if ((b.blink += dt) > 0.17) { b.blink = -1; b.blinkAt = this.now + 1.4 + Math.random() * 3.4; } } else if (A.blink && this.now > (b.blinkAt > 1e3 ? 0 : b.blinkAt) && !o.asleep) b.blink = 0;
    b.nap += ((o.asleep && A.sleep ? 1 : 0) - b.nap) * Math.min(1, dt * 3); if (b.deed) { b.deed.t += dt; if (b.deed.t >= b.deed.len) b.deed = null; } else if (this.now > this.quirk && m.quirks.length && !o.asleep && o.attack === null) { const q = m.quirks[Math.floor(Math.random() * m.quirks.length)]!; if (A[q]) b.deed = { name: q, t: 0, len: A[q]!.len }; this.quirk = this.now + 4 + Math.random() * 5; }
    if (o.hidden) { Object.assign(this.own, { s: 0, wantS: 0, h: 0, wantH: 0 }); return; } const busy = !!o.still || o.attack !== null || o.up > 0.5 || o.into > 0 || o.gone > 0 || (o.fed !== null && o.fed < 900), own = this.stir(o, dt, !busy && !o.asleep && !b.deed); if (o.gone === 0) { b.walk += ((own.go > 0.05 ? own.go : 0) - b.walk) * Math.min(1, dt * 10); b.run = 0; if (b.walk > 0.02) b.step += dt * 1.1; }
    const l: Layer[] = layersOf(m, b, false), lay = (name: string | undefined, t: number, secs: number) => { const a = name ? A[name] : undefined; if (!a || t > secs) return; const w = Math.min(1, t / 0.08, (secs - t) / 0.12); for (const q of l) if (q[0] !== 'blink') q[2] *= 1 - w; l.push([name!, Math.min(1, t / secs) * a.len, w]); }; let lean = 0.13; /* (bodies lean back a little for the maps' eye from above: here one looks along the ground) */
    if (o.cry !== null && A.cry) { const t = o.cry / 1000, L = Math.min(1.8, A.cry.len); if (t < L) l.push(['cry', t, Math.min(1, t * 6, (L - t) * 5)]); }
    if (o.fed !== null && o.fed > 0 && o.fed < 900) lean += Math.abs(Math.sin(o.fed / 95)) * 0.1; if (o.attack !== null && o.attack > 0) { const t = o.attack / 1000; lay(A.hit ? 'hit' : A.cast ? 'cast' : undefined, t, 0.72); lean += Math.sin(clamp(t / 0.72, 0, 1) * Math.PI) * 0.34; }
    const u = this.w1, p = o.into, e = p * p, gx = o.gone, S = this.S; let x = this.X + (o.side + this.own.s) * u, y = this.Y + (o.attack !== null && o.attack > 0 ? Math.sin(clamp(o.attack / 720, 0, 1) * Math.PI) * this.far * 0.16 : 0), z = this.floor + (o.up + own.up) * u, k = this.k * (1 - e), turn = this.own.h + (A.sleep ? b.nap * 1.05 : 0);
    if (o.to && p > 0) { x += (o.to.x - x) * e; y += (o.to.y - y) * e; z += (o.to.z - z) * e; } if (gx > 0) { turn = -Math.PI * 0.62 * ease(gx * 3); x += 95 * gx * gx; y -= 40 * gx * gx; z += Math.abs(Math.sin(gx * Math.PI * 3)) * 5; b.run = A.run ? 1 : 0; b.walk = A.run ? 0 : 1; b.step += dt * 1.6; k = this.k * clamp((1 - gx) * 5, 0, 1); }
    if (k <= 0.004) return; let yaw = 0, pitch = 0; if (o.look && !o.asleep && gx === 0) { const dx = o.look.x - this.X, dy = Math.max(8, o.look.y - this.Y), dz = o.look.z - this.floor - this.high * u * 0.75; yaw = clamp(-Math.atan2(dx, dy), -0.7, 0.7); pitch = clamp(Math.atan2(dz, dy), -0.4, 0.5); } if (!busy && !o.asleep) { yaw = clamp(yaw + this.own.look - this.own.h * 0.8, -1, 1); pitch += this.own.nod; } if (o.asleep && !A.sleep) pitch = -0.3 + Math.sin(this.now * 1.5) * 0.1; b.yaw += (yaw - b.yaw) * Math.min(1, dt * 7); b.pitch += (pitch - b.pitch) * Math.min(1, dt * 7);
    S.mon({ m, x, y, z, turn, layers: l, yaw: b.yaw, pitch: b.pitch, roll: 0, lean, squash: clamp(1 - o.sy + own.squash, -0.14, 0.3), k, shiny: this.shiny, wet: false, face: this.floor - 40, up: heldUp(m, b, k), light: p > 0 ? [1, 0.86, 0.86, Math.min(1, p * 2.4)] : undefined });
  }
  /** the weather there now */
  get wx() { return placeWeather(this.place); }
  get lost() { return this.S.lost; }
  free() { this.S.destroy(); }
}
