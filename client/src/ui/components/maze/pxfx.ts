// 시공의 미궁: every move's own picture is made of pixelfx effects (owner's call, 2026-12: move shapes and effects come from pixelfx ONLY; nothing of a move is drawn by hand here).
// A recipe, by the names game/games/maze/moveFx.ts gives the moves, is a few layers; a layer is one effect of client/src/vendor/pixelfx/fx (tools/movefx/vendor.mjs copies them) in the
// colours of the move's type, put where the move is used: swung round the body, on the spot it lands, on yourself, along a ray, or flying as a shot.
// data/mazefx.json (tools/movefx/fxtimes.mjs) says when each effect really hits, so its hit falls on the moment the attack does.
import { boxOf, createFrame, createFx, mark, wipeFrame, type Frame, type LiveFx } from '../../../vendor/pixelfx/index.js';
import TIMES from '../../../data/mazefx.json';

const T = TIMES as unknown as Record<string, { d: number; loop?: number; hit: number; out: number; box: number[]; hx: number; hy: number }>;
const LOAD = import.meta.glob('../../../vendor/pixelfx/fx/*/*.js'), MOD = new Map<string, unknown>(), WAIT = new Set<string>();
/** Fetches effects ahead of their first use (each is a small file of its own). */
export function need(ids: Iterable<string>) { for (const id of ids) { if (MOD.has(id) || WAIT.has(id)) continue; const f = LOAD[`../../../vendor/pixelfx/fx/${id}.js`]; if (!f) continue; WAIT.add(id); void f().then(m => { MOD.set(id, m); WAIT.delete(id); }, () => WAIT.delete(id)); } }
export const hasFx = (id: string) => !!T[id];
export const fxWaiting = () => WAIT.size;

/** The sizes of the attack a picture is for: its reach, its length (a ray, a dash), its half angle, and `k` = how strong the move is (1 = a middling one; a quick first-place attack is less). */
export interface Dim { r: number; len: number; half: number; k: number }
type Opt = Record<string, unknown> | ((z: Dim) => Record<string, unknown>);
/** One effect of a recipe. `how`: swing = turned to the aim about the body (`cy` = how far above its origin the effect has its middle, `d` = pushed forward, in reaches); ray = the same, for as long as the ray or breath lasts;
 * (`aim` on a swing = moved along the aim so that the effect's own hit lands at the end of the reach);
 * at = upright on a place (me / front / spot / end; `mid` = its flash on the body's middle, not its origin on the floor; `aim` = the place is where the effect itself lands its hit; `rot` = turned to the aim all the same);
 * shot = flying, turned along its way; float = flying upright. `skip` = seconds of the effect left out at its start (else: up to just before its own hit), `cut` = seconds kept after the hit,
 * `till` = the effect's own time it is faded out at. `early` = starts as the move is begun, not on its landing. `pivot` (a float) = hangs by its own origin, not by the middle of its picture. */
export interface Lay { fx: string; how: 'swing' | 'at' | 'ray' | 'shot' | 'float'; where?: 'me' | 'front' | 'spot' | 'end'; d?: number; cy?: number; ix?: number | ((z: Dim) => number); iy?: number; mid?: boolean; aim?: boolean; rot?: boolean; skip?: number; cut?: number; till?: number; delay?: number; o?: Opt; pal?: string | null; under?: boolean; light?: number; live?: boolean; early?: boolean; pivot?: boolean }
type X = Partial<Lay>;
const BODY = 8;
const S = (fx: string, x: X = {}): Lay => ({ fx, how: 'swing', ...x }), R = (fx: string, x: X = {}): Lay => ({ fx, how: 'ray', ...x }), SH = (fx: string, o: Record<string, unknown> = {}, x: X = {}): Lay => ({ fx, how: 'shot', o, ...x }), FL = (fx: string, x: X = {}): Lay => ({ fx, how: 'float', ...x });
const F = (fx: string, x: X = {}): Lay => ({ fx, how: 'at', where: 'front', ...x }), M = (fx: string, x: X = {}): Lay => ({ fx, how: 'at', where: 'me', ...x }), E = (fx: string, x: X = {}): Lay => ({ fx, how: 'at', where: 'end', ...x });
/** In the air, on the body's middle. */
const air = (l: Lay): Lay => ({ ...l, mid: true });
/** One of this game's own blows (tools/movefx/own/melee): its middle on the body's, landing `far` reaches out, as big as the move is strong. */
const B = (fx: string, o: Record<string, unknown> = {}, x: X = {}, far = 0.72): Lay => S(`melee/${fx}`, { cy: 0, o: z => ({ reach: z.r * far, power: z.k, ...o }), ...x });
/** One that comes down on the floor in front (a stomp, a body, something thrown): upright wherever you aim, never turned. */
const G = (fx: string, far = 0.6, o: Record<string, unknown> = {}, x: X = {}): Lay => F(`melee/${fx}`, { d: far, iy: -BODY, o: z => ({ reach: 0, power: z.k, ...o }), ...x });
/** The same at the end of a dash. */
const END = (fx: string, reach = 7): Lay => S(`melee/${fx}`, { cy: 0, d: 1, o: z => ({ reach, power: z.k }) });
/** What an element leaves where a blow lands, and the plain mark of a hard hit there. */
const TG = (kind: string, x: X = {}): Lay => air(F('melee/tinge', { d: 0.72, o: z => ({ kind, power: z.k }), ...x }));
const HITS = (x: X = {}): Lay => air(F('melee/impact', { d: 0.72, o: z => ({ power: z.k * 1.15 }), ...x }));
/** A flying thing's knock where it ends. */
const POP = (k: number, rays: number): Lay => air(E('melee/impact', { o: z => ({ power: z.k * k, rays }) }));
/** Sound leaving the body, a mark over its head, small things let go round it: this game's own signs for moves that do no harm by force (tools/movefx/own/signs). */
const V = (kind: string, o: Record<string, unknown> = {}, x: X = {}): Lay => M('signs/voice', { iy: -4, o: z => ({ kind, reach: z.r, power: z.k, ...o }), ...x });
const MK = (kind: string, x: X = {}): Lay => M('signs/mark', { o: z => ({ kind, power: z.k, lift: 24 }), ...x });
const SC = (kind: string, count: number, o: Record<string, unknown> = {}, x: X = {}): Lay => M('signs/scatter', { iy: -4, o: z => ({ kind, count, reach: z.r, power: z.k, ...o }), ...x });
const AU = (kind: string, o: Record<string, unknown> = {}, x: X = {}): Lay => M('signs/aura', { o: z => ({ kind, power: z.k, ...o }), ...x });
const ray = (o: Record<string, unknown>, k = 1): Lay => R('arcane/ray', { cy: 0, live: true, o: z => ({ length: z.len, width: Math.max(3, z.r * k), ...o }) });

