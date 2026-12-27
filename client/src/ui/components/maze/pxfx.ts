// 시공의 미궁: every move's own picture is made of pixelfx effects (owner's call, 2026-12: move shapes and effects come from pixelfx ONLY; nothing of a move is drawn by hand here).
// A recipe, by the names game/games/maze/moveFx.ts gives the moves, is a few layers; a layer is one effect of client/src/vendor/pixelfx/fx (tools/movefx/vendor.mjs copies them) in the
// colours of the move's type, put where the move is used: swung round the body, on the spot it lands, on yourself, along a ray, or flying as a shot.
// data/mazefx.json (tools/movefx/fxtimes.mjs) says when each effect really hits, so its hit falls on the moment the attack does.
import { clearFrame, createFrame, createFx, type Frame, type LiveFx } from '../../../vendor/pixelfx/index.js';
import TIMES from '../../../data/mazefx.json';

const T = TIMES as unknown as Record<string, { d: number; loop?: number; hit: number; out: number; box: number[]; hx: number; hy: number }>;
const LOAD = import.meta.glob('../../../vendor/pixelfx/fx/*/*.js'), MOD = new Map<string, unknown>(), WAIT = new Set<string>();
/** Fetches effects ahead of their first use (each is a small file of its own). */
export function need(ids: Iterable<string>) { for (const id of ids) { if (MOD.has(id) || WAIT.has(id)) continue; const f = LOAD[`../../../vendor/pixelfx/fx/${id}.js`]; if (!f) continue; WAIT.add(id); void f().then(m => { MOD.set(id, m); WAIT.delete(id); }, () => WAIT.delete(id)); } }
export const hasFx = (id: string) => !!T[id];
export const fxWaiting = () => WAIT.size;

/** The sizes of the attack a picture is for: its reach, its length (a ray, a dash), its half angle. */
export interface Dim { r: number; len: number; half: number }
type Opt = Record<string, unknown> | ((z: Dim) => Record<string, unknown>);
/** One effect of a recipe. `how`: swing = turned to the aim about the body (`cy` = how far above its origin the effect has its middle, `d` = pushed forward, in reaches); ray = the same, for as long as the ray or breath lasts;
 * (`aim` on a swing = moved along the aim so that the effect's own hit lands at the end of the reach);
 * at = upright on a place (me / front / spot / end; `mid` = its flash on the body's middle, not its origin on the floor; `aim` = the place is where the effect itself lands its hit; `rot` = turned to the aim all the same);
 * shot = flying, turned along its way; float = flying upright. `skip` = seconds of the effect left out at its start (else: up to just before its own hit), `cut` = seconds kept after the hit,
 * `till` = the effect's own time it is faded out at. */
export interface Lay { fx: string; how: 'swing' | 'at' | 'ray' | 'shot' | 'float'; where?: 'me' | 'front' | 'spot' | 'end'; d?: number; cy?: number; ix?: number | ((z: Dim) => number); iy?: number; mid?: boolean; aim?: boolean; rot?: boolean; skip?: number; cut?: number; till?: number; delay?: number; o?: Opt; pal?: string | null; under?: boolean; light?: number }
type X = Partial<Lay>;
const S = (fx: string, x: X = {}): Lay => ({ fx, how: 'swing', ...x }), R = (fx: string, x: X = {}): Lay => ({ fx, how: 'ray', ...x }), SH = (fx: string, o: Record<string, unknown> = {}, x: X = {}): Lay => ({ fx, how: 'shot', o, ...x }), FL = (fx: string, x: X = {}): Lay => ({ fx, how: 'float', ...x });
const F = (fx: string, x: X = {}): Lay => ({ fx, how: 'at', where: 'front', ...x }), M = (fx: string, x: X = {}): Lay => ({ fx, how: 'at', where: 'me', ...x }), E = (fx: string, x: X = {}): Lay => ({ fx, how: 'at', where: 'end', ...x });
/** In the air, on the body's middle. */
const air = (l: Lay): Lay => ({ ...l, mid: true });
const ray = (o: Record<string, unknown>, k = 1): Lay => R('arcane/ray', { cy: 0, o: z => ({ length: z.len, width: Math.max(3, z.r * k), ...o }) });

