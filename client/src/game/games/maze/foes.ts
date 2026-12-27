// 시공의 미궁: who lives there. Small ones have one or two real moves each, always shown before they land; every zone has its possible 우두머리 with attacks of their own (two phases).
// Damage is of a hero's 100 HP on the first zone (`Opts.pow` raises it). `g.me` = the one acting, `g.tg` = the hero it is after.
import type { FoeDef } from './engine';
import { rep, PI, TAU } from '../../legend/kit';
import type { ZoneId } from './rooms';
import { boss, foe } from './foeKit';
import { MORE, MORE_BOSSES, MORE_FOES } from './foesMore';
import { NEW, NEW_ZONE_BOSSES, NEW_ZONE_FOES } from './foesNew';

const { sin, cos, atan2 } = Math;

export const DEFS: Record<string, FoeDef> = Object.fromEntries([
  // ---------------- 속삭이는 숲 ----------------
  foe('shroomish', 66, 34, 'chase', 'grass', 2, [
    ['spore', 'absorb', 3, 0, 70, 1.7, (g, _c, f) => { g.pose('charge', 0.7); g.circ('bloom', f.x, f.y, 52, 0.8, 10); return 1.1; }],
    ['seed', 'bulletseed', 2, 60, 200, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); rep(c, 0.45, 3, 0.16, () => g.shot('leaf', g.me.x, g.me.y, g.aim(0.1), 150, 5, 7)); return 1; }]]),
  foe('combee', 42, 62, 'flit', 'bug', 1, [
    ['sting', 'bugbite', 3, 0, 190, 1.5, (g, c) => g.rush(c, 0, { dmg: 9, tell: 0.5, v: 280 })]], { float: true, body: 9 }),
  foe('bellsprout', 58, 30, 'keep', 'grass', 2, [
    ['razor', 'razorleaf', 3, 0, 240, 1.8, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.5, () => g.fan('leaf', 3, 0.6, g.aim(), 165, 5, 8)); return 1; }],
    ['whip', 'vinewhip', 3, 0, 90, 1.5, (g, _c, f) => { const a = g.aim(); g.pose('attack', 0.8, a); g.line('slash', f.x, f.y, a, 18, 0.55, 11, { len: 100 }); return 0.95; }]]),
  foe('hoothoot', 62, 44, 'circle', 'wind', 2, [
    ['wing', 'gust', 3, 40, 220, 1.7, (g, _c) => { const a = g.aim(); g.pose('attack', 0.7, a); g.arc('cut', a, 0.5, 0.6, 10, { rv: 170, live: 0.75 }); return 1; }],
    ['swoop', 'peck', 2, 0, 170, 1.6, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.55, v: 320, past: 40 })]], { float: true }),
  foe('paras', 74, 32, 'chase', 'bug', 2, [
    ['cut', 'furycutter', 3, 0, 56, 1.3, (g, c, f) => { const a = g.aim(); g.pose('attack', 0.9, a); g.cone('claw', a, 0.75, 48, 0.5, 9); c.at(0.4, () => g.cone('claw', g.aim(), 0.75, 48, 0.5, 9)); void f; return 1.1; }],
    ['pool', 'stunspore', 2, 50, 200, 2.2, (g, _c) => { const [x, y] = g.lead(0.2); g.pose('charge', 0.6); g.pool('pool.volt', x, y, 30, 3.5, 6, { tell: 0.8, slow: 1 }); return 0.9; }]]),
  foe('venonat', 60, 36, 'keep', 'psy', 2, [
    ['orb', 'psybeam', 3, 0, 260, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.shot('orb', g.me.x, g.me.y, g.aim(), 105, 7, 10, { turn: 0.9, live: 3.2 })); return 0.9; }],
    ['wave', 'supersonic', 2, 0, 130, 2, (g, _c, f) => { g.pose('charge', 0.7); g.ring('wave', f.x, f.y, 0.8, 8, { rv: 95, live: 0.9 }); return 1.2; }, { wide: true }]]),
  foe('seedot', 50, 46, 'chase', 'ground', 1, [
    ['roll', 'rollout', 3, 30, 200, 1.4, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.5, v: 250, past: 90, anim: 'rotate' })],
    ['pop', 'selfdestruct', 1, 0, 50, 1.8, (g, _c, f) => { g.pose('charge', 0.9); g.circ('blast', f.x, f.y, 46, 0.9, 13); return 1.2; }]]),
  foe('nuzleaf', 72, 48, 'circle', 'grass', 3, [
    ['blade', 'razorleaf', 3, 0, 240, 1.7, (g, c) => { g.pose('attack', 0.7, g.aim()); c.at(0.45, () => g.fan('leaf', 5, 1.1, g.aim(), 175, 5, 8)); return 0.9; }],
    ['feint', 'feintattack', 2, 60, 260, 1.8, (g, c) => { g.pose('charge', 0.35); c.at(0.35, () => { const [x, y] = g.near(44); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw.dark', a, 0.7, 52, 0.5, 12); }); return 1.3; }]]),
  foe('spinarak', 56, 36, 'keep', 'poison', 2, [
    ['web', 'electroweb', 2, 40, 240, 2.1, (g, _c) => { const [x, y] = g.lead(0.3); g.pose('shoot', 0.5, g.aim()); g.circ('zone.normal', x, y, 34, 0.7, 0, { live: 2.6, tick: 0.3, slow: 0.5, floor: true }); return 0.9; }],
    ['sting', 'poisonsting', 3, 0, 240, 1.5, (g, c) => { g.pose('shoot', 0.9, g.aim()); rep(c, 0.45, 2, 0.22, () => g.shot('needle', g.me.x, g.me.y, g.aim(0.15), 200, 4, 7)); return 0.9; }]]),
  foe('hoppip', 40, 40, 'flit', 'grass', 1, [
    ['fluff', 'cottonspore', 2, 0, 150, 2, (g, c, f) => { g.pose('charge', 0.6); c.at(0.5, () => g.around('feather', 6, 85, 5, 7, { live: 1.8 })); void f; return 0.9; }]], { float: true, body: 9 }),
  boss('heracross', '숲을 울리는 한 자루 뿔', 1500, 56, 'chase', 'bug', ['헤라크로스가 뿔을 치켜들었다!', '헤라크로스가 온 숲이 울리도록 울부짖었다!'], [
    ['horn', 'megahorn', 3, 50, 400, 0.9, (g, c, f) => { let t = g.rush(c, 0, { dmg: 16, tell: 0.7, v: 400, past: 110 }); if (f.phase) t = g.rush(c, t - 0.15, { dmg: 16, tell: 0.5, v: 430, past: 110 }); return t; }],
    ['jabs', 'armthrust', 3, 0, 95, 0.8, (g, c) => { const n = 3; g.pose('attack', 0.4, g.aim()); for (let i = 0; i < n; i++) c.at(i * 0.42, () => { const a = g.aim(0.1); g.pose('attack', 0.4, a); g.cone('slam.fight', a, 0.55 + i * 0.12, 74 + i * 10, 0.42, 11); }); return n * 0.42 + 0.4; }],
    ['shake', 'rockslide', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 0.8); rep(c, 0.3, f.phase ? 9 : 6, 0.17, i => { const [x, y] = i % 3 === 0 ? g.lead(0.35) : g.near(g.rnd(40, 130)); g.circ('fall.rock', x, y, 28, 0.85, 12); }); return 2.1; }],
    ['quake', 'closecombat', 2, 0, 170, 1.1, (g, c, f) => { g.pose('hop', 0.8); g.circ('slam.fight', f.x, f.y, 66, 0.8, 15); c.at(0.8, () => { g.ring('wave.fight', g.me.x, g.me.y, 0.02, 11, { rv: 150, live: 1.6 }); }); if (f.phase) c.at(1.95, () => g.ring('wave.fight', g.me.x, g.me.y, 0.02, 11, { rv: 150, live: 1.6 })); return f.phase ? 2.7 : 2; }],
    ['swing', 'throatchop', 2, 0, 120, 1, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('swing', 1.2, a); g.line('slash', f.x, f.y, a - d * 1.6, 26, 0.75, 14, { len: 104, spin: d * 5.4, live: 0.62, tick: 9 }); return 1.7; }, { ph: 1 }],
  ], { body: 18, sting: 0.7 }),
  boss('victreebel', '늪을 삼킨 꽃부리', 1450, 34, 'circle', 'grass', ['우츠보트가 달콤한 향기를 풍기며 다가온다!', '우츠보트의 덩굴이 사방에서 솟아올랐다!'], [
    ['acid', 'acidspray', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1, g.aim()); rep(c, 0.4, f.phase ? 5 : 3, 0.32, i => { const [x, y] = g.lead(i % 2 ? 0.4 : 0); g.circ('blast.poison', x, y, 30, 0.7, 12); g.pool('pool.poison', x, y, 27, 3.4, 6, { tell: 0.75 }); }); return 2; }],
    ['leaves', 'leafstorm', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.6); const o = g.rnd(0, TAU), n = f.phase ? 5 : 4; rep(c, 0.4, f.phase ? 12 : 9, 0.13, i => g.around('leaf', n, 135, 5, 9, {}, o + i * 0.21)); return 2.2; }],
    ['vines', 'powerwhip', 3, 0, 260, 1, (g, c, f) => { for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(i * 0.5, () => { const a = g.aim(0.1); g.pose('attack', 0.5, a); g.line('slash', g.me.x, g.me.y, a, 30, 0.6, 14, { len: 240 }); }); return 2.1; }],
    ['roots', 'frenzyplant', 2, 0, 500, 1.1, (g, _c) => { g.pose('charge', 1.2); const a = g.aim(); for (const d of [-0.5, 0, 0.5]) for (let i = 0; i < 7; i++) g.circ('spike.grass', g.me.x + cos(a + d) * (36 + i * 34), g.me.y + sin(a + d) * (36 + i * 34), 20, 0.55 + i * 0.1, 13); return 2; }],
    ['sweet', 'sweetscent', 2, 0, 500, 1.3, (g, _c, f) => { g.pose('charge', 1.4); g.circ('vortex.fairy', f.x, f.y, 34, 0.5, 0, { live: 1.5, pull: 74, pullR: 210 }); g.circ('bloom.grass', f.x, f.y, 82, 1.9, 17); return 2.6; }, { ph: 1 }],
  ], { body: 18, sting: 0.6 }),

  // ---------------- 별수정 동굴 ----------------
  foe('zubat', 50, 66, 'flit', 'wind', 1, [
    ['bite', 'wingattack', 3, 0, 190, 1.2, (g, c) => g.rush(c, 0, { dmg: 9, tell: 0.5, v: 300, past: 50 })],
    ['sonic', 'supersonic', 1, 40, 200, 2, (g, _c) => { const a = g.aim(); g.pose('shoot', 0.6, a); g.arc('cut', a, 0.6, 0.6, 8, { rv: 150, live: 0.8 }); return 0.9; }]], { float: true, body: 9 }),
  foe('geodude', 92, 34, 'chase', 'rock', 2, [
    ['throw', 'rockthrow', 3, 60, 260, 1.9, (g, _c) => { const [x, y] = g.lead(0.45); g.pose('attack', 0.6, g.aim()); g.circ('fall', x, y, 28, 0.85, 12); return 1; }],
    ['punch', 'rocksmash', 3, 0, 62, 1.4, (g) => { const a = g.aim(); g.pose('attack', 0.6, a); g.cone('slam', a, 0.6, 56, 0.55, 12); return 0.9; }]], { body: 11 }),
  foe('sableye', 66, 58, 'circle', 'ghost', 3, [
    ['claw', 'shadowclaw', 3, 0, 260, 1.5, (g, c) => { g.pose('charge', 0.3); c.at(0.3, () => { const [x, y] = g.near(40); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.6, a); g.cone('claw', a, 0.8, 52, 0.5, 12); }); return 1.2; }],
    ['gem', 'powergem', 2, 60, 260, 1.8, (g, c) => { g.pose('shoot', 0.9, g.aim()); rep(c, 0.45, 3, 0.18, () => g.shot('shard.psy', g.me.x, g.me.y, g.aim(0.15), 215, 5, 8)); return 1.1; }]]),
  foe('aron', 104, 36, 'chase', 'steel', 2, [
    ['charge', 'headbutt', 3, 30, 230, 1.7, (g, c) => g.rush(c, 0, { dmg: 13, tell: 0.7, v: 320, past: 80 })],
    ['stomp', 'ironhead', 2, 0, 56, 1.5, (g, _c, f) => { g.pose('hop', 0.75); g.circ('slam', f.x, f.y, 46, 0.8, 12); return 1.1; }]]),
  foe('mawile', 88, 44, 'chase', 'steel', 3, [
    ['jaw', 'crunch', 3, 0, 76, 1.5, (g, c) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw.dark', a, 0.95, 66, 0.6, 14); c.at(0.5, () => g.cone('claw.dark', a + PI, 0.95, 60, 0.55, 14)); return 1.4; }],
    ['wind', 'fairywind', 2, 50, 240, 1.7, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.45, () => g.fan('heart.fairy', 4, 0.9, g.aim(), 140, 5, 8)); return 1; }]]),
  foe('snorunt', 62, 40, 'keep', 'ice', 2, [
    ['breath', 'icywind', 3, 0, 110, 1.8, (g) => { const a = g.aim(); g.pose('shoot', 1.1, a); g.cone('breath', a, 0.42, 104, 0.6, 5, { live: 0.6, tick: 0.25, slow: 1 }); return 1.4; }],
    ['shard', 'iceshard', 3, 50, 260, 1.5, (g, c) => { g.pose('shoot', 0.6, g.aim()); c.at(0.45, () => g.fan('shard', 2, 0.3, g.aim(0.1), 220, 5, 8)); return 0.8; }]]),
  foe('nosepass', 128, 0, 'still', 'rock', 3, [
    ['beam', 'flashcannon', 3, 0, 420, 2, (g, _c, f) => { const a = g.aim(); g.pose('charge', 1.1, a); g.line('beam.steel', f.x, f.y, a, 16, 1, 12, { track: 0.4, live: 0.35 }); return 1.6; }],
    ['ring', 'rocktomb', 2, 0, 260, 2, (g, _c) => { const [x, y] = g.lead(0.1); g.pose('charge', 0.8); for (let i = 0; i < 5; i++) g.circ('fall', x + cos((i / 5) * TAU) * 44, y + sin((i / 5) * TAU) * 44, 20, 0.95, 10); g.circ('fall', x, y, 20, 1.4, 10); return 1.6; }]], { body: 13 }),
  foe('carbink', 84, 40, 'keep', 'fairy', 3, [
    ['gem', 'powergem', 3, 0, 300, 1.9, (g, _c, f) => { g.pose('charge', 1); const a = g.aim(); for (const d of [-0.35, 0, 0.35]) g.line('beam', f.x, f.y, a + d, 10, 0.85, 11, { live: 0.25, len: 300 }); return 1.4; }],
    ['burst', 'dazzlinggleam', 2, 0, 90, 2, (g, _c, f) => { g.pose('charge', 0.9); g.circ('bloom', f.x, f.y, 62, 0.95, 13); return 1.4; }, { wide: true }]], { float: true }),
  foe('machop', 84, 56, 'chase', 'fight', 2, [
    ['chop', 'karatechop', 3, 0, 58, 1.2, (g, c) => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('slam', a, 0.6, 52, 0.5, 10); c.at(0.42, () => { const b = g.aim(); g.pose('attack', 0.5, b); g.cone('slam', b, 0.6, 52, 0.5, 10); }); return 1.1; }],
    ['dash', 'lowsweep', 2, 60, 200, 1.6, (g, c) => g.rush(c, 0, { dmg: 11, tell: 0.5, v: 320, past: 20 })]]),
  boss('steelix', '땅속을 도는 강철 뱀', 1800, 44, 'circle', 'steel', ['땅이 갈라지며 강철톤이 솟아올랐다!', '강철톤의 몸이 수정처럼 번쩍이기 시작했다!'], [
    ['tail', 'irontail', 3, 0, 190, 0.9, (g, c, f) => { const a = g.aim(), d = g.side; g.pose('swing', 1.3, a); g.line('slash', f.x, f.y, a - d * 1.4, 34, 0.75, 15, { len: 132, spin: d * 4.4, live: 0.65, tick: 9 }); if (f.phase) c.at(1.45, () => g.line('slash', g.me.x, g.me.y, g.aim() + d * 1.4, 34, 0.7, 14, { len: 132, spin: -d * 4.4, live: 0.65, tick: 9 })); return f.phase ? 3 : 1.7; }],
    ['dig', 'dig', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 0.4); g.fx('dive', f.x, f.y); f.airTo = 1; const n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(0.6 + i * 0.95, () => { const [x, y] = g.lead(0.25); g.circ('slam.ground', x, y, 50, 0.72, 16); if (i === n - 1) c.at(0.6 + i * 0.95 + 0.66, () => { g.me.x = x; g.me.y = y; g.me.airTo = 0; g.pose('attack', 0.5); g.around('rock.rock', 8, 130, 6, 10); }); }); return 0.6 + n * 0.95 + 0.5; }],
    ['stones', 'stoneedge', 3, 0, 500, 1, (g, _c, f) => { g.pose('charge', 1); const a = g.aim(); for (const d of f.phase ? [-0.7, -0.35, 0, 0.35, 0.7] : [-0.4, 0, 0.4]) for (let i = 0; i < 8; i++) g.circ('spike.rock', g.me.x + cos(a + d) * (40 + i * 34), g.me.y + sin(a + d) * (40 + i * 34), 19, 0.6 + i * 0.09, 13); return 2; }],
    ['rush', 'heavyslam', 3, 80, 500, 1, (g, c) => g.rush(c, 0, { dmg: 18, tell: 0.8, v: 420, w: 52, past: 140 })],
    ['cannon', 'flashcannon', 2, 0, 500, 1.1, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 2, a); g.line('beam', f.x, f.y, a - d * 0.9, 24, 1, 16, { len: 460, spin: d * 1.35, live: 1.4, tick: 0.7 }); return 2.9; }, { ph: 1 }],
  ], { body: 24, sting: 1 }),
  boss('gigalith', '별빛을 머금은 바위', 1900, 30, 'keep', 'rock', ['기가이어스의 붉은 수정이 빛을 모으고 있다!', '기가이어스의 수정이 한꺼번에 타올랐다!'], [
    ['rays', 'powergem', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.4); const o = g.aim(), n = f.phase ? 8 : 6; for (let i = 0; i < n; i++) g.line('beam.fire', f.x, f.y, o + (i / n) * TAU, 15, 0.95, 13, { live: 0.3, len: 460 }); c.at(0.85, () => { for (let i = 0; i < n; i++) g.line('beam.fire', g.me.x, g.me.y, o + ((i + 0.5) / n) * TAU, 15, 0.85, 13, { live: 0.3, len: 460 }); }); return 2.3; }],
    ['fall', 'rockslide', 3, 0, 500, 1, (g, c, f) => { g.pose('hop', 0.8); rep(c, 0.3, f.phase ? 12 : 8, 0.15, i => { const [x, y] = i % 4 === 0 ? g.lead(0.35) : g.near(g.rnd(30, 150)); g.circ('fall', x, y, 28, 0.9, 13); }); return 2.4; }],
    ['slam', 'bodyslam', 3, 0, 240, 1, (g, c, f) => { const [x, y] = g.lead(0.2); g.pose('hop', 0.9); g.circ('slam', x, y, 60, 0.85, 17); g.go(x, y, Math.hypot(x - f.x, y - f.y) / 0.8); c.at(0.86, () => g.ring('wave.ground', g.me.x, g.me.y, 0.02, 11, { rv: 140, live: 1.6 })); return 1.8; }],
    ['mines', 'stealthrock', 2, 0, 500, 1.1, (g, _c) => { g.pose('charge', 0.8); for (let i = 0; i < 9; i++) { const [x, y] = g.near(g.rnd(40, 170)); g.circ('blast.fire', x, y, 32, 1.1 + i * 0.12, 13); } return 1.8; }],
    ['nova', 'explosion', 2, 0, 500, 1.4, (g, _c, f) => { g.pose('charge', 2.1); g.say('기가이어스가 힘을 모으고 있다! 멀리 떨어지자!'); g.circ('blast.fire', f.x, f.y, 150, 2.1, 24); return 2.9; }, { ph: 1, big: true }],
  ], { body: 23, sting: 0.87 }),

  // ---------------- 잿불 요새 ----------------
  foe('numel', 112, 34, 'keep', 'fire', 3, [
    ['magma', 'lavaplume', 3, 0, 280, 2, (g, c) => { g.pose('charge', 1); rep(c, 0.45, 3, 0.25, () => { const [x, y] = g.lead(0.3); g.circ('fall.lava', x, y, 26, 0.8, 11); g.pool('pool.lava', x, y, 24, 3, 6, { tell: 0.85 }); }); return 1.5; }],
    ['stomp', 'stomp', 2, 0, 60, 1.6, (g, _c, f) => { g.pose('hop', 0.7); g.circ('slam.ground', f.x, f.y, 50, 0.8, 13); return 1.1; }]], { body: 13 }),
  foe('houndour', 84, 64, 'circle', 'fire', 2, [
    ['flame', 'ember', 3, 0, 110, 1.6, (g) => { const a = g.aim(); g.pose('shoot', 1, a); g.cone('breath', a, 0.4, 100, 0.55, 5, { live: 0.5, tick: 0.2 }); return 1.2; }],
    ['bite', 'bite', 3, 40, 200, 1.4, (g, c) => g.rush(c, 0, { dmg: 11, tell: 0.5, v: 340, past: 30 })]]),
  foe('magmar', 118, 46, 'chase', 'fire', 3, [
    ['punch', 'firepunch', 3, 0, 72, 1.4, (g, c) => { const a = g.aim(); g.pose('attack', 0.6, a); g.cone('slam', a, 0.65, 62, 0.5, 13); c.at(0.5, () => g.arc('cut', g.aim(), 0.5, 0.6, 10, { rv: 190, live: 0.6 })); return 1.4; }],
    ['spit', 'flamethrower', 2, 60, 280, 1.9, (g, _c, f) => { const a = g.aim(); g.pose('shoot', 1.2, a); g.line('beam', f.x, f.y, a, 18, 0.8, 13, { live: 0.45, len: 250 }); return 1.6; }]], { body: 12 }),
  foe('ponyta', 90, 70, 'flit', 'fire', 3, [
    ['charge', 'flamecharge', 4, 40, 340, 1.5, (g, c, f) => { const t = g.rush(c, 0, { dmg: 13, tell: 0.6, v: 410, past: 130 }); rep(c, 0.68, 5, 0.08, () => g.pool('zone.fire', f.x, f.y, 17, 2.4, 6, { tell: 0.5 })); return t; }]], { body: 12 }),
  foe('marowak', 108, 50, 'chase', 'ground', 3, [
    ['bone', 'bonemerang', 3, 60, 260, 1.7, (g, c) => { const a = g.aim(); g.pose('attack', 0.6, a); c.at(0.45, () => { for (const d of [-1, 1]) g.shot('bone.normal', g.me.x, g.me.y, a + d * 0.7, 210, 7, 11, { bend: -d * 1.5, live: 2 }); }); return 1.1; }],
    ['club', 'boneclub', 3, 0, 72, 1.4, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('slam', a, 0.8, 64, 0.55, 14); return 1; }]], { body: 11 }),
  foe('torkoal', 158, 22, 'chase', 'fire', 3, [
    ['smoke', 'heatwave', 3, 0, 150, 2, (g, _c, f) => { g.pose('charge', 1); g.ring('wave.fire', f.x, f.y, 0.85, 11, { rv: 100, live: 0.95 }); return 1.5; }, { wide: true }],
    ['shell', 'eruption', 2, 40, 300, 2.1, (g, c) => { g.pose('charge', 1.1); rep(c, 0.45, 5, 0.14, () => { const [x, y] = g.near(g.rnd(0, 70)); g.circ('fall.lava', x, y, 24, 0.85, 11); }); return 1.7; }]], { body: 13 }),
  foe('growlithe', 92, 66, 'circle', 'fire', 2, [
    ['fang', 'firefang', 3, 0, 210, 1.3, (g, c) => { g.rush(c, 0, { dmg: 10, tell: 0.5, v: 330, past: 20 }); return g.rush(c, 0.85, { dmg: 10, tell: 0.5, v: 330, past: 40 }); }],
    ['roar', 'ember', 2, 30, 230, 1.6, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.45, () => g.fan('flame', 3, 0.5, g.aim(), 185, 5, 9)); return 0.9; }]]),
  foe('slugma', 88, 26, 'chase', 'lava', 2, [
    ['trail', 'lavaplume', 3, 0, 240, 2, (g, _c) => { const a = g.aim(); g.pose('shoot', 0.8, a); for (let i = 0; i < 5; i++) g.pool('pool', g.me.x + cos(a) * (26 + i * 28), g.me.y + sin(a) * (26 + i * 28), 17, 2.8, 8, { tell: 0.5 + i * 0.08 }); return 1.2; }]]),
  foe('darumaka', 94, 58, 'chase', 'fire', 2, [
    ['roll', 'flamewheel', 3, 30, 260, 1.5, (g, c, f) => { g.pose('charge', 0.5, g.aim()); let a = 0; c.at(0.1, () => { a = g.aim(); }); c.at(0.5, () => { g.shot('flame', f.x, f.y, a + 0.3, 170, 5, 9); g.shot('flame', f.x, f.y, a - 0.3, 170, 5, 9); }); return g.rush(c, 0.15, { dmg: 11, tell: 0.5, v: 330, past: 50, anim: 'rotate' }); }],
    ['pound', 'headbutt', 2, 0, 56, 1.3, (g, _c, f) => { g.pose('hop', 0.75); g.circ('slam', f.x, f.y, 46, 0.8, 12); return 1.1; }]]),
  boss('magmortar', '요새의 불을 지키는 포신', 2250, 40, 'keep', 'fire', ['마그마번이 두 팔의 포신을 겨누었다!', '마그마번의 포신이 하얗게 달아올랐다!'], [
    ['volley', 'flamethrower', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); rep(c, 0.4, f.phase ? 7 : 5, 0.22, i => { g.me.face = g.aim(); g.fan('flame', i % 2 ? 2 : 3, 0.55, g.aim(), 205, 6, 11); }); return 2.2; }],
    ['mortar', 'eruption', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.2); rep(c, 0.3, f.phase ? 8 : 5, 0.22, i => { const [x, y] = i % 2 ? g.near(g.rnd(40, 120)) : g.lead(0.4); g.circ('blast', x, y, 36, 0.85, 14); g.pool('pool.lava', x, y, 28, 3.2, 7, { tell: 0.9 }); }); return 2.4; }],
    ['ray', 'fireblast', 3, 0, 500, 1.1, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 2.2, a); g.line('beam', f.x, f.y, a - d * 0.8, 28, 1, 17, { len: 480, spin: d * 1.2, live: 1.5, tick: 0.7 }); if (f.phase) g.line('beam', f.x, f.y, a - d * 0.8 + PI, 28, 1, 17, { len: 480, spin: d * 1.2, live: 1.5, tick: 0.7 }); return 3; }],
    ['smash', 'firepunch', 4, 0, 110, 0.9, (g, c) => { for (let i = 0; i < 2; i++) c.at(i * 0.55, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('slam', a, 0.8, 92, 0.55, 16); }); return 1.7; }],
    ['ring', 'heatwave', 2, 0, 500, 1.2, (g, _c, f) => { g.pose('charge', 1.6); for (let i = 0; i < 3; i++) g.ring('wave', f.x, f.y, 0.7 + i * 0.55, 13, { rv: 145, live: 2, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }, { p: g.rnd(-PI, PI), w: 0.4 }] }); return 3; }, { ph: 1 }],
  ], { body: 21, sting: 1.26 }),
  boss('houndoom', '잿불 속의 두 그림자', 2100, 84, 'circle', 'fire', ['헬가의 울음소리가 성벽에 메아리쳤다!', '헬가의 그림자가 불길을 타고 갈라졌다!'], [
    ['pounce', 'crunch', 4, 40, 420, 0.7, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 4 : 3); i++) t = g.rush(c, t ? t - 0.2 : 0, { dmg: 13, tell: i ? 0.42 : 0.6, v: 450, past: 80 }); return t; }],
    ['breath', 'flamethrower', 3, 0, 170, 1, (g, c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 1.6, a); for (let i = 0; i < 4; i++) g.cone('breath', a + d * (i - 1.5) * 0.55, 0.36, 160, 0.6 + i * 0.22, 14, { live: 0.24 }); void f; void c; return 2; }],
    ['shadow', 'nightslash', 3, 0, 420, 0.9, (g, c, f) => { const n = f.phase ? 4 : 2; for (let i = 0; i < n; i++) c.at(i * 0.55, () => { const [x, y] = g.near(74); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.5, a); g.line('slash.dark', g.me.x, g.me.y, a, 26, 0.5, 14, { len: 160 }); }); return n * 0.55 + 0.5; }],
    ['howl', 'inferno', 2, 0, 500, 1.1, (g, c, f) => { g.pose('charge', 1.3); const [x, y] = g.lead(0); for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU; g.circ('pillar', x + cos(q) * 86, y + sin(q) * 76, 24, 0.9, 14, { live: 1.1 }); } for (let i = 0; i < (f.phase ? 4 : 2); i++) c.at(1 + i * 0.4, () => { const [p, q] = g.lead(0.15); g.circ('blast', p, q, 30, 0.6, 13); }); return 2.6; }],
    ['twin', 'foulplay', 2, 0, 500, 1, (g, c, f) => { g.pose('charge', 0.6); const o = g.rnd(0, TAU); rep(c, 0.5, 10, 0.15, i => { g.around('dorb.dark', 3, 150, 6, 11, {}, o + i * 0.32); }); void f; return 2.4; }, { ph: 1 }],
  ], { body: 18, sting: 0.92 }),

  // ---------------- 시공의 틈 ----------------
  foe('beldum', 112, 60, 'chase', 'steel', 2, [
    ['take', 'takedown', 4, 30, 340, 1.2, (g, c) => g.rush(c, 0, { dmg: 13, tell: 0.5, v: 440, past: 110 })]], { float: true }),
  foe('duskull', 98, 48, 'circle', 'ghost', 2, [
    ['hands', 'shadowsneak', 3, 0, 300, 1.7, (g, c) => { g.pose('charge', 0.8); rep(c, 0.1, 3, 0.4, () => { const [x, y] = g.lead(0.2); g.circ('blast', x, y, 28, 0.65, 11); }); return 1.6; }],
    ['wisp', 'willowisp', 2, 0, 300, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => { for (const d of [-0.8, 0.8]) g.shot('flame.bluefire', g.me.x, g.me.y, g.aim() + d, 120, 6, 10, { turn: 1.1, live: 3 }); }); return 1; }]], { float: true }),
  foe('misdreavus', 104, 56, 'flit', 'ghost', 3, [
    ['scream', 'hypervoice', 3, 0, 150, 1.8, (g, _c, f) => { g.pose('charge', 0.9); g.circ('bloom', f.x, f.y, 62, 0.95, 13); return 1.3; }, { wide: true }],
    ['hex', 'hex', 3, 40, 320, 1.6, (g, c) => { g.pose('shoot', 0.9, g.aim()); c.at(0.45, () => g.around('dorb', 8, 125, 6, 10)); return 1.1; }]], { float: true }),
  foe('absol', 130, 72, 'circle', 'dark', 4, [
    ['slash', 'nightslash', 3, 0, 280, 1.3, (g, c) => { const a = g.aim(); g.pose('attack', 0.5, a); g.arc('cut', a, 0.5, 0.6, 12, { rv: 210, live: 0.65 }); c.at(0.4, () => { const b = g.aim(0.1); g.pose('attack', 0.5, b); g.arc('cut', b, 0.5, 0.6, 12, { rv: 210, live: 0.65 }); }); return 1.3; }],
    ['pounce', 'psychocut', 3, 40, 260, 1.4, (g, c) => g.rush(c, 0, { dmg: 14, tell: 0.5, v: 460, past: 60 })]], { body: 12 }),
  foe('bronzor', 146, 34, 'keep', 'steel', 3, [
    ['spin', 'gyroball', 3, 0, 260, 1.9, (g, c) => { g.pose('rotate', 1.2); const o = g.aim(); rep(c, 0.45, 5, 0.18, i => g.around('disc', 3, 130, 6, 10, {}, o + i * 0.4)); return 1.5; }],
    ['mirror', 'confusion', 2, 0, 300, 2, (g, _c) => { const [x, y] = g.lead(0.1); g.pose('charge', 0.9); g.circ('pillar.psy', x, y, 34, 0.85, 13); g.ring('wave.psy', x, y, 0.95, 9, { rv: 95, live: 0.85 }); return 1.5; }, { wide: true }]], { float: true }),
  foe('chimecho', 100, 44, 'keep', 'psy', 3, [
    ['chime', 'healbell', 3, 0, 320, 1.8, (g, _c, f) => { g.pose('charge', 1.2); g.ring('wave', f.x, f.y, 0.85, 10, { rv: 100, live: 0.95, gaps: [{ p: g.aim() + g.rnd(-0.9, 0.9), w: 0.5 }] }); return 1.6; }, { wide: true }],
    ['note', 'echoedvoice', 2, 0, 300, 1.7, (g, c) => { g.pose('shoot', 0.9, g.aim()); rep(c, 0.45, 4, 0.16, i => g.shot('note', g.me.x, g.me.y, g.aim() + (i - 1.5) * 0.22, 160, 6, 9)); return 1.2; }]], { float: true }),
  foe('natu', 78, 54, 'flit', 'psy', 2, [
    ['future', 'futuresight', 3, 0, 400, 1.7, (g, c) => { g.pose('charge', 0.6); const [x, y] = g.lead(0); g.circ('pillar', x, y, 36, 1.4, 15); c.at(0.4, () => { const [p, q] = g.lead(0.3); g.circ('pillar', p, q, 30, 1.1, 13); }); return 0.9; }],
    ['peck', 'peck', 2, 0, 180, 1.2, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.5, v: 350, past: 30 })]], { float: true, body: 9 }),
  foe('elgyem', 98, 40, 'keep', 'psy', 3, [
    ['beam', 'psybeam', 3, 0, 380, 1.8, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.1, a); g.line('beam', f.x, f.y, a, 14, 0.75, 12, { track: 0.3, live: 0.35 }); c.at(0.5, () => g.line('beam', g.me.x, g.me.y, g.aim(0.2), 14, 0.7, 12, { live: 0.35 })); return 1.8; }],
    ['warp', 'teleport', 1, 0, 110, 1.2, (g, c) => { g.pose('charge', 0.3); c.at(0.3, () => { const [x, y] = g.near(170); g.blink(x, y); g.pose('shoot', 0.5, g.aim()); }); c.at(0.75, () => g.fan('orb', 3, 0.6, g.aim(), 150, 6, 10)); return 1; }]], { float: true }),
  foe('golett', 190, 34, 'chase', 'ground', 4, [
    ['punch', 'dynamicpunch', 3, 0, 86, 1.6, (g) => { const a = g.aim(); g.pose('attack', 0.8, a); g.cone('slam', a, 0.7, 78, 0.65, 17); return 1.2; }],
    ['fist', 'shadowpunch', 2, 60, 340, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.5, () => g.shot('dorb.ghost', g.me.x, g.me.y, g.aim(0.1), 175, 11, 14, { turn: 0.5 })); return 1; }]], { body: 14 }),
  boss('dusknoir', '돌아갈 곳을 잃은 손', 2700, 46, 'circle', 'ghost', ['야느와르몽이 틈새에서 손을 뻗어 온다!', '야느와르몽의 배에 있는 입이 크게 벌어졌다!'], [
    ['hands', 'shadowpunch', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.6, g.aim()); rep(c, 0.3, f.phase ? 6 : 4, 0.32, i => { const q = g.aim() + (i % 2 ? 1 : -1) * 0.9; g.shot('dorb', g.me.x + cos(q) * 30, g.me.y + sin(q) * 30, g.aim(), 165, 10, 13, { turn: 0.8, live: 3 }); }); return 2.4; }],
    ['grave', 'shadowforce', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 0.4); g.fx('dive', f.x, f.y); f.airTo = 1; const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(0.5 + i * 0.7, () => { const [x, y] = g.lead(0.2); g.circ('blast', x, y, 46, 0.62, 15); if (i === n - 1) c.at(0.5 + i * 0.7 + 0.55, () => { g.me.x = x; g.me.y = y; g.me.airTo = 0; g.pose('attack', 0.5); g.ring('wave', x, y, 0.35, 12, { rv: 150, live: 1.8 }); }); }); return 0.5 + n * 0.7 + 0.6; }],
    ['maw', 'destinybond', 2, 0, 500, 1.2, (g, c, f) => { g.pose('charge', 2.4); g.circ('vortex', f.x, f.y, 40, 0.5, 16, { live: 2, tick: 0.8, pull: f.phase ? 84 : 72, pullR: 260 }); rep(c, 0.7, f.phase ? 9 : 6, 0.2, i => g.around('dorb', 3, 120, 6, 11, {}, i * 0.5)); return 2.9; }],
    ['sweep', 'thunderpunch', 3, 0, 150, 0.9, (g, c) => { const el = g.rng.next() < 0.5 ? 'volt' : g.rng.next() < 0.5 ? 'fire' : 'ice'; for (let i = 0; i < 3; i++) c.at(i * 0.45, () => { const a = g.aim(); g.pose('attack', 0.45, a); g.cone('slam.' + el, a, 0.65, 110, 0.48, 15); }); return 2; }],
    ['curse', 'curse', 2, 0, 500, 1.1, (g, c) => { g.pose('charge', 1.2); const a = g.rnd(0, PI); for (let i = -3; i <= 3; i++) { const x = 480 - sin(a) * i * 78, y = 380 + cos(a) * i * 78; g.line('lane', x - cos(a) * 420, y - sin(a) * 420, a, 26, 1 + Math.abs(i) * 0.1, 15, { len: 840, spin: 1e-6 }); } c.at(0.8, () => { for (let i = -3; i <= 3; i++) { const x = 480 - cos(a) * i * 78, y = 380 - sin(a) * i * 78; g.line('lane', x + sin(a) * 420, y - cos(a) * 420, a + PI / 2, 26, 1.1, 15, { len: 840, spin: 1e-6 }); } }); return 2.6; }, { ph: 1 }],
  ], { body: 23, float: true, sting: 1.7 }),
  boss('metagross', '시공을 셈하는 네 개의 뇌', 2800, 42, 'keep', 'steel', ['메타그로스가 이쪽의 움직임을 계산하고 있다!', '메타그로스의 계산이 끝났다! 네 발이 떠올랐다!'], [
    ['mash', 'meteormash', 4, 0, 420, 0.9, (g, c, f) => { const n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(i * 0.95, () => { const [x, y] = g.lead(0.28); g.pose('hop', 0.7); g.circ('slam', x, y, 58, 0.72, 17); g.go(x, y, Math.hypot(x - g.me.x, y - g.me.y) / 0.7); }); c.at(n * 0.95 - 0.22, () => g.around('star.steel', 12, 150, 6, 11)); return n * 0.95 + 0.5; }],
    ['beam', 'hyperbeam', 3, 0, 500, 1.1, (g, _c, f) => { g.pose('shoot', 2, g.aim()); const o = g.rnd(0, PI / 2), d = g.side; for (let i = 0; i < 4; i++) g.line('beam.psy', f.x, f.y, o + (i / 4) * TAU, 20, 1.1, 16, { len: 470, spin: d * (f.phase ? 0.95 : 0.7), live: 1.6, tick: 0.7 }); return 3.1; }],
    ['psy', 'psychic', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.4); rep(c, 0.2, f.phase ? 7 : 5, 0.26, () => { const [x, y] = g.lead(0.3); g.circ('pillar.psy', x, y, 32, 0.75, 14); }); return 2.4; }],
    ['bullets', 'bulletpunch', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.5, g.aim()); rep(c, 0.4, f.phase ? 6 : 4, 0.28, i => g.fan('disc', 5, 1.2, g.aim() + (i % 2 ? 0.12 : -0.12), 190, 6, 11)); return 2.2; }],
    ['gravity', 'gravity', 2, 0, 500, 1.2, (g, c) => { g.say('메타그로스가 시공을 일그러뜨렸다!'); g.pose('charge', 1.8); const [x, y] = g.lead(0); g.circ('vortex.psy', x, y, 26, 0.7, 12, { live: 2.2, tick: 0.8, pull: 76, pullR: 190 }); rep(c, 0.9, 6, 0.3, () => { const [p, q] = g.lead(0.2); g.circ('fall.steel', p, q, 28, 0.75, 14); }); return 3; }, { ph: 1 }],
  ], { body: 24, sting: 1.5 }),
  // ---------------- 얼어붙은 호수 ----------------
  foe('spheal', 96, 44, 'chase', 'ice', 2, [
    ['roll', 'iceball', 3, 30, 260, 1.5, (g, c) => g.rush(c, 0, { dmg: 11, tell: 0.55, v: 300, past: 110, anim: 'rotate' })],
    ['snow', 'powdersnow', 2, 0, 110, 1.8, (g) => { const a = g.aim(); g.pose('shoot', 1, a); g.cone('breath', a, 0.45, 96, 0.6, 5, { live: 0.5, tick: 0.25, slow: 1 }); return 1.3; }]], { body: 11 }),
  foe('snover', 104, 30, 'keep', 'ice', 2, [
    ['leaf', 'razorleaf', 3, 0, 250, 1.8, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.fan('leaf.grass', 3, 0.7, g.aim(), 160, 5, 8)); return 1; }],
    ['hail', 'iciclecrash', 2, 40, 280, 2.1, (g, c) => { g.pose('charge', 0.9); rep(c, 0.45, 3, 0.22, () => { const [x, y] = g.lead(0.3); g.circ('fall', x, y, 25, 0.85, 11); }); return 1.4; }]], { body: 12 }),
  foe('cubchoo', 88, 50, 'chase', 'ice', 2, [
    ['swipe', 'furyswipes', 3, 0, 58, 1.3, (g, c) => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw', a, 0.7, 50, 0.5, 9); c.at(0.42, () => { const b = g.aim(); g.pose('attack', 0.5, b); g.cone('claw', b, 0.7, 50, 0.5, 9); }); return 1.1; }],
    ['sneeze', 'icywind', 2, 40, 230, 1.9, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.45, () => g.fan('shard', 3, 0.5, g.aim(), 175, 5, 8)); return 0.95; }]]),
  foe('bergmite', 124, 24, 'chase', 'ice', 3, [
    ['spikes', 'iciclespear', 3, 0, 240, 2, (g) => { const a = g.aim(); g.pose('charge', 0.8, a); for (let i = 0; i < 6; i++) g.circ('spike', g.me.x + cos(a) * (34 + i * 32), g.me.y + sin(a) * (34 + i * 32), 18, 0.6 + i * 0.1, 11); return 1.5; }],
    ['shell', 'sharpen', 2, 0, 70, 1.7, (g, _c, f) => { g.pose('charge', 0.8); g.circ('spike', f.x, f.y, 52, 0.85, 13); return 1.2; }]], { body: 12 }),
  foe('vanillite', 72, 38, 'keep', 'ice', 2, [
    ['icicle', 'iciclespear', 3, 0, 280, 1.7, (g, c) => { g.pose('shoot', 0.9, g.aim()); rep(c, 0.45, 3, 0.2, () => g.shot('needle', g.me.x, g.me.y, g.aim(0.12), 230, 5, 8)); return 1.2; }],
    ['mist', 'mist', 2, 0, 220, 2.3, (g) => { const [x, y] = g.lead(0.2); g.pose('charge', 0.6); g.pool('zone', x, y, 34, 3.6, 5, { tell: 0.8, slow: 1 }); return 0.9; }]], { float: true }),
  foe('delibird', 78, 56, 'flit', 'ice', 2, [
    ['gift', 'present', 3, 60, 280, 1.9, (g, c) => { g.pose('attack', 0.6, g.aim()); rep(c, 0.45, 2, 0.35, () => { const [x, y] = g.lead(0.4); g.circ('blast', x, y, 34, 0.9, 12); }); return 1.2; }],
    ['peck', 'drillpeck', 2, 0, 190, 1.5, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.5, v: 320, past: 40 })]], { float: true }),
  foe('sneasel', 82, 78, 'circle', 'dark', 3, [
    ['slash', 'metalclaw', 3, 0, 240, 1.3, (g, c) => { g.pose('charge', 0.3); c.at(0.3, () => { const [x, y] = g.near(42); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.6, a); g.cone('claw', a, 0.8, 54, 0.5, 12); }); return 1.2; }],
    ['shard', 'iceshard', 3, 50, 270, 1.5, (g, c) => { g.pose('shoot', 0.6, g.aim()); c.at(0.45, () => g.fan('shard.ice', 3, 0.42, g.aim(0.1), 240, 5, 8)); return 0.8; }]]),
  foe('seel', 110, 40, 'keep', 'water', 3, [
    ['aurora', 'aurorabeam', 3, 0, 320, 2, (g, _c, f) => { const a = g.aim(); g.pose('shoot', 1.2, a); g.line('beam.ice', f.x, f.y, a, 18, 0.85, 13, { live: 0.4, len: 300 }); return 1.6; }],
    ['butt', 'headbutt', 2, 0, 190, 1.6, (g, c) => g.rush(c, 0, { dmg: 12, tell: 0.6, v: 300, past: 60 })]], { body: 12 }),
  foe('smoochum', 70, 44, 'keep', 'psy', 2, [
    ['kiss', 'drainingkiss', 3, 0, 250, 1.8, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.shot('heart.ice', g.me.x, g.me.y, g.aim(), 110, 7, 10, { turn: 0.9, live: 3 })); return 0.95; }],
    ['powder', 'powdersnow', 2, 0, 130, 2, (g, _c, f) => { g.pose('charge', 0.7); g.ring('wave.ice', f.x, f.y, 0.8, 8, { rv: 95, live: 0.9 }); return 1.2; }, { wide: true }]]),
  boss('walrein', '얼음을 깨는 큰 엄니', 2000, 34, 'chase', 'ice', ['씨카이저가 얼음판을 내리찍으며 울부짖었다!', '씨카이저의 엄니에 서리가 두껍게 맺혔다!'], [
    ['roll', 'iceball', 3, 60, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 4 : 3); i++) t = g.rush(c, t ? t - 0.15 : 0, { dmg: 15, tell: i ? 0.5 : 0.7, v: 380 + i * 30, w: 44, past: 120, anim: 'rotate' }); return t; }],
    ['slam', 'bodyslam', 3, 0, 260, 1, (g, c, f) => { const [x, y] = g.lead(0.2); g.pose('hop', 0.9); g.circ('slam', x, y, 62, 0.85, 17); g.go(x, y, Math.hypot(x - f.x, y - f.y) / 0.8); c.at(0.86, () => { g.ring('wave.ice', g.me.x, g.me.y, 0.02, 11, { rv: 140, live: 1.6 }); if (g.me.phase) g.around('shard', 8, 150, 5, 10); }); return 1.9; }],
    ['tusk', 'icefang', 4, 0, 110, 0.9, (g, c) => { for (let i = 0; i < 2; i++) c.at(i * 0.6, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw', a, 0.85, 90, 0.55, 16); }); return 1.8; }],
    ['hail', 'blizzard', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.3); rep(c, 0.3, f.phase ? 12 : 8, 0.16, i => { const [x, y] = i % 3 === 0 ? g.lead(0.35) : g.near(g.rnd(30, 150)); g.circ('fall', x, y, 28, 0.9, 13); }); return 2.5; }],
    ['cold', 'sheercold', 2, 0, 500, 1.3, (g, c, f) => { g.pose('charge', 2); g.say('씨카이저가 숨을 크게 들이마신다! 등 뒤로 돌아가자!'); const a = g.aim(); g.cone('breath', a, 1.25, 330, 1.9, 22, { live: 0.5 }); void c; void f; return 2.9; }, { ph: 1, big: true }],
  ], { body: 24, sting: 0.8 }),
  boss('weavile', '눈보라 속의 검은 발톱', 1750, 96, 'circle', 'dark', ['포푸니라가 얼음 위를 미끄러지며 발톱을 세웠다!', '포푸니라의 모습이 눈보라에 섞여 여럿으로 보인다!'], [
    ['dart', 'nightslash', 4, 0, 460, 0.7, (g, c, f) => { const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(i * 0.5, () => { const [x, y] = g.near(70); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.45, a); g.line('slash.dark', g.me.x, g.me.y, a, 24, 0.46, 13, { len: 150 }); }); return n * 0.5 + 0.5; }],
    ['shards', 'iceshard', 3, 40, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.2, g.aim()); rep(c, 0.4, f.phase ? 5 : 3, 0.24, i => { g.me.face = g.aim(); g.fan('shard.ice', i % 2 ? 2 : 3, 0.6, g.aim(), 225, 5, 10); }); return 1.9; }],
    ['pounce', 'icepunch', 3, 40, 420, 0.8, (g, c) => { const t = g.rush(c, 0, { dmg: 14, tell: 0.55, v: 470, past: 60 }); c.at(t - 0.05, () => { const a = g.aim(); g.cone('claw', a, 0.9, 72, 0.42, 13); }); return t + 0.6; }],
    ['crash', 'iciclecrash', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.1); const [x, y] = g.lead(0); for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU; g.circ('fall', x + cos(q) * 80, y + sin(q) * 70, 24, 0.9, 13); } for (let i = 0; i < (f.phase ? 3 : 1); i++) c.at(0.95 + i * 0.4, () => { const [p, q] = g.lead(0.15); g.circ('fall', p, q, 28, 0.6, 13); }); return 2.3; }],
    ['storm', 'blizzard', 2, 0, 500, 1.1, (g, c) => { g.pose('charge', 0.6); const o = g.rnd(0, TAU); rep(c, 0.5, 9, 0.16, i => { g.around('shard.ice', 3, 155, 5, 10, {}, o + i * 0.34); }); return 2.4; }, { ph: 1 }],
  ], { body: 17, sting: 0.88 }),
  // ---------------- 폭풍의 탑 ----------------
  foe('magnemite', 80, 40, 'keep', 'volt', 2, [
    ['spark', 'thundershock', 3, 0, 280, 1.7, (g, c) => { g.pose('shoot', 0.9, g.aim()); rep(c, 0.45, 3, 0.2, () => g.shot('spark', g.me.x, g.me.y, g.aim(0.12), 220, 5, 8)); return 1.2; }],
    ['bolt', 'thunderbolt', 2, 40, 300, 2.1, (g) => { const [x, y] = g.lead(0.35); g.pose('charge', 0.8); g.circ('bolt', x, y, 27, 0.85, 12); return 1.1; }]], { float: true }),
  foe('voltorb', 76, 54, 'chase', 'volt', 2, [
    ['roll', 'rollout', 3, 30, 240, 1.4, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.5, v: 300, past: 90, anim: 'rotate' })],
    ['pop', 'selfdestruct', 1, 0, 56, 1.9, (g, _c, f) => { g.pose('charge', 0.95); g.circ('blast', f.x, f.y, 54, 0.95, 14); return 1.3; }]]),
  foe('electrike', 80, 74, 'circle', 'volt', 2, [
    ['fang', 'thunderfang', 3, 0, 220, 1.3, (g, c) => g.rush(c, 0, { dmg: 11, tell: 0.5, v: 350, past: 30 })],
    ['sparks', 'spark', 2, 30, 230, 1.6, (g, c) => { g.pose('shoot', 0.7, g.aim()); c.at(0.45, () => g.fan('spark', 3, 0.55, g.aim(), 190, 5, 8)); return 0.9; }]]),
  foe('emolga', 62, 70, 'flit', 'volt', 2, [
    ['swoop', 'acrobatics', 3, 0, 200, 1.4, (g, c) => g.rush(c, 0, { dmg: 10, tell: 0.5, v: 340, past: 60 })],
    ['ball', 'electroball', 2, 60, 280, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.shot('orb', g.me.x, g.me.y, g.aim(), 115, 7, 10, { turn: 0.9, live: 3 })); return 0.95; }]], { float: true, body: 9 }),
  foe('rufflet', 86, 56, 'circle', 'wind', 2, [
    ['wing', 'wingattack', 3, 40, 220, 1.6, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.arc('cut', a, 0.55, 0.6, 10, { rv: 175, live: 0.75 }); return 1; }],
    ['dive', 'aerialace', 2, 0, 190, 1.5, (g, c) => g.rush(c, 0, { dmg: 11, tell: 0.5, v: 340, past: 50 })]], { float: true }),
  foe('shinx', 84, 60, 'chase', 'volt', 2, [
    ['bite', 'bite', 3, 0, 58, 1.2, (g) => { const a = g.aim(); g.pose('attack', 0.6, a); g.cone('claw', a, 0.75, 52, 0.5, 10); return 0.9; }],
    ['charge', 'charge', 2, 0, 130, 2, (g, _c, f) => { g.pose('charge', 0.8); g.ring('wave', f.x, f.y, 0.8, 9, { rv: 100, live: 0.9 }); return 1.3; }, { wide: true }]]),
  foe('klink', 106, 26, 'keep', 'steel', 3, [
    ['gear', 'geargrind', 3, 0, 300, 1.8, (g, c) => { const a = g.aim(); g.pose('attack', 0.7, a); c.at(0.45, () => { for (const d of [-1, 1]) g.shot('disc', g.me.x, g.me.y, a + d * 0.6, 200, 7, 11, { bend: -d * 1.3, live: 2.2 }); }); return 1.1; }],
    ['beam', 'chargebeam', 2, 0, 340, 2.1, (g, _c, f) => { const a = g.aim(); g.pose('charge', 1.1, a); g.line('beam.volt', f.x, f.y, a, 16, 0.9, 13, { live: 0.35, len: 320 }); return 1.5; }]], { float: true, body: 11 }),
  foe('drifloon', 96, 36, 'flit', 'ghost', 2, [
    ['wind', 'ominouswind', 3, 0, 240, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.fan('dorb', 3, 0.8, g.aim(), 130, 6, 9)); return 1; }],
    ['burst', 'explosion', 1, 0, 60, 2.2, (g, _c, f) => { g.pose('charge', 1.05); g.circ('blast', f.x, f.y, 62, 1.05, 15); return 1.4; }, { wide: true }]], { float: true, body: 11 }),
  foe('joltik', 58, 62, 'chase', 'bug', 1, [
    ['web', 'electroweb', 2, 40, 220, 2.2, (g) => { const [x, y] = g.lead(0.2); g.pose('shoot', 0.6, g.aim()); g.pool('pool.volt', x, y, 30, 3.4, 6, { tell: 0.8, slow: 1 }); return 0.9; }],
    ['sting', 'bugbite', 3, 0, 180, 1.3, (g, c) => g.rush(c, 0, { dmg: 9, tell: 0.5, v: 300, past: 20 })]], { body: 8 }),
  boss('ampharos', '폭풍을 부르는 등불', 2100, 36, 'keep', 'volt', ['전룡의 꼬리 끝이 번개구름을 불러 모은다!', '전룡의 등불이 온 하늘을 하얗게 밝혔다!'], [
    ['thunder', 'thunder', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.3); rep(c, 0.3, f.phase ? 10 : 7, 0.2, i => { const [x, y] = i % 2 ? g.near(g.rnd(30, 130)) : g.lead(0.35); g.circ('bolt', x, y, 30, 0.85, 14); }); return 2.5; }],
    ['volley', 'chargebeam', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.5, g.aim()); rep(c, 0.4, f.phase ? 6 : 4, 0.24, i => { g.me.face = g.aim(); g.fan('spark', i % 2 ? 3 : 4, 0.7, g.aim(), 215, 6, 11); }); return 2.1; }],
    ['discharge', 'discharge', 3, 0, 500, 1.1, (g, _c, f) => { g.pose('charge', 1.5); for (let i = 0; i < (f.phase ? 3 : 2); i++) g.ring('wave', f.x, f.y, 0.7 + i * 0.6, 13, { rv: 140, live: 2, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }, { p: g.rnd(-PI, PI), w: 0.45 }] }); return 2.6; }],
    ['tail', 'dragontail', 4, 0, 100, 0.9, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('swing', 1.1, a); g.line('slash', f.x, f.y, a - d * 1.3, 30, 0.7, 15, { len: 110, spin: d * 4.2, live: 0.62, tick: 9 }); return 1.6; }],
    ['beacon', 'zapcannon', 2, 0, 500, 1.2, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 2.2, a); g.line('beam', f.x, f.y, a - d * 0.8, 26, 1, 17, { len: 480, spin: d * 1.2, live: 1.5, tick: 0.7 }); g.line('beam', f.x, f.y, a - d * 0.8 + PI, 26, 1, 17, { len: 480, spin: d * 1.2, live: 1.5, tick: 0.7 }); return 3; }, { ph: 1 }],
  ], { body: 20, sting: 1.3 }),
  boss('braviary', '폭풍을 가르는 큰 날개', 1900, 78, 'circle', 'wind', ['워글이 탑 꼭대기에서 날개를 펼치고 내려다본다!', '워글의 날갯짓에 탑이 통째로 울린다!'], [
    ['swoop', 'bravebird', 4, 60, 500, 0.8, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 3 : 2); i++) t = g.rush(c, t ? t - 0.15 : 0, { dmg: 15, tell: i ? 0.5 : 0.65, v: 480, w: 40, past: 130 }); return t; }],
    ['blades', 'airslash', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.2, g.aim()); rep(c, 0.4, f.phase ? 4 : 3, 0.3, i => { const a = g.aim(); g.me.face = a; for (const d of i % 2 ? [-0.25, 0.25] : [-0.5, 0, 0.5]) g.shot('blade', g.me.x, g.me.y, a + d, 225, 8, 12); }); return 1.9; }],
    ['gale', 'hurricane', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1); rep(c, 0.3, f.phase ? 5 : 3, 0.3, () => { const [x, y] = g.lead(0.3); g.pool('zone', x, y, 36, 3, 8, { tell: 0.9 }); }); return 2; }],
    ['talon', 'crushclaw', 3, 0, 120, 0.9, (g, c) => { for (let i = 0; i < 2; i++) c.at(i * 0.55, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw', a, 0.85, 84, 0.5, 15); }); return 1.7; }],
    ['tempest', 'skyattack', 2, 0, 500, 1.3, (g, c, f) => { g.pose('charge', 0.5); g.fx('dive', f.x, f.y); f.airTo = 1; g.say('워글이 하늘 높이 날아올랐다!'); for (let i = 0; i < 4; i++) c.at(0.6 + i * 0.75, () => { const [x, y] = g.lead(0.25); g.circ('slam', x, y, 52, 0.7, 16); if (i === 3) c.at(0.6 + i * 0.75 + 0.64, () => { g.me.x = x; g.me.y = y; g.me.airTo = 0; g.pose('attack', 0.5); g.around('feather', 10, 150, 6, 10); }); }); return 0.6 + 4 * 0.75 + 0.6; }, { ph: 1 }],
  ], { body: 20, float: true, sting: 0.88 }),
  ...MORE,
  ...NEW,
]);
void atan2;