/** The recipes. One name = one look; two moves of one kind and colour never share a name, and no two names of a kind are made the same (tests/maze.test.ts). */
export const RECIPES: Record<string, Lay[]> = {
  // ---- the foes' only: a rush along a line, and what lands on a spot
  'foe.lunge': [S('melee/thrust', { live: true, o: z => ({ reach: z.len }) }), E('impacts/hit-spark', { mid: true, rot: true })],
  'foe.slam': [F('impacts/ground-slam', { d: 0.6, o: z => ({ reach: z.r * 0.75 }), cut: 0.7 })],
  'foe.pop': [M('explosions/small-explosion', { cut: 0.6 })], // its fire keeps its own colours: for fire only
  'foe.burst': [M('explosions/plasma-explosion', { iy: -8, cut: 0.5 })],
  'foe.boom': [M('explosions/big-explosion', { cut: 0.7 })],
  'foe.rock': [M('nature/boulder', { aim: true, o: z => ({ size: Math.max(5, Math.min(12, Math.round(z.r * 0.3))) }), cut: 0.6 })],
  'foe.flame': [M('fire/flame-pillar', { o: { height: 50 }, cut: 1.4, light: 0.35 })],
  'foe.smite': [M('holy/smite', { cut: 0.6, light: 0.4 })],
  'foe.spores': [M('nature/spore-burst', { cut: 0.5 })],
  'foe.spike': [M('nature/earth-spike', { o: { height: 26 }, cut: 0.5, light: 0.4 })],
  'foe.frost': [M('ice/icicle-fall', { cut: 0.5 })],
  // ---- swings (contact moves): about the body, towards the aim. A limb's blow is one of this game's own (B): made for a 20 px body, as big as the move is strong.
  'arc.slash': [S('melee/sword-slash', { o: z => ({ radius: z.r * 0.8 }) })],
  'arc.claw': [S('melee/claw-swipe', { d: 0.3 })],
  'arc.scratch': [B('scratch')],
  'arc.blade': [S('melee/scythe-reap', { cut: 0.5 })],
  'arc.cross': [S('melee/double-slash')],
  'arc.chop': [B('chop')],
  'arc.stab': [S('melee/thrust', { o: z => ({ reach: z.r * 1.05 }) })],
  'arc.peck': [B('horn', {}, {}, 0.66)],
  'arc.pecks': [B('horn', {}, {}, 0.66), B('horn', { seed: 9 }, { delay: 0.13 }, 0.6)],
  'arc.bite': [B('bite')],
  'arc.fist': [B('punch')],
  'arc.smash': [B('punch', { chips: 4 })],
  'arc.kick': [B('kick')],
  'arc.lowkick': [B('kick', { low: true })],
  'arc.kicks': [B('kick'), B('kick', { low: true, seed: 9 }, { delay: 0.16 })],
  'arc.axel': [B('kick', { wide: true }), B('kick', { wide: true, seed: 9 }, { delay: 0.13 }), B('kick', { wide: true, low: true, seed: 12 }, { delay: 0.26 }), TG('frost', { delay: 0.2 })],
  'arc.sweep': [B('kick', { low: true, wide: true })],
  'arc.foot': [G('stomp')],
  'arc.palm': [B('palm')],
  'arc.nuzzle': [TG('volt', { d: 0.5 }), air(F('melee/impact', { d: 0.5, o: z => ({ power: z.k * 0.6, rays: 4 }) }))],
  'arc.swat': [B('slap')],
  'arc.swats': [B('slap'), B('slap', { up: true, seed: 9 }, { delay: 0.15 })],
  'arc.grab': [B('snatch')],
  'arc.tail': [B('tail')],
  'arc.whip': [B('lash', {}, {}, 0.8)],
  'arc.wing': [B('wing')],
  'arc.spin': [M('melee/spin-slash', { iy: 14, o: z => ({ radius: z.r * 0.8 }) })],
  'arc.petals': [M('melee/spin-slash', { iy: 14, o: z => ({ radius: z.r * 0.65 }) }), M('nature/leaf-storm', { cut: 0.5 })],
  'arc.spark': [air(M('melee/tinge', { early: true, o: z => ({ kind: 'volt', power: z.k * 1.3 }) })), HITS()],
  'arc.press': [G('press', 0.55)],
  'arc.toss': [G('toss', 0.5)],
  'arc.fling': [S('melee/sword-slash', { o: z => ({ radius: z.r * 0.4 }) }), G('toss', 0.5, {}, { delay: 0.08 })],
  'arc.aura': [air(M('melee/tinge', { early: true, o: z => ({ kind: 'aura', power: z.k }) })), B('punch'), HITS()],
  'arc.kiss': [B('kiss')],
  'arc.lick': [B('lick')],
  'arc.boo': [B('boo')],
  'arc.swarm': [air(F('melee/tinge', { d: 0.72, o: z => ({ kind: 'swarm', power: z.k * 1.2 }) }))],
  'arc.scuffle': [B('scuffle')],
  'arc.rage': [B('scuffle', { seed: 31 }), B('slap', { seed: 5 }, { delay: 0.12 }), HITS({ delay: 0.25 })],
  'arc.snare': [F('nature/root-snare', { d: 0.75, cut: 0.9 })],
  'arc.wave': [F('water/wave-crash', { d: 0.5, aim: true, cut: 1.2 })],
  // what a swing adds: the weight of a big blow, what its element leaves on the spot, what it draws back
  '+boom': [HITS()], '+crack': [TG('crack')], '+aura': [air(M('melee/tinge', { early: true, o: z => ({ kind: 'aura', power: z.k }) }))],
  '+ember': [TG('ember')], '+frost': [TG('frost')], '+volt': [TG('volt')], '+shade': [TG('shade')], '+toxic': [TG('toxic')],
  '+drain': [air(F('melee/tinge', { d: 0.72, rot: true, o: z => ({ kind: 'drain', power: z.k, back: z.r * 0.72 }) }))],
  // ---- dashes: along the way run
  'dash.streak': [air(E('melee/impact', { o: z => ({ power: z.k * 0.8, rays: 5 }) }))],
  'dash.blur': [S('melee/thrust', { o: z => ({ reach: z.len }) })],
  'dash.comet': [S('melee/thrust', { o: z => ({ reach: z.len }) }), air(E('melee/impact', { o: z => ({ power: z.k, rays: 8 }) }))],
  'dash.heavy': [E('melee/impact', { iy: -BODY, o: z => ({ power: z.k * 1.1, ground: true }) })],
  'dash.horn': [END('horn')],
  'dash.spin': [E('melee/spin-slash', { iy: 14, o: { radius: 30 } })],
  'dash.loop': [S('melee/sword-slash', { d: 1, o: { radius: 30 } }), air(M('spawn/poof', { cut: 0.4 }))],
  'dash.punch': [END('punch')],
  'dash.flurry': [S('melee/dagger-flurry', { d: 0.6, skip: 0.02, cut: 0.4 }), END('scuffle')],
  'dash.drill': [M('explosions/dirt-explosion', { cut: 0.6 }), E('explosions/dirt-explosion', { cut: 0.6, delay: 0.12 })],
  'dash.wing': [END('wing', 14)],
  'dash.cut': [S('melee/double-slash', { d: 0.7 })],
  // ---- shots: what flies, and what it does where it ends. A thing with a shape of its own is one of this game's own (tools/movefx/own/projectiles).
  'bolt.orb': [SH('projectiles/plasma-shot', { size: 7 }), air(E('pickups/collect-burst'))],
  'bolt.dorb': [SH('projectiles/ball', { size: 6 }), POP(1, 8)],
  'bolt.flame': [SH('projectiles/ember', { size: 4 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.bubble': [SH('projectiles/bubble', { size: 5.5 }), E('water/splash', { cut: 0.4 })],
  'bolt.leaf': [SH('projectiles/leaf', { size: 6 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.heart': [FL('projectiles/heart', { pivot: true, o: { size: 5 } }), air(E('pickups/collect-burst'))],
  'bolt.star': [SH('projectiles/star', { size: 6 }), air(E('pickups/collect-burst'))],
  'bolt.rock': [SH('projectiles/rock', { size: 6 }), POP(0.9, 5)],
  'bolt.junk': [SH('projectiles/rock', { size: 7 }), E('nature/acid-splash', { cut: 0.6 })],
  'bolt.shard': [SH('ice/ice-lance', { length: 24 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.needle': [SH('projectiles/needle', { size: 6 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.shuriken': [SH('projectiles/shuriken', { size: 11, points: 4 }), E('water/splash', { cut: 0.4 })],
  'bolt.crescent': [SH('projectiles/crescent', { size: 7 }), air(E('impacts/parry', { cut: 0.3 }))],
  'bolt.pulse': [SH('projectiles/ring', { size: 7 }), air(E('pickups/collect-burst'))],
  'bolt.wave': [SH('projectiles/laser-bolt', { length: 30 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.drop': [SH('projectiles/drop', { size: 4 }), E('water/splash', { cut: 0.35 })],
  'bolt.spray': [SH('projectiles/bullet-tracer', { length: 60 }), E('water/splash', { cut: 0.35 })],
  'bolt.steam': [SH('projectiles/drop', { size: 5 }), air(E('spawn/poof', { cut: 0.4 }))],
  'bolt.seed': [SH('projectiles/seed', { size: 3.4 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.bomb': [SH('projectiles/seed', { size: 5 }), E('explosions/plasma-explosion', { iy: -8, cut: 0.6 })],
  'bolt.glob': [SH('projectiles/glob', { size: 6 }), E('nature/acid-splash', { cut: 0.6 })],
  'bolt.clod': [SH('projectiles/glob', { size: 4 }), POP(0.7, 4)],
  'bolt.sand': [SH('projectiles/bullet-tracer', { length: 90 }), air(E('spawn/poof', { cut: 0.4 }))],
  'bolt.bone': [SH('projectiles/bone', { size: 6 }), POP(0.8, 6)],
  'bolt.arrow': [SH('projectiles/arrow'), E('lightning/zap-hit', { iy: -8 })],
  'bolt.zap': [SH('projectiles/laser-bolt', { length: 22 }), E('lightning/zap-hit', { iy: -8 })],
  'bolt.glyph': [FL('projectiles/fireblast', { pivot: true, o: { size: 9 } }), E('explosions/small-explosion', { o: { size: 0.6 }, cut: 0.6 })],
  'bolt.fireorb': [SH('fire/fireball', { radius: 6 }), E('fire/flame-pillar', { o: { height: 60 }, cut: 0.6 })],
  'bolt.orbit': [SH('projectiles/energy-disc', { size: 6, teeth: 4 }), air(E('pickups/collect-burst'))],
  'bolt.lotus': [SH('projectiles/energy-disc', { size: 8, teeth: 5 }), E('fire/fire-ring', { o: { reach: 34 }, cut: 0.7 })],
  'bolt.saturn': [SH('projectiles/energy-disc', { size: 10, teeth: 16 }), E('explosions/plasma-explosion', { iy: -8, cut: 0.5 })],
  'bolt.prism': [SH('ice/ice-lance', { length: 34 }), air(E('impacts/parry', { cut: 0.3 }))],
  'bolt.tri': [SH('projectiles/laser-bolt', { length: 50 }), air(E('pickups/collect-burst'))],
  'bolt.coin': [FL('projectiles/coin', { pivot: true, o: { size: 4.5 } }), air(E('pickups/collect-burst'))],
  'bolt.flake': [SH('projectiles/flake', { size: 6 }), E('ice/snowflake-burst', { cut: 0.5 })],
  'bolt.note': [FL('projectiles/note', { pivot: true, o: { size: 6 } }), air(E('pickups/collect-burst'))],
  'bolt.feather': [SH('projectiles/feather', { size: 6 }), air(E('holy/feather-burst', { cut: 0.5 }))],
  // ---- rays
  'beam.pulse': [ray({ strands: 2, pulses: 3 })],
  'beam.solar': [ray({ strands: 0, pulses: 2, rings: 3 }, 1.1), air(M('holy/sunburst', { cut: 0.25 }))],
  'beam.ray': [ray({ strands: 0, pulses: 4 }, 0.5), E('ice/snowflake-burst', { cut: 0.5 })],
  'beam.prism': [ray({ strands: 3, pulses: 0, fan: 2 }, 0.6)],
  'beam.heavy': [ray({ strands: 3, pulses: 2, rings: 2 }, 1.25), M('explosions/plasma-explosion', { iy: -8, cut: 0.5 })],
  'beam.zig': [ray({ strands: 0, pulses: 2, jag: 6 }, 0.55)],
  'beam.flash': [ray({ strands: 0, pulses: 1, rings: 4 })],
  'beam.zap': [ray({ strands: 0, pulses: 0, jag: 9, fan: 1 }, 0.4), E('lightning/zap-hit', { iy: -8 })],
  'beam.jet': [ray({ strands: 4, pulses: 0 }), E('water/splash', { cut: 0.5 })],
  'beam.cannon': [ray({ strands: 2, pulses: 3, rings: 1 }, 1.2), E('water/geyser', { skip: 1.1, cut: 0.6 })],
  // ---- breaths
  'cone.stream': [R('fire/fire-breath', { cy: 0, o: z => ({ spread: z.half * 0.6 }) })],
  'cone.haze': [R('ice/frost-breath', { cy: 0, o: z => ({ spread: z.half * 0.55, power: 0.8 }) })],
  'cone.puff': [R('fire/flamethrower', { cy: 0, o: z => ({ reach: z.r }) })],
  'cone.over': [R('fire/fire-breath', { cy: 0, o: z => ({ spread: z.half * 0.8 }) }), R('fire/flamethrower', { cy: 0, o: z => ({ reach: z.r * 1.1 }) })],
  'cone.gust': [R('ice/frost-breath', { cy: 0, o: z => ({ spread: z.half * 0.6, power: 1.4 }) })],
  'cone.powder': [R('ice/frost-breath', { cy: 0, o: z => ({ spread: z.half * 0.5, power: 0.6 }) }), F('ice/snowflake-burst', { d: 0.8, cut: 0.6 })],
  'cone.wave': [F('water/wave-crash', { d: 0.5, aim: true, cut: 1.1 }), R('ice/frost-breath', { cy: 0, o: z => ({ spread: z.half * 0.5, power: 0.7 }) })],
  'cone.cloud': [F('nature/poison-cloud', { d: 0.6, cut: 0.5 }), R('ice/frost-breath', { cy: 0, o: z => ({ spread: z.half * 0.45, power: 0.5 }) })],
  'cone.spit': [R('water/water-jet', { cy: 0, o: z => ({ length: z.r }) }), F('nature/acid-splash', { d: 0.9, cut: 0.6 })],
  // ---- all round you
  'burst.roar': [V('roar')],
  'burst.dots': [MK('dots'), V('ring', { count: 1 })],
  'burst.anger': [MK('anger'), V('jag', { count: 1 })],
  'burst.glare': [MK('eye'), V('ring', { count: 2 })],
  'burst.stars': [SC('star', 10)],
  'burst.fan': [S('melee/tail', { cy: 0, o: z => ({ reach: 12, power: z.k }) }), V('ring', { count: 1 })],
  'burst.zzz': [SC('zed', 6, { rise: 1 })],
  'burst.hearts': [SC('heart', 8)],
  'burst.notes': [SC('note', 8), V('ring', { count: 2 })],
  'burst.squiggle': [SC('squiggle', 9)],
  'burst.jag': [V('jag')],
  'burst.rings': [V('ring', { count: 4 })],
  'burst.gleam': [MK('glint'), V('ring', { count: 1 })],
  'burst.ripple': [V('ripple', { count: 5 })],
  'burst.kiss': [MK('heart'), SC('heart', 4)],
  'burst.dazzle': [M('holy/sunburst', { iy: -12, cut: 0.3 }), SC('spark', 12)],
  'burst.cheer': [MK('up'), SC('spark', 6)],
  'burst.zapring': [V('jag', { count: 2 }), air(M('melee/tinge', { o: z => ({ kind: 'volt', power: z.k }) }))],
  'burst.forks': [M('lightning/zap-hit', { iy: -8 }), M('lightning/ball-lightning', { cut: 0.6 }), M('explosions/plasma-explosion', { iy: -8, cut: 0.5 })],
  'burst.web': [M('signs/web', { under: true, o: z => ({ reach: z.r }) })],
  'burst.spiral': [MK('spiral'), V('ring', { count: 3 })],
  'burst.seeds': [SC('seed', 9)],
  'burst.leaves': [SC('leaf', 11)],
  'burst.powder': [SC('powder', 18)],
  'burst.drip': [M('nature/toxic-puddle', { cut: 0.8, under: true }), M('nature/acid-splash', { cut: 0.6 })],
  'burst.tears': [MK('sweat'), SC('tear', 4)],
  'burst.swell': [M('water/wave-crash', { aim: true, cut: 1 }), M('water/whirlpool', { under: true, cut: 0.6 })],
  'burst.tide': [M('water/whirlpool', { under: true, cut: 0.8 }), M('water/splash', { cut: 0.7 })],
  'burst.blades': [M('melee/spin-slash', { iy: 14, o: z => ({ radius: z.r * 0.8 }) }), S('melee/double-slash')],
  'burst.feathers': [SC('feather', 10)],
  'burst.stomp': [M('impacts/ground-slam', { o: z => ({ reach: z.r }), cut: 0.8 })],
  'burst.quake': [M('nature/quake', { o: z => ({ reach: z.r * 1.5 }), cut: 1 }), M('impacts/heavy-landing', { cut: 0.5 })],
  'burst.flames': [M('fire/fire-ring', { o: z => ({ reach: z.r }), cut: 0.9 })],
  'burst.plume': [M('fire/flame-pillar', { o: { height: 90 }, cut: 0.7 }), M('fire/fire-ring', { o: z => ({ reach: z.r }), cut: 0.8 })],
  'burst.twist': [M('nature/tornado', { o: { height: 80 }, cut: 0.8 })],
  'burst.wisps': [SC('wisp', 6)],
  // ---- comes down where you point
  'fall.boulders': [M('nature/boulder', { aim: true })],
  'fall.block': [M('nature/earth-spike', { o: { height: 40 }, cut: 0.8 })],
  'fall.relic': [M('explosions/dirt-explosion', { cut: 0.7 }), M('arcane/star-fall', { cut: 0.6 })],
  'fall.edge': [M('ice/ice-spikes', { ix: z => z.r * 1.1, o: z => ({ reach: z.r * 2.2, height: 44 }), cut: 0.9 })],
  'fall.gem': [M('holy/smite', { cut: 0.8 })],
  'fall.chunk': [M('nature/boulder', { aim: true, o: { size: 7 } }), air(M('impacts/blunt-hit', { cut: 0.4 }))],
  'fall.rock': [M('impacts/ground-slam', { o: z => ({ reach: z.r }), cut: 0.7 })],
  'fall.storm': [M('ice/blizzard-vortex', { cut: 0.8 })],
  'fall.spears': [M('ice/ice-spikes', { ix: z => z.r, o: z => ({ reach: z.r * 2, height: 36 }), cut: 0.8 }), M('ice/snowflake-burst', { cut: 0.5 })],
  'fall.icicle': [M('ice/icicle-fall', { cut: 0.7 })],
  'fall.vortex': [M('nature/tornado', { o: { height: 70 }, cut: 0.8 })],
  'fall.burst': [M('explosions/big-explosion', { cut: 1.1 })],
  'fall.pillar': [M('fire/flame-pillar', { o: { height: 100 }, cut: 0.8 })],
  'fall.geyser': [M('water/geyser', { o: { height: 80 }, cut: 0.8 }), M('water/ripples', { under: true, cut: 0.8 })],
  'fall.thicket': [M('nature/thorns', { aim: true, cut: 0.9 }), M('nature/leaf-storm', { cut: 0.7 })],
  'fall.bolt': [M('lightning/lightning-strike')],
  'fall.petals': [M('holy/feather-burst', { iy: -14, cut: 0.9 }), M('nature/leaf-storm', { cut: 0.6 })],
  'fall.roots': [M('nature/vine-whip', { aim: true, cut: 0.6 }), M('nature/root-snare', { cut: 0.8 })],
  'fall.meteor': [M('fire/meteor', { cut: 0.9 })],
  'fall.moon': [M('shadow/eclipse', { iy: -22, cut: 0.5 }), M('explosions/plasma-explosion', { iy: -8, cut: 0.6 })],
  'fall.curse': [M('shadow/hex-sigil', { cut: 0.8 }), M('shadow/shadow-flames', { cut: 0.5 })],
  'fall.rain': [M('lightning/storm-cloud', { cut: 0.9 }), M('water/ripples', { under: true, cut: 0.9 })],
  'fall.erupt': [M('explosions/dirt-explosion', { cut: 0.8 }), M('fire/flame-pillar', { o: { height: 46 }, cut: 0.6 }), M('nature/quake', { o: z => ({ reach: z.r * 1.4 }), cut: 0.8 })],
  '+storm': [M('lightning/storm-cloud', { cut: 0.8 })],
  // ---- 이브이's partner moves (레츠고!): each its own
  'bolt.bouncer': [SH('projectiles/bubble', { size: 9 }), E('water/geyser', { o: { height: 34 }, cut: 0.6 }), E('water/ripples', { under: true, cut: 0.7 })],
  'bolt.buzz': [SH('projectiles/ball', { size: 5 }), E('lightning/ball-lightning', { cut: 0.6 }), E('lightning/zap-hit', { iy: -8, delay: 0.08 })],
  'dash.slide': [S('melee/thrust', { o: z => ({ reach: z.len }) }), E('fire/fire-ring', { o: { reach: 32 }, cut: 0.7 }), E('fire/flame-pillar', { o: { height: 44 }, cut: 0.5 })],
  'bolt.glow': [SH('projectiles/energy-disc', { size: 9, teeth: 8 }), E('holy/sunburst', { iy: -12, cut: 0.3 }), air(E('pickups/collect-burst'))],
  'burst.bad': [MK('anger'), SC('squiggle', 6), V('roar', { count: 2 })],
  'fall.sappy': [M('nature/root-snare', { cut: 0.8 }), M('nature/healing-bloom', { cut: 0.8 }), SC('seed', 9)],
  'fall.crystals': [M('ice/ice-spikes', { ix: z => z.r * 0.8, o: z => ({ reach: z.r * 1.6, height: 26 }), cut: 0.8 }), M('ice/snowflake-burst', { cut: 0.7 })],
  'fall.swirl': [M('nature/tornado', { o: { height: 58 }, cut: 0.8 }), SC('spark', 10), SC('heart', 4, { rise: 0.8 })],
  // ---- on yourself
  'self.curl': [AU('shell')],
  'self.brace': [AU('close', { count: 1 }), MK('bang')],
  'self.dome': [M('scifi/force-field', { o: { radius: 22 }, cut: 0.9 })],
  'self.swords': [AU('swords'), AU('rise', {}, { delay: 0.12 })],
  'self.steam': [AU('rise'), MK('bang')],
  'self.shatter': [air(M('melee/tinge', { o: z => ({ kind: 'crack', power: z.k * 1.5 }) })), AU('rise', {}, { delay: 0.1 })],
  'self.howl': [V('howl', { reach: 44 }), MK('up')],
  'self.sun': [AU('halo')],
  'self.blank': [MK('blank')],
  'self.speed': [AU('swift')],
  'self.calm': [AU('close', { count: 3 })],
  'self.gleam': [S('melee/scratch', { cy: 0, o: z => ({ reach: 13, power: z.k }) }), MK('glint')],
  'self.idea': [MK('idea')],
  'self.flex': [AU('rise'), MK('up')],
  'self.eye': [MK('eye'), AU('close', { count: 1 })],
  'self.sprout': [M('nature/healing-bloom', { cut: 0.9 })],
  'self.dew': [M('holy/heal-aoe', { o: { reach: 24 }, cut: 0.8 }), SC('tear', 5, { reach: 26 })],
  'self.coil': [AU('coil'), MK('up')],
  'self.moon': [AU('halo', { moon: true })],
  'self.melt': [M('nature/toxic-puddle', { under: true, cut: 0.8 }), M('nature/acid-splash', { cut: 0.5 })],
  'self.polish': [SC('spark', 7, { reach: 22 }), AU('swift', {}, { delay: 0.15 })],
  'self.plate': [AU('shell', { plate: true })],
  'self.charge': [AU('close', { count: 2 }), air(M('melee/tinge', { delay: 0.3, o: z => ({ kind: 'volt', power: z.k * 1.3 }) }))],
  'self.feathers': [SC('feather', 8, { reach: 24, rise: -0.6 }), AU('halo')],
  // ---- what the 주얼, the items and the room itself set off on a spot (`r` = how far it reaches)
  'gem.blast': [air(M('melee/impact', { o: z => ({ power: Math.min(2.4, Math.max(0.8, z.r / 24)), rays: 8 }) })), V('ring', { count: 1 })],
  'gem.arc': [ray({ jag: 1, strands: 1, pulses: 0 }, 0.5), air(E('melee/tinge', { o: { kind: 'volt', power: 0.9 } }))],
  'gem.steam': [SC('wisp', 9, { rise: 0.8 }), V('ripple', { count: 1 })],
  'gem.freeze': [air(M('melee/tinge', { o: { kind: 'frost', power: 1.2 } })), SC('spark', 5, { reach: 18 })],
  'gem.crack': [air(M('melee/tinge', { o: { kind: 'crack', power: 1 } }))],
  'gem.curse': [air(M('melee/tinge', { o: z => ({ kind: 'shade', power: Math.min(1.8, 0.9 + z.r / 80) }) })), V('howl', { count: 1 })],
  'gem.spread': [air(M('melee/tinge', { o: { kind: 'toxic', power: 1.2 } })), V('ripple', { count: 2 })],
  'gem.shock': [V('jag', { count: 2 }), M('melee/impact', { o: { power: 1.3, rays: 0, ground: true } })],
  'gem.exec': [air(M('melee/impact', { o: { power: 1.3, rays: 4 } })), MK('bang')],
  'gem.sand': [SC('powder', 12, {}), V('ripple', { count: 1 })],
  'gem.blink': [M('spawn/poof', { cut: 0.4 }), SC('spark', 5, { reach: 16, rise: 0.8 })],
  'gem.warpout': [M('signs/warp', { live: true, skip: 0, till: 9, o: { kind: 'out' } }), S('signs/warp', { cy: 0, live: true, skip: 0, till: 9, o: z => ({ kind: 'path', length: z.len }) })],
  'gem.warpin': [M('signs/warp', { live: true, skip: 0, till: 9, o: { kind: 'in' }, delay: 0.02 })],
  'gem.dive': [M('melee/impact', { o: { power: 1.2, rays: 0, ground: true } }), SC('powder', 8, { reach: 26 })],
  'gem.veil': [AU('shell')],
  'gem.ping': [air(M('melee/tinge', { o: { kind: 'frost', power: 0.7 } }))],
  'gem.call': [AU('halo'), V('ring', { count: 2 })],
  'gem.revive': [M('holy/heal-aoe', { o: { reach: 30 }, cut: 0.9 }), AU('halo')],
  'gem.dash': [AU('swift'), air(E('melee/impact', { o: z => ({ power: z.k, rays: 4 }) }))],
  'gem.self': [AU('rise')],
  'gem.block': [AU('shell', { plate: true })],
  'gem.none': [V('ring', { count: 1, reach: 18 }), MK('blank')],
  'gem.roar': [V('roar', { count: 3 })],
};
/** Every recipe the rooms themselves play (fetched as a room opens). */
export const GEM_ALL = Object.keys(RECIPES).filter(n => n.startsWith('gem.'));
/** What lies on the floor (tools/movefx/own/floor) and what stands round a guarded body. */
export const FLOOR_FX = ['floor/tell', 'floor/area', 'floor/crest', 'signs/ward'];

interface Live { fx: LiveFx; lay: Lay; loop: boolean; end: number; wait: number; haz: number }
export interface Ctx { x: number; y: number; a: number; r: number; half: number; len: number; tx: number; ty: number; css: string[]; k?: number; quick?: boolean; haz?: number; lead?: number; life?: number; dash?: boolean; bake?: boolean }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How an effect that faces right is put to face `a`: mirrored when that is leftwards, so that it never hangs upside down. */
export const facing = (a: number): [boolean, number] => (Math.cos(a) >= 0 ? [false, wrap(a)] : [true, wrap(Math.PI - a) * -1]);
/** Second colour ramps some effects have: they take the move's colours too. */
const ALSO = ['accent', 'sparks'];

/** The effects now playing. */
export class Px {
  list: Live[] = []; private shots = new Map<string, Baked>(); private clock = 0;
  /** The foes' effects: each kind is drawn once into a strip of pictures (`clips`, a few a frame while the attack is still being warned of) and then stamped wherever one lands: any number at once costs next to nothing. */
  private clips = new Map<string, Clip>(); stamps: Stamp[] = [];
  /** What lies on the floor: a warning, an area that stays, a piece of a wave, each drawn once in its own size and colours and then stamped (`lay`). */
  private floors = new Map<string, Strip>();
  clear() { this.list.length = 0; this.stamps.length = 0; this.shots.clear(); }
  /** The strip of one floor effect with one set of options; `box` = what it covers round its origin. Null = the effect is still on its way. The pictures are drawn a few a frame (`bakeSome`). */
  strip(id: string, o: Record<string, unknown>, box: number[], frames?: number): Strip | null {
    const key = id + JSON.stringify(o), had = this.floors.get(key); if (had) { had.at = this.clock; return had; } const mod = MOD.get(id); if (!mod) { need([id]); return null; }
    const t = T[id]!, loop = !!t.loop, [x0, y0, x1, y1] = box as [number, number, number, number], W = Math.ceil(x1 - x0) + 10, H = Math.ceil(y1 - y0) + 10, big = W * H > 30000, n = frames ?? (loop ? Math.round(t.d * (big ? 5 : 10)) : big ? 6 : 12), dt = loop ? t.d / n : 1 / n, ox = Math.round(-x0) + 5, oy = Math.round(-y0) + 5;
    const fx = createFx(mod, { ...o, x: ox, y: oy, flip: false, angle: 0, light: 0.8 }), s: Strip = { frames: [], n, dt, loop, fx, fr: createFrame(W, H, 0, 0), ox, oy, at: this.clock }; this.floors.set(key, s); if (W * H < 6000) stripStep(s); // a small one's first picture at once, a large one's with the next frame's share of drawing
    if (this.floors.size > 60) for (const [k, q] of this.floors) { if (this.clock - q.at > 6) this.floors.delete(k); if (this.floors.size <= 40) break; } return s;
  }
  /** A strip's picture on a frame at (x, y), turned to `a`. `u` = 0..1 through a warning, seconds for one that loops. `swap` = a colour its rim is written in (a warning about to land blinks), `skip` = a circle [x, y, r] left out. */
  lay(f: Frame, s: Strip, x: number, y: number, a: number, u: number, fade = 1, swap = 0, skip?: number[]) {
    s.at = this.clock; const n = s.frames.length; if (!n) return; let i = s.loop ? ((Math.floor(u / s.dt) % s.n) + s.n) % s.n : Math.min(s.n - 1, Math.max(0, Math.floor(u * s.n))); if (i >= n) i = s.loop ? i % n : n - 1;
    stamp(f, s.frames[i]!, Math.round(x), Math.round(y), false, a, fade, swap, skip);
  }
  /** Whether a recipe's standing effects can be played: null = it has none, false = they are still on their way (and are asked for). */
  ready(names: string[]): boolean | null { const l = names.flatMap(n => RECIPES[n] ?? []).filter(q => q.how !== 'shot' && q.how !== 'float'); if (!l.length) return null; if (l.every(q => MOD.has(q.fx))) return true; need(l.map(q => q.fx)); return false; }
  /** Starts a recipe's standing effects. `lead` = seconds until the attack lands: an effect's own hit is put on that moment. False = no such recipe, or its effects are still on their way (the plain look is drawn that once). */
  play(names: string[], c: Ctx): boolean {
    const lays = names.flatMap(n => RECIPES[n] ?? []).filter(l => l.how !== 'shot' && l.how !== 'float'); if (!lays.length) return false; if (lays.some(l => !MOD.has(l.fx))) { need(lays.map(l => l.fx)); return false; }
    const [flip, th] = facing(c.a), ca = Math.cos(c.a), sa = Math.sin(c.a), dir = flip ? -1 : 1, z: Dim = { r: c.r, len: c.len, half: c.half, k: c.k ?? 1 };
    for (const l of lays) {
      if (this.list.length > 27) this.list.shift(); const t = T[l.fx]!, o: Record<string, unknown> = { ...(typeof l.o === 'function' ? l.o(z) : l.o), light: (l.light ?? 0.8) * (c.quick ? 0.6 : 1) }; if (o.seed === undefined) o.seed = 1 + (((c.haz ?? 0) * 7 + this.list.length) % 89);
      if (l.pal !== null) { o[l.pal ?? 'palette'] = c.css; const own = (MOD.get(l.fx) as { meta?: { options?: Record<string, unknown> } }).meta?.options; if (own) for (const k of ALSO) if (k in own) o[k] = c.css; } let x = c.x, y = c.y, ang = 0;
      if (l.how === 'swing' || l.how === 'ray') { const cy = l.cy ?? 22, d = (l.d ?? 0) * (c.dash ? c.len : c.r) + (l.aim ? c.r * 0.95 - t.hx : 0); x = c.x + ca * d - cy * Math.sin(th); y = c.y - BODY + sa * d + cy * Math.cos(th); ang = th; }
      else {
        const w = c.dash && l.where === 'front' ? 'end' : l.where; if (w === 'front') { const d = (l.d ?? 0.7) * c.r; x += ca * d; y += sa * d; } else if (w === 'end') { x = c.tx; y = c.ty; }
        const ix = typeof l.ix === 'function' ? l.ix(z) : l.ix ?? (l.aim ? t.hx : 0), ly = l.mid ? t.hy : 0; if (l.rot) ang = th; const cs = Math.cos(ang), sn = Math.sin(ang);
        x += -ix * dir * cs + ly * sn; y += (l.mid ? -BODY : 0) - ix * dir * sn - ly * cs + (l.iy ?? 0);
      }
      const loop = !!t.loop || l.how === 'ray', hit = loop ? 0 : t.hit, lead = c.lead ?? 0, skip = l.skip ?? Math.max(0, hit - 0.03 - lead), wait = l.early ? 0 : Math.max(0, lead - hit) + (l.delay ?? 0);
      if (c.bake && !l.live) { // a foe's: from its kind's strip of pictures
        const zb: Dim = { r: Math.max(8, Math.round(c.r / 8) * 8), len: Math.max(16, Math.round(c.len / 16) * 16), half: Math.round(c.half * 10) / 10, k: Math.round((c.k ?? 1) * 4) / 4 }, ob: Record<string, unknown> = { ...o, ...(typeof l.o === 'function' ? l.o(zb) : null), seed: 3 }, cl = this.clip(l, ob); cl.at = this.clock;
        const life = c.life ?? 0.3, most = l.till !== undefined ? l.till - hit : l.cut ?? Math.min(t.out - hit, 1.2), end = loop ? (l.how === 'ray' ? life : Math.max(0.35, Math.min(l.cut ?? 0.7, life + 0.25))) : Math.min(cl.t0 + cl.n * cl.dt, hit + Math.min(most, Math.max(life + 0.25, Math.min(most, 0.6))));
        if (this.stamps.length > 80) this.stamps.shift(); this.stamps.push({ clip: cl, x: Math.round(x), y: Math.round(y), flip, ang, tau: loop ? 0 : Math.max(cl.t0, skip), end, wait, haz: l.how === 'ray' ? c.haz ?? -1 : -1, under: !!l.under }); continue;
      }
      Object.assign(o, { x: Math.round(x), y: Math.round(y), flip, angle: ang });
      const span = l.how === 'ray' ? (c.life ?? 0.3) : loop ? l.cut ?? 0.7 : Math.min(t.d, l.till ?? hit + (l.cut ?? Math.min(t.out - hit, 1.2))), end = c.quick && l.how !== 'ray' ? (loop ? Math.min(span, 0.35) : Math.min(span, hit + 0.35)) : span;
      const fx = createFx(MOD.get(l.fx), o); if (skip > 0) fx.update(skip); this.list.push({ fx, lay: l, loop, end, wait, haz: l.how === 'ray' ? c.haz ?? -1 : -1 });
    }
    return true;
  }
  update(dt: number, alive: (id: number) => boolean) {
    this.clock += dt; for (const l of this.list) { if (l.wait > 0) { l.wait -= dt; continue; } l.fx.update(dt); if (l.loop ? (l.end -= dt) <= 0 || (l.haz >= 0 && !alive(l.haz)) : l.fx.t >= l.end) l.fx.stop(); }
    if (this.list.length) this.list = this.list.filter(l => !l.fx.done()); for (const [k, s] of this.shots) if (this.clock - s.at > 20) this.shots.delete(k);
    for (const s of this.stamps) { if (s.wait > 0) s.wait -= dt; else s.tau += dt; } if (this.stamps.length) this.stamps = this.stamps.filter(s => s.tau < s.end && !(s.haz >= 0 && s.wait <= 0 && !alive(s.haz)));
    this.bakeSome(3.5); if (this.clips.size > 22) for (const [k, c] of this.clips) { if (!c.fx && this.clock - c.at > 12 && !this.stamps.some(q => q.clip === c)) this.clips.delete(k); if (this.clips.size <= 16) break; }
  }
  /** The strip of pictures of one effect with one set of options (made as it is first asked for). */
  private clip(l: Lay, o: Record<string, unknown>): Clip {
    const key = l.fx + JSON.stringify(o), had = this.clips.get(key); if (had) return had;
    const t = T[l.fx]!, loop = !!t.loop || l.how === 'ray', t0 = loop ? 0 : l.skip ?? 0, t1 = loop ? t.d : Math.min(t.d, l.till ?? t.hit + (l.cut ?? Math.min(t.out - t.hit, 1.2))), n = Math.max(1, Math.min(40, Math.round((t1 - t0) * 20))), dt = (t1 - t0) / n;
    const [x0, y0, x1, y1] = t.box as [number, number, number, number], px = 24 + (x1 - x0) * 0.3, py = 24 + (y1 - y0) * 0.3, W = Math.min(560, Math.ceil(x1 - x0 + 2 * px)), H = Math.min(480, Math.ceil(y1 - y0 + 2 * py)), ox = Math.round(-x0 + px), oy = Math.round(-y0 + py);
    const fx = createFx(MOD.get(l.fx), { ...o, x: ox, y: oy, flip: false, angle: 0 }); if (loop) for (let i = 0; i < n; i++) fx.update(dt); else if (t0 > 0) fx.update(t0);
    const c: Clip = { back: [], front: [], dt, t0, n, loop, fx, fr: createFrame(W, H, 0, 0), ox, oy, at: this.clock }; this.clips.set(key, c); return c;
  }
  /** Draws the pictures still owed, for about `ms` of this frame: a strip's far side and near side are two steps (one picture of a large effect can take several ms by itself), and the
   * flying things' strips are made here too, a picture at a time (a whole strip at once, the first time a kind flew, was a frame of 30 ms and more). */
  private bakeSome(ms: number) {
    let t0 = -1; const late = () => performance.now() - t0 > ms;
    for (const s of this.floors.values()) { if (!s.fx) continue; if (t0 < 0) t0 = performance.now(); while (s.fx) { stripStep(s); if (late()) return; } }
    for (const c of this.clips.values()) { if (!c.fx || !c.fr) continue; if (t0 < 0) t0 = performance.now();
      while (c.front.length < c.n) {
        if (c.back.length === c.front.length) { wipeFrame(c.fr); c.fx.draw(c.fr, 'back'); c.back.push(cutOut(c.fr, c.ox, c.oy)); if (late()) return; }
        wipeFrame(c.fr); c.fx.draw(c.fr, 'front'); c.front.push(cutOut(c.fr, c.ox, c.oy)); c.fx.update(c.dt); if (late()) return; }
      c.fx = null; c.fr = null; }
    for (const b of this.shots.values()) { if (!b.job) continue; if (t0 < 0) t0 = performance.now(); while (b.job) { bakeStep(b); if (late()) return; } }
  }
  private put(f: Frame, s: Stamp, part: 0 | 1 | 2) {
    const c = s.clip; let i = Math.floor((s.tau - c.t0) / c.dt); if (c.loop) i = ((i % c.n) + c.n) % c.n; if (i < 0 || i >= c.front.length) return; const fade = Math.min(1, (s.end - s.tau) / 0.12);
    if (part !== 1) stamp(f, c.back[i]!, s.x, s.y, s.flip, s.ang, fade); if (part !== 0) stamp(f, c.front[i]!, s.x, s.y, s.flip, s.ang, fade);
  }
  /** Behind everybody: what lies on the floor whole, and the far side of the rest. */
  ground(f: Frame) { for (const l of this.list) if (l.wait <= 0) l.fx.draw(f, l.lay.under ? undefined : 'back'); for (const s of this.stamps) if (s.wait <= 0) this.put(f, s, s.under ? 2 : 0); }
  front(f: Frame) { for (const l of this.list) if (l.wait <= 0 && !l.lay.under) l.fx.draw(f, 'front'); for (const s of this.stamps) if (s.wait <= 0 && !s.under) this.put(f, s, 1); }
  /** One flying thing of a recipe at (x, y), on its way towards `a`; `k` = its size against the recipe's own. A kind is drawn once (one turn of its loop, facing right) and then stamped, turned, wherever one of
   * its kind flies: any number of shots costs next to nothing. False = nothing to draw it with yet. */
  shot(f: Frame, name: string, css: string[], x: number, y: number, a: number, k = 1, id = 0): boolean {
    const l = RECIPES[name]?.find(q => q.how === 'shot' || q.how === 'float'); if (!l) return false; const mod = MOD.get(l.fx); if (!mod) { need([l.fx]); return false; }
    const kk = Math.round(Math.min(1.75, Math.max(0.5, k)) * 4) / 4, key = `${name}|${css[3]}|${kk}`; let s = this.shots.get(key); if (!s) { s = bake(l, mod, css, kk); this.shots.set(key, s); } s.at = this.clock;
    const sp = s.frames[(Math.floor((this.clock + id * 0.173) / s.dt) % s.frames.length + s.frames.length) % s.frames.length]!; if (!sp.w) return true;
    const [flip, th] = l.how === 'shot' ? facing(a) : [false, 0]; stamp(f, sp, Math.round(x), Math.round(y), flip, th);
    return true;
  }
}
interface Sprite { w: number; h: number; ox: number; oy: number; c: Uint32Array; l: Uint32Array; pts?: Uint32Array | null }
interface Clip { back: Sprite[]; front: Sprite[]; dt: number; t0: number; n: number; loop: boolean; fx: LiveFx | null; fr: Frame | null; ox: number; oy: number; at: number }
export interface Strip { frames: Sprite[]; n: number; dt: number; loop: boolean; fx: LiveFx | null; fr: Frame | null; ox: number; oy: number; at: number }
/** One more picture of a floor strip: a warning's at the end of its step (the last one is the full warning), a loop's at the start of its step. */
function stripStep(s: Strip) { const fx = s.fx!, fr = s.fr!; if (!s.loop) fx.update(s.frames.length === s.n - 1 ? 1 - fx.t : s.dt); wipeFrame(fr); fx.draw(fr); s.frames.push(cutOut(fr, s.ox, s.oy)); if (s.loop) fx.update(s.dt); if (s.frames.length >= s.n) { s.fx = null; s.fr = null; } }
interface Stamp { clip: Clip; x: number; y: number; flip: boolean; ang: number; tau: number; end: number; wait: number; haz: number; under: boolean }
const NOLIGHT = new Uint32Array(0);
const NONE: Sprite = { w: 0, h: 0, ox: 0, oy: 0, c: new Uint32Array(0), l: new Uint32Array(0) }, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
/** What is drawn on a frame, cut out (`ox`, `oy` = where the frame's point (ox, oy) is in the cut-out). */
function cutOut(fr: Frame, ox: number, oy: number): Sprite {
  const W = fr.w, C = fr.color, L = fr.light, bc = boxOf(fr, 0), bl = boxOf(fr, 1); if (!bc && !bl) return NONE; // the frame knows where it was written to: only that is looked through
  const X0 = Math.min(bc ? bc[0] : W, bl ? bl[0] : W), Y0 = Math.min(bc ? bc[1] : fr.h, bl ? bl[1] : fr.h), X1 = Math.max(bc ? bc[2] : 0, bl ? bl[2] : 0), Y1 = Math.max(bc ? bc[3] : 0, bl ? bl[3] : 0);
  let x0 = W, y0 = fr.h, x1 = -1, y1 = -1; for (let y = Y0; y < Y1; y++) { const q = y * W; for (let x = X0; x < X1; x++) if (C[q + x] || L[q + x]! & 0xffffff) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } }
  if (x1 < 0) return NONE; const w = x1 - x0 + 1, h = y1 - y0 + 1, c = new Uint32Array(w * h), l = bl ? new Uint32Array(w * h) : NOLIGHT; for (let y = 0; y < h; y++) { const q = (y0 + y) * W + x0; c.set(C.subarray(q, q + w), y * w); if (bl) l.set(L.subarray(q, q + w), y * w); }
  return { w, h, ox: ox - x0, oy: oy - y0, c, l };
}
/** One pixel of a cut-out onto a frame: a solid one is written (in `swap`, if given), one that is seen through is laid over what is there, light is added. */
function blend(C: Uint32Array, L: Uint32Array, d: number, c: number, li: number, fade: number, swap: number, xx: number, yy: number) {
  if (c && (fade >= 1 || fade > BAYER[((yy & 3) << 2) | (xx & 3)]!)) { const a = c >>> 24, o = C[d]!;
    if (a === 255) C[d] = swap || c; else if (!o) C[d] = c; else { const ka = a / 255, da = (o >>> 24) / 255, oa = ka + da * (1 - ka), k = ka / oa, j = 1 - k; C[d] = ((((oa * 255) & 255) << 24) | (((((c >>> 16) & 255) * k + ((o >>> 16) & 255) * j) & 255) << 16) | (((((c >>> 8) & 255) * k + ((o >>> 8) & 255) * j) & 255) << 8) | (((c & 255) * k + (o & 255) * j) & 255)) >>> 0; } }
  if (li) { const o = L[d]!; L[d] = ((255 << 24) | (Math.min(255, ((o >>> 16) & 255) + ((li >>> 16) & 255) * fade) << 16) | (Math.min(255, ((o >>> 8) & 255) + ((li >>> 8) & 255) * fade) << 8) | Math.min(255, (o & 255) + (li & 255) * fade)) >>> 0; }
}
/** A cut-out on a frame with its own point at (X, Y), mirrored and turned; `fade` < 1 thins it out. A pixel that is not solid is laid over what is there (the floor's pictures are seen through);
 * `swap` = the colour solid pixels are written in, `skip` = a circle [x, y, r] of the room that is left out. Each row only walks the part of it the turned picture can reach. */
function stamp(f: Frame, sp: Sprite, X: number, Y: number, flip: boolean, th: number, fade = 1, swap = 0, skip?: number[]) {
  if (!sp.w || fade <= 0) return; const cs = Math.cos(th), sn = Math.sin(th), fx = flip ? -1 : 1, lit = sp.l.length > 0;
  if (th === 0 && !flip) { // upright: no turning to work out; a picture that is mostly empty (a dashed circle, a rim) is walked by its own pixels alone
    const X0 = Math.round(X) - sp.ox - f.ox, Y0 = Math.round(Y) - sp.oy - f.oy, xa = Math.max(0, -X0), xb = Math.min(sp.w, f.w - X0), ya = Math.max(0, -Y0), yb = Math.min(sp.h, f.h - Y0); if (xb <= xa || yb <= ya) return; mark(f, lit ? 2 : 0, X0 + xa, X0 + xb, Y0 + ya, Y0 + yb);
    const C = f.color, L = f.light, r2 = skip ? skip[2]! * skip[2]! : 0;
    const one = (q: number, u: number, v: number) => { const c = sp.c[q]!, li = lit ? sp.l[q]! : 0; if (!c && !li) return; const xx = X0 + u, yy = Y0 + v; if (skip) { const ex = xx + f.ox + 0.5 - skip[0]!, ey = yy + f.oy + 0.5 - skip[1]!; if (ex * ex + ey * ey < r2) return; } blend(C, L, yy * f.w + xx, c, li, fade, swap, xx, yy); };
    if (sp.pts === undefined) { let n = 0; for (let q = 0; q < sp.c.length; q++) if (sp.c[q] || (lit && sp.l[q])) n++; if (n * 5 < sp.c.length) { const l = new Uint32Array(n); n = 0; for (let q = 0; q < sp.c.length; q++) if (sp.c[q] || (lit && sp.l[q])) l[n++] = q; sp.pts = l; } else sp.pts = null; }
    if (sp.pts) { const l = sp.pts, w = sp.w; for (let i = 0; i < l.length; i++) { const q = l[i]!, v = (q / w) | 0, u = q - v * w; if (u >= xa && u < xb && v >= ya && v < yb) one(q, u, v); } }
    else for (let v = ya; v < yb; v++) { const row = v * sp.w; for (let u = xa; u < xb; u++) one(row + u, u, v); }
    return;
  }
  let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9; for (const [u, v] of [[-sp.ox, -sp.oy], [sp.w - sp.ox, -sp.oy], [-sp.ox, sp.h - sp.oy], [sp.w - sp.ox, sp.h - sp.oy]] as const) { const px = u * fx * cs - v * sn, py = u * fx * sn + v * cs; ax = Math.min(ax, px); bx = Math.max(bx, px); ay = Math.min(ay, py); by = Math.max(by, py); }
  const x0 = Math.max(0, Math.floor(X + ax) - f.ox), x1 = Math.min(f.w - 1, Math.ceil(X + bx) - f.ox), y0 = Math.max(0, Math.floor(Y + ay) - f.oy), y1 = Math.min(f.h - 1, Math.ceil(Y + by) - f.oy), C = f.color, L = f.light;
  if (x1 < x0 || y1 < y0) return; mark(f, lit ? 2 : 0, x0, x1 + 1, y0, y1 + 1); // written straight into the frame: say where
  const A = cs * fx, A2 = -sn, r2 = skip ? skip[2]! * skip[2]! : 0;
  for (let yy = y0; yy <= y1; yy++) { const dy = yy + f.oy - Y + 0.5, B = dy * sn * fx + sp.ox, B2 = dy * cs + sp.oy; let lo = -1e9, hi = 1e9;
    // where along this row u = A dx + B lies in [0, w) and v = A2 dx + B2 in [0, h)
    if (Math.abs(A) > 1e-6) { const p = -B / A, q = (sp.w - B) / A; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } else if (B < 0 || B >= sp.w) continue;
    if (Math.abs(A2) > 1e-6) { const p = -B2 / A2, q = (sp.h - B2) / A2; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } else if (B2 < 0 || B2 >= sp.h) continue;
    const xa = Math.max(x0, Math.floor(lo + X - f.ox - 0.5) - 1), xb = Math.min(x1, Math.ceil(hi + X - f.ox - 0.5) + 1);
    for (let xx = xa; xx <= xb; xx++) { const dx = xx + f.ox - X + 0.5, u = Math.floor(A * dx + B), v = Math.floor(A2 * dx + B2); if (u < 0 || v < 0 || u >= sp.w || v >= sp.h) continue;
      const q = v * sp.w + u, c = sp.c[q]!, li = lit ? sp.l[q]! : 0; if (!c && !li) continue; if (skip) { const ex = xx + f.ox + 0.5 - skip[0]!, ey = yy + f.oy + 0.5 - skip[1]!; if (ex * ex + ey * ey < r2) continue; }
      blend(C, L, yy * f.w + xx, c, li, fade, swap, xx, yy); } }
}
interface Baked { frames: Sprite[]; dt: number; at: number; job?: { fx: LiveFx; fr: Frame; n: number; ox: number; oy: number } | null }
/** One turn of a flying effect's loop, as cut-out sprites (`ox`, `oy` = where its middle is in each: an upright one hangs by the middle of its picture, a turned one by its own origin). */
/** One more picture of a flying thing's strip. */
function bakeStep(b: Baked) { const j = b.job!; wipeFrame(j.fr); j.fx.draw(j.fr); j.fx.update(b.dt); b.frames.push(cutOut(j.fr, j.ox, j.oy)); if (b.frames.length >= j.n) b.job = null; }
function bake(l: Lay, mod: unknown, css: string[], k: number): Baked {
  const t = T[l.fx]!, o: Record<string, unknown> = { ...(typeof l.o === 'function' ? l.o({ r: 0, len: 0, half: 0, k: 1 }) : l.o), light: l.light ?? 0.8 }; for (const q of ['size', 'radius', 'length']) if (typeof o[q] === 'number') o[q] = Math.max(2, Math.round((o[q] as number) * k));
  if (l.pal !== null) { o[l.pal ?? 'palette'] = css; const own = (mod as { meta?: { options?: Record<string, unknown> } }).meta?.options; if (own) for (const q of ALSO) if (q in own) o[q] = css; }
  const [bx0, by0, bx1, by1] = t.box as [number, number, number, number], R = Math.min(170, Math.ceil(Math.max(Math.hypot(bx0, by0), Math.hypot(bx1, by0), Math.hypot(bx0, by1), Math.hypot(bx1, by1), typeof o.length === 'number' ? o.length + 12 : 0) * Math.max(1, k)) + 8), W = 2 * R + 1;
  const n = Math.min(30, Math.max(6, Math.round(t.d * 30))), dt = t.d / n, fr = createFrame(W, W, 0, 0), fx = createFx(mod, { ...o, x: R, y: R, flip: false, angle: 0 }), mid = l.how === 'float' && !l.pivot;
  for (let i = 0; i < n; i++) fx.update(dt); // once round, so that what trails behind it is there from the first picture on
  const b: Baked = { frames: [], dt, at: 0, job: { fx, fr, n, ox: mid ? R + (bx0 + bx1) / 2 : R, oy: mid ? R + (by0 + by1) / 2 : R } }; bakeStep(b); return b; // the first picture now (there is something to show at once), the rest a few a frame (Px.bakeSome)
}
/** What a foe's attack plays as it lands, by the plain look the rooms give it (kind of area, shape, what the element is made of). Its warning on the floor and the areas that stay (pools, zones, rings that widen, lanes) are
 * floorFx.ts's. Null = no picture of its own (`strikeNames` gives its kind's). */
/** A strike's picture for any attack: `foeNames`, or the plain burst / swing / ray of its kind of area (never the boss fights' plain look). */
export const strikeNames = (k: string, shape: string, e: { bit: string; tex: string }, r = 40): string[] | null => foeNames(k, shape, e, r) ?? (k === 'circle' ? ['foe.burst'] : k === 'cone' ? ['foe.slam'] : k === 'line' ? ['beam.pulse'] : null);
export function foeNames(k: string, shape: string, e: { bit: string; tex: string }, r = 40): string[] | null {
  const bit = e.bit, fire = bit === 'fire' || bit === 'ember', snow = bit === 'snow', stone = bit === 'stone', goo = e.tex === 'bubble';
  if (k === 'circle') switch (shape) {
    case 'blast': return [goo ? 'burst.drip' : r >= 44 ? 'foe.boom' : fire ? 'foe.pop' : 'foe.burst'];
    case 'slam': return [stone ? 'burst.quake' : 'burst.stomp'];
    case 'fall': return [fire ? 'fall.meteor' : snow ? 'foe.frost' : 'foe.rock'];
    case 'pillar': return [fire ? 'foe.flame' : 'foe.smite'];
    case 'bloom': return [bit === 'leaf' ? 'foe.spores' : bit === 'petal' ? 'burst.dazzle' : 'burst.roar'];
    case 'spike': return [snow ? 'foe.frost' : 'foe.spike'];
    case 'bolt': return ['fall.bolt'];
  }
  if (k === 'cone') switch (shape) {
    case 'slam': return ['foe.slam'];
    case 'claw': return ['arc.claw'];
    case 'cut': return ['arc.slash'];
    case 'breath': return [fire ? 'cone.stream' : goo ? 'cone.cloud' : snow ? 'cone.haze' : 'cone.gust'];
  }
  if (k === 'line') switch (shape) {
    case 'beam': return ['beam.pulse'];
    case 'slash': return ['foe.lunge'];
  }
  return null;
}
/** Every recipe `foeNames` can give (fetched as a room opens; a test checks the list is whole). */
export const FOE_ALL = ['burst.drip', 'foe.pop', 'foe.burst', 'foe.boom', 'burst.quake', 'burst.stomp', 'fall.meteor', 'foe.frost', 'foe.rock', 'foe.flame', 'foe.smite', 'foe.spores', 'burst.dazzle', 'burst.roar', 'foe.spike', 'fall.bolt', 'foe.slam', 'arc.claw', 'arc.slash', 'cone.stream', 'cone.cloud', 'cone.haze', 'cone.gust', 'beam.pulse', 'foe.lunge'];
/** What the foes' flying things are, by the plain shapes the rooms give them. */
export const FOE_SHOT: Record<string, string> = { orb: 'bolt.orb', dorb: 'bolt.dorb', flame: 'bolt.flame', leaf: 'bolt.leaf', needle: 'bolt.needle', shard: 'bolt.shard', blade: 'bolt.crescent', disc: 'bolt.saturn', note: 'bolt.note', heart: 'bolt.heart', star: 'bolt.star', rock: 'bolt.rock', feather: 'bolt.feather', spark: 'bolt.zap', bubble: 'bolt.bubble', bone: 'bolt.bone' };
/** The recipe names of a move's own picture: 'fist+boom' of a swing = ['arc.fist', '+boom']. */
export const namesOf = (way: string, fx: string): string[] => { if (!fx) return []; const [k, ...x] = fx.split('+'); return [`${way}.${k}`, ...x.map(q => `+${q}`)]; };
/** Every effect a recipe needs. */
export const fxOfRecipes = (names: Iterable<string>) => [...names].flatMap(n => (RECIPES[n] ?? []).map(l => l.fx));
