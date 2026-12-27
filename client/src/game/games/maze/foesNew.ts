// 시공의 미궁, the third set (2026-12): three more zones (모래에 묻힌 유적 `dune`, 달 없는 묘지 `grave`, 가라앉은 신전 `deep`), each with six small ones, a 소환 · 돌진 · 저격 foe and
// eight 우두머리 with five attacks (the last one for the second half). Written like foes.ts / foesMore.ts; the shared pieces are in foeKit.ts.
// Damage is of a hero's 100 HP on the first zone; `sting` of a 우두머리 = how dangerous it is by itself (MAZEDUEL=1 in tests/maze.test.ts measures it).
import type { FoeDef, World } from './engine';
import type { Script } from '../../legend/engine';
import { rep, PI, TAU } from '../../legend/kit';
import { boss, calls, dive, foe, lanes, leap, rain, rows, rushes, spiral, swing } from './foeKit';

const { sin, cos, atan2 } = Math;
/** Flames (or the like) that follow the hero for a while, let go one after the other from round the foe. */
const wisps = (g: World, c: Script, n: number, look: string, dmg: number, v = 110) => { const o = g.rnd(0, TAU); return rep(c, 0.3, n, 0.3, i => { const q = o + i * 1.7; g.shot(look, g.me.x + cos(q) * 34, g.me.y + sin(q) * 30, q, v, 8, dmg, { turn: 0.8, live: 4 }); }); };
/** A breath swept from one side to the other. */
const sweep = (g: World, c: Script, n: number, look: string, r: number, dmg: number, step = 0.26) => { const a = g.aim(), d = g.side; g.pose('shoot', n * step + 0.6, a); for (let i = 0; i < n; i++) c.at(i * step, () => { const q = a + d * (i - 1) * 0.7; g.me.face = q; g.cone(look, q, 0.38, r, 0.6, dmg, { live: 0.24 }); }); return n * step + 1; };
/** Gone, then there beside the hero with a blow; `n` times. */
const ambush = (g: World, c: Script, n: number, look: string, r: number, dmg: number, gap = 0.7, off = 46) => { g.pose('charge', 0.35); for (let i = 0; i < n; i++) c.at(0.35 + i * gap, () => { const [x, y] = g.near(off); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.6, a); g.cone(look, a, 0.8, r, 0.5, dmg); }); return 0.35 + n * gap + 0.5; };
/** Beams that follow the hero and then hold, one after the other. */
const seekers = (g: World, c: Script, n: number, look: string, dmg: number, w = 16, gap = 0.6) => { g.pose('shoot', n * gap + 0.5, g.aim()); rep(c, 0, n, gap, () => g.line(look, g.me.x, g.me.y, g.aim(), w, 0.85, dmg, { len: 470, reach: 470, track: 0.4, live: 0.25 })); return n * gap + 1; };
/** Everything is drawn in, and the middle bursts. */
const maw = (g: World, c: Script, x: number, y: number, look: string, r: number, dmg: number, t = 2, pull = 76, pullR = 215) => { g.circ(`vortex.${look}`, x, y, 34, 0.5, 0, { live: t - 0.4, pull, pullR }); g.circ(`blast.${look}`, x, y, r, t, dmg); void c; return t + 0.7; };