/** What a 정예 has over the others of its kind, besides more health and harder blows (shown over its head). */
export const ELITES: Record<string, { ko: string; say: string; tint: string }> = {
  quick: { ko: '날쌘', say: '움직임도 공격도 훨씬 빠르다.', tint: '#8fe8ff' },
  tough: { ko: '단단한', say: '받는 피해가 크게 줄어든다.', tint: '#cfd6e6' },
  spiky: { ko: '가시 돋친', say: '몇 초마다 몸 둘레에 가시를 세운다. 붙어 있지 말자.', tint: '#b4e060' },
  split: { ko: '분열하는', say: '쓰러지면 작은 둘로 갈라진다.', tint: '#ffa8dc' },
  blast: { ko: '폭발하는', say: '쓰러진 자리가 잠시 뒤에 터진다. 물러나자.', tint: '#ff8a3a' },
  guard: { ko: '수호하는', say: '곁에 있는 다른 적이 받는 피해를 줄여 준다. 먼저 쓰러뜨리자.', tint: '#ffe07a' },
};
export const ELITE_IDS = Object.keys(ELITES);
/** What the small ones with a job are called. */
export const ROLES: Record<string, { ko: string; say: string }> = { call: { ko: '소환', say: '동료를 불러낸다. 먼저 쓰러뜨리면 더 부르지 못한다.' }, charge: { ko: '돌진', say: '방을 가로질러 달려든다. 벽에 부딪히면 잠시 어지러워한다.' }, snipe: { ko: '저격', say: '멀리서 겨눈다. 선이 멈춘 뒤에 옆으로 비키자.' } };