/** The recipes. One name = one look; two moves of one kind and colour never share a name, and no two names of a kind are made the same (tests/maze.test.ts). */
export const RECIPES: Record<string, Lay[]> = {
  // ---- swings (contact moves): about the body, towards the aim
  'arc.slash': [S('melee/sword-slash', { o: z => ({ radius: z.r * 0.8 }) })],
  'arc.claw': [S('melee/claw-swipe', { d: 0.3 })],
  'arc.scratch': [S('melee/dagger-flurry', { skip: 0.02, cut: 0.34 })],
  'arc.blade': [S('melee/scythe-reap', { cut: 0.5 })],
  'arc.cross': [S('melee/double-slash')],
  'arc.chop': [S('melee/heavy-cleave', { cut: 0.16, o: { stone: '#8a8378' } })],
  'arc.stab': [S('melee/thrust', { o: z => ({ reach: z.r * 1.05 }) })],
  'arc.bite': [S('melee/bite', { o: z => ({ reach: z.r * 0.7, size: Math.min(17, z.r * 0.36) }) })],
  'arc.fist': [S('melee/thrust', { o: z => ({ reach: z.r * 0.55 }) }), air(F('impacts/blunt-hit', { d: 0.8, cut: 0.35 }))],
  'arc.kick': [S('melee/sword-slash', { o: z => ({ radius: z.r * 0.55 }) }), air(F('impacts/hit-spark', { d: 0.85, rot: true }))],
  'arc.foot': [F('impacts/heavy-landing', { d: 0.65 })],
  'arc.palm': [S('impacts/shield-block', { d: 0.2 })],
  'arc.swat': [S('melee/sword-slash', { o: z => ({ radius: z.r * 0.5 }) }), air(F('spawn/poof', { d: 0.8, cut: 0.35 }))],
  'arc.grab': [F('shadow/grasping-hands', { d: 0.75, cut: 0.7 })],
  'arc.tail': [S('melee/spear-sweep', { cut: 0.5 })],
  'arc.whip': [S('nature/vine-whip', { cy: 10, aim: true, cut: 0.3 })],
  'arc.wing': [S('melee/double-slash'), air(F('holy/feather-burst', { d: 0.7, cut: 0.6 }))],
  'arc.spin': [M('melee/spin-slash', { iy: 14, o: z => ({ radius: z.r * 0.8 }) })],
  'arc.sweep': [M('melee/spear-sweep', { cut: 0.6 })],
  'arc.press': [F('impacts/ground-slam', { d: 0.6, o: z => ({ reach: z.r * 0.75 }), cut: 0.7 })],
  'arc.toss': [F('explosions/dirt-explosion', { d: 0.75, cut: 0.7 })],
  'arc.aura': [M('arcane/mana-burst', { cut: 0.6 }), air(F('impacts/blunt-hit', { d: 0.75 }))],
  'arc.kiss': [air(F('pickups/heart-pickup', { d: 0.75, cut: 0.5 }))],
  'arc.lick': [S('melee/whip-crack', { skip: 0.08, o: z => ({ length: z.r * 0.7 }) }), F('nature/acid-splash', { d: 0.8, cut: 0.5 })],
  'arc.boo': [F('shadow/shadow-flames', { d: 0.6, cut: 0.4 }), air(F('pickups/collect-burst', { d: 0.6 }))],
  'arc.swarm': [F('nature/spore-burst', { d: 0.6, cut: 0.9 })],
  'arc.scuffle': [air(F('spawn/poof', { d: 0.6 })), S('melee/dagger-flurry', { skip: 0.02, cut: 0.34 })],
  'arc.snare': [F('nature/root-snare', { d: 0.75, cut: 0.9 })],
  'arc.wave': [F('water/wave-crash', { d: 0.5, aim: true, cut: 1.2 })],
  // what a swing adds
  '+boom': [F('melee/uppercut', { aim: true, d: 0.75 })], '+drain': [M('holy/heal-aoe', { o: { reach: 30 }, cut: 0.8 })], '+chips': [F('ice/ice-shatter', { d: 0.8, aim: true, cut: 0.8 })], '+flash': [air(M('pickups/collect-burst'))],
  '+big': [F('melee/hammer-smash', { aim: true, d: 0.75, cut: 0.6 })], '+twin': [S('melee/sword-slash', { delay: 0.14, o: z => ({ radius: z.r * 0.6, seed: 9 }) })], '+crack': [air(F('impacts/crit-hit', { d: 0.6, cut: 0.4 }))],
  // ---- dashes: along the way run
  'dash.streak': [air(E('impacts/hit-spark', { rot: true }))],
  'dash.blur': [S('melee/thrust', { o: z => ({ reach: z.len }) })],
  'dash.comet': [S('melee/thrust', { o: z => ({ reach: z.len }) }), air(E('pickups/collect-burst'))],
  'dash.heavy': [E('impacts/heavy-landing')],
  'dash.horn': [air(E('impacts/blunt-hit'))],
  'dash.spin': [E('melee/spin-slash', { iy: 14, o: { radius: 30 } })],
  'dash.loop': [S('melee/sword-slash', { d: 1, o: { radius: 30 } }), air(M('spawn/poof', { cut: 0.4 }))],
  'dash.flurry': [S('melee/dagger-flurry', { d: 0.6, skip: 0.02, cut: 0.4 })],
  'dash.drill': [M('explosions/dirt-explosion', { cut: 0.6 }), E('explosions/dirt-explosion', { cut: 0.6, delay: 0.12 })],
  'dash.wing': [air(E('holy/feather-burst', { cut: 0.7 })), S('melee/thrust', { o: z => ({ reach: z.len * 0.8 }) })],
  'dash.cut': [S('melee/double-slash', { d: 0.7 })],
  // ---- shots: what flies, and what it does where it ends
  'bolt.orb': [SH('projectiles/plasma-shot', { size: 7 }), air(E('pickups/collect-burst'))],
  'bolt.dorb': [SH('projectiles/energy-disc', { size: 7, teeth: 6 }), air(E('impacts/blunt-hit', { cut: 0.4 }))],
  'bolt.flame': [SH('fire/fireball', { radius: 3 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.bubble': [SH('projectiles/plasma-shot', { size: 5, speed: 120 }), E('water/splash', { cut: 0.4 })],
  'bolt.leaf': [SH('projectiles/shuriken', { size: 8, points: 2 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.heart': [FL('pickups/heart-pickup'), air(E('pickups/collect-burst'))],
  'bolt.star': [SH('projectiles/shuriken', { size: 8, points: 5 }), air(E('pickups/collect-burst'))],
  'bolt.rock': [SH('fire/fireball', { radius: 6 }), air(E('impacts/blunt-hit', { cut: 0.5 }))],
  'bolt.shard': [SH('ice/ice-lance', { length: 24 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.needle': [SH('projectiles/arrow'), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.shuriken': [SH('projectiles/shuriken', { size: 11, points: 4 }), E('water/splash', { cut: 0.4 })],
  'bolt.crescent': [SH('projectiles/shuriken', { size: 12, points: 3 }), air(E('impacts/parry', { cut: 0.3 }))],
  'bolt.pulse': [SH('projectiles/energy-disc', { size: 9, teeth: 12 }), air(E('pickups/collect-burst'))],
  'bolt.wave': [SH('projectiles/laser-bolt', { length: 30 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.drop': [SH('projectiles/plasma-shot', { size: 4 }), E('water/splash', { cut: 0.35 })],
  'bolt.spray': [SH('projectiles/bullet-tracer', { length: 60 }), E('water/splash', { cut: 0.35 })],
  'bolt.steam': [SH('fire/fireball', { radius: 4 }), air(E('spawn/poof', { cut: 0.4 }))],
  'bolt.seed': [SH('projectiles/bullet-tracer', { length: 30 }), air(E('impacts/hit-spark', { rot: true }))],
  'bolt.bomb': [SH('projectiles/plasma-shot', { size: 6 }), E('explosions/plasma-explosion', { iy: -8, cut: 0.6 })],
  'bolt.glob': [SH('projectiles/plasma-shot', { size: 8 }), E('nature/acid-splash', { cut: 0.6 })],
  'bolt.clod': [SH('fire/fireball', { radius: 4, speed: 60 }), air(E('impacts/blunt-hit', { cut: 0.5 }))],
  'bolt.sand': [SH('projectiles/bullet-tracer', { length: 90 }), air(E('spawn/poof', { cut: 0.4 }))],
  'bolt.bone': [SH('projectiles/shuriken', { size: 11, points: 2 }), air(E('impacts/blunt-hit', { cut: 0.4 }))],
  'bolt.arrow': [SH('projectiles/arrow'), E('lightning/zap-hit', { iy: -8 })],
  'bolt.zap': [SH('projectiles/laser-bolt', { length: 22 }), E('lightning/zap-hit', { iy: -8 })],
  'bolt.glyph': [SH('projectiles/shuriken', { size: 14, points: 5, speed: 120 }), E('explosions/small-explosion', { o: { size: 0.6 }, cut: 0.6 })],
  'bolt.fireorb': [SH('fire/fireball', { radius: 6 }), E('fire/flame-pillar', { o: { height: 60 }, cut: 0.6 })],
  'bolt.orbit': [SH('projectiles/energy-disc', { size: 6, teeth: 4 }), air(E('pickups/collect-burst'))],
  'bolt.lotus': [SH('projectiles/energy-disc', { size: 8, teeth: 5 }), E('fire/fire-ring', { o: { reach: 34 }, cut: 0.7 })],
  'bolt.saturn': [SH('projectiles/energy-disc', { size: 10, teeth: 16 }), E('explosions/plasma-explosion', { iy: -8, cut: 0.5 })],
  'bolt.prism': [SH('ice/ice-lance', { length: 34 }), air(E('impacts/parry', { cut: 0.3 }))],
  'bolt.tri': [SH('projectiles/laser-bolt', { length: 50 }), air(E('pickups/collect-burst'))],
  'bolt.coin': [SH('projectiles/energy-disc', { size: 5, teeth: 10 }), air(E('pickups/collect-burst'))],
  'bolt.flake': [SH('projectiles/shuriken', { size: 8, points: 6 }), E('ice/snowflake-burst', { cut: 0.5 })],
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
  'burst.roar': [M('scifi/emp-blast', { o: z => ({ radius: z.r * 0.7 }) })],
  'burst.dots': [air(M('spawn/poof'))],
  'burst.anger': [air(M('impacts/crit-hit'))],
  'burst.glare': [M('shadow/eclipse', { iy: -12, cut: 0.5 })],
  'burst.stars': [M('arcane/star-fall')],
  'burst.fan': [M('melee/spin-slash', { iy: 14, o: z => ({ radius: z.r * 0.6 }) })],
  'burst.zzz': [M('arcane/time-stop', { skip: 0.2, till: 1.1 })],
  'burst.hearts': [air(M('pickups/heart-pickup', { cut: 0.6 })), M('holy/heal-aoe', { o: z => ({ reach: z.r }), cut: 0.8 })],
  'burst.notes': [M('explosions/firework-burst', { iy: -8, cut: 0.9 })],
  'burst.squiggle': [M('arcane/rune-circle', { cut: 0.6 })],
  'burst.jag': [air(M('impacts/parry', { cut: 0.4 })), M('scifi/emp-blast', { o: z => ({ radius: z.r * 0.5 }) })],
  'burst.rings': [M('impacts/heavy-landing'), air(M('pickups/collect-burst'))],
  'burst.gleam': [air(M('pickups/collect-burst'))],
  'burst.ripple': [M('water/ripples', { cut: 0.7, under: true })],
  'burst.kiss': [air(M('pickups/heart-pickup', { cut: 0.7 })), air(M('pickups/collect-burst'))],
  'burst.dazzle': [M('holy/sunburst', { iy: -12, cut: 0.45 }), air(M('pickups/collect-burst'))],
  'burst.zapring': [M('lightning/ball-lightning', { cut: 0.5 }), M('scifi/emp-blast', { o: z => ({ radius: z.r * 0.8 }) })],
  'burst.forks': [M('lightning/zap-hit', { iy: -8 }), M('lightning/ball-lightning', { cut: 0.6 }), M('explosions/plasma-explosion', { iy: -8, cut: 0.5 })],
  'burst.web': [M('scifi/force-field', { o: z => ({ radius: z.r * 0.6 }), cut: 0.6 })],
  'burst.spiral': [M('shadow/black-hole', { cut: 0.7 })],
  'burst.seeds': [M('nature/root-snare', { cut: 0.9 }), M('nature/thorns', { aim: true, cut: 0.8 })],
  'burst.leaves': [M('nature/leaf-storm', { cut: 0.7 })],
  'burst.powder': [M('nature/spore-burst', { cut: 1.1 })],
  'burst.drip': [M('nature/toxic-puddle', { cut: 0.8, under: true }), M('nature/acid-splash', { cut: 0.6 })],
  'burst.tears': [M('water/splash', { cut: 0.6 })],
  'burst.swell': [M('water/wave-crash', { aim: true, cut: 1 }), M('water/whirlpool', { under: true, cut: 0.6 })],
  'burst.tide': [M('water/whirlpool', { under: true, cut: 0.8 }), M('water/splash', { cut: 0.7 })],
  'burst.blades': [M('melee/spin-slash', { iy: 14, o: z => ({ radius: z.r * 0.8 }) }), S('melee/double-slash')],
  'burst.feathers': [M('holy/feather-burst', { iy: -12 })],
  'burst.stomp': [M('impacts/ground-slam', { o: z => ({ reach: z.r }), cut: 0.8 })],
  'burst.quake': [M('nature/quake', { o: z => ({ reach: z.r * 1.5 }), cut: 1 }), M('impacts/heavy-landing', { cut: 0.5 })],
  'burst.flames': [M('fire/fire-ring', { o: z => ({ reach: z.r }), cut: 0.9 })],
  'burst.plume': [M('fire/flame-pillar', { o: { height: 90 }, cut: 0.7 }), M('fire/fire-ring', { o: z => ({ reach: z.r }), cut: 0.8 })],
  'burst.twist': [M('nature/tornado', { o: { height: 80 }, cut: 0.8 })],
  'burst.wisps': [M('fire/spirit-flame', { cut: 0.8 }), air(M('pickups/collect-burst'))],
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
  // ---- on yourself
  'self.curl': [S('impacts/shield-block', { d: 0.1 })],
  'self.brace': [air(M('impacts/parry', { cut: 0.4 }))],
  'self.dome': [M('scifi/force-field', { o: { radius: 30 }, cut: 0.9 })],
  'self.swords': [M('melee/spin-slash', { iy: 14, o: { radius: 26 } }), S('melee/double-slash', { delay: 0.15 })],
  'self.steam': [M('water/geyser', { o: { height: 50 }, cut: 0.6 })],
  'self.shatter': [M('ice/ice-shatter', { aim: true, cut: 0.8 })],
  'self.howl': [M('scifi/emp-blast', { o: { radius: 36 } })],
  'self.sun': [M('holy/holy-pillar', { cut: 0.9 })],
  'self.blank': [air(M('explosions/implosion', { skip: 0.55, till: 1.3 })), air(M('spawn/poof', { cut: 0.6, delay: 0.5 }))],
  'self.speed': [M('scifi/teleporter-pad', { cut: 0.6 })],
  'self.calm': [M('arcane/rune-circle', { cut: 0.9 })],
  'self.gleam': [S('melee/claw-swipe', { d: 0.2 }), air(M('pickups/collect-burst'))],
  'self.idea': [M('pickups/power-star', { iy: -20, cut: 0.6 })],
  'self.flex': [M('arcane/mana-burst', { cut: 0.7 })],
  'self.eye': [M('holy/sunburst', { iy: -12, cut: 0.5 })],
  'self.sprout': [M('nature/healing-bloom', { cut: 0.9 })],
  'self.dew': [M('holy/heal-aoe', { o: { reach: 44 }, cut: 0.9 }), M('water/ripples', { under: true, cut: 0.8 })],
  'self.coil': [M('fire/fire-tornado', { o: { height: 60 }, cut: 0.7 })],
  'self.moon': [M('shadow/eclipse', { iy: -30, cut: 0.7 }), M('holy/heal-aoe', { o: { reach: 40 }, cut: 0.9 })],
  'self.melt': [M('nature/toxic-puddle', { under: true, cut: 0.8 }), M('nature/acid-splash', { cut: 0.5 })],
  'self.polish': [air(M('pickups/collect-burst')), M('impacts/heavy-landing')],
  'self.plate': [M('scifi/force-field', { o: { radius: 24 }, cut: 0.7 }), air(M('impacts/parry', { cut: 0.4 }))],
  'self.charge': [M('arcane/spell-charge', { cut: 0.7 }), M('lightning/zap-hit', { iy: -8 })],
  'self.feathers': [M('holy/feather-burst', { iy: -12, cut: 0.9 }), M('holy/heal-aoe', { o: { reach: 36 }, cut: 0.8 })],
};

interface Live { fx: LiveFx; lay: Lay; loop: boolean; end: number; wait: number; haz: number }
export interface Ctx { x: number; y: number; a: number; r: number; half: number; len: number; tx: number; ty: number; css: string[]; quick?: boolean; haz?: number; lead?: number; life?: number; dash?: boolean }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How an effect that faces right is put to face `a`: mirrored when that is leftwards, so that it never hangs upside down. */
export const facing = (a: number): [boolean, number] => (Math.cos(a) >= 0 ? [false, wrap(a)] : [true, wrap(Math.PI - a) * -1]);
const BODY = 8;
/** Second colour ramps some effects have: they take the move's colours too. */
const ALSO = ['accent', 'sparks'];

/** The effects now playing. */
export class Px {
  list: Live[] = []; private shots = new Map<string, { fx: LiveFx; scratch?: Frame & { stamp?: number }; lay: Lay; at: number }>(); private clock = 0;
  clear() { this.list.length = 0; this.shots.clear(); }
  /** Whether a recipe's standing effects can be played: null = it has none, false = they are still on their way (and are asked for). */
  ready(names: string[]): boolean | null { const l = names.flatMap(n => RECIPES[n] ?? []).filter(q => q.how !== 'shot' && q.how !== 'float'); if (!l.length) return null; if (l.every(q => MOD.has(q.fx))) return true; need(l.map(q => q.fx)); return false; }
  /** Starts a recipe's standing effects. `lead` = seconds until the attack lands: an effect's own hit is put on that moment. False = no such recipe, or its effects are still on their way (the plain look is drawn that once). */
  play(names: string[], c: Ctx): boolean {
    const lays = names.flatMap(n => RECIPES[n] ?? []).filter(l => l.how !== 'shot' && l.how !== 'float'); if (!lays.length) return false; if (lays.some(l => !MOD.has(l.fx))) { need(lays.map(l => l.fx)); return false; }
    const [flip, th] = facing(c.a), ca = Math.cos(c.a), sa = Math.sin(c.a), dir = flip ? -1 : 1, z: Dim = { r: c.r, len: c.len, half: c.half };
    for (const l of lays) {
      if (this.list.length > 15) this.list.shift(); const t = T[l.fx]!, o: Record<string, unknown> = { ...(typeof l.o === 'function' ? l.o(z) : l.o), light: l.light ?? 0.8 }; if (o.seed === undefined) o.seed = 1 + (((c.haz ?? 0) * 7 + this.list.length) % 89);
      if (l.pal !== null) { o[l.pal ?? 'palette'] = c.css; const own = (MOD.get(l.fx) as { meta?: { options?: Record<string, unknown> } }).meta?.options; if (own) for (const k of ALSO) if (k in own) o[k] = c.css; } let x = c.x, y = c.y, ang = 0;
      if (l.how === 'swing' || l.how === 'ray') { const cy = l.cy ?? 22, d = (l.d ?? 0) * (c.dash ? c.len : c.r) + (l.aim ? c.r * 0.95 - t.hx : 0); x = c.x + ca * d - cy * Math.sin(th); y = c.y - BODY + sa * d + cy * Math.cos(th); ang = th; }
      else {
        const w = c.dash && l.where === 'front' ? 'end' : l.where; if (w === 'front') { const d = (l.d ?? 0.7) * c.r; x += ca * d; y += sa * d; } else if (w === 'end') { x = c.tx; y = c.ty; }
        const ix = typeof l.ix === 'function' ? l.ix(z) : l.ix ?? (l.aim ? t.hx : 0), ly = l.mid ? t.hy : 0; if (l.rot) ang = th; const cs = Math.cos(ang), sn = Math.sin(ang);
        x += -ix * dir * cs + ly * sn; y += (l.mid ? -BODY : 0) - ix * dir * sn - ly * cs + (l.iy ?? 0);
      }
      Object.assign(o, { x: Math.round(x), y: Math.round(y), flip, angle: ang });
      const loop = !!t.loop || l.how === 'ray', hit = loop ? 0 : t.hit, lead = c.lead ?? 0, skip = l.skip ?? Math.max(0, hit - 0.03 - lead), wait = Math.max(0, lead - hit) + (l.delay ?? 0);
      const span = l.how === 'ray' ? (c.life ?? 0.3) : loop ? l.cut ?? 0.7 : Math.min(t.d, l.till ?? hit + (l.cut ?? Math.min(t.out - hit, 1.2))), end = c.quick && l.how !== 'ray' ? (loop ? Math.min(span, 0.35) : Math.min(span, hit + 0.35)) : span;
      const fx = createFx(MOD.get(l.fx), o); if (skip > 0) fx.update(skip); this.list.push({ fx, lay: l, loop, end, wait, haz: l.how === 'ray' ? c.haz ?? -1 : -1 });
    }
    return true;
  }
  update(dt: number, alive: (id: number) => boolean) {
    this.clock += dt; for (const l of this.list) { if (l.wait > 0) { l.wait -= dt; continue; } l.fx.update(dt); if (l.loop ? (l.end -= dt) <= 0 || (l.haz >= 0 && !alive(l.haz)) : l.fx.t >= l.end) l.fx.stop(); }
    if (this.list.length) this.list = this.list.filter(l => !l.fx.done()); for (const [k, s] of this.shots) { s.fx.update(dt); if (this.clock - s.at > 4) this.shots.delete(k); }
  }
  /** Behind everybody: what lies on the floor whole, and the far side of the rest. */
  ground(f: Frame) { for (const l of this.list) if (l.wait <= 0) l.fx.draw(f, l.lay.under ? undefined : 'back'); }
  front(f: Frame) { for (const l of this.list) if (l.wait <= 0 && !l.lay.under) l.fx.draw(f, 'front'); }
  /** One flying thing of a recipe at (x, y), on its way towards `a`. False = nothing to draw it with yet. */
  shot(f: Frame, name: string, css: string[], x: number, y: number, a: number, small = false): boolean {
    const l = RECIPES[name]?.find(q => q.how === 'shot' || q.how === 'float'); if (!l) return false; const mod = MOD.get(l.fx); if (!mod) { need([l.fx]); return false; }
    const key = `${name}|${css[3]}|${small ? 1 : 0}`; let s = this.shots.get(key);
    if (!s) { const o: Record<string, unknown> = { ...(typeof l.o === 'function' ? l.o({ r: 0, len: 0, half: 0 }) : l.o), light: l.light ?? 0.8, x: 0, y: 0 }; if (small) for (const k of ['size', 'radius', 'length']) if (typeof o[k] === 'number') o[k] = Math.max(3, Math.round((o[k] as number) * 0.72)); if (l.pal !== null) o[l.pal ?? 'palette'] = css; s = { fx: createFx(mod, o), lay: l, at: this.clock }; this.shots.set(key, s); }
    s.at = this.clock; const o = (s.fx as unknown as { options: Record<string, unknown> }).options;
    if (l.how === 'shot') { const [flip, th] = facing(a); o.x = Math.round(x); o.y = Math.round(y); o.flip = flip; o.angle = th; s.fx.draw(f); return true; }
    // upright: drawn once a frame on a sheet of its own, then copied to every shot of its kind
    const t = T[l.fx]!, [x0, y0, x1, y1] = t.box as [number, number, number, number], w = x1 - x0 + 5, h = y1 - y0 + 5; if (!s.scratch) s.scratch = createFrame(w, h, 0, 0);
    const sc = s.scratch; if (sc.stamp !== this.clock) { sc.stamp = this.clock; clearFrame(sc); o.x = 2 - x0; o.y = 2 - y0; o.flip = false; o.angle = 0; s.fx.draw(sc); }
    const ox = Math.round(x) - Math.round(w / 2) - f.ox, oy = Math.round(y) - Math.round(h / 2) - f.oy;
    for (let j = 0; j < h; j++) { const fy = oy + j; if (fy < 0 || fy >= f.h) continue; for (let i = 0; i < w; i++) { const fx2 = ox + i; if (fx2 < 0 || fx2 >= f.w) continue; const k = j * w + i, cc = sc.color[k]!, li = sc.light[k]!; if (cc) f.color[fy * f.w + fx2] = cc; if (li && !f.light[fy * f.w + fx2]) f.light[fy * f.w + fx2] = li; } }
    return true;
  }
}
/** The recipe names of a move's own picture: 'fist+boom' of a swing = ['arc.fist', '+boom']. */
export const namesOf = (way: string, fx: string): string[] => { if (!fx) return []; const [k, ...x] = fx.split('+'); return [`${way}.${k}`, ...x.map(q => `+${q}`)]; };
/** Every effect a recipe needs. */
export const fxOfRecipes = (names: Iterable<string>) => [...names].flatMap(n => (RECIPES[n] ?? []).map(l => l.fx));