export const NEW: [string, FoeDef][] = [
  // ================= 모래에 묻힌 유적 =================
  foe('sandile', 84, 52, 'chase', 'ground', 2, [
    ['bite', 'bite', 3, 0, 60, 1.4, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw.dark', a, 0.7, 54, 0.5, 11); return 0.95; }],
    ['sand', 'sandattack', 2, 50, 220, 1.9, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.45, () => g.fan('rock', 3, 0.5, g.aim(), 160, 5, 8)); return 0.9; }]]),
  foe('trapinch', 110, 0, 'still', 'ground', 2, [
    ['tomb', 'sandtomb', 3, 0, 300, 2.1, (g) => { const [x, y] = g.lead(0.3); g.pose('charge', 0.7); g.pool('zone.ground', x, y, 34, 3, 5, { tell: 0.8, slow: 0.8 }); return 1; }],
    ['jaw', 'crunch', 3, 0, 70, 1.5, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw', a, 0.8, 60, 0.55, 13); return 1; }]], { body: 11 }),
  foe('cacnea', 78, 34, 'keep', 'grass', 2, [
    ['pins', 'pinmissile', 3, 0, 260, 1.7, (g, c) => { g.pose('shoot', 1, g.aim()); rep(c, 0.45, 3, 0.18, () => g.shot('needle', g.me.x, g.me.y, g.aim(0.12), 200, 4, 7)); return 1.1; }],
    ['arm', 'needlearm', 2, 0, 70, 1.5, (g, _c, f) => { swing(g, f, 'slash', 16, 70, 0.55, 11, g.side, 5, 0.48, 1.2); return 1.2; }]]),
  foe('baltoy', 80, 50, 'circle', 'psy', 2, [
    ['spin', 'rapidspin', 3, 30, 200, 1.5, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.55, v: 290, past: 70, anim: 'rotate' })],
    ['beam', 'psybeam', 2, 60, 280, 1.9, (g, _c, f) => { const a = g.aim(); g.pose('charge', 1, a); g.line('beam', f.x, f.y, a, 12, 0.85, 11, { live: 0.25, len: 300 }); return 1.3; }]], { float: true }),
  foe('sandshrew', 96, 48, 'chase', 'ground', 2, [
    ['roll', 'rollout', 3, 30, 210, 1.5, (g, c) => g.rush(c, 0, { dmg: 11, tell: 0.55, v: 270, past: 90, anim: 'rotate' })],
    ['claw', 'scratch', 3, 0, 58, 1.3, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw', a, 0.7, 52, 0.5, 10); return 0.95; }]]),
  foe('hippopotas', 132, 30, 'chase', 'ground', 3, [
    ['yawn', 'yawn', 2, 0, 150, 2.2, (g) => { const [x, y] = g.lead(0.2); g.pose('charge', 0.8); g.circ('zone.normal', x, y, 34, 0.8, 0, { live: 2.8, tick: 0.3, slow: 0.6, floor: true }); return 1; }],
    ['stomp', 'bulldoze', 3, 0, 64, 1.6, (g, _c, f) => { g.pose('hop', 0.8); g.circ('slam', f.x, f.y, 50, 0.8, 13); return 1.15; }]], { body: 12 }),
  foe('krokorok', 100, 54, 'keep', 'dark', 3, [
    calls('swagger', 'sandile'),
    ['mud', 'mudshot', 2, 0, 240, 1.9, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.45, () => g.fan('rock.ground', 2, 0.3, g.aim(0.1), 190, 5, 9)); return 0.9; }]], { role: 'call', keep: 200 }),
  foe('phanpy', 128, 52, 'chase', 'ground', 3, [
    ['charge', 'rollout', 3, 90, 460, 2.7, (g, c) => g.charge(c, { dmg: 12, v: 450, anim: 'rotate' })],
    ['tusk', 'hornattack', 2, 0, 62, 1.4, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('slam', a, 0.6, 56, 0.5, 11); return 0.95; }]], { role: 'charge', body: 12 }),
  foe('maractus', 100, 38, 'keep', 'grass', 3, [
    ['snipe', 'solarbeam', 3, 130, 560, 3, (g) => g.snipe({ dmg: 11, look: 'beam.grass' })],
    ['petal', 'petaldance', 2, 0, 130, 1.8, (g, c) => { g.pose('charge', 0.7); c.at(0.5, () => g.around('leaf', 6, 90, 5, 7, { live: 1.6 })); return 0.95; }]], { role: 'snipe', keep: 240 }),

  boss('flygon', '사막의 정령이라 불리는 날개', 2000, 84, 'circle', 'dragon', ['플라이곤의 날갯짓이 노랫소리처럼 울린다!', '플라이곤이 모래 폭풍 한가운데로 몸을 숨겼다!'], [
    ['dust', 'sandstorm', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); return spiral(g, c, 0.4, f.phase ? 12 : 9, 0.15, 'rock.ground', 4, 135, 6, 11, 0.26) + 0.8; }],
    ['claw', 'dragonclaw', 3, 0, 130, 0.9, (g, c, f) => { const n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(i * 0.55, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw', a, 0.85, 86, 0.5, 15); }); return n * 0.55 + 0.6; }],
    ['dive', 'fly', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 3 : 2, 1.05, 'slam.ground', 54, 0.8, 16, () => g.around('rock.ground', 10, 150, 6, 10))],
    ['breath', 'dragonbreath', 3, 0, 260, 1, (g, c, f) => sweep(g, c, f.phase ? 8 : 5, 'breath', 180, 14, 0.28)],
    ['boom', 'boomburst', 2, 0, 500, 1.3, (g, _c, f) => { g.pose('roar', 3, g.aim()); g.say('플라이곤의 날갯짓이 굉음이 되어 퍼진다! 고리의 틈으로 빠져나가자!'); for (let i = 0; i < 3; i++) g.ring('wave.wind', f.x, f.y, 0.8 + i * 1.1, 14, { rv: 150, live: 1.9, gaps: [{ p: g.rnd(-PI, PI), w: 0.6 }] }); return 4.5; }, { ph: 1, big: true }],
  ], { body: 19, float: true, sting: 0.85 }),
  boss('krookodile', '모래 속에서 노려보는 큰 턱', 2200, 60, 'chase', 'dark', ['악비아르가 모래 위로 눈만 내놓고 이쪽을 노려본다!', '악비아르가 화를 참지 못하고 날뛰기 시작했다!'], [
    ['jaws', 'crunch', 4, 0, 120, 0.8, (g, c, f) => { const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(i * 0.46, () => { const a = g.aim(0.1); g.pose('attack', 0.44, a); g.cone('claw', a, 0.6 + i * 0.1, 80 + i * 8, 0.44, 13); g.go(g.me.x + cos(a) * 18, g.me.y + sin(a) * 18, 80); }); return n * 0.46 + 0.4; }],
    ['dig', 'dig', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 3 : 2, 1, 'slam.ground', 52, 0.8, 16, (x, y) => g.ring('wave.ground', x, y, 0.5, 12, { rv: 125, live: 1.2 }))],
    ['edge', 'stoneedge', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.2); rows(g, [-0.5, 0, 0.5], 7, 'spike.rock', 20, 14); if (f.phase) c.at(1.15, () => { g.pose('charge', 1); rows(g, [-0.25, 0.25], 7, 'spike.rock', 20, 14); }); return f.phase ? 3.1 : 2; }],
    ['rage', 'outrage', 3, 60, 500, 0.9, (g, c, f) => rushes(g, c, f.phase ? 4 : 3, { dmg: 14, tell: 0.45, v: 480, past: 90 }, 0.7)],
    ['quake', 'earthquake', 2, 0, 500, 1.3, (g, c, f) => { g.pose('hop', 0.9); g.say('악비아르가 온 유적을 뒤흔든다!'); g.circ('slam.ground', f.x, f.y, 80, 0.9, 18); return rain(g, c, 1, 10, 0.17, 'fall.rock', 28, 0.9, 13) + 1; }, { ph: 1, big: true }],
  ], { body: 20, sting: 0.78 }),
  boss('claydol', '옛사람이 빚은 흙 인형', 2300, 34, 'keep', 'psy', ['점토도리의 여러 눈이 한꺼번에 떠졌다!', '점토도리가 팽이처럼 돌며 빛을 뿜는다!'], [
    ['beams', 'psybeam', 3, 0, 500, 1.1, (g, _c, f) => { const a = g.aim() + PI / 4, d = g.side; g.pose('rotate', 2.6, a); for (let i = 0; i < 4; i++) g.line('beam.psy', f.x, f.y, a + i * (PI / 2), 16, 1, 14, { len: 460, spin: d * (f.phase ? 0.95 : 0.75), live: 1.7, tick: 0.7 }); return 3; }],
    ['power', 'earthpower', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.4); rep(c, 0.2, f.phase ? 6 : 4, 0.36, () => { const [x, y] = g.lead(0.3); g.circ('pillar.ground', x, y, 26, 0.8, 14, { live: 0.7 }); }); return 2.2; }],
    ['gyro', 'rapidspin', 3, 0, 500, 1, (g, c, f) => { const a = g.aim(), d = g.side, T = f.phase ? 3 : 2.3; g.pose('rotate', T + 0.9, a); for (const q of [0, PI]) g.line('slash.ground', f.x, f.y, a + q + PI / 2, 22, 0.9, 14, { len: 140, spin: d * (f.phase ? 1.3 : 1.2), live: T, tick: 0.7, on: true }); rep(c, 0.9, Math.round(T / 0.3), 0.3, () => { const h = g.lead(0); g.go(h[0], h[1], 20); }); return T + 1.2; }],
    ['relic', 'ancientpower', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); return spiral(g, c, 0.4, f.phase ? 12 : 9, 0.16, 'rock.rock', 3, 125, 6, 11, 0.3) + 0.8; }],
    ['boom', 'explosion', 2, 0, 500, 1.4, (g, c, f) => { g.pose('charge', 1.9); g.say('점토도리의 몸에 금이 가며 빛이 샌다! 멀리 떨어지자!'); g.circ('blast.psy', f.x, f.y, 130, 1.9, 22); c.at(1.95, () => g.around('orb', 12, 140, 6, 11)); return 2.8; }, { ph: 1, big: true }],
  ], { body: 19, float: true, sting: 1.17 }),
  boss('cacturne', '달밤에만 걸어 다니는 허수아비', 2000, 56, 'circle', 'grass', ['밤선인이 꼼짝도 않고 서서 이쪽을 지켜본다!', '밤선인이 모래바람 속으로 걸어 들어갔다!'], [
    ['needles', 'pinmissile', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const n = f.phase ? 5 : 3; rep(c, 0.4, n, 0.32, () => g.fan('needle', 5, 0.7, g.aim(), 190, 4, 10)); return 0.4 + n * 0.32 + 0.6; }],
    ['arm', 'needlearm', 3, 0, 150, 0.9, (g, c, f) => { const d = g.side; swing(g, f, 'slash', 30, 124, 0.75, 15, d, 4.4, 0.65); if (f.phase) c.at(1.45, () => swing(g, g.me, 'slash', 30, 124, 0.7, 15, -d, 4.4, 0.65)); return f.phase ? 3 : 1.7; }],
    ['sucker', 'suckerpunch', 3, 0, 500, 0.9, (g, c, f) => ambush(g, c, f.phase ? 4 : 3, 'claw.dark', 72, 14)],
    ['spikes', 'spikes', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); return rain(g, c, 0.3, f.phase ? 11 : 8, 0.17, 'spike.grass', 26, 0.85, 13) + 0.9; }],
    ['storm', 'sandstorm', 2, 0, 500, 1.3, (g, _c) => { g.pose('charge', 2.8); g.say('모래바람이 줄지어 방을 쓸고 지나간다! 사이로 비켜서자!'); lanes(g, 'lane.ground', g.rng.next() < 0.5 ? 0 : PI / 2, 5, 92, 36, i => 0.9 + i * 0.32, 15); return 3.4; }, { ph: 1, big: true }],
  ], { body: 18, sting: 0.95 }),
  boss('hippowdon', '등에서 모래 폭풍을 뿜는 하마', 2500, 26, 'chase', 'ground', ['하마돈이 입을 쩍 벌리고 하품을 했다!', '하마돈의 등에서 모래가 폭포처럼 쏟아진다!'], [
    ['tomb', 'sandtomb', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.4); rep(c, 0.2, f.phase ? 5 : 3, 0.4, () => { const [x, y] = g.lead(0.3); g.pool('pool.ground', x, y, 38, 5, 6, { tell: 0.8, slow: 0.8 }); }); return 2; }],
    ['jaw', 'crunch', 3, 0, 140, 1, (g, c, f) => { const a = g.aim(); g.pose('attack', 1, a); g.cone('claw', a, 0.95, 120, 0.8, 17); if (f.phase) c.at(1.2, () => { const b = g.aim(); g.pose('attack', 0.9, b); g.cone('claw', b, 0.95, 120, 0.75, 17); }); return f.phase ? 2.6 : 1.7; }],
    ['yawn', 'yawn', 3, 0, 240, 1, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.4, a); g.cone('breath', a, 0.62, 190, 0.85, 14, { live: 0.35 }); if (f.phase) c.at(1.25, () => g.cone('breath', g.aim(), 0.5, 190, 0.85, 14, { live: 0.35 })); return f.phase ? 2.7 : 1.7; }],
    ['slam', 'bodyslam', 3, 0, 500, 1, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) t = leap(g, c, t, 'slam.ground', 60, 0.9, 17, (x, y) => g.ring('wave.ground', x, y, 0.45, 12, { rv: 140, live: 1.4 })) + 0.7; return t + 0.4; }],
    ['storm', 'sandstorm', 2, 0, 500, 1.3, (g, c, f) => { g.pose('charge', 2.2); g.say('하마돈이 모래를 빨아들인다! 끌려가지 않게 버티자!'); const t = maw(g, c, f.x, f.y, 'ground', 88, 18); c.at(2.05, () => g.around('rock.ground', 12, 150, 6, 11)); return t + 0.3; }, { ph: 1, big: true }],
  ], { body: 22, sting: 0.85 }),
  boss('sandslash', '가시를 세우고 굴러오는 공', 1900, 70, 'chase', 'ground', ['고지가 등의 가시를 곤두세웠다!', '고지가 몸을 말고 미친 듯이 구르기 시작했다!'], [
    ['roll', 'rollout', 4, 60, 500, 0.8, (g, c, f) => rushes(g, c, f.phase ? 5 : 3, { dmg: 13, tell: 0.42, v: 520, past: 80, anim: 'rotate' }, 0.65)],
    ['slash', 'crushclaw', 3, 0, 120, 0.9, (g, c, f) => { const d = g.side, n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(i * 0.5, () => { const a = g.aim() + (i % 2 ? d : -d) * 0.4; g.pose('attack', 0.5, a); g.cone('claw', a, 0.75, 86, 0.48, 14); }); return n * 0.5 + 0.6; }],
    ['quills', 'furycutter', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); const o = g.rnd(0, TAU); rep(c, 0.6, f.phase ? 3 : 2, 0.5, i => g.around('needle', 14, 150, 5, 10, {}, o + i * 0.22, 2)); return 2.3; }],
    ['dig', 'dig', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 3 : 2, 1, 'slam.ground', 50, 0.8, 15, () => g.around('rock.ground', 8, 140, 6, 10))],
    ['drill', 'drillrun', 2, 100, 500, 1.2, (g, c) => g.charge(c, { dmg: 19, v: 520, w: 44, len: 420, tell: 0.9, daze: 1.5, done: () => { g.circ('blast.ground', g.me.x, g.me.y, 84, 0.5, 16); } }), { ph: 1, big: true }],
  ], { body: 18, sting: 0.78 }),
  boss('donphan', '바퀴처럼 구르는 갑옷 코끼리', 2400, 50, 'chase', 'ground', ['코리갑이 코를 말아 올리고 땅을 굴렀다!', '코리갑이 바퀴가 되어 방 안을 휘젓는다!'], [
    ['wheel', 'rollout', 3, 80, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 3 : 2); i++) { c.at(t + (i ? 0.5 : 0.7), () => g.line('lane.ground', g.me.x, g.me.y, g.me.face, 24, 0.5, 6, { len: 260, live: 2.4, tick: 0.6, floor: true, kb: 0 })); t = g.rush(c, t, { dmg: 14, tell: i ? 0.5 : 0.7, v: 440, past: 130, anim: 'rotate' }) - 0.1; } return t + 0.4; }],
    ['tusks', 'knockoff', 3, 0, 200, 1, (g, c, f) => { const a = g.aim(); g.pose('attack', 1, a); g.cone('slam', a, 0.9, 126, 0.85, 17); c.at(0.6, () => g.cone('slam', a + PI, 0.9, 126, 0.8, 17)); if (f.phase) c.at(1.5, () => g.circ('slam', g.me.x, g.me.y, 92, 0.7, 16)); return f.phase ? 2.7 : 1.9; }],
    ['quake', 'earthquake', 3, 0, 500, 1, (g, c, f) => { g.pose('hop', 0.85); g.circ('slam', f.x, f.y, 70, 0.85, 17); for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(0.95 + i * 1.1, () => g.ring('wave.ground', g.me.x, g.me.y, 0.4, 13, { rv: 145, live: 1.8, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }] })); return f.phase ? 4.4 : 3.3; }],
    ['shard', 'iceshard', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const n = f.phase ? 4 : 3; rep(c, 0.4, n, 0.4, () => g.fan('shard.ice', 5, 0.8, g.aim(), 200, 5, 11)); return 0.4 + n * 0.4 + 0.6; }],
    ['stampede', 'gigaimpact', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 2.6); g.say('코리갑이 흙먼지를 끌며 방을 가로지른다!'); const a = g.rng.next() < 0.5 ? 0 : PI / 2; for (let i = 0; i < 7; i++) c.at(i * 0.3, () => { const k = i - 3; g.line('lane.ground', 480 - sin(a) * k * 84 - cos(a) * 440, 380 + cos(a) * k * 84 - sin(a) * 440, a, 34, 0.85, 16, { len: 880, spin: 1e-6 }); }); return 3.3; }, { ph: 1, big: true }],
  ], { body: 21, sting: 1.0 }),
  boss('cofagrigus', '도굴꾼을 삼키는 황금 관', 2400, 28, 'keep', 'ghost', ['데스니칸의 네 손이 관 밖으로 뻗어 나왔다!', '데스니칸의 관 뚜껑이 천천히 열린다!'], [
    ['hands', 'shadowclaw', 3, 60, 500, 0.9, (g, c, f) => { const a = g.aim(); g.pose('attack', 1.2, a); g.line('slash.ghost', f.x, f.y, a, 28, 0.8, 15, { len: 300 }); c.at(0.95, () => { const b = g.aim(); g.pose('attack', 0.8, b); g.line('slash.ghost', g.me.x, g.me.y, b, 28, 0.65, 15, { len: 300 }); }); if (f.phase) c.at(1.75, () => { const b = g.aim(); g.pose('attack', 0.8, b); for (const d of [-0.4, 0.4]) g.line('slash.ghost', g.me.x, g.me.y, b + d, 24, 0.65, 14, { len: 300 }); }); return f.phase ? 2.9 : 2.1; }],
    ['wisp', 'willowisp', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1.8, g.aim()); return wisps(g, c, f.phase ? 6 : 4, 'flame.bluefire', 13) + 0.9; }],
    ['hex', 'hex', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 2); const n = f.phase ? 9 : 6; rep(c, 0, n, 0.24, () => { const h = g.tg; g.circ('blast.ghost', h.x, h.y, 26, 0.9, 13); }); return n * 0.24 + 1.2; }],
    ['gold', 'powergem', 3, 0, 500, 1, (g, c, f) => seekers(g, c, f.phase ? 4 : 3, 'beam.gold', 15)],
    ['tomb', 'meanlook', 2, 0, 500, 1.3, (g, c, f) => { g.pose('charge', 2.6); g.say('관 뚜껑이 열렸다! 끌려 들어가지 않게 버티자!'); const t = maw(g, c, f.x, f.y, 'ghost', 92, 19, 2.4, 80, 230); c.at(2.45, () => g.around('dorb.ghost', 12, 150, 6, 11)); return t + 0.2; }, { ph: 1, big: true }],
  ], { body: 20, sting: 0.75 }),

  // ================= 달 없는 묘지 =================
  foe('shuppet', 52, 60, 'flit', 'ghost', 1, [
    ['sneak', 'shadowsneak', 3, 0, 200, 1.4, (g, c) => g.rush(c, 0, { dmg: 9, tell: 0.5, v: 300, past: 50 })]], { float: true, body: 9 }),
  foe('phantump', 76, 36, 'keep', 'grass', 2, [
    ['leaf', 'megadrain', 3, 0, 250, 1.8, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.45, () => g.fan('leaf', 3, 0.5, g.aim(), 160, 5, 8)); return 0.9; }],
    ['curse', 'forestscurse', 2, 40, 220, 2.1, (g) => { const [x, y] = g.lead(0.3); g.pose('charge', 0.7); g.circ('spike.grass', x, y, 30, 0.85, 11); return 1.1; }]], { float: true }),
  foe('pumpkaboo', 90, 38, 'chase', 'ghost', 2, [
    ['wisp', 'willowisp', 3, 50, 260, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.shot('flame.bluefire', g.me.x, g.me.y, g.aim(), 110, 7, 10, { turn: 0.9, live: 3 })); return 0.9; }],
    ['pop', 'trickortreat', 2, 0, 56, 1.8, (g, _c, f) => { g.pose('charge', 0.9); g.circ('blast', f.x, f.y, 46, 0.9, 12); return 1.2; }]], { float: true }),
  foe('murkrow', 64, 68, 'flit', 'dark', 2, [
    ['peck', 'pursuit', 3, 0, 190, 1.4, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.5, v: 320, past: 50 })],
    ['wing', 'wingattack', 2, 40, 220, 1.7, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.arc('cut.wind', a, 0.5, 0.6, 10, { rv: 170, live: 0.75 }); return 1; }]], { float: true }),
  foe('sinistea', 70, 34, 'keep', 'ghost', 2, [
    ['ball', 'shadowball', 3, 0, 260, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.shot('dorb', g.me.x, g.me.y, g.aim(0.2), 135, 8, 11)); return 1; }],
    ['spill', 'nightshade', 2, 40, 200, 2.2, (g) => { const [x, y] = g.lead(0.2); g.pose('charge', 0.6); g.pool('zone.ghost', x, y, 32, 3, 5, { tell: 0.8 }); return 0.9; }]], { float: true }),
  foe('dreepy', 48, 72, 'flit', 'dragon', 1, [
    ['dart', 'quickattack', 3, 0, 200, 1.3, (g, c) => g.rush(c, 0, { dmg: 9, tell: 0.5, v: 330, past: 60 })]], { float: true, body: 9 }),
  foe('drakloak', 102, 56, 'keep', 'dragon', 3, [
    calls('dragondance', 'dreepy'),
    ['breath', 'dragonbreath', 2, 0, 130, 1.8, (g) => { const a = g.aim(); g.pose('shoot', 0.8, a); g.cone('breath', a, 0.45, 120, 0.6, 11, { live: 0.3 }); return 1.1; }]], { float: true, role: 'call', keep: 200 }),
  foe('greavard', 126, 54, 'chase', 'ghost', 3, [
    ['charge', 'headbutt', 3, 90, 460, 2.7, (g, c) => g.charge(c, { dmg: 12, v: 450 })],
    ['bite', 'bite', 2, 0, 62, 1.4, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw.dark', a, 0.7, 56, 0.5, 11); return 0.95; }]], { role: 'charge', body: 11 }),
  foe('rotom', 98, 50, 'keep', 'volt', 3, [
    ['snipe', 'chargebeam', 3, 130, 560, 3, (g) => g.snipe({ dmg: 11, look: 'beam.volt' })],
    ['spark', 'discharge', 2, 0, 110, 2, (g, _c, f) => { g.pose('charge', 0.8); g.circ('blast.volt', f.x, f.y, 54, 0.85, 12); return 1.2; }]], { float: true, role: 'snipe', keep: 240 }),

  boss('banette', '버려진 원한을 꿰맨 인형', 2000, 70, 'flit', 'ghost', ['다크펫이 입의 지퍼를 천천히 열었다!', '다크펫의 원한이 온 묘지를 뒤덮는다!'], [
    ['pins', 'curse', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); return rain(g, c, 0.3, f.phase ? 10 : 7, 0.18, 'blast.ghost', 27, 0.8, 13, 2) + 0.9; }],
    ['claw', 'shadowclaw', 3, 0, 500, 0.9, (g, c, f) => ambush(g, c, f.phase ? 4 : 3, 'claw', 76, 14)],
    ['sneak', 'shadowsneak', 3, 60, 500, 0.9, (g, c, f) => rushes(g, c, f.phase ? 4 : 3, { dmg: 13, tell: 0.45, v: 500, past: 80 }, 0.7)],
    ['ball', 'shadowball', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); rep(c, 0.5, f.phase ? 3 : 2, 0.6, () => g.shot('dorb.ghost', g.me.x, g.me.y, g.aim(), 120, 12, 15, { turn: 1, live: 4 })); return 2.2; }],
    ['grudge', 'grudge', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 3); g.say('다크펫의 원한이 쏟아져 나온다! 틈을 찾아 빠져나가자!'); const o = g.rnd(0, TAU), d = g.side; rep(c, 0.6, 5, 0.5, i => g.around('dorb.ghost', 18, 118, 5, 11, {}, o + d * i * 0.14, 4)); return 3.8; }, { ph: 1, big: true }],
  ], { body: 17, float: true, sting: 1.1 }),
  boss('trevenant', '숲을 저주하는 늙은 나무', 2400, 34, 'chase', 'grass', ['대로트의 뿌리가 묘지 밑으로 뻗어 나간다!', '대로트의 외눈이 붉게 타오른다!'], [
    ['roots', 'ingrain', 3, 0, 500, 1.1, (g, c, f) => { g.pose('charge', 1.2); rows(g, [-0.5, 0, 0.5], 7, 'spike.grass', 20, 13); if (f.phase) c.at(1.15, () => { g.pose('charge', 1); rows(g, [-0.25, 0.25], 7, 'spike.grass', 20, 13); }); return f.phase ? 3.1 : 2; }],
    ['hammer', 'woodhammer', 3, 0, 200, 1, (g, c, f) => { const a = g.aim(); g.pose('attack', 1, a); g.cone('slam', a, 0.95, 136, 0.85, 18); c.at(0.6, () => g.cone('slam', a + PI, 0.95, 136, 0.8, 18)); if (f.phase) c.at(1.5, () => g.circ('slam', g.me.x, g.me.y, 94, 0.7, 17)); return f.phase ? 2.7 : 1.9; }],
    ['leech', 'hornleech', 3, 80, 500, 1, (g, c, f) => rushes(g, c, f.phase ? 2 : 1, { dmg: 17, tell: 0.75, v: 340, w: 54, past: 150 }, 0.9)],
    ['wisp', 'willowisp', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1.8, g.aim()); return wisps(g, c, f.phase ? 6 : 4, 'flame.bluefire', 13) + 0.9; }],
    ['forest', 'forestscurse', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 2.4); g.say('뿌리가 둘레에서부터 조여 온다!'); const [x, y] = g.lead(0.1), ring = (r: number, n: number, t: number) => { for (let i = 0; i < n; i++) { const q = (i / n) * TAU; g.circ('spike.grass', x + cos(q) * r, y + sin(q) * r * 0.85, 22, t, 14); } }; ring(112, 12, 0.9); c.at(0.8, () => ring(62, 8, 0.8)); c.at(1.6, () => g.circ('bloom.grass', x, y, 44, 0.7, 15)); return 2.8; }, { ph: 1, big: true }],
  ], { body: 22, sting: 0.75 }),
  boss('gourgeist', '머리카락 팔로 붙잡는 호박', 2200, 40, 'chase', 'ghost', ['펌킨인이 으스스한 노래를 흥얼거린다!', '펌킨인의 몸속 불빛이 붉게 바뀌었다!'], [
    ['seeds', 'seedbomb', 3, 60, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); const n = f.phase ? 6 : 4; rep(c, 0.3, n, 0.3, i => { const [x, y] = g.lead(i % 2 ? 0.5 : 0.15); g.circ('blast.grass', x, y, 30, 0.85, 14); }); return 0.3 + n * 0.3 + 1; }],
    ['hair', 'powerwhip', 3, 0, 260, 1, (g, c, f) => { for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(i * 0.5, () => { const a = g.aim(0.1); g.pose('attack', 0.5, a); g.line('slash', g.me.x, g.me.y, a, 30, 0.6, 14, { len: 240 }); }); return 2.1; }],
    ['fire', 'flamethrower', 3, 0, 240, 1, (g, c, f) => sweep(g, c, f.phase ? 9 : 6, 'breath.fire', 170, 14)],
    ['trick', 'trickortreat', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); const n = f.phase ? 12 : 8, o = g.rnd(0, TAU), d = g.side; for (let i = 0; i < n; i++) { const q = o + d * (i / n) * TAU; g.circ('blast.ghost', f.x + cos(q) * 96, f.y + sin(q) * 84, 34, 0.9 + i * 0.13, 14); } if (f.phase) c.at(1.2, () => { const [x, y] = g.lead(0.2); g.circ('blast.ghost', x, y, 40, 0.8, 15); }); return 0.9 + n * 0.13 + 0.7; }],
    ['lantern', 'explosion', 2, 0, 500, 1.4, (g, c, f) => { g.pose('charge', 1.9); g.say('펌킨인의 몸속 불빛이 점점 밝아진다! 멀리 떨어지자!'); g.circ('blast.fire', f.x, f.y, 134, 1.9, 23); c.at(1.95, () => g.around('flame.bluefire', 12, 150, 6, 11)); return 2.8; }, { ph: 1, big: true }],
  ], { body: 20, float: true, sting: 0.75 }),
  boss('honchkrow', '밤의 무리를 거느린 두목', 2100, 76, 'circle', 'dark', ['돈크로우가 낮게 울자 사방에서 날갯소리가 들린다!', '돈크로우의 부하들이 하늘을 까맣게 덮었다!'], [
    ['flock', 'pursuit', 3, 0, 500, 1.1, (g, c, f) => { g.pose('roar', 2.2, g.aim()); const [x, y] = g.lead(0), o = g.rnd(0, TAU), n = f.phase ? 7 : 5; for (let i = 0; i < n; i++) c.at(i * 0.3, () => { const q = o + (i / n) * TAU * 2.5, px = x + cos(q) * 190, py = y + sin(q) * 160, h = g.lead(0.15); g.fx('blink', px, py); g.line('lane.dark', px, py, atan2(h[1] - py, h[0] - px), 22, 0.75, 14, { len: 420, spin: 1e-6 }); }); return n * 0.3 + 1.2; }],
    ['wing', 'nightslash', 3, 0, 130, 0.9, (g, c, f) => { const n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(i * 0.55, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw', a, 0.85, 84, 0.5, 15); }); return n * 0.55 + 0.6; }],
    ['dive', 'bravebird', 3, 0, 500, 1.1, (g, c, f) => dive(g, c, f, f.phase ? 4 : 3, 0.8, 'slam.dark', 50, 0.7, 16, () => g.around('feather', 10, 150, 6, 10))],
    ['gust', 'airslash', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.3, g.aim()); rep(c, 0, f.phase ? 4 : 3, 0.45, i => { const a = g.aim(); for (const d of i % 2 ? [-0.3, 0.3] : [0]) g.arc('cut.wind', a + d, 0.36, 0.55, 13, { rv: 200, live: 1.3 }); }); return 2.1; }],
    ['boss', 'darkpulse', 2, 0, 500, 1.3, (g, _c, f) => { g.pose('roar', 3.2, g.aim()); g.say('돈크로우의 호령이 어둠의 고리가 되어 퍼진다!'); for (let i = 0; i < 3; i++) g.ring('wave.dark', f.x, f.y, 0.7 + i * 1.15, 13, { rv: 140, live: 2.4, gaps: [{ p: g.rnd(-PI, PI), w: 0.58 }] }); return 4.6; }, { ph: 1, big: true }],
  ], { body: 19, float: true, sting: 1.25 }),
  boss('dragapult', '꼬마들을 쏘아 보내는 유령 전투기', 2100, 100, 'flit', 'dragon', ['드래펄트의 뿔 속에서 드라꼰들이 발사를 기다린다!', '드래펄트가 눈에 보이지 않는 속도로 날기 시작했다!'], [
    ['darts', 'dragondarts', 4, 0, 500, 0.8, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); rep(c, 0.3, f.phase ? 6 : 4, 0.34, i => { const q = g.aim() + (i % 2 ? 1.2 : -1.2); g.shot('dorb.dragon', g.me.x + cos(q) * 26, g.me.y + sin(q) * 26, g.aim(), 160, 8, 13, { turn: 0.9, live: 3.2 }); }); return 2.3; }],
    ['uturn', 'uturn', 3, 60, 500, 0.9, (g, c, f) => rushes(g, c, f.phase ? 5 : 3, { dmg: 12, tell: 0.4, v: 580, past: 70 }, 0.62)],
    ['phantom', 'phantomforce', 3, 0, 500, 0.9, (g, c, f) => { const n = f.phase ? 4 : 3; g.pose('charge', 0.35); for (let i = 0; i < n; i++) c.at(0.35 + i * 0.62, () => { const [x, y] = g.near(130); g.blink(x, y); const a = g.aim(); g.pose('shoot', 0.5, a); c.at(0.35 + i * 0.62 + 0.3, () => g.fan('dorb.ghost', 3, 0.5, g.aim(), 170, 6, 12)); }); return 0.35 + n * 0.62 + 0.6; }],
    ['breath', 'dragonbreath', 3, 0, 500, 1, (g, c, f) => seekers(g, c, f.phase ? 4 : 3, 'beam.dragon', 15)],
    ['meteor', 'dracometeor', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 1.6); g.say('하늘에서 별똥별이 쏟아진다!'); return rain(g, c, 0.3, 14, 0.15, 'fall', 30, 0.95, 15, 3, 30, 190) + 1; }, { ph: 1, big: true }],
  ], { body: 18, float: true, sting: 1.06 }),
  boss('mimikyu', '보자기 아래의 외로움', 1900, 64, 'chase', 'fairy', ['따라큐가 보자기를 흔들며 다가온다!', '따라큐의 보자기 목이 꺾였다…! 화가 났다!'], [
    ['rough', 'playrough', 4, 0, 110, 0.8, (g, c, f) => { const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(i * 0.44, () => { const a = g.aim(0.1); g.pose('attack', 0.42, a); g.cone('slam', a, 0.55 + i * 0.1, 76 + i * 10, 0.42, 12); g.go(g.me.x + cos(a) * 20, g.me.y + sin(a) * 20, 80); }); return n * 0.44 + 0.4; }],
    ['claw', 'shadowclaw', 3, 0, 260, 1, (g, c, f) => { for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(i * 0.5, () => { const a = g.aim(0.1); g.pose('attack', 0.5, a); g.line('slash.ghost', g.me.x, g.me.y, a, 28, 0.6, 14, { len: 240 }); }); return 2.1; }],
    ['sneak', 'shadowsneak', 3, 0, 500, 0.9, (g, c, f) => ambush(g, c, f.phase ? 4 : 3, 'claw.dark', 72, 14)],
    ['hearts', 'drainingkiss', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.8); return spiral(g, c, 0.4, f.phase ? 12 : 9, 0.15, 'heart.fairy', 4, 130, 6, 11, 0.3) + 0.8; }],
    ['busted', 'woodhammer', 2, 0, 500, 1.3, (g, c) => { g.say('따라큐가 그림자 꼬리를 마구 내리친다!'); let t = 0; for (let i = 0; i < 3; i++) t = leap(g, c, t, 'slam.ghost', 56, 0.8, 17, (x, y) => g.ring('wave.ghost', x, y, 0.45, 12, { rv: 140, live: 1.3 })) + 0.7; return t + 0.4; }, { ph: 1, big: true }],
  ], { body: 16, sting: 1.16 }),
  boss('aegislash', '왕을 가려 뽑는 검과 방패', 2400, 44, 'chase', 'steel', ['킬가르도가 방패 뒤에서 이쪽을 가늠한다!', '킬가르도가 방패를 내리고 칼날을 드러냈다!'], [
    ['sword', 'sacredsword', 3, 0, 160, 0.9, (g, c, f) => { const d = g.side; swing(g, f, 'slash.steel', 32, 130, 0.75, 16, d, 4.4, 0.65); if (f.phase) c.at(1.45, () => swing(g, g.me, 'slash.steel', 32, 130, 0.7, 16, -d, 4.4, 0.65)); return f.phase ? 3 : 1.7; }],
    ['sneak', 'shadowsneak', 3, 80, 500, 0.9, (g, c, f) => rushes(g, c, f.phase ? 3 : 2, { dmg: 15, tell: 0.55, v: 460, past: 100 }, 0.8)],
    ['shield', 'kingsshield', 3, 0, 500, 1, (g, _c, f) => { g.pose('charge', f.phase ? 3 : 2); for (let i = 0; i < (f.phase ? 2 : 1); i++) g.ring('wave.steel', f.x, f.y, 0.8 + i * 1.1, 13, { rv: 130, live: 1.8, gaps: [{ p: g.rnd(-PI, PI), w: 0.6 }] }); return f.phase ? 3.6 : 2.5; }],
    ['head', 'ironhead', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); const o = g.rnd(0, TAU); rep(c, 0.6, f.phase ? 3 : 2, 0.5, i => g.around('star.steel', 12, 140, 6, 11, {}, o + i * 0.26, 2)); return 2.3; }],
    ['blades', 'swordsdance', 2, 0, 500, 1.3, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('rotate', 3, a); g.say('킬가르도의 칼날이 방을 가른다!'); for (const q of [0, PI]) g.line('beam.steel', f.x, f.y, a + q + d * 1.2, 24, 1.3, 16, { len: 470, spin: -d * 1.05, live: 1.9, tick: 0.7 }); return 3.6; }, { ph: 1, big: true }],
  ], { body: 19, float: true, sting: 0.78 }),
  boss('houndstone', '주인을 기다리다 깨어난 묘비', 2300, 62, 'chase', 'ghost', ['묘두기가 무덤 속에서 흙을 털고 일어났다!', '묘두기의 울음소리에 온 묘비가 흔들린다!'], [
    ['dig', 'dig', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 3 : 2, 1, 'slam.ghost', 52, 0.8, 16, () => g.around('bone.normal', 8, 140, 6, 10))],
    ['bite', 'crunch', 4, 0, 500, 0.9, (g, c, f) => { let t = leap(g, c, 0, 'slam.ghost', 46, 0.6, 13); const n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(t - 0.3 + i * 0.5, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw.dark', a, 0.8, 84, 0.46, 14); }); t += n * 0.5; return t + 0.3; }],
    ['howl', 'roar', 3, 0, 500, 1, (g, _c, f) => { g.pose('roar', 1.6, g.aim()); for (let i = 0; i < (f.phase ? 3 : 2); i++) g.ring('wave.ghost', f.x, f.y, 0.7 + i * 1, 13, { rv: 150, live: 1.9, gaps: [{ p: g.rnd(-PI, PI), w: 0.6 }] }); return f.phase ? 3.6 : 2.7; }],
    ['bones', 'bonerush', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const n = f.phase ? 4 : 3; rep(c, 0.4, n, 0.4, () => g.fan('bone.normal', 3, 0.5, g.aim(), 210, 6, 12)); return 0.4 + n * 0.4 + 0.6; }],
    ['respects', 'lastrespects', 2, 0, 500, 1.3, (g, _c) => { g.pose('roar', 2.8, g.aim()); g.say('쓰러진 이들의 원한이 줄지어 솟아오른다! 사이로 비켜서자!'); lanes(g, 'lane.ghost', g.rng.next() < 0.5 ? 0 : PI / 2, 5, 92, 36, i => 0.9 + i * 0.32, 16); return 3.4; }, { ph: 1, big: true }],
  ], { body: 19, sting: 0.77 }),

  // ================= 가라앉은 신전 =================
  foe('tentacool', 80, 38, 'keep', 'poison', 2, [
    ['sting', 'poisonsting', 3, 0, 240, 2.1, (g, c) => { g.pose('shoot', 0.9, g.aim()); rep(c, 0.5, 2, 0.26, () => g.shot('needle', g.me.x, g.me.y, g.aim(0.1), 175, 4, 6)); return 1; }],
    ['acid', 'acid', 2, 50, 200, 2.2, (g) => { const [x, y] = g.lead(0.2); g.pose('shoot', 0.6, g.aim()); g.pool('pool.poison', x, y, 26, 2.6, 5, { tell: 0.85 }); return 0.9; }]], { float: true }),
  foe('staryu', 78, 56, 'circle', 'water', 2, [
    ['spin', 'rapidspin', 3, 30, 200, 1.5, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.55, v: 290, past: 70, anim: 'rotate' })],
    ['swift', 'swift', 2, 60, 260, 1.8, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.5, () => g.fan('star', 3, 0.5, g.aim(), 160, 5, 7)); return 0.95; }]], { float: true }),
  foe('krabby', 96, 46, 'chase', 'water', 2, [
    ['pinch', 'visegrip', 3, 0, 58, 1.3, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw', a, 0.7, 54, 0.5, 11); return 0.95; }],
    ['bubble', 'bubble', 2, 50, 220, 1.9, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.5, () => g.fan('bubble', 3, 0.6, g.aim(), 115, 6, 7)); return 0.95; }]]),
  foe('chinchou', 82, 40, 'keep', 'volt', 2, [
    ['spark', 'spark', 3, 0, 250, 2.2, (g, c) => { g.pose('shoot', 0.9, g.aim()); rep(c, 0.5, 2, 0.3, () => g.shot('spark', g.me.x, g.me.y, g.aim(0.1), 155, 5, 8)); return 1.1; }],
    ['flash', 'confuseray', 2, 0, 110, 2, (g, _c, f) => { g.pose('charge', 0.8); g.circ('blast.volt', f.x, f.y, 52, 0.85, 11); return 1.2; }]], { float: true }),
  foe('corsola', 130, 22, 'chase', 'rock', 3, [
    ['spike', 'spikecannon', 3, 0, 260, 1.8, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.5, () => g.fan('needle', 3, 0.5, g.aim(), 165, 4, 7)); return 0.95; }],
    ['gem', 'powergem', 2, 0, 260, 2, (g) => { const [x, y] = g.lead(0.3); g.pose('charge', 0.7); g.circ('spike.rock', x, y, 30, 0.85, 12); return 1.1; }]], { body: 11 }),
  foe('remoraid', 50, 56, 'keep', 'water', 1, [
    ['gun', 'watergun', 3, 0, 240, 2.2, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.55, () => g.shot('bubble', g.me.x, g.me.y, g.aim(0.1), 165, 5, 6)); return 0.95; }]], { float: true, body: 9 }),
  foe('mantine', 110, 50, 'keep', 'water', 3, [
    calls('wideguard', 'remoraid', 2),
    ['wing', 'wingattack', 2, 0, 140, 1.7, (g) => { const a = g.aim(); g.pose('attack', 0.6, a); g.arc('cut', a, 0.6, 0.6, 11, { rv: 170, live: 0.75 }); return 0.9; }]], { float: true, role: 'call', keep: 200, body: 12 }),
  foe('carvanha', 96, 62, 'chase', 'water', 3, [
    ['charge', 'aquajet', 3, 90, 460, 2.7, (g, c) => g.charge(c, { dmg: 12, v: 480 })],
    ['bite', 'bite', 2, 0, 62, 1.4, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw.dark', a, 0.7, 56, 0.5, 12); return 0.95; }]], { float: true, role: 'charge' }),
  foe('seadra', 100, 42, 'keep', 'water', 3, [
    ['snipe', 'hydropump', 3, 130, 560, 3, (g) => g.snipe({ dmg: 11, look: 'beam.water' })],
    ['twister', 'twister', 2, 0, 140, 1.9, (g) => { const a = g.aim(); g.pose('shoot', 0.8, a); g.cone('breath', a, 0.45, 120, 0.6, 10, { live: 0.3 }); return 1.1; }]], { float: true, role: 'snipe', keep: 240 }),

  boss('gyarados', '폭풍을 부르는 흉포한 용', 2600, 50, 'chase', 'water', ['갸라도스가 신전이 울리도록 포효했다!', '갸라도스가 분노를 주체하지 못하고 날뛴다!'], [
    ['fall', 'waterfall', 3, 80, 500, 1, (g, c, f) => rushes(g, c, f.phase ? 2 : 1, { dmg: 17, tell: 0.75, v: 340, w: 56, past: 150 }, 0.9)],
    ['fang', 'icefang', 3, 0, 150, 1, (g, c, f) => { const a = g.aim(); g.pose('attack', 1, a); g.cone('claw.ice', a, 0.95, 124, 0.8, 17); if (f.phase) c.at(1.2, () => { const b = g.aim(); g.pose('attack', 0.9, b); g.cone('claw.ice', b, 0.95, 124, 0.75, 17); }); return f.phase ? 2.6 : 1.7; }],
    ['pump', 'hydropump', 3, 0, 500, 1, (g, c, f) => seekers(g, c, f.phase ? 4 : 3, 'beam.water', 15, 18)],
    ['storm', 'thunder', 3, 0, 500, 1, (g, c, f) => { g.pose('roar', 1.6, g.aim()); return rain(g, c, 0.3, f.phase ? 11 : 8, 0.18, 'bolt', 27, 0.78, 14, 2) + 0.9; }],
    ['rampage', 'hyperbeam', 2, 0, 500, 1.4, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('charge', 2.8, a); g.say('갸라도스가 사방으로 광선을 휘두른다!'); for (const q of [0, PI]) g.line('beam.water', f.x, f.y, a + q - d * 1.2, 28, 1.3, 18, { len: 480, spin: d * 1.3, live: 1.7, tick: 0.7 }); return 3.5; }, { ph: 1, big: true }],
  ], { body: 23, float: true, sting: 0.78 }),
  boss('kingdra', '소용돌이 밑에서 잠자는 용', 2200, 60, 'keep', 'dragon', ['킹드라가 하품을 하자 물살이 소용돌이친다!', '킹드라가 잠에서 완전히 깨어났다!'], [
    ['pulse', 'dragonpulse', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); rep(c, 0.5, f.phase ? 3 : 2, 0.6, () => g.shot('dorb.dragon', g.me.x, g.me.y, g.aim(), 120, 12, 15, { turn: 1, live: 4 })); return 2.2; }],
    ['gun', 'octazooka', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const n = f.phase ? 5 : 3; rep(c, 0.4, n, 0.32, () => g.fan('bubble.water', 5, 0.7, g.aim(), 190, 5, 10)); return 0.4 + n * 0.32 + 0.6; }],
    ['twister', 'twister', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', f.phase ? 3 : 1.9); const lay = () => { const [x, y] = g.lead(0.2); g.circ('vortex.water', x, y, 30, 0.5, 0, { live: 1.3, pull: 66, pullR: 150 }); g.circ('blast.water', x, y, 60, 1.7, 16); }; lay(); if (f.phase) c.at(1.2, lay); return f.phase ? 3.6 : 2.5; }],
    ['dance', 'dragondance', 3, 60, 500, 0.9, (g, c, f) => rushes(g, c, f.phase ? 4 : 3, { dmg: 13, tell: 0.45, v: 480, past: 90 }, 0.7)],
    ['whirl', 'whirlpool', 2, 0, 500, 1.3, (g, c) => { g.pose('rotate', 3, g.aim()); g.say('킹드라가 물살을 휘감아 사방으로 내뿜는다!'); return spiral(g, c, 0.5, 16, 0.14, 'bubble.water', 5, 125, 6, 11, 0.2) + 0.9; }, { ph: 1, big: true }],
  ], { body: 18, float: true, sting: 0.81 }),
  boss('sharpedo', '바다의 무법자', 2000, 104, 'circle', 'water', ['샤크니아가 지느러미만 내놓고 둘레를 돈다!', '샤크니아가 피 냄새를 맡고 눈이 뒤집혔다!'], [
    ['jet', 'aquajet', 4, 60, 500, 0.8, (g, c, f) => rushes(g, c, f.phase ? 6 : 4, { dmg: 12, tell: 0.38, v: 600, past: 70 }, 0.62)],
    ['bite', 'crunch', 3, 0, 130, 0.9, (g, c, f) => { const d = g.side, n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(i * 0.5, () => { const a = g.aim() + (i % 2 ? d : -d) * 0.4; g.pose('attack', 0.5, a); g.cone('claw.dark', a, 0.75, 86, 0.48, 14); }); return n * 0.5 + 0.6; }],
    ['fin', 'slash', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.3, g.aim()); rep(c, 0, f.phase ? 4 : 3, 0.45, i => { const a = g.aim(); for (const d of i % 2 ? [-0.3, 0.3] : [0]) g.arc('cut', a + d, 0.36, 0.55, 13, { rv: 200, live: 1.3 }); }); return 2.1; }],
    ['spray', 'scald', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); const o = g.rnd(0, TAU); rep(c, 0.5, f.phase ? 4 : 3, 0.42, i => g.around('bubble', 14, 140, 6, 11, {}, o + i * 0.45, 3)); return 2.5; }],
    ['frenzy', 'surf', 2, 100, 500, 1.2, (g, c) => g.charge(c, { dmg: 20, v: 540, w: 46, len: 430, tell: 0.9, daze: 1.5, done: () => { g.circ('blast.water', g.me.x, g.me.y, 92, 0.5, 17); g.around('bubble', 10, 170, 6, 11); } }), { ph: 1, big: true }],
  ], { body: 18, float: true, sting: 1.02 }),
  boss('starmie', '일곱 빛깔로 빛나는 바다의 별', 2000, 80, 'flit', 'water', ['아쿠스타의 중심이 일곱 빛깔로 깜빡인다!', '아쿠스타가 눈부시게 빛나며 빠르게 돌기 시작했다!'], [
    ['spin', 'rapidspin', 3, 0, 500, 1, (g, c, f) => { const a = g.aim(), d = g.side, T = f.phase ? 3 : 2.3; g.pose('rotate', T + 0.9, a); for (const q of [0, PI]) g.line('slash.water', f.x, f.y, a + q + PI / 2, 22, 0.9, 14, { len: 136, spin: d * (f.phase ? 1.3 : 1.2), live: T, tick: 0.7, on: true }); rep(c, 0.9, Math.round(T / 0.3), 0.3, () => { const h = g.lead(0); g.go(h[0], h[1], 22); }); return T + 1.2; }],
    ['swift', 'swift', 3, 0, 500, 0.9, (g, c, f) => { g.pose('rotate', 1.8); return spiral(g, c, 0.4, f.phase ? 12 : 9, 0.15, 'star.water', 4, 130, 6, 11, 0.3) + 0.8; }],
    ['psy', 'psychic', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.6); rep(c, 0, f.phase ? 6 : 4, 0.34, i => { const [x, y] = g.lead(0.95 - (i % 2) * 0.4); g.circ('pillar.psy', x, y, 28, 1.05, 15, { live: 0.5 }); }); return 2.4; }],
    ['beam', 'icebeam', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', f.phase ? 2.2 : 1.2); const o = g.rnd(0, TAU), star = (q: number, t: number) => { for (let k = 0; k < 5; k++) g.line('beam.ice', g.me.x, g.me.y, q + (k / 5) * TAU, 14, t, 14, { len: 460 }); }; star(o, 0.9); if (f.phase) c.at(1.1, () => star(o + PI / 5, 0.85)); return f.phase ? 2.7 : 1.7; }],
    ['cosmic', 'cosmicpower', 2, 0, 500, 1.3, (g, _c, f) => { const a = g.aim() + PI / 4, d = g.side; g.pose('rotate', 2.6, a); g.say('아쿠스타가 별빛을 사방으로 뿜으며 돈다!'); for (let i = 0; i < 4; i++) g.line('beam.psy', f.x, f.y, a + i * (PI / 2), 16, 1, 15, { len: 460, spin: d * 0.95, live: 1.8, tick: 0.7 }); return 3.1; }, { ph: 1, big: true }],
  ], { body: 17, float: true, sting: 1.17 }),
  boss('lanturn', '깊은 바다의 등불', 2300, 44, 'keep', 'volt', ['랜턴의 등불이 어둠 속에서 흔들린다!', '랜턴의 등불이 눈부시게 밝아졌다!'], [
    ['bolt', 'thunderbolt', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); return rain(g, c, 0.3, f.phase ? 11 : 8, 0.18, 'bolt', 27, 0.78, 14, 2) + 0.9; }],
    ['spark', 'spark', 3, 60, 500, 0.9, (g, c, f) => rushes(g, c, f.phase ? 3 : 2, { dmg: 14, tell: 0.55, v: 430, past: 110 }, 0.8)],
    ['ray', 'confuseray', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); g.around('orb', 10, 95, 6, 12, { bend: 0.9, acc: 0.45, live: 4 }); c.at(0.7, () => g.around('orb', 10, 95, 6, 12, { bend: -0.9, acc: 0.45, live: 4 })); if (f.phase) c.at(1.4, () => g.around('orb', 12, 95, 6, 12, { bend: 0.9, acc: 0.45, live: 4 })); return f.phase ? 2.8 : 2.2; }],
    ['wave', 'surf', 3, 0, 500, 1, (g, _c, f) => { g.pose('roar', 1.6, g.aim()); for (let i = 0; i < (f.phase ? 3 : 2); i++) g.ring('wave.water', f.x, f.y, 0.7 + i * 1, 13, { rv: 150, live: 1.9, gaps: [{ p: g.rnd(-PI, PI), w: 0.6 }] }); return f.phase ? 3.6 : 2.7; }],
    ['lure', 'discharge', 2, 0, 500, 1.3, (g, c, f) => { g.pose('charge', 2.4); g.say('등불 쪽으로 끌려간다! 버티며 멀어지자!'); const t = maw(g, c, f.x, f.y, 'volt', 90, 18, 2.2); c.at(2.25, () => g.around('spark', 12, 150, 6, 11)); return t + 0.2; }, { ph: 1, big: true }],
  ], { body: 19, float: true, sting: 1.01 }),
  boss('crawdaunt', '웅덩이를 독차지한 무법 가재', 2200, 56, 'chase', 'water', ['가재장군이 집게를 딱딱 부딪치며 다가온다!', '가재장군이 영역을 빼앗기지 않으려고 날뛴다!'], [
    ['hammer', 'crabhammer', 3, 0, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) t = leap(g, c, t, 'slam.water', 56, 0.85, 17, (x, y) => g.ring('wave.water', x, y, 0.45, 12, { rv: 145, live: 1.4 })) + 0.7; return t + 0.4; }],
    ['claws', 'nightslash', 4, 0, 130, 0.9, (g, c, f) => { const a = g.aim(), d = g.side; g.pose('attack', 0.5, a); g.cone('claw.dark', a - d * 0.5, 0.7, 86, 0.48, 14); c.at(0.5, () => { const b = g.aim(); g.pose('attack', 0.5, b); g.cone('claw.dark', b + d * 0.5, 0.7, 86, 0.48, 14); }); if (f.phase) c.at(1, () => { const b = g.aim(); g.pose('attack', 0.5, b); g.cone('claw.dark', b, 0.6, 100, 0.48, 15); }); return f.phase ? 2 : 1.5; }],
    ['shell', 'razorshell', 3, 0, 160, 0.9, (g, c, f) => { const d = g.side; swing(g, f, 'slash', 30, 126, 0.75, 15, d, 4.4, 0.65); if (f.phase) c.at(1.45, () => swing(g, g.me, 'slash', 30, 126, 0.7, 15, -d, 4.4, 0.65)); return f.phase ? 3 : 1.7; }],
    ['bubbles', 'bubblebeam', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const n = f.phase ? 5 : 3; rep(c, 0.4, n, 0.32, () => g.fan('bubble', 5, 0.7, g.aim(), 180, 5, 10)); return 0.4 + n * 0.32 + 0.6; }],
    ['guillotine', 'guillotine', 2, 0, 500, 1.3, (g, c, f) => { const a = g.aim(); g.pose('charge', 1.2, a); g.say('가재장군이 두 집게를 크게 벌렸다!'); for (const d of [-1, 1]) g.line('slash.dark', f.x, f.y, a + d * 0.5, 34, 1.1, 20, { len: 330 }); c.at(1.4, () => { const b = g.aim(); g.pose('attack', 0.9, b); g.line('slash.dark', g.me.x, g.me.y, b, 40, 0.8, 20, { len: 360 }); }); return 2.9; }, { ph: 1, big: true }],
  ], { body: 20, sting: 0.9 }),
  boss('tentacruel', '여든 개 촉수의 해파리', 2500, 40, 'keep', 'poison', ['독파리의 붉은 구슬이 번쩍이기 시작했다!', '독파리가 여든 개의 촉수를 한꺼번에 펼쳤다!'], [
    ['acid', 'acidspray', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1, g.aim()); rep(c, 0.4, f.phase ? 5 : 3, 0.32, i => { const [x, y] = g.lead(i % 2 ? 0.4 : 0); g.circ('blast.poison', x, y, 30, 0.7, 12); g.pool('pool.poison', x, y, 27, 3.4, 6, { tell: 0.75 }); }); return 2; }],
    ['whip', 'wrap', 3, 0, 280, 1, (g, c, f) => { const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(i * 0.48, () => { const a = g.aim(0.1); g.pose('attack', 0.46, a); g.line('slash.poison', g.me.x, g.me.y, a, 26, 0.6, 14, { len: 260 }); }); return n * 0.48 + 0.9; }],
    ['spikes', 'toxicspikes', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); return rain(g, c, 0.3, f.phase ? 11 : 8, 0.17, 'spike', 26, 0.85, 13) + 0.9; }],
    ['barrage', 'sludgebomb', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 2.2); return spiral(g, c, 0.4, f.phase ? 14 : 11, 0.14, 'orb', 3, 128, 6, 11, 0.22) + 0.8; }],
    ['net', 'surf', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 3.6); g.say('촉수가 사방에서 조여 온다! 고리의 틈으로 빠져나가자!'); const [x, y] = g.lead(0), o = g.rnd(0, TAU); for (let i = 0; i < 3; i++) c.at(i * 1.05, () => { const q = o + (i / 3) * TAU; g.ring('wave.poison', x + cos(q) * 150, y + sin(q) * 120, 0.7, 14, { rv: 145, live: 2.2, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }] }); }); return 4.6; }, { ph: 1, big: true }],
  ], { body: 21, float: true, sting: 1 }),
  boss('octillery', '바위틈에서 노리는 대포', 2100, 30, 'keep', 'water', ['대포무노가 바위틈에 몸을 고정했다!', '대포무노의 입이 벌겋게 달아올랐다!'], [
    ['zooka', 'octazooka', 3, 0, 500, 1, (g, c, f) => seekers(g, c, f.phase ? 5 : 3, 'beam.water', 15, 16, 0.55)],
    ['ink', 'gunkshot', 3, 60, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); const n = f.phase ? 6 : 4; rep(c, 0.3, n, 0.3, i => { const [x, y] = g.lead(i % 2 ? 0.5 : 0.15); g.circ('blast.poison', x, y, 30, 0.85, 14); g.pool('pool.poison', x, y, 26, 3, 7, { tell: 0.9 }); }); return 0.3 + n * 0.3 + 1; }],
    ['rocks', 'rockblast', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const n = f.phase ? 5 : 3; rep(c, 0.4, n, 0.3, () => g.fan('rock.rock', 5, 0.7, g.aim(), 200, 5, 10)); return 0.4 + n * 0.3 + 0.6; }],
    ['fire', 'flamethrower', 3, 0, 240, 1, (g, c, f) => sweep(g, c, f.phase ? 9 : 6, 'breath.fire', 170, 14)],
    ['barrage', 'hyperbeam', 2, 0, 500, 1.4, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('charge', 2.6, a); g.say('대포무노가 온 힘을 모아 쏘아 댄다!'); for (const q of [0, PI]) g.line('beam.water', f.x, f.y, a + q - d * 1.1, 26, 1.2, 16, { len: 470, spin: d * 1.15, live: 1.7, tick: 0.7 }); return 3.3; }, { ph: 1, big: true }],
  ], { body: 18, sting: 0.78 }),
];

export const NEW_ZONE_FOES = { dune: ['sandile', 'trapinch', 'cacnea', 'baltoy', 'sandshrew', 'hippopotas', 'krokorok', 'phanpy', 'maractus'], grave: ['shuppet', 'phantump', 'pumpkaboo', 'murkrow', 'sinistea', 'dreepy', 'drakloak', 'greavard', 'rotom'], deep: ['tentacool', 'staryu', 'krabby', 'chinchou', 'corsola', 'remoraid', 'mantine', 'carvanha', 'seadra'] };
export const NEW_ZONE_BOSSES = { dune: ['flygon', 'krookodile', 'claydol', 'cacturne', 'hippowdon', 'sandslash', 'donphan', 'cofagrigus'], grave: ['banette', 'trevenant', 'gourgeist', 'honchkrow', 'dragapult', 'mimikyu', 'aegislash', 'houndstone'], deep: ['gyarados', 'kingdra', 'sharpedo', 'starmie', 'lanturn', 'crawdaunt', 'tentacruel', 'octillery'] };