export interface ZoneDef { id: ZoneId; ko: string; foes: string[]; bosses: string[]; bgm: string; bossBgm: string; bulk: number; sting: number; say: string }
/** A run goes through `RUN_ZONES` of the zones, in an order of its own, so how hard a room is belongs to its PLACE in the run, not to the zone: `hpk` / `pow` = how sturdy / strong the small ones are there
 * (next to the first zone's own foes), `boss` / `bossPow` = the 우두머리's HP and strength, `budget` = what one wave may cost. A zone's `bulk` / `sting` say how sturdy / strong its own foes are by themselves
 * (HP a cost point, the damage of an attack; the first zone = 1), so they are taken out again; a 우두머리's own `sting` likewise (MAZEPROBE=1 in tests/maze.test.ts measures who is hurt how much by whom at
 * each place; MAZEBAL=1 balances the whole). */
export const RUN_ZONES = 4;
export const TIERS = [{ hpk: 1, pow: 1.05, boss: 1920, bossPow: 0.48, budget: 6 }, { hpk: 1.59, pow: 1.2, boss: 3420, bossPow: 0.77, budget: 7.5 }, { hpk: 2.44, pow: 1.6, boss: 5430, bossPow: 1.23, budget: 9 }, { hpk: 3.15, pow: 2.05, boss: 8940, bossPow: 1.54, budget: 10.5 }];
export const ZONES: ZoneDef[] = [
  { id: 'wood', ko: '속삭이는 숲', foes: ['shroomish', 'combee', 'bellsprout', 'hoothoot', 'paras', 'venonat', 'seedot', 'nuzleaf', 'spinarak', 'hoppip'], bosses: ['heracross', 'victreebel'], bgm: 'forest', bossBgm: 'battle_wild_strong', bulk: 1, sting: 1, say: '나뭇잎 사이로 낯선 울음소리가 들려온다.' },
  { id: 'cave', ko: '별수정 동굴', foes: ['zubat', 'geodude', 'sableye', 'aron', 'mawile', 'snorunt', 'nosepass', 'carbink', 'machop'], bosses: ['steelix', 'gigalith'], bgm: 'cave', bossBgm: 'battle_legendary_regis_g5', bulk: 1.12, sting: 1, say: '수정이 희미한 빛을 내며 숨을 쉬고 있다.' },
  { id: 'fort', ko: '잿불 요새', foes: ['numel', 'houndour', 'magmar', 'ponyta', 'marowak', 'torkoal', 'growlithe', 'slugma', 'darumaka'], bosses: ['magmortar', 'houndoom'], bgm: 'volcano', bossBgm: 'battle_legendary_entei', bulk: 1.27, sting: 1.21, say: '식지 않은 재 위로 뜨거운 바람이 분다.' },
  { id: 'rift', ko: '시공의 틈', foes: ['beldum', 'duskull', 'misdreavus', 'absol', 'bronzor', 'chimecho', 'natu', 'elgyem', 'golett'], bosses: ['dusknoir', 'metagross'], bgm: 'space', bossBgm: 'battle_legendary_giratina', bulk: 1.26, sting: 1.43, say: '발밑의 별빛이 거꾸로 흐른다. 이곳에는 위도 아래도 없다.' },
  { id: 'lake', ko: '얼어붙은 호수', foes: ['spheal', 'snover', 'cubchoo', 'bergmite', 'vanillite', 'delibird', 'sneasel', 'seel', 'smoochum'], bosses: ['walrein', 'weavile'], bgm: 'ice_cave', bossBgm: 'battle_legendary_kyurem', bulk: 1.2, sting: 1, say: '얼음 밑에서 무언가가 천천히 헤엄치고 있다.' },
  { id: 'tower', ko: '폭풍의 탑', foes: ['magnemite', 'voltorb', 'electrike', 'emolga', 'rufflet', 'shinx', 'klink', 'drifloon', 'joltik'], bosses: ['ampharos', 'braviary'], bgm: 'mountain', bossBgm: 'battle_legendary_raikou', bulk: 1.15, sting: 1.1, say: '번개가 칠 때마다 발밑의 돌이 낮게 운다.' },
  { id: 'dune', ko: '모래에 묻힌 유적', foes: [...NEW_ZONE_FOES.dune], bosses: [...NEW_ZONE_BOSSES.dune], bgm: 'desert', bossBgm: 'battle_legendary_regis_g6', bulk: 1.28, sting: 1.1, say: '모래가 흘러내리는 소리 사이로 무언가 기어 다닌다.' },
  { id: 'grave', ko: '달 없는 묘지', foes: [...NEW_ZONE_FOES.grave], bosses: [...NEW_ZONE_BOSSES.grave], bgm: 'graveyard', bossBgm: 'battle_legendary_dusk_dawn', bulk: 1.22, sting: 1.22, say: '묘비 사이로 푸른 불빛이 하나둘 켜진다.' },
  { id: 'deep', ko: '가라앉은 신전', foes: [...NEW_ZONE_FOES.deep], bosses: [...NEW_ZONE_BOSSES.deep], bgm: 'seabed', bossBgm: 'battle_legendary_lugia', bulk: 1.24, sting: 1.25, say: '기둥 사이로 물결이 일렁이고, 발소리가 멀리까지 울린다.' },
];
/** The mean HP of a zone's 우두머리: each keeps its own share of what a place asks for. */
for (const z of ZONES) { z.foes.push(...(MORE_FOES[z.id] ?? [])); z.bosses.push(...(MORE_BOSSES[z.id] ?? [])); }
export const bossMean = (z: ZoneDef) => z.bosses.reduce((s, b) => s + DEFS[b]!.hp, 0) / z.bosses.length;
