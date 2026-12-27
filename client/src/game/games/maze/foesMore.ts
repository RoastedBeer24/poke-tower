// 시공의 미궁, the second set (2026-12): three small ones a zone that are there for something (소환: calls others to its side, 돌진: runs through the room and is dazed by a wall,
// 저격: a line from afar that follows the hero, then holds still before it lands), and six more 우두머리 a zone (eight in all). Written like foes.ts; the shared pieces are in foeKit.ts.
// Damage is of a hero's 100 HP on the first zone, like there; `sting` of a 우두머리 = how dangerous it is by itself (MAZEDUEL=1 in tests/maze.test.ts measures it).
import type { FoeDef } from './engine';
import type { ZoneId } from './rooms';
import { rep, PI, TAU } from '../../legend/kit';
import { boss, calls, dive, foe, lanes, leap, rain, rows, rushes, spiral, swing } from './foeKit';

const { sin, cos } = Math;

export const MORE: [string, FoeDef][] = [
  // ================= 속삭이는 숲 =================
  foe('illumise', 62, 44, 'keep', 'bug', 3, [
    calls('sweetscent', 'combee'),
    ['light', 'signalbeam', 2, 0, 240, 2, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.fan('orb', 3, 0.5, g.aim(), 130, 6, 8)); return 1; }]], { float: true, role: 'call', keep: 190, body: 9 }),
  foe('scyther', 80, 62, 'circle', 'bug', 3, [
    ['charge', 'xscissor', 3, 100, 460, 2.7, (g, c) => g.charge(c, { dmg: 10 })],
    ['slash', 'furycutter', 2, 0, 62, 1.3, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw', a, 0.8, 54, 0.5, 10); return 0.9; }]], { role: 'charge', body: 11 }),
  foe('yanma', 58, 60, 'keep', 'wind', 2, [
    ['snipe', 'sonicboom', 3, 130, 560, 3, (g) => g.snipe({ dmg: 9 })],
    ['buzz', 'bugbuzz', 2, 0, 110, 1.8, (g, _c, f) => { g.pose('charge', 0.7); g.ring('wave', f.x, f.y, 0.8, 8, { rv: 95, live: 0.9 }); return 1.2; }, { wide: true }]], { float: true, role: 'snipe', keep: 250, body: 9 }),

  boss('shiftry', '바람을 부르는 잎사귀 부채', 1500, 66, 'circle', 'grass', ['다탱구가 잎사귀 부채를 활짝 펼쳤다!', '다탱구의 부채질에 숲 전체가 술렁인다!'], [
    ['gale', 'razorwind', 3, 0, 500, 0.9, (g, c, f) => { const a = g.aim(); g.pose('swing', 1, a); for (const d of f.phase ? [-0.85, 0, 0.85] : [-0.45, 0.45]) g.arc('cut.wind', a + d, 0.26, 0.7, 13, { rv: 200, live: 1.3 }); c.at(1.15, () => { const b = g.aim(); for (const d of f.phase ? [-0.42, 0.42] : [0]) g.arc('cut.wind', b + d, 0.26, 0.65, 13, { rv: 200, live: 1.3 }); }); return 2.3; }],
    ['feint', 'feintattack', 3, 0, 420, 0.9, (g, c, f) => { const n = f.phase ? 3 : 2; g.pose('charge', 0.35); for (let i = 0; i < n; i++) c.at(0.35 + i * 0.7, () => { const [x, y] = g.near(46); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.6, a); g.cone('claw.dark', a, 0.8, 62, 0.5, 14); }); return 0.35 + n * 0.7 + 0.4; }],
    ['storm', 'leafstorm', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.5); return spiral(g, c, 0.4, f.phase ? 10 : 8, 0.15, 'leaf', 4, 145, 5, 9, 0.27) + 0.7; }],
    ['blade', 'leafblade', 3, 60, 460, 0.9, (g, c, f) => rushes(g, c, f.phase ? 3 : 2, { dmg: 15, tell: 0.5, v: 430, past: 120 })],
    ['typhoon', 'hurricane', 2, 0, 500, 1.2, (g, c, f) => { g.pose('charge', 2.2); g.say('다탱구가 큰 바람을 불러들인다!'); g.circ('vortex.wind', f.x, f.y, 38, 0.5, 13, { live: 1.9, tick: 0.8, pull: 82, pullR: 250 }); c.at(2.3, () => g.ring('wave.wind', g.me.x, g.me.y, 0.3, 13, { rv: 175, live: 1.6 })); return 3.2; }, { ph: 1 }],
  ], { body: 18, sting: 1.07 }),
  boss('ariados', '숲 천장에서 실을 잣는 사냥꾼', 1400, 40, 'keep', 'poison', ['아리아도스가 머리 위에서 실을 타고 내려왔다!', '아리아도스가 방 전체에 실을 둘러쳤다!'], [
    ['web', 'stringshot', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.2, g.aim()); rep(c, 0.3, f.phase ? 5 : 3, 0.32, () => { const [x, y] = g.lead(0.3); g.pool('zone.normal', x, y, 32, 4.5, 0, { tell: 0.6, slow: 1.4 }); g.circ('blast.poison', x, y, 28, 1.15, 12); }); return 1.9; }],
    ['needles', 'pinmissile', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.5, g.aim()); rep(c, 0.5, 3, 0.38, () => { const a = g.aim(0.1); g.me.face = a; g.fan('needle', f.phase ? 7 : 5, 1.15, a, 190, 4, 9); }); return 2; }],
    ['pounce', 'bounce', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 2 : 1, 1, 'slam.bug', 52, 0.75, 15, () => g.around('needle', 10, 150, 4, 9), undefined, 0.7)],
    ['cross', 'crosspoison', 3, 0, 300, 0.9, (g, c, f) => { g.pose('attack', 1, g.aim()); const X = () => { const [x, y] = g.lead(0.2); for (const q of [PI / 4, -PI / 4]) g.line('slash.poison', x - cos(q) * 92, y - sin(q) * 92, q, 22, 0.72, 14, { len: 184, spin: 1e-6 }); g.pool('pool.poison', x, y, 26, 3, 6, { tell: 0.8 }); }; X(); if (f.phase) c.at(0.9, X); return f.phase ? 2 : 1.4; }],
    ['cage', 'spiderweb', 2, 0, 500, 1.2, (g, c) => { g.pose('charge', 2); const [x, y] = g.lead(0); for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU; g.pool('zone.normal', x + cos(q) * 84, y + sin(q) * 72, 26, 5, 0, { tell: 0.6, slow: 1.6 }); } rep(c, 1, 3, 0.55, i => g.around('needle', 12, 160, 4, 10, {}, i * 0.26)); return 3; }, { ph: 1 }],
  ], { body: 17, sting: 0.6 }),
  boss('noctowl', '밤눈 밝은 숲의 현자', 1450, 60, 'circle', 'wind', ['야부엉의 두 눈이 어둠 속에서 빛난다!', '야부엉이 고개를 거꾸로 돌려 이쪽을 꿰뚫어 본다!'], [
    ['dive', 'skyattack', 3, 60, 500, 0.9, (g, c, f) => rushes(g, c, f.phase ? 4 : 3, { dmg: 14, tell: 0.45, v: 430, past: 100 }, 0.7)],
    ['hypno', 'hypnosis', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); rep(c, 0, f.phase ? 4 : 3, 0.55, () => { const [x, y] = g.lead(0.1); g.ring('wave.psy', x, y, 0.7, 12, { r0: 8, rv: 85, live: 1.1 }); }); return 2.4; }],
    ['wings', 'airslash', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.2, g.aim()); rep(c, 0, f.phase ? 4 : 3, 0.42, i => { const a = g.aim() + (i % 3 - 1) * 0.5; g.arc('cut', a, 0.5, 0.5, 12, { rv: 190, live: 1.2 }); }); return 1.9; }],
    ['gaze', 'extrasensory', 3, 0, 500, 1, (g, c, f) => { let t = g.snipe({ dmg: 15, look: 'beam.psy', w: 16, tell: 1.05, lock: 0.5 }); if (f.phase) t = g.snipe({ dmg: 15, look: 'beam.psy', w: 16, tell: 0.95, lock: 0.5, t: 1.25, c }); return t + 0.2; }],
    ['moon', 'moonblast', 2, 0, 500, 1.2, (g, c) => { g.pose('charge', 1.8); rep(c, 0.3, 4, 0.36, i => { const q = g.aim() + (i % 2 ? 1 : -1) * 1.1; g.shot('orb.moon', g.me.x + cos(q) * 30, g.me.y + sin(q) * 30, g.aim(), 140, 9, 13, { turn: 0.9, live: 3.2 }); }); c.at(1.3, () => g.around('feather', 12, 150, 5, 10)); return 2.7; }, { ph: 1 }],
  ], { body: 17, float: true, sting: 1.07 }),
  boss('breloom', '포자를 뿌리는 숲의 권투 선수', 1500, 70, 'chase', 'fight', ['버섯모가 꼬리를 땅에 박고 주먹을 쥐었다!', '버섯모의 갓에서 포자가 쏟아져 나온다!'], [
    ['mach', 'machpunch', 4, 60, 420, 0.8, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) { const t0 = g.rush(c, t, { dmg: 13, tell: i ? 0.45 : 0.55, v: 480, past: 26 }); c.at(t0 - 0.2, () => { const a = g.aim(); g.pose('attack', 0.6, a); g.cone('slam', a, 0.7, 82, 0.45, 14); }); t = t0 + 0.4; } return t + 0.3; }],
    ['combo', 'forcepalm', 3, 0, 110, 0.8, (g, c, f) => { const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(i * 0.45, () => { const a = g.aim(0.1); g.pose('attack', 0.42, a); g.cone('slam', a, 0.5 + i * 0.1, 70 + i * 12, 0.42, 11); g.go(g.me.x + cos(a) * 22, g.me.y + sin(a) * 22, 80); }); return n * 0.45 + 0.4; }],
    ['spore', 'spore', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.2); g.circ('bloom.grass', f.x, f.y, 76, 1.05, 14); rep(c, 0.2, f.phase ? 4 : 3, 0.3, () => { const [x, y] = g.lead(0.3); g.pool('zone.grass', x, y, 34, 4.5, 4, { tell: 0.8, slow: 1.5 }); }); return 1.9; }],
    ['seeds', 'seedbomb', 3, 60, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); return rain(g, c, 0.3, f.phase ? 9 : 6, 0.17, 'blast.grass', 30, 0.85, 13) + 0.9; }],
    ['focus', 'focuspunch', 2, 0, 260, 1.3, (g, _c) => { const a = g.aim(); g.pose('charge', 1.5, a); g.say('버섯모가 기를 모으고 있다! 정면을 피하자!'); g.cone('slam', a, 0.85, 200, 1.5, 22); return 2.3; }, { ph: 1, big: true }],
  ], { body: 16, sting: 0.6 }),
  boss('vespiquen', '벌집을 다스리는 여왕', 1500, 38, 'keep', 'bug', ['비퀸이 날개를 떨어 벌집을 깨웠다!', '비퀸의 명령에 온 벌 떼가 날아올랐다!'], [
    ['order', 'attackorder', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1); g.fx('call', f.x, f.y, 52); c.at(0.8, () => g.call('combee', 2, f.phase ? 4 : 3)); c.at(1, () => g.fan('needle', 5, 0.9, g.aim(), 180, 4, 9)); return 1.6; }, { can: (g, f) => g.kids(f) < (f.phase ? 3 : 2) }],
    ['buzz', 'bugbuzz', 3, 0, 500, 1, (g, _c, f) => { g.pose('charge', 1.6); for (let i = 0; i < (f.phase ? 3 : 2); i++) g.ring('wave', f.x, f.y, 0.7 + i * 1.05, 12, { rv: 135, live: 2, gaps: [{ p: g.rnd(-PI, PI), w: 0.6 }] }); return f.phase ? 3.7 : 2.7; }],
    ['sting', 'pinmissile', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); rep(c, 0.4, f.phase ? 10 : 7, 0.15, i => { const a = g.aim(0.25) + (i % 2 ? 0.1 : -0.1); g.me.face = a; g.shot('needle', g.me.x, g.me.y, a, 225, 4, 9); }); return 2.2; }],
    ['gems', 'powergem', 3, 0, 500, 1, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.8, a); for (const d of [-0.5, 0, 0.5]) g.line('beam.fire', f.x, f.y, a + d, 14, 0.95, 13, { len: 460 }); c.at(0.9, () => { const b = g.aim(); for (const d of f.phase ? [-0.75, -0.25, 0.25, 0.75] : [-0.25, 0.25]) g.line('beam.fire', g.me.x, g.me.y, b + d, 14, 0.85, 13, { len: 460 }); }); return 2.4; }],
    ['royal', 'fellstinger', 2, 60, 500, 1.1, (g, c) => { let t = 0; for (let i = 0; i < 3; i++) { c.at(t, () => g.pool('zone.normal', g.me.x, g.me.y, 34, 4, 0, { tell: 0.4, slow: 1.4 })); t = g.rush(c, t, { dmg: 16, tell: i ? 0.5 : 0.7, v: 420, w: 44, past: 90 }) - 0.15; } return t + 0.4; }, { ph: 1 }],
  ], { body: 18, float: true, sting: 0.96 }),
  boss('venomoth', '달빛 가루를 뿌리는 날개', 1400, 60, 'flit', 'poison', ['도나리의 날개에서 반짝이는 가루가 흩날린다!', '도나리의 날갯짓이 가루 폭풍을 일으켰다!'], [
    ['powder', 'poisonpowder', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.4); rep(c, 0.2, f.phase ? 6 : 4, 0.34, () => { const [x, y] = g.lead(0.25); g.pool('pool.poison', x, y, 28, 4, 6, { tell: 0.75 }); }); return 1.9; }],
    ['beam', 'psybeam', 3, 0, 500, 1.1, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 2.1, a); g.line('beam.psy', f.x, f.y, a - d * 0.85, 20, 1, 14, { len: 460, spin: d * (f.phase ? 1.4 : 1.2), live: 1.3, tick: 0.7 }); return 2.7; }],
    ['wind', 'silverwind', 3, 0, 220, 1, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 1.6, a); for (let i = 0; i < (f.phase ? 5 : 4); i++) g.cone('breath', a + d * (i - 1.5) * 0.5, 0.34, 170, 0.6 + i * 0.24, 13, { live: 0.24 }); return 2.1; }],
    ['dance', 'quiverdance', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); return spiral(g, c, 0.3, f.phase ? 11 : 8, 0.16, 'orb.psy', 3, 140, 6, 10, 0.4) + 0.7; }],
    ['sleep', 'sleeppowder', 2, 0, 500, 1.2, (g, c) => { g.pose('charge', 2); const [x, y] = g.lead(0.1); g.pool('zone.grass', x, y, 92, 5, 0, { tell: 0.8, slow: 1.7 }); rep(c, 0.8, 6, 0.3, () => { const [p, q] = g.lead(0.2); g.circ('blast.poison', p, q, 30, 0.72, 13); }); return 3; }, { ph: 1 }],
  ], { body: 16, float: true, sting: 1.14 }),

  // ================= 별수정 동굴 =================
  foe('lunatone', 96, 34, 'keep', 'moon', 3, [
    calls('gravity', 'zubat'),
    ['moon', 'moonblast', 2, 0, 260, 2.1, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.5, () => g.shot('orb', g.me.x, g.me.y, g.aim(0.2), 120, 9, 11, { turn: 0.7, live: 3 })); return 1; }]], { float: true, role: 'call', keep: 200 }),
  foe('rhyhorn', 130, 44, 'chase', 'rock', 3, [
    ['charge', 'takedown', 3, 90, 460, 2.8, (g, c) => g.charge(c, { dmg: 11, v: 430, w: 30 })],
    ['stomp', 'bulldoze', 2, 0, 70, 1.6, (g, _c, f) => { g.pose('hop', 0.8); g.circ('slam', f.x, f.y, 52, 0.8, 12); return 1.1; }]], { role: 'charge', body: 13 }),
  foe('boldore', 120, 26, 'keep', 'rock', 3, [
    ['snipe', 'powergem', 3, 130, 560, 3.1, (g) => g.snipe({ dmg: 10, look: 'beam.fire', w: 12 })],
    ['shards', 'rockblast', 2, 0, 150, 1.9, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.5, () => g.fan('rock', 3, 0.7, g.aim(), 150, 6, 9)); return 1; }]], { role: 'snipe', keep: 240, body: 12 }),

  boss('crobat', '어둠을 가르는 네 장의 날개', 1700, 100, 'flit', 'poison', ['크로뱃이 소리 없이 천장에서 떨어져 내렸다!', '크로뱃의 날갯짓이 눈에 보이지 않을 만큼 빨라졌다!'], [
    ['cross', 'crosspoison', 4, 60, 500, 0.8, (g, c, f) => rushes(g, c, f.phase ? 5 : 4, { dmg: 13, tell: 0.4, v: 520, past: 90 }, 0.62)],
    ['sonic', 'supersonic', 3, 0, 500, 0.9, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.3, a); for (let i = -2; i <= 2; i++) g.arc('cut.wind', a + i * 0.52, 0.2, 0.65, 12, { rv: 230, live: 1.2 }); if (f.phase) c.at(1.1, () => { const b = g.aim(); for (let i = -2; i < 2; i++) g.arc('cut.wind', b + (i + 0.5) * 0.52, 0.2, 0.65, 12, { rv: 220, live: 1.2 }); }); return f.phase ? 2.6 : 1.6; }],
    ['venom', 'sludgebomb', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.3, g.aim()); rep(c, 0.3, f.phase ? 6 : 4, 0.26, i => { const [x, y] = g.lead(i % 2 ? 0.45 : 0.1); g.circ('blast.poison', x, y, 30, 0.72, 13); g.pool('pool.poison', x, y, 26, 3.2, 6, { tell: 0.78 }); }); return 2; }],
    ['blades', 'airslash', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.3, g.aim()); rep(c, 0.4, f.phase ? 3 : 2, 0.5, i => { const a = g.aim(); g.me.face = a; g.fan('blade', i % 2 ? 4 : 5, 1.2, a, 230, 7, 12); }); return 1.9; }],
    ['echo', 'echoedvoice', 2, 0, 500, 1.1, (g, c) => { g.pose('charge', 0.4); for (let i = 0; i < 3; i++) c.at(0.4 + i * 1.15, () => { const [x, y] = g.near(150); g.blink(x, y); g.pose('charge', 0.8); g.ring('wave.wind', g.me.x, g.me.y, 0.7, 13, { rv: 150, live: 1.6, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }] }); }); return 4; }, { ph: 1 }],
  ], { body: 16, float: true, sting: 1.11 }),
  boss('golem', '굴러 내려오는 산사태', 2000, 38, 'chase', 'rock', ['딱구리가 몸을 둥글게 말았다!', '딱구리의 몸이 붉게 달아오른다! 금방이라도 터질 것 같다!'], [
    ['roll', 'rollout', 4, 60, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 4 : 3); i++) t = g.rush(c, i ? t - 0.2 : 0, { dmg: 14 + i, tell: i ? 0.5 : 0.75, v: 340 + i * 50, w: 46, past: 130, anim: 'rotate' }); return t; }],
    ['quake', 'earthquake', 3, 0, 500, 1, (g, c, f) => { g.pose('hop', 0.8); g.circ('slam', f.x, f.y, 62, 0.8, 16); for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(0.9 + i * 1.1, () => g.ring('wave.ground', g.me.x, g.me.y, 0.4, 12, { rv: 145, live: 1.7 })); return f.phase ? 4.3 : 3.2; }],
    ['edge', 'stoneedge', 3, 0, 500, 1, (g, _c, f) => { g.pose('charge', 1); const n = f.phase ? 8 : 6, o = g.aim(); rows(g, Array.from({ length: n }, (_, i) => (i / n) * TAU), 6, 'spike', 19, 13, o); return 2; }],
    ['slide', 'rockslide', 3, 0, 500, 1, (g, c, f) => { g.pose('hop', 0.8); return rain(g, c, 0.3, f.phase ? 11 : 8, 0.16, 'fall', 28, 0.9, 13) + 1; }],
    ['boom', 'explosion', 2, 0, 500, 1.4, (g, c, f) => { g.pose('charge', 1.9); g.say('딱구리가 터지려 한다! 멀리 떨어지자!'); g.circ('blast.fire', f.x, f.y, 128, 1.9, 23); c.at(1.95, () => g.around('rock', 14, 170, 6, 11)); return 2.8; }, { ph: 1, big: true }],
  ], { body: 22, sting: 1.08 }),
  boss('aggron', '산 하나를 영토로 삼은 갑옷', 2100, 40, 'chase', 'steel', ['보스로라가 뿔로 바위를 들이받으며 포효했다!', '보스로라의 갑옷이 불꽃을 튀기며 갈라졌다!'], [
    ['head', 'headsmash', 4, 100, 500, 1, (g, c, f) => g.charge(c, { dmg: 19, v: 430, w: 50, len: 420, daze: 1.6, tell: 0.9, done: wall => { if (wall) for (let i = 0; i < (f.phase ? 7 : 4); i++) { const [x, y] = g.near(g.rnd(30, 140)); g.circ('fall.rock', x, y, 27, 0.9 + i * 0.1, 13); } } })],
    ['claws', 'metalclaw', 3, 0, 120, 0.9, (g, c, f) => { const n = f.phase ? 3 : 2; for (let i = 0; i < n; i++) c.at(i * 0.55, () => { const a = g.aim() + (i % 2 ? 0.45 : -0.45); g.pose('attack', 0.5, a); g.cone('claw', a, 0.75, 92, 0.5, 15); }); return n * 0.55 + 0.4; }],
    ['stomp', 'bulldoze', 3, 0, 500, 1, (g, _c, f) => { g.pose('hop', 0.85); g.circ('slam', f.x, f.y, 70, 0.85, 16); rows(g, f.phase ? [0, PI / 4, PI / 2, PI * 0.75, PI, -PI * 0.75, -PI / 2, -PI / 4] : [0, PI / 2, PI, -PI / 2], 6, 'spike.ground', 19, 13, g.aim(), 34, 0.95); return 2.2; }],
    ['burst', 'metalburst', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.4); const o = g.rnd(0, TAU); rep(c, 0.5, f.phase ? 4 : 3, 0.5, i => g.around('star.steel', 12, 150, 5, 11, {}, o + i * 0.26, 2)); return 2.6; }],
    ['beam', 'hyperbeam', 2, 0, 500, 1.3, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 2.4, a); g.say('보스로라가 입안 가득 빛을 모은다!'); g.line('beam.normal', f.x, f.y, a - d * 1, 30, 1.2, 18, { len: 480, spin: d * 1.3, live: 1.5, tick: 0.7 }); return 3.1; }, { ph: 1, big: true }],
  ], { body: 24, sting: 0.6 }),
  boss('probopass', '세 꼬마코를 거느린 나침반', 1900, 22, 'keep', 'rock', ['대코파스의 꼬마코들이 몸에서 떨어져 나왔다!', '대코파스의 자력이 방 전체를 끌어당긴다!'], [
    ['units', 'tripleunit', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const o = g.rnd(0, TAU); rep(c, 0.4, f.phase ? 6 : 3, 0.3, i => { const q = o + (i / 3) * TAU; g.shot('disc', g.me.x + cos(q) * 34, g.me.y + sin(q) * 30, g.aim(), 150, 8, 13, { turn: 0.8, live: 3.2 }); }); return f.phase ? 2.8 : 2; }],
    ['bombs', 'magnetbomb', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.3, g.aim()); return rain(g, c, 0.3, f.phase ? 7 : 5, 0.22, 'blast.steel', 32, 0.8, 13, 2) + 0.8; }],
    ['pull', 'gravity', 3, 0, 500, 1.1, (g, c, f) => { g.pose('charge', 2.2); g.circ('vortex.steel', f.x, f.y, 36, 0.5, 0, { live: 1.6, pull: f.phase ? 86 : 74, pullR: 250 }); g.circ('spike.steel', f.x, f.y, 84, 2, 17, { on: true }); c.at(2.1, () => g.around('rock', 10, 160, 6, 11)); return 2.9; }],
    ['rays', 'flashcannon', 3, 0, 500, 1, (g, c, f) => { const a = g.aim(); g.pose('shoot', 2, a); for (const d of [-0.5, 0, 0.5]) g.line('beam.steel', f.x, f.y, a + d, 16, 1, 14, { len: 460 }); c.at(0.95, () => { const b = g.aim(); for (const d of f.phase ? [-0.75, -0.25, 0.25, 0.75] : [-0.25, 0.25]) g.line('beam.steel', g.me.x, g.me.y, b + d, 16, 0.9, 14, { len: 460 }); }); return 2.6; }],
    ['lock', 'lockon', 2, 0, 500, 1.3, (g, _c) => { g.say('대코파스의 코가 이쪽을 똑바로 가리킨다!'); return g.snipe({ dmg: 21, look: 'beam.volt', w: 34, tell: 1.7, lock: 0.55 }) + 0.3; }, { ph: 1, big: true }],
  ], { body: 22, sting: 0.6 }),
  boss('machamp', '네 팔로 쏟아붓는 연타', 1900, 62, 'chase', 'fight', ['괴력몬이 네 주먹을 차례로 풀었다!', '괴력몬의 띠가 끊어졌다! 억누르던 힘이 쏟아진다!'], [
    ['dynamic', 'dynamicpunch', 3, 60, 460, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) { const t0 = g.rush(c, t, { dmg: 13, tell: 0.6, v: 430, past: 20 }); c.at(t0 - 0.25, () => g.circ('blast.fight', g.me.x, g.me.y, 62, 0.55, 16)); t = t0 + 0.4; } return t + 0.3; }],
    ['four', 'crosschop', 4, 0, 130, 0.9, (g, c, f) => { const a = g.aim(), d = g.side, n = f.phase ? 6 : 4; for (let i = 0; i < n; i++) c.at(i * 0.42, () => { const q = a + d * i * (PI / 2); g.pose('attack', 0.42, q); g.cone('slam', q, 0.8, 96, 0.44, 14); }); return n * 0.42 + 0.5; }],
    ['throw', 'rockthrow', 3, 80, 500, 0.9, (g, c, f) => { g.pose('attack', 1.3, g.aim()); rep(c, 0.4, f.phase ? 4 : 3, 0.36, i => { const a = g.aim(0.2); g.me.face = a; g.fan('rock', i % 2 ? 2 : 3, 0.5, a, 200, 7, 12); }); return 1.9; }],
    ['slam', 'superpower', 3, 0, 500, 1, (g, c, f) => { let t = leap(g, c, 0, 'slam', 58, 0.85, 16, (x, y) => g.ring('wave.fight', x, y, 0.45, 11, { rv: 145, live: 1.5 })); if (f.phase) t = leap(g, c, t + 0.7, 'slam', 58, 0.8, 16, (x, y) => g.ring('wave.fight', x, y, 0.45, 11, { rv: 145, live: 1.5 })); return t + 1; }],
    ['barrage', 'closecombat', 2, 0, 220, 1.2, (g, c) => { for (let i = 0; i < 7; i++) c.at(i * 0.34, () => { const a = g.aim(0.1) + (i % 2 ? 0.3 : -0.3); g.pose('attack', 0.34, a); g.cone('slam', a, 0.55, 84 + i * 8, i ? 0.4 : 0.6, 12); g.go(g.me.x + cos(a) * 26, g.me.y + sin(a) * 26, 90); }); return 7 * 0.34 + 0.7; }, { ph: 1 }],
  ], { body: 20, sting: 1.36 }),
  boss('excadrill', '땅속을 헤집는 강철 드릴', 1750, 60, 'chase', 'ground', ['몰드류가 발톱을 모아 드릴이 되었다!', '몰드류가 땅속을 미친 듯이 파헤치기 시작했다!'], [
    ['drill', 'drillrun', 4, 60, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 3 : 2); i++) { c.at(t, () => { const a = g.aim(0.15), x = g.me.x, y = g.me.y; for (let k = 1; k <= 6; k++) g.circ('spike.ground', x + cos(a) * k * 40, y + sin(a) * k * 40, 18, (i ? 0.5 : 0.7) + 0.5 + k * 0.07, 12); }); t = g.rush(c, t, { dmg: 15, tell: i ? 0.5 : 0.7, v: 500, w: 30, past: 110, anim: 'rotate' }) - 0.1; } return t + 0.5; }],
    ['burrow', 'dig', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 0.4); g.fx('dive', f.x, f.y); f.airTo = 1; const n = f.phase ? 9 : 7; let x = f.x, y = f.y; for (let i = 0; i < n; i++) c.at(0.5 + i * 0.26, () => { const h = [g.tg.x, g.tg.y] as const, d = Math.hypot(h[0] - x, h[1] - y), k = Math.min(1, 44 / Math.max(1, d)); x += (h[0] - x) * k; y += (h[1] - y) * k; g.circ(i === n - 1 ? 'slam.ground' : 'spike.ground', x, y, i === n - 1 ? 44 : 19, i === n - 1 ? 0.75 : 0.65, i === n - 1 ? 16 : 12); if (i === n - 1) c.at(0.5 + i * 0.26 + 0.7, () => { g.me.x = x; g.me.y = y; g.me.airTo = 0; g.pose('attack', 0.5); g.around('rock', 8, 150, 6, 10); }); }); return 0.5 + n * 0.26 + 1.1; }],
    ['claws', 'metalclaw', 3, 0, 130, 0.9, (g, c, f) => { const a = g.aim(), d = g.side; g.pose('attack', 0.5, a); g.cone('claw.steel', a - d * 0.5, 0.7, 86, 0.48, 14); c.at(0.5, () => { const b = g.aim(); g.pose('attack', 0.5, b); g.cone('claw.steel', b + d * 0.5, 0.7, 86, 0.48, 14); }); c.at(1, () => swing(g, g.me, 'slash.steel', 26, 96, 0.6, 14, d, f.phase ? 9 : 6.4, f.phase ? 0.7 : 0.5, 0)); return f.phase ? 2.5 : 2.3; }],
    ['tomb', 'sandtomb', 3, 0, 500, 1.1, (g, c, f) => { g.pose('charge', 1.8); const [x, y] = g.lead(0.2); g.circ('vortex.ground', x, y, 34, 0.5, 0, { live: 1.5, pull: f.phase ? 88 : 76, pullR: 190 }); g.circ('blast.ground', x, y, 58, 1.9, 17); c.at(1.95, () => g.fan('rock', 5, 1, g.aim(), 190, 6, 11)); return 2.6; }],
    ['fissure', 'fissure', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 2.6); g.say('몰드류가 땅을 가르려 한다!'); for (let i = 0; i < 3; i++) c.at(i * 0.7, () => { const [x, y] = g.lead(0.15), a = g.rnd(0, PI); g.line('lane.ground', x - cos(a) * 440, y - sin(a) * 440, a, 40, 1.15, 19, { len: 880, spin: 1e-6 }); }); return 3.3; }, { ph: 1, big: true }],
  ], { body: 18, sting: 1.12 }),

  // ================= 잿불 요새 =================
  foe('salandit', 86, 62, 'keep', 'poison', 3, [
    calls('nastyplot', 'slugma'),
    ['smog', 'smog', 2, 0, 230, 2, (g) => { const [x, y] = g.lead(0.2); g.pose('shoot', 0.6, g.aim()); g.pool('pool.poison', x, y, 28, 3, 6, { tell: 0.8 }); return 0.9; }]], { role: 'call', keep: 200 }),
  foe('pignite', 124, 54, 'chase', 'fire', 3, [
    ['charge', 'flamecharge', 3, 90, 460, 2.7, (g, c) => g.charge(c, { dmg: 11, v: 450 })],
    ['thrust', 'armthrust', 2, 0, 64, 1.4, (g, c) => { for (let i = 0; i < 2; i++) c.at(i * 0.5, () => { const a = g.aim(); g.pose('attack', 0.45, a); g.cone('slam.fight', a, 0.6, 56, 0.5, 10); }); return 1.4; }]], { role: 'charge', body: 12 }),
  foe('heatmor', 104, 40, 'keep', 'fire', 3, [
    ['snipe', 'firelash', 3, 130, 560, 3, (g) => g.snipe({ dmg: 11 })],
    ['lick', 'incinerate', 2, 0, 130, 1.8, (g) => { const a = g.aim(); g.pose('shoot', 0.8, a); g.cone('breath', a, 0.45, 120, 0.6, 11, { live: 0.3 }); return 1.1; }]], { role: 'snipe', keep: 240 }),

  boss('camerupt', '등에 화산 둘을 진 낙타', 2400, 26, 'keep', 'lava', ['폭타의 등에서 검은 연기가 솟아오른다!', '폭타의 두 화산이 한꺼번에 분화했다!'], [
    ['erupt', 'eruption', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.4); return rain(g, c, 0.3, f.phase ? 14 : 10, 0.15, 'fall', 30, 0.95, 14, 3, 30, 190) + 1; }],
    ['plume', 'lavaplume', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.2); const o = g.rnd(0, TAU), ring = (r: number, n: number, t: number) => { for (let i = 0; i < n; i++) { const q = o + (i / n) * TAU; g.pool('pool.lava', g.me.x + cos(q) * r, g.me.y + sin(q) * r * 0.85, 26, 3.2, 7, { tell: t }); } }; ring(70, 6, 0.7); c.at(0.6, () => ring(132, 9, 0.75)); if (f.phase) c.at(1.2, () => ring(196, 12, 0.8)); return 2.2; }],
    ['power', 'earthpower', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.4); rep(c, 0.2, f.phase ? 6 : 4, 0.36, () => { const [x, y] = g.lead(0.3); g.circ('pillar', x, y, 26, 0.8, 14, { live: 0.7 }); }); return 2.2; }],
    ['stampede', 'takedown', 3, 80, 500, 1, (g, c, f) => rushes(g, c, f.phase ? 2 : 1, { dmg: 17, tell: 0.75, v: 330, w: 56, past: 150 }, 0.9)],
    ['twin', 'overheat', 2, 0, 500, 1.3, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('charge', 2.6, a); g.say('폭타의 두 화산이 불기둥을 뿜는다!'); for (const q of [0, PI]) g.line('beam.fire', f.x, f.y, a + q - d * 1.1, 26, 1.2, 16, { len: 470, spin: d * 1.15, live: 1.7, tick: 0.7 }); return 3.3; }, { ph: 1, big: true }],
  ], { body: 22, sting: 0.87 }),
  boss('arcanine', '전설이라 불리는 불꽃의 질주', 2150, 96, 'circle', 'fire', ['윈디의 갈기가 불꽃처럼 나부낀다!', '윈디가 눈으로 좇을 수 없는 속도로 달리기 시작했다!'], [
    ['speed', 'extremespeed', 4, 60, 500, 0.8, (g, c, f) => rushes(g, c, f.phase ? 6 : 4, { dmg: 12, tell: 0.38, v: 600, past: 70 }, 0.62)],
    ['wheel', 'flamewheel', 3, 60, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 3 : 2); i++) { c.at(t + (i ? 0.5 : 0.7), () => { const a = g.me.face; g.line('lane.fire', g.me.x, g.me.y, a, 24, 0.5, 7, { len: 260, live: 2.4, tick: 0.6, floor: true, kb: 0 }); }); t = g.rush(c, t, { dmg: 14, tell: i ? 0.5 : 0.7, v: 460, past: 130, anim: 'rotate' }) - 0.1; } return t + 0.4; }],
    ['fang', 'firefang', 3, 0, 500, 0.9, (g, c, f) => { let t = leap(g, c, 0, 'slam.fire', 46, 0.6, 13); for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(t - 0.3 + i * 0.5, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw', a, 0.8, 84, 0.46, 14); }); t += (f.phase ? 3 : 2) * 0.5; return t + 0.3; }],
    ['wave', 'heatwave', 3, 0, 500, 1, (g, _c, f) => { g.pose('roar', 1.6, g.aim()); for (let i = 0; i < (f.phase ? 3 : 2); i++) g.ring('wave.fire', f.x, f.y, 0.7 + i * 1, 13, { rv: 150, live: 1.9, gaps: [{ p: g.rnd(-PI, PI), w: 0.6 }] }); return f.phase ? 3.6 : 2.7; }],
    ['blitz', 'flareblitz', 2, 100, 500, 1.2, (g, c) => g.charge(c, { dmg: 20, v: 520, w: 46, len: 430, tell: 0.9, daze: 1.5, done: () => { g.circ('blast.fire', g.me.x, g.me.y, 92, 0.5, 17); g.around('flame', 10, 170, 6, 11); } }), { ph: 1, big: true }],
  ], { body: 20, sting: 1.21 }),
  boss('rapidash', '불꽃 갈기를 휘날리는 외뿔', 2000, 110, 'flit', 'fire', ['날쌩마의 갈기가 높이 타올랐다!', '날쌩마의 발굽이 닿는 곳마다 불길이 인다!'], [
    ['bounce', 'bounce', 3, 0, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 4 : 3); i++) t = leap(g, c, t, 'slam.fire', 42, i ? 0.72 : 0.85, 14, (x, y) => g.pool('pool.lava', x, y, 28, 3, 7, { tell: 0.5 }), 0.08) + 0.05; return t + 0.3; }],
    ['trail', 'flamecharge', 3, 60, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 3 : 2); i++) { c.at(t + (i ? 0.45 : 0.65), () => g.line('lane.fire', g.me.x, g.me.y, g.me.face, 22, 0.45, 7, { len: 300, live: 2.6, tick: 0.6, floor: true, kb: 0 })); t = g.rush(c, t, { dmg: 13, tell: i ? 0.45 : 0.65, v: 520, past: 160 }) - 0.1; } return t + 0.4; }],
    ['horn', 'megahorn', 3, 0, 320, 1, (g, c, f) => { const stab = (t: number) => c.at(t, () => { const a = g.aim(); g.pose('charge', 0.95, a); g.line('slash', g.me.x, g.me.y, a, 20, 0.95, 17, { len: 270, reach: 270, track: 0.5, live: 0.2 }); }); stab(0); if (f.phase) stab(1.15); return f.phase ? 2.6 : 1.5; }],
    ['spin', 'firespin', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); const [x, y] = g.lead(0.1), ring = (r: number, n: number, t: number) => { for (let i = 0; i < n; i++) { const q = (i / n) * TAU; g.circ('pillar', x + cos(q) * r, y + sin(q) * r * 0.85, 22, t, 14, { live: 0.9 }); } }; ring(112, 12, 0.9); c.at(0.8, () => ring(62, 8, 0.8)); if (f.phase) c.at(1.6, () => g.circ('blast.fire', x, y, 44, 0.7, 15)); return f.phase ? 2.8 : 2.2; }],
    ['stampede', 'inferno', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 2.6); g.say('날쌩마가 불길을 끌며 방을 가로지른다!'); const a = g.rng.next() < 0.5 ? 0 : PI / 2; for (let i = 0; i < 7; i++) c.at(i * 0.3, () => { const k = i - 3; g.line('lane.fire', 480 - sin(a) * k * 84 - cos(a) * 440, 380 + cos(a) * k * 84 - sin(a) * 440, a, 34, 0.85, 16, { len: 880, spin: 1e-6 }); }); return 3.3; }, { ph: 1, big: true }],
  ], { body: 19, sting: 0.86 }),
  boss('magcargo', '식지 않는 용암 껍데기', 2400, 20, 'chase', 'lava', ['마그카르고의 껍데기 틈에서 용암이 끓는다!', '마그카르고의 껍데기가 부서지며 용암이 넘쳐흐른다!'], [
    ['ooze', 'lavaplume', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.4); rep(c, 0.2, f.phase ? 5 : 3, 0.4, () => { const [x, y] = g.lead(0.3); g.pool('pool.lava', x, y, 40, 6, 7, { tell: 0.8 }); }); return 2; }],
    ['shell', 'ancientpower', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); const o = g.rnd(0, TAU); rep(c, 0.5, f.phase ? 5 : 4, 0.42, i => g.around('rock', 14, 140, 6, 11, {}, o + i * 0.45, 3)); return 2.8; }],
    ['smog', 'clearsmog', 3, 0, 240, 1, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.4, a); g.cone('breath', a, 0.62, 190, 0.85, 14, { live: 0.35 }); if (f.phase) c.at(1.25, () => g.cone('breath', g.aim(), 0.5, 190, 0.85, 14, { live: 0.35 })); return f.phase ? 2.7 : 1.7; }],
    ['bombs', 'rockblast', 3, 60, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); rep(c, 0.3, f.phase ? 6 : 4, 0.3, i => { const [x, y] = g.lead(i % 2 ? 0.5 : 0.15); g.circ('fall', x, y, 30, 0.85, 14); g.pool('pool.lava', x, y, 26, 3, 7, { tell: 0.9 }); }); return 2.3; }],
    ['smash', 'shellsmash', 2, 0, 500, 1.3, (g, c, f) => { g.pose('charge', 1.2); g.say('마그카르고의 껍데기가 터져 나간다!'); g.circ('blast.fire', f.x, f.y, 86, 1.2, 18); for (let i = 0; i < 3; i++) c.at(1.25 + i * 0.45, () => g.around('flame', 12, 150 + i * 25, 6, 11, {}, i * 0.26)); return 3; }, { ph: 1, big: true }],
  ], { body: 20, sting: 0.99 }),
  boss('darmanitan', '불타오르는 주먹의 광전사', 2200, 70, 'chase', 'fire', ['불비달마가 가슴을 두드리며 날뛴다!', '불비달마의 눈썹이 폭발하듯 타올랐다!'], [
    ['hammer', 'hammerarm', 3, 0, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) t = leap(g, c, t, 'slam.fire', 56, 0.85, 17, (x, y) => g.ring('wave.fire', x, y, 0.45, 12, { rv: 145, live: 1.4 })) + 0.7; return t + 0.4; }],
    ['punch', 'firepunch', 4, 0, 110, 0.8, (g, c, f) => { const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(i * 0.44, () => { const a = g.aim(0.1); g.pose('attack', 0.42, a); g.cone('slam', a, 0.55 + i * 0.1, 78 + i * 10, 0.42, 12); g.go(g.me.x + cos(a) * 20, g.me.y + sin(a) * 20, 80); }); return n * 0.44 + 0.4; }],
    ['blitz', 'flareblitz', 3, 100, 500, 1, (g, c) => g.charge(c, { dmg: 18, v: 470, w: 44, len: 400, tell: 0.85, daze: 1.5, done: wall => { if (wall) g.circ('blast.fire', g.me.x, g.me.y, 70, 0.45, 15); } })],
    ['drum', 'bellydrum', 3, 0, 500, 1, (g, c, f) => { g.pose('roar', 1.6, g.aim()); return rain(g, c, 0.3, f.phase ? 12 : 8, 0.16, 'fall', 28, 0.9, 13) + 1; }],
    ['zen', 'psychic', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 3.6); g.say('불비달마가 눈을 감고 가만히 앉았다…!'); rep(c, 0.3, 6, 0.42, i => { const [x, y] = g.lead(i % 2 ? 0.45 : 0.15); g.circ('pillar.psy', x, y, 26, 0.82, 15, { live: 0.3 }); }); c.at(3.1, () => g.ring('wave.psy', g.me.x, g.me.y, 0.6, 12, { rv: 140, live: 1.8 })); return 4.2; }, { ph: 1 }],
  ], { body: 20, sting: 1.03 }),
  boss('turtonator', '등딱지에 폭약을 진 거북', 2350, 28, 'keep', 'fire', ['폭거북스가 등딱지를 이쪽으로 돌렸다!', '폭거북스의 등딱지 가시가 전부 붉게 달아올랐다!'], [
    ['trap', 'shelltrap', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); const n = f.phase ? 12 : 8, o = g.rnd(0, TAU), d = g.side; for (let i = 0; i < n; i++) { const q = o + d * (i / n) * TAU; g.circ('blast.fire', f.x + cos(q) * 96, f.y + sin(q) * 84, 34, 0.9 + i * 0.13, 14); } if (f.phase) c.at(1.2, () => { const [x, y] = g.lead(0.2); g.circ('blast.fire', x, y, 40, 0.8, 15); }); return 0.9 + n * 0.13 + 0.7; }],
    ['pulse', 'dragonpulse', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); rep(c, 0.5, f.phase ? 3 : 2, 0.6, () => g.shot('dorb.dragon', g.me.x, g.me.y, g.aim(), 120, 12, 15, { turn: 1, live: 4 })); return 2.2; }],
    ['flame', 'flamethrower', 3, 0, 240, 1, (g, c, f) => { const a = g.aim(), d = g.side, n = f.phase ? 9 : 6; g.pose('shoot', n * 0.26 + 0.6, a); for (let i = 0; i < n; i++) c.at(i * 0.26, () => { const q = a + d * (i - 1) * 0.7; g.me.face = q; g.cone('breath', q, 0.38, 170, 0.6, 14, { live: 0.24 }); }); return n * 0.26 + 1; }],
    ['tail', 'dragontail', 3, 0, 150, 0.9, (g, c, f) => { const d = g.side; swing(g, f, 'slash.dragon', 32, 128, 0.75, 16, d, 4.4, 0.65); if (f.phase) c.at(1.45, () => swing(g, g.me, 'slash.dragon', 32, 128, 0.7, 15, -d, 4.4, 0.65)); return f.phase ? 3 : 1.7; }],
    ['burst', 'mindblown', 2, 0, 500, 1.4, (g, c, f) => { g.pose('charge', 1.9); g.say('폭거북스의 등딱지가 터지려 한다! 멀리 떨어지자!'); g.circ('blast.fire', f.x, f.y, 134, 1.9, 23); c.at(1.95, () => { for (let i = 0; i < 6; i++) { const [x, y] = g.near(g.rnd(60, 180)); g.pool('pool.lava', x, y, 28, 3.5, 7, { tell: 0.6 }); } }); return 2.8; }, { ph: 1, big: true }],
  ], { body: 22, sting: 0.6 }),

  // ================= 시공의 틈 =================
  foe('yamask', 100, 40, 'keep', 'ghost', 3, [
    calls('grudge', 'duskull'),
    ['ball', 'shadowball', 2, 0, 260, 2, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.shot('dorb', g.me.x, g.me.y, g.aim(0.2), 135, 8, 12)); return 1; }]], { float: true, role: 'call', keep: 200 }),
  foe('honedge', 108, 58, 'circle', 'steel', 3, [
    ['charge', 'sacredsword', 3, 90, 460, 2.7, (g, c) => g.charge(c, { dmg: 12, v: 470, w: 22 })],
    ['cut', 'furycutter', 2, 0, 70, 1.3, (g, _c, f) => { swing(g, f, 'slash', 18, 72, 0.55, 12, g.side, 5, 0.48, 1.2); return 1.2; }]], { float: true, role: 'charge', body: 10 }),
  foe('sigilyph', 104, 50, 'keep', 'psy', 3, [
    ['snipe', 'psybeam', 3, 130, 560, 3, (g) => g.snipe({ dmg: 11 })],
    ['gust', 'airslash', 2, 0, 140, 1.7, (g) => { const a = g.aim(); g.pose('attack', 0.6, a); g.arc('cut', a, 0.6, 0.6, 11, { rv: 170, live: 0.75 }); return 0.9; }]], { float: true, role: 'snipe', keep: 250 }),

  boss('mismagius', '주문을 읊조리는 밤의 목소리', 2500, 60, 'flit', 'ghost', ['무우마직의 주문이 귓가에 맴돈다!', '무우마직의 목소리가 사방에서 한꺼번에 들려온다!'], [
    ['spell', 'mysticalfire', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.4, g.aim()); rep(c, 0.3, f.phase ? 5 : 3, 0.36, i => { const q = g.aim() + (i % 2 ? 1.2 : -1.2); g.shot('flame.bluefire', g.me.x + cos(q) * 26, g.me.y + sin(q) * 26, g.aim(), 150, 8, 13, { turn: 0.9, live: 3.2 }); }); return 2.2; }],
    ['chant', 'hex', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); return spiral(g, c, 0.4, f.phase ? 12 : 9, 0.15, 'note', 4, 130, 6, 11, 0.3) + 0.8; }],
    ['phantom', 'phantomforce', 3, 0, 500, 0.9, (g, c, f) => { const n = f.phase ? 4 : 3; g.pose('charge', 0.35); for (let i = 0; i < n; i++) c.at(0.35 + i * 0.62, () => { const [x, y] = g.near(130); g.blink(x, y); const a = g.aim(); g.pose('shoot', 0.5, a); c.at(0.35 + i * 0.62 + 0.3, () => g.fan('dorb', 3, 0.5, g.aim(), 170, 6, 12)); }); return 0.35 + n * 0.62 + 0.6; }],
    ['cross', 'powergem', 3, 0, 500, 1.1, (g, _c, f) => { const a = g.aim() + PI / 4, d = g.side; g.pose('charge', 2.4, a); for (let i = 0; i < 4; i++) g.line('beam.ghost', f.x, f.y, a + i * (PI / 2), 16, 1, 14, { len: 460, spin: d * (f.phase ? 0.95 : 0.75), live: 1.7, tick: 0.7 }); return 3; }],
    ['mirage', 'painsplit', 2, 0, 500, 1.2, (g, c) => { g.pose('charge', 2.4); g.say('무우마직의 모습이 여럿으로 갈라졌다!'); const [x, y] = g.lead(0), o = g.rnd(0, TAU); for (let i = 0; i < 6; i++) c.at(i * 0.3, () => { const q = o + (i / 6) * TAU * 2.5, px = x + cos(q) * 190, py = y + sin(q) * 160, h = g.lead(0.15); g.fx('blink', px, py); g.line('lane.ghost', px, py, Math.atan2(h[1] - py, h[0] - px), 22, 0.75, 15, { len: 420, spin: 1e-6 }); }); return 3; }, { ph: 1 }],
  ], { body: 17, float: true, sting: 1.27 }),
  boss('bronzong', '비를 부르는 옛 종', 3000, 24, 'keep', 'steel', ['동탁군이 낮게 울리기 시작했다!', '동탁군의 종소리가 시공을 뒤흔든다!'], [
    ['toll', 'heavyslam', 3, 0, 500, 1, (g, _c, f) => { g.pose('charge', 2.6); for (let i = 0; i < (f.phase ? 4 : 3); i++) g.ring('wave.steel', f.x, f.y, 0.75 + i * 0.85, 14, { rv: 130, live: 2.2, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }, { p: g.rnd(-PI, PI), w: 0.4 }] }); return f.phase ? 4.2 : 3.4; }],
    ['gyro', 'gyroball', 3, 0, 500, 1, (g, c, f) => { const a = g.aim(), d = g.side, T = f.phase ? 3 : 2.3; g.pose('rotate', T + 0.9, a); for (const q of [0, PI]) g.line('slash.steel', f.x, f.y, a + q + PI / 2, 22, 0.9, 14, { len: 150, spin: d * (f.phase ? 1.45 : 1.25), live: T, tick: 0.7, on: true }); rep(c, 0.9, Math.round(T / 0.3), 0.3, () => { const h = g.lead(0); g.go(h[0], h[1], 22); }); return T + 1.2; }],
    ['storm', 'raindance', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); return rain(g, c, 0.3, f.phase ? 11 : 8, 0.18, 'bolt', 27, 0.78, 14, 2) + 0.9; }],
    ['future', 'futuresight', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 2.2); const n = f.phase ? 7 : 5; rep(c, 0, n, 0.3, i => { const [x, y] = g.lead(0.1); g.circ('pillar.psy', x, y, 30, 2.1 - i * 0.3, 15, { live: 0.5 }); }); return 2.9; }],
    ['room', 'trickroom', 2, 0, 500, 1.3, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('charge', 2.8, a); g.say('동탁군이 시간을 비틀었다! 발이 무거워진다!'); const [x, y] = g.lead(0); g.pool('zone.psy', x, y, 120, 4.5, 0, { tell: 0.6, slow: 1.8 }); for (const q of [0, PI]) g.line('beam.steel', f.x, f.y, a + q + d * 1.2, 24, 1.3, 16, { len: 470, spin: -d * 1.05, live: 1.9, tick: 0.7 }); return 3.6; }, { ph: 1, big: true }],
  ], { body: 22, float: true, sting: 0.87 }),
  boss('xatu', '과거와 미래를 함께 보는 눈', 2500, 40, 'keep', 'psy', ['네이티오가 미동도 없이 이쪽을 바라본다!', '네이티오의 두 눈이 과거와 미래를 한꺼번에 비춘다!'], [
    ['future', 'futuresight', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.6); rep(c, 0, f.phase ? 6 : 4, 0.34, i => { const [x, y] = g.lead(0.95 - (i % 2) * 0.4); g.circ('pillar.psy', x, y, 28, 1.05, 15, { live: 0.5 }); }); return 2.4; }],
    ['past', 'ominouswind', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 2); const n = f.phase ? 9 : 6; rep(c, 0, n, 0.24, () => { const h = g.tg; g.circ('blast.ghost', h.x, h.y, 26, 0.9, 13); }); return n * 0.24 + 1.2; }],
    ['wings', 'airslash', 3, 0, 500, 0.9, (g, c, f) => { g.pose('attack', 1.3, g.aim()); rep(c, 0, f.phase ? 4 : 3, 0.45, i => { const a = g.aim(); for (const d of i % 2 ? [-0.3, 0.3] : [0]) g.arc('cut', a + d, 0.36, 0.55, 13, { rv: 200, live: 1.3 }); }); return 2.1; }],
    ['tele', 'teleport', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 0.4); let t = 0.4; for (let i = 0; i < (f.phase ? 3 : 2); i++) { const at = t; c.at(at, () => { const [x, y] = g.near(210); g.blink(x, y); g.snipe({ dmg: 15, w: 14, tell: 1, lock: 0.5 }); }); t += 1.3; } return t + 0.3; }],
    ['both', 'psychic', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 3); g.say('네이티오가 지나온 길과 나아갈 길을 함께 본다!'); rep(c, 0, 8, 0.3, i => { const h = g.tg, [x, y] = g.lead(0.9); g.circ('blast.ghost', h.x, h.y, 26, 0.9, 13); if (i % 2 === 0) g.circ('pillar.psy', x, y, 28, 1.05, 15, { live: 0.5 }); }); c.at(2.6, () => g.ring('wave.psy', g.me.x, g.me.y, 0.4, 13, { rv: 150, live: 1.8 })); return 3.8; }, { ph: 1 }],
  ], { body: 16, float: true, sting: 0.67 }),
  boss('golurk', '옛사람이 빚은 수호 거상', 3200, 38, 'chase', 'ground', ['골루그의 가슴 봉인이 희미하게 빛난다!', '골루그의 봉인이 풀렸다! 넘치는 힘을 주체하지 못한다!'], [
    ['fist', 'shadowpunch', 3, 60, 500, 0.9, (g, c, f) => { const a = g.aim(); g.pose('attack', 1.2, a); g.line('slash.ghost', f.x, f.y, a, 30, 0.8, 16, { len: 310 }); c.at(0.95, () => { const b = g.aim(); g.pose('attack', 0.8, b); g.line('slash.ghost', g.me.x, g.me.y, b, 30, 0.65, 16, { len: 310 }); }); if (f.phase) c.at(1.75, () => { const b = g.aim(); g.pose('attack', 0.8, b); for (const d of [-0.4, 0.4]) g.line('slash.ghost', g.me.x, g.me.y, b + d, 26, 0.65, 15, { len: 310 }); }); return f.phase ? 2.9 : 2.1; }],
    ['stomp', 'earthquake', 3, 0, 500, 1, (g, c, f) => { g.pose('hop', 0.85); g.circ('slam', f.x, f.y, 72, 0.85, 17); for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(0.95 + i * 1.1, () => g.ring('wave.ground', g.me.x, g.me.y, 0.4, 13, { rv: 145, live: 1.8, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }] })); return f.phase ? 4.4 : 3.3; }],
    ['fly', 'fly', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 3 : 2, 1.1, 'slam.ground', 60, 0.85, 17, (x, y) => g.ring('wave.ground', x, y, 0.6, 12, { rv: 125, live: 1.2 }))],
    ['hammer', 'hammerarm', 3, 0, 200, 1, (g, c, f) => { const a = g.aim(); g.pose('attack', 1, a); g.cone('slam', a, 0.95, 140, 0.85, 18); c.at(0.6, () => g.cone('slam', a + PI, 0.95, 140, 0.8, 18)); if (f.phase) c.at(1.5, () => g.circ('slam', g.me.x, g.me.y, 96, 0.7, 17)); return f.phase ? 2.7 : 1.9; }],
    ['unseal', 'hyperbeam', 2, 0, 500, 1.4, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('charge', 2.8, a); g.say('골루그의 가슴에서 빛이 쏟아져 나온다!'); for (const q of [0, PI]) g.line('beam.gold', f.x, f.y, a + q - d * 1.2, 28, 1.3, 18, { len: 480, spin: d * 1.35, live: 1.7, tick: 0.7 }); return 3.5; }, { ph: 1, big: true }],
  ], { body: 24, sting: 1.3 }),
  boss('beheeyem', '기억을 고쳐 쓰는 세 빛깔 신호', 2600, 36, 'keep', 'psy', ['벰크의 손가락이 세 가지 색으로 깜빡인다!', '벰크가 머릿속을 직접 들여다보고 있다!'], [
    ['signal', 'signalbeam', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 2.2, g.aim()); const L = ['beam.fire', 'beam.volt', 'beam.grass']; rep(c, 0, f.phase ? 5 : 3, 0.55, i => g.line(L[i % 3]!, g.me.x, g.me.y, g.aim(), 16, 0.85, 15, { len: 470, reach: 470, track: 0.4, live: 0.25 })); return f.phase ? 3.8 : 2.7; }],
    ['zen', 'zenheadbutt', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 0.35); for (let i = 0; i < (f.phase ? 3 : 2); i++) c.at(0.35 + i * 0.95, () => { const [x, y] = g.near(70); g.blink(x, y); g.pose('charge', 0.7); g.ring('wave.psy', g.me.x, g.me.y, 0.62, 13, { r0: 10, rv: 110, live: 1.1 }); }); return 0.35 + (f.phase ? 3 : 2) * 0.95 + 0.6; }],
    ['orbs', 'psyshock', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); g.around('orb', 10, 95, 6, 12, { bend: 0.9, acc: 0.45, live: 4 }); c.at(0.7, () => g.around('orb', 10, 95, 6, 12, { bend: -0.9, acc: 0.45, live: 4 })); if (f.phase) c.at(1.4, () => g.around('orb', 12, 95, 6, 12, { bend: 0.9, acc: 0.45, live: 4 })); return f.phase ? 2.8 : 2.2; }],
    ['terrain', 'psychicterrain', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.6); rep(c, 0, f.phase ? 4 : 3, 0.4, () => { const [x, y] = g.lead(0.3); g.pool('zone.psy', x, y, 44, 4.5, 0, { tell: 0.6, slow: 1.6 }); g.circ('pillar.psy', x, y, 30, 1.25, 15, { live: 0.5 }); }); return 2.6; }],
    ['wipe', 'synchronoise', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 3.6); g.say('벰크가 기억을 지우려 한다! 고리의 틈으로 빠져나가자!'); const [x, y] = g.lead(0), o = g.rnd(0, TAU); for (let i = 0; i < 3; i++) c.at(i * 1.05, () => { const q = o + (i / 3) * TAU; g.ring('wave.psy', x + cos(q) * 150, y + sin(q) * 120, 0.7, 14, { rv: 145, live: 2.2, gaps: [{ p: g.rnd(-PI, PI), w: 0.5 }] }); }); return 4.6; }, { ph: 1, big: true }],
  ], { body: 16, sting: 0.9 }),
  boss('spiritomb', '백여덟 영혼이 뭉친 쐐기돌', 2900, 0, 'still', 'dark', ['쐐기돌에서 일그러진 얼굴이 피어올랐다!', '백여덟 영혼이 한꺼번에 울부짖는다!'], [
    ['souls', 'ominouswind', 3, 0, 900, 1, (g, c, f) => { g.pose('charge', 2.2); return spiral(g, c, 0.4, f.phase ? 14 : 11, 0.14, 'dorb.ghost', 3, 128, 6, 11, 0.22) + 0.8; }],
    ['pulse', 'darkpulse', 3, 0, 900, 1, (g, c, f) => { g.pose('charge', f.phase ? 4.4 : 3.3); for (let i = 0; i < (f.phase ? 3 : 2); i++) g.ring('wave.dark', f.x, f.y, 0.7 + i * 1.15, 13, { rv: 140, live: 2.6, gaps: [{ p: g.rnd(-PI, PI), w: 0.55 }] }); c.at(f.phase ? 3.6 : 2.5, () => { const o = g.aim(); for (let k = 0; k < 4; k++) g.line('beam.dark', g.me.x, g.me.y, o + PI / 4 + (k / 4) * TAU, 12, 0.85, 12, { len: 470 }); }); return f.phase ? 5 : 3.9; }],
    ['wisp', 'willowisp', 3, 0, 900, 1, (g, c, f) => { g.pose('shoot', 1.8, g.aim()); const o = g.rnd(0, TAU); rep(c, 0.3, f.phase ? 6 : 4, 0.3, i => { const q = o + i * 1.7; g.shot('flame.bluefire', g.me.x + cos(q) * 34, g.me.y + sin(q) * 30, q, 110, 8, 13, { turn: 0.8, live: 4 }); }); return 2.4; }],
    ['sucker', 'suckerpunch', 3, 0, 900, 0.9, (g, c, f) => { g.pose('attack', 1.6, g.aim()); rep(c, 0, f.phase ? 7 : 5, 0.34, i => { const [x, y] = g.lead(i % 2 ? 0.45 : 0.15); g.circ('blast.dark', x, y, 27, 0.68, 13); }); return f.phase ? 3.3 : 2.6; }],
    ['curse', 'curse', 2, 0, 900, 1.3, (g, c) => { g.pose('charge', 3); g.say('쐐기돌의 영혼들이 쏟아져 나온다! 틈을 찾아 빠져나가자!'); const o = g.rnd(0, TAU), d = g.side; rep(c, 0.6, 5, 0.5, i => g.around('dorb.dark', 18, 118, 5, 11, {}, o + d * i * 0.14, 4)); return 3.8; }, { ph: 1, big: true }],
  ], { body: 20, sting: 0.94 }),

  // ================= 얼어붙은 호수 =================
  foe('cryogonal', 86, 46, 'keep', 'ice', 3, [
    calls('snowscape', 'vanillite'),
    ['shards', 'iceshard', 2, 0, 250, 2, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.fan('shard', 3, 0.5, g.aim(), 170, 5, 9)); return 1; }]], { float: true, role: 'call', keep: 200 }),
  foe('sealeo', 126, 46, 'chase', 'ice', 3, [
    ['charge', 'iceball', 3, 90, 460, 2.8, (g, c) => g.charge(c, { dmg: 11, v: 440, w: 28, anim: 'rotate' })],
    ['snow', 'powdersnow', 2, 0, 110, 1.7, (g) => { const a = g.aim(); g.pose('shoot', 0.7, a); g.cone('breath', a, 0.5, 100, 0.6, 9, { live: 0.3, slow: 1 }); return 1; }]], { role: 'charge', body: 13 }),
  foe('vanillish', 98, 34, 'keep', 'ice', 3, [
    ['snipe', 'icebeam', 3, 130, 560, 3.1, (g) => g.snipe({ dmg: 10 })],
    ['icicle', 'iciclespear', 2, 0, 140, 1.9, (g) => { const [x, y] = g.lead(0.3); g.pose('charge', 0.7); g.circ('fall', x, y, 26, 0.8, 11); return 1; }]], { float: true, role: 'snipe', keep: 240 }),

  boss('abomasnow', '눈보라를 몰고 오는 설인', 2100, 34, 'chase', 'ice', ['눈설왕이 팔을 들자 눈발이 굵어진다!', '눈설왕의 포효에 눈보라가 몰아친다!'], [
    ['blizzard', 'blizzard', 3, 0, 260, 1, (g, c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 1.8, a); for (let i = 0; i < 3; i++) g.cone('breath', a + d * (i - 1) * 0.62, 0.4, 190, 0.7 + i * 0.3, 14, { live: 0.3, slow: 1.2 }); if (f.phase) c.at(1.7, () => g.cone('breath', g.aim(), 0.75, 190, 0.7, 14, { live: 0.3, slow: 1.2 })); return f.phase ? 3 : 2.1; }],
    ['hammer', 'woodhammer', 3, 0, 500, 1, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) t = leap(g, c, t, 'slam.grass', 64, 0.85, 17, () => g.around('shard', 8, 150, 5, 10)) + 0.2; return t + 0.4; }],
    ['shards', 'iceshard', 3, 60, 500, 0.9, (g, c, f) => { g.pose('shoot', 2.2, g.aim()); rep(c, 0.55, f.phase ? 4 : 3, 0.6, i => { const a = g.aim(0.15); g.me.face = a; g.fan('shard', i % 2 ? 3 : 4, 0.8, a, 200, 5, 10); }); return f.phase ? 3.2 : 2.6; }],
    ['avalanche', 'avalanche', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 2); const a = g.aim(), n = f.phase ? 4 : 3; for (let k = 0; k < n; k++) c.at(k * 0.45, () => { for (let i = -2; i <= 2; i++) { const d = 80 + k * 70; g.circ('fall', g.me.x + cos(a) * d - sin(a) * i * 58, g.me.y + sin(a) * d + cos(a) * i * 58, 28, 0.85, 14); } }); return n * 0.45 + 1.4; }],
    ['whiteout', 'sheercold', 2, 0, 500, 1.4, (g, _c, f) => { g.pose('roar', 3.2, g.aim()); g.say('눈설왕이 온 호수를 얼리려 한다!'); const [x, y] = g.lead(0); g.pool('zone.ice', x, y, 130, 5, 0, { tell: 0.6, slow: 1.8 }); for (let i = 0; i < 3; i++) g.ring('wave.ice', f.x, f.y, 1 + i * 1.05, 14, { rv: 140, live: 2.2, gaps: [{ p: g.rnd(-PI, PI), w: 0.6 }] }); return 4.4; }, { ph: 1, big: true }],
  ], { body: 22, sting: 0.83 }),
  boss('beartic', '얼음 수염의 북극 사냥꾼', 2000, 58, 'chase', 'ice', ['툰베어가 수염을 얼려 송곳니처럼 세웠다!', '툰베어가 얼음판을 깨부수며 달려든다!'], [
    ['swipe', 'iciclecrash', 4, 0, 140, 0.9, (g, c, f) => { const d = g.side; for (let i = 0; i < 2; i++) c.at(i * 0.5, () => { const a = g.aim() + (i ? d : -d) * 0.4; g.pose('attack', 0.5, a); g.cone('claw', a, 0.8, 92, 0.48, 15); }); c.at(1, () => { for (let i = 0; i < (f.phase ? 6 : 3); i++) { const [x, y] = i ? g.near(g.rnd(30, 110)) : g.lead(0.3); g.circ('fall', x, y, 26, 0.8 + i * 0.08, 13); } }); return 2.2; }],
    ['charge', 'superpower', 3, 100, 500, 1, (g, c, f) => g.charge(c, { dmg: 18, v: 450, w: 46, len: 400, tell: 0.85, daze: 1.5, done: wall => { if (wall) g.around('shard', f.phase ? 14 : 9, 170, 5, 11); } })],
    ['plunge', 'dive', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 3 : 2, 1.05, 'slam.ice', 50, 0.78, 16, (x, y) => g.ring('wave.ice', x, y, 0.6, 12, { rv: 125, live: 1.1 }))],
    ['breath', 'frostbreath', 3, 0, 260, 1, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.2, a); g.cone('breath', a, 0.42, 180, 0.95, 15, { track: 0.5, live: 0.3, slow: 1.2 }); if (f.phase) c.at(1.15, () => g.cone('breath', g.aim(), 0.42, 180, 0.85, 15, { track: 0.4, live: 0.3, slow: 1.2 })); return f.phase ? 2.6 : 1.6; }],
    ['rage', 'thrash', 2, 0, 500, 1.2, (g, c) => { let t = 0; for (let i = 0; i < 4; i++) t = leap(g, c, t, 'slam.ice', 44, i ? 0.72 : 0.85, 15, undefined, 0.08) + 0.1; return t + 0.4; }, { ph: 1 }],
  ], { body: 21, sting: 0.76 }),
  boss('avalugg', '느릿느릿 움직이는 빙산', 2400, 16, 'chase', 'ice', ['크레베이스의 등이 얼음 평원처럼 펼쳐졌다!', '크레베이스의 몸에 금이 가며 얼음 조각이 떨어져 나온다!'], [
    ['spin', 'rapidspin', 3, 0, 500, 1, (g, c, f) => { const a = g.aim(), d = g.side, T = f.phase ? 3 : 2.4; g.pose('rotate', T + 0.95, a); for (const q of f.phase ? [0, TAU / 3, (TAU * 2) / 3] : [0, PI]) g.line('slash.ice', f.x, f.y, a + q + PI / 2, 26, 0.95, 15, { len: 160, spin: d * 1.2, live: T, tick: 0.7, on: true }); rep(c, 0.95, Math.round(T / 0.3), 0.3, () => { const h = g.lead(0); g.go(h[0], h[1], 26); }); return T + 1.3; }],
    ['walls', 'avalanche', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 2.2); const a = g.rnd(0, PI); lanes(g, 'lane.ice', a, 4, 150, 40, i => 1 + i * 0.12, 15); c.at(1, () => lanes(g, 'lane.ice', a, 3, 150, 40, i => 1 + i * 0.12, 15)); if (f.phase) c.at(2, () => lanes(g, 'lane.ice', a + PI / 2, 4, 150, 40, i => 1 + i * 0.12, 15)); return f.phase ? 3.9 : 2.9; }],
    ['crush', 'bodypress', 3, 0, 500, 1.1, (g, c, f) => { g.pose('hop', 1.1); g.circ('slam.ice', f.x, f.y, 94, 1.1, 18); c.at(1.1, () => { g.ring('wave.ice', g.me.x, g.me.y, 0.05, 13, { rv: 150, live: 1.8 }); if (f.phase) rows(g, [0, PI / 2, PI, -PI / 2], 6, 'spike', 19, 13, g.aim() + PI / 4, 34, 0.5); }); return 2.6; }],
    ['spears', 'iciclespear', 3, 0, 500, 1, (g, _c, f) => { g.pose('charge', 1); const a = g.aim(); rows(g, [-0.5, 0, 0.5], 8, 'spike', 19, 13, a); if (f.phase) _c.at(0.75, () => rows(g, [-0.75, -0.25, 0.25, 0.75], 8, 'spike', 19, 13, a, 34, 0.7)); return f.phase ? 2.9 : 2; }],
    ['calve', 'crunch', 2, 0, 500, 1.2, (g, c, f) => { g.pose('roar', 1.2, g.aim()); g.fx('call', f.x, f.y, 60); c.at(0.9, () => { g.call('bergmite', 2, 2); g.around('shard', 12, 160, 5, 11); }); return 1.8; }, { ph: 1, can: (g, f) => g.kids(f) < 1 }],
  ], { body: 26, sting: 0.99 }),
  boss('vanilluxe', '두 얼굴의 눈보라 제조기', 1850, 34, 'keep', 'ice', ['배바닐라의 두 머리가 서로 다른 쪽을 본다!', '배바닐라의 두 머리가 번갈아 눈보라를 뿜는다!'], [
    ['twin', 'icebeam', 3, 0, 500, 1.1, (g, _c, f) => { const a = g.aim(); g.pose('shoot', 2.4, a); for (const d of [-1, 1]) g.line('beam.ice', f.x, f.y, a + d * 1.15, 20, 1.05, 15, { len: 470, spin: -d * (f.phase ? 0.78 : 0.62), live: 1.4, tick: 0.7 }); return 3; }],
    ['hail', 'weatherball', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); return rain(g, c, 0.3, f.phase ? 18 : 13, 0.12, 'fall', 21, 0.85, 12, 4, 20, 190) + 1; }],
    ['mist', 'mist', 3, 0, 500, 0.9, (g, c, f) => { g.pose('charge', 1.4); rep(c, 0, f.phase ? 4 : 3, 0.36, () => { const [x, y] = g.lead(0.3); g.pool('zone.ice', x, y, 40, 4.5, 0, { tell: 0.6, slow: 1.6 }); }); c.at(1, () => g.fan('shard', 7, 1.6, g.aim(), 200, 5, 10)); return 2; }],
    ['flakes', 'icywind', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); return spiral(g, c, 0.4, f.phase ? 13 : 10, 0.14, 'shard', 4, 140, 5, 10, 0.25) + 0.8; }],
    ['zero', 'sheercold', 2, 0, 500, 1.4, (g, c) => { g.pose('charge', 1.8); g.say('배바닐라가 숨을 깊이 들이마신다! 표시된 곳에서 벗어나자!'); const [x, y] = g.lead(0.2); g.circ('blast.ice', x, y, 112, 1.75, 22); c.at(1.8, () => g.around('shard', 14, 165, 5, 11, { x, y })); return 2.7; }, { ph: 1, big: true }],
  ], { body: 18, float: true, sting: 0.8 }),
  boss('dewgong', '얼음 밑을 누비는 흰 그림자', 1900, 60, 'circle', 'water', ['쥬레곤이 얼음 구멍으로 미끄러져 들어갔다!', '쥬레곤이 얼음 밑에서 호수 전체를 흔든다!'], [
    ['under', 'dive', 3, 0, 500, 0.9, (g, c, f) => dive(g, c, f, f.phase ? 5 : 4, 0.62, 'slam.water', 42, 0.58, 14, undefined, (x, y) => g.around('bubble', 6, 130, 6, 10, { x, y }), 0.5)],
    ['aurora', 'aurorabeam', 3, 0, 500, 1.1, (g, _c, f) => { const a = g.aim(), d = g.side; g.pose('shoot', 2.3, a); g.line('beam.ice', f.x, f.y, a - d * 1, 22, 1, 15, { len: 470, spin: d * (f.phase ? 1.45 : 1.25), live: 1.5, tick: 0.7 }); return 2.9; }],
    ['jet', 'aquajet', 4, 60, 500, 0.8, (g, c, f) => rushes(g, c, f.phase ? 4 : 3, { dmg: 13, tell: 0.42, v: 500, past: 90 }, 0.62)],
    ['song', 'sing', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 1.8); rep(c, 0.3, f.phase ? 7 : 5, 0.28, i => { const q = g.aim() + (i % 2 ? 0.9 : -0.9); g.shot('note', g.me.x, g.me.y, q, 125, 7, 12, { turn: 0.75, live: 3.6 }); }); return 2.3; }],
    ['tide', 'surf', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 0.4); g.say('쥬레곤이 호수 물을 한꺼번에 밀어 올린다!'); for (let i = 0; i < 3; i++) c.at(0.4 + i * 1.15, () => { const [x, y] = g.near(150); g.blink(x, y); g.pose('charge', 0.8); g.ring('wave.water', g.me.x, g.me.y, 0.7, 14, { rv: 150, live: 1.7, gaps: [{ p: g.rnd(-PI, PI), w: 0.55 }] }); }); return 4.1; }, { ph: 1, big: true }],
  ], { body: 19, sting: 1.26 }),
  boss('jynx', '눈 위에서 춤추는 마녀', 1800, 56, 'flit', 'ice', ['루주라가 박자에 맞춰 허리를 흔든다!', '루주라의 춤이 눈보라와 하나가 되었다!'], [
    ['kiss', 'lovelykiss', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); rep(c, 0.4, f.phase ? 4 : 3, 0.4, () => { const a = g.aim(); g.me.face = a; g.fan('heart.ice', 3, 0.9, a, 150, 7, 12, { turn: 0.6, live: 3 }); }); return 2.2; }],
    ['steps', 'psychic', 3, 0, 500, 0.9, (g, c, f) => { const n = f.phase ? 5 : 4; g.pose('charge', 0.3); for (let i = 0; i < n; i++) c.at(0.3 + i * 0.5, () => { const [x, y] = g.near(110, (i / n) * TAU * 1.5), h = g.lead(0.3); g.blink(x, y); g.pose('attack', 0.4, g.aim()); g.circ('pillar.psy', h[0], h[1], 27, 0.72, 14, { live: 0.5 }); }); return 0.3 + n * 0.5 + 0.8; }],
    ['punch', 'icepunch', 3, 60, 460, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) { const t0 = g.rush(c, t, { dmg: 13, tell: 0.55, v: 440, past: 24 }); c.at(t0 - 0.2, () => { const a = g.aim(); g.pose('attack', 0.6, a); g.cone('slam.ice', a, 0.75, 88, 0.45, 15); }); t = t0 + 0.4; } return t + 0.3; }],
    ['waltz', 'blizzard', 3, 0, 500, 1, (g, c, f) => { g.pose('rotate', 2.4); const o = g.rnd(0, TAU), d = g.side; rep(c, 0.5, f.phase ? 6 : 4, 0.42, i => g.around('shard', 14, 135, 5, 10, {}, o + d * i * 0.3, 3)); return f.phase ? 3.6 : 2.8; }],
    ['finale', 'perishsong', 2, 0, 500, 1.3, (g, c, f) => { g.pose('charge', 3); g.say('루주라의 마지막 춤이 시작된다!'); g.ring('wave.ice', f.x, f.y, 0.7, 13, { rv: 140, live: 2 }); spiral(g, c, 0.9, 10, 0.16, 'note', 3, 130, 6, 11, 0.36); c.at(2.6, () => g.ring('wave.ice', g.me.x, g.me.y, 0.4, 13, { rv: 160, live: 2 })); return 3.8; }, { ph: 1 }],
  ], { body: 17, sting: 0.88 }),

  // ================= 폭풍의 탑 =================
  foe('magneton', 96, 40, 'keep', 'volt', 3, [
    calls('magnetrise', 'magnemite'),
    ['zap', 'thundershock', 2, 0, 250, 2, (g, c) => { g.pose('shoot', 0.8, g.aim()); c.at(0.45, () => g.fan('spark', 3, 0.5, g.aim(), 180, 5, 9)); return 1; }]], { float: true, role: 'call', keep: 200 }),
  foe('luxio', 98, 68, 'circle', 'volt', 3, [
    ['charge', 'wildcharge', 3, 90, 460, 2.7, (g, c) => g.charge(c, { dmg: 11, v: 470 })],
    ['bite', 'thunderfang', 2, 0, 60, 1.3, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('claw', a, 0.75, 52, 0.5, 10); return 0.9; }]], { role: 'charge' }),
  foe('electabuzz', 104, 46, 'keep', 'volt', 3, [
    ['snipe', 'chargebeam', 3, 130, 560, 3, (g) => g.snipe({ dmg: 10 })],
    ['punch', 'thunderpunch', 2, 0, 66, 1.5, (g) => { const a = g.aim(); g.pose('attack', 0.7, a); g.cone('slam', a, 0.6, 58, 0.5, 11); return 1; }]], { role: 'snipe', keep: 230 }),

  boss('magnezone', '하늘에 뜬 자기장 요새', 2200, 30, 'keep', 'steel', ['자포코일의 안테나가 이쪽을 겨누었다!', '자포코일의 자기장이 탑 전체를 뒤덮었다!'], [
    ['cannon', 'zapcannon', 3, 0, 500, 1.1, (g, c, f) => { let t = g.snipe({ dmg: 19, look: 'beam.volt', w: 26, tell: 1.5, lock: 0.5 }); if (f.phase) t = g.snipe({ dmg: 18, look: 'beam.volt', w: 26, tell: 1.2, lock: 0.5, t: t - 0.1, c }); return t + 0.3; }],
    ['tri', 'triattack', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const L = ['spark', 'flame.fire', 'shard.ice']; rep(c, 0.4, f.phase ? 5 : 3, 0.34, i => { const a = g.aim(0.15); g.me.face = a; [-0.32, 0, 0.32].forEach((d, k) => g.shot(L[(k + i) % 3]!, g.me.x, g.me.y, a + d, 205, 6, 11)); }); return 2.2; }],
    ['field', 'magnetbomb', 3, 0, 500, 1.1, (g, c, f) => { g.pose('charge', 2); const [x, y] = g.near(60); g.circ('vortex.steel', x, y, 34, 0.5, 0, { live: 1.7, pull: f.phase ? 86 : 74, pullR: 210 }); rep(c, 0.5, f.phase ? 6 : 4, 0.3, i => { const q = (i / (f.phase ? 6 : 4)) * TAU; g.circ('bolt', x + cos(q) * 62, y + sin(q) * 54, 26, 0.75, 14); }); c.at(1.9, () => g.circ('bolt', x, y, 40, 0.5, 15)); return 2.8; }],
    ['mirror', 'mirrorshot', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 1.5, g.aim()); rep(c, 0.4, f.phase ? 3 : 2, 0.5, () => { const a = g.aim(); g.me.face = a; g.fan('disc', 5, 1.5, a, 170, 7, 12, { bounce: 2, live: 4.5 }); }); return 2.2; }],
    ['storm', 'thunder', 2, 0, 500, 1.3, (g, c) => { g.pose('charge', 2.8); g.say('자포코일이 번개를 바둑판처럼 내리꽂는다!'); const [x, y] = g.lead(0), cell = (k: number, t: number) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((((i + j) % 2) + 2) % 2 === k) g.circ('bolt', x + i * 62, y + j * 56, 27, t, 15); }; cell(0, 1); c.at(1, () => cell(1, 0.9)); c.at(1.9, () => cell(0, 0.8)); return 3.6; }, { ph: 1, big: true }],
  ], { body: 21, float: true, sting: 0.6 }),
  boss('electrode', '웃으면서 터지는 폭탄 공', 1700, 80, 'chase', 'volt', ['붐볼이 히죽거리며 굴러온다!', '붐볼의 몸이 눈부시게 부풀어 오른다!'], [
    ['roll', 'rollout', 4, 60, 500, 0.8, (g, c, f) => rushes(g, c, f.phase ? 5 : 4, { dmg: 13, tell: 0.42, v: 470, w: 38, past: 120, anim: 'rotate' }, 0.65)],
    ['spark', 'discharge', 3, 0, 500, 1, (g, _c, f) => { g.pose('charge', 1.6); for (let i = 0; i < (f.phase ? 3 : 2); i++) g.ring('wave', f.x, f.y, 0.7 + i * 1, 13, { rv: 150, live: 2, gaps: [{ p: g.rnd(-PI, PI), w: 0.55 }] }); return f.phase ? 3.7 : 2.7; }],
    ['boom', 'selfdestruct', 3, 0, 500, 1, (g, c, f) => { let t = leap(g, c, 0, 'slam', 38, 0.6, 12); c.at(t - 0.3, () => { g.pose('charge', 1); g.circ('blast.volt', g.me.x, g.me.y, 92, 1, 18); }); c.at(t + 0.75, () => g.around('spark', f.phase ? 14 : 10, 180, 5, 11)); return t + 1.5; }],
    ['mines', 'electroball', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const o = g.rnd(0, TAU); rep(c, 0.3, f.phase ? 7 : 5, 0.26, i => { const q = o + i * 1.3; g.shot('orb', g.me.x + cos(q) * 20, g.me.y + sin(q) * 20, q, 95, 8, 13, { turn: 0.6, live: 4 }); }); return 2.2; }],
    ['chain', 'explosion', 2, 0, 500, 1.3, (g, c) => { g.say('붐볼이 연달아 터지려 한다!'); g.pose('charge', 0.4); for (let i = 0; i < 3; i++) c.at(0.4 + i * 0.95, () => { const [x, y] = g.near(60); g.blink(x, y); g.pose('charge', 0.9); g.circ('blast.volt', g.me.x, g.me.y, 86, 0.9, 19); }); return 0.4 + 3 * 0.95 + 0.9; }, { ph: 1, big: true }],
  ], { body: 18, sting: 1.19 }),
  boss('manectric', '번개구름 위를 달리는 갈기', 1850, 98, 'circle', 'volt', ['썬더볼트의 갈기에 전기가 모인다!', '썬더볼트가 번개와 함께 달리기 시작했다!'], [
    ['dash', 'wildcharge', 4, 60, 500, 0.8, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 4 : 3); i++) { t = g.rush(c, i ? t - 0.2 : 0, { dmg: 13, tell: i ? 0.42 : 0.62, v: 520, past: 90, done: () => g.circ('bolt', g.me.x, g.me.y, 34, 0.5, 14) }); } return t + 0.3; }],
    ['thunder', 'thunder', 3, 0, 500, 0.9, (g, c, f) => { g.pose('roar', 1.8, g.aim()); rep(c, 0.2, f.phase ? 8 : 5, 0.3, i => { const [x, y] = g.lead(i % 2 ? 0.5 : 0.2); g.circ('bolt', x, y, 27, 0.7, 14); }); return f.phase ? 3.1 : 2.2; }],
    ['fang', 'thunderfang', 3, 0, 420, 0.9, (g, c, f) => { const n = f.phase ? 3 : 2; g.pose('charge', 0.35); for (let i = 0; i < n; i++) c.at(0.35 + i * 0.7, () => { const [x, y] = g.near(46); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.6, a); g.cone('claw', a, 0.8, 64, 0.5, 14); }); return 0.35 + n * 0.7 + 0.4; }],
    ['wave', 'shockwave', 3, 0, 500, 0.9, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.3, a); for (let i = -2; i <= 2; i++) g.arc('cut.volt', a + i * 0.5, 0.2, 0.65, 12, { rv: 230, live: 1.2 }); if (f.phase) c.at(1.1, () => { const b = g.aim(); for (let i = -2; i < 2; i++) g.arc('cut.volt', b + (i + 0.5) * 0.5, 0.2, 0.65, 12, { rv: 220, live: 1.2 }); }); return f.phase ? 2.6 : 1.6; }],
    ['terrain', 'electricterrain', 2, 0, 500, 1.2, (g, c) => { g.pose('roar', 1, g.aim()); const [x, y] = g.lead(0); g.pool('zone.volt', x, y, 86, 5, 6, { tell: 0.9 }); let t = 1; for (let i = 0; i < 3; i++) t = g.rush(c, t, { dmg: 14, tell: 0.45, v: 540, past: 90 }) - 0.2; return t + 0.5; }, { ph: 1 }],
  ], { body: 18, sting: 1.34 }),
  boss('luxray', '벽 너머를 꿰뚫어 보는 눈', 2000, 72, 'circle', 'volt', ['렌트라의 두 눈이 금빛으로 빛난다!', '렌트라의 눈빛이 벽 너머까지 꿰뚫는다!'], [
    ['pounce', 'crunch', 3, 0, 500, 0.9, (g, c, f) => { let t = 0; for (let i = 0; i < (f.phase ? 2 : 1); i++) { t = leap(g, c, t, 'slam.dark', 48, 0.7, 14); c.at(t - 0.25, () => { const a = g.aim(); g.pose('attack', 0.5, a); g.cone('claw.dark', a, 0.85, 86, 0.46, 15); }); t += 0.5; } return t + 0.3; }],
    ['gaze', 'leer', 3, 0, 500, 1, (g, c, f) => { let t = g.snipe({ dmg: 15, look: 'beam.gold', w: 12, tell: 1, lock: 0.45 }); for (let i = 0; i < (f.phase ? 2 : 1); i++) t = g.snipe({ dmg: 15, look: 'beam.gold', w: 12, tell: 0.9, lock: 0.45, t: t - 0.15, c }); return t + 0.2; }],
    ['fangs', 'thunderfang', 4, 0, 130, 0.8, (g, c, f) => { const n = f.phase ? 4 : 3; for (let i = 0; i < n; i++) c.at(i * 0.46, () => { const a = g.aim(0.1); g.pose('attack', 0.44, a); g.cone('claw', a, 0.6 + i * 0.1, 80 + i * 8, 0.44, 13); g.go(g.me.x + cos(a) * 24, g.me.y + sin(a) * 24, 90); }); return n * 0.46 + 0.4; }],
    ['roar', 'roar', 3, 0, 500, 1, (g, c, f) => { g.pose('roar', 1.4, g.aim()); g.ring('wave', f.x, f.y, 0.75, 13, { rv: 160, live: 1.8 }); c.at(0.9, () => g.around('spark', f.phase ? 16 : 10, 185, 5, 11)); return 2.2; }],
    ['hunt', 'nightslash', 2, 0, 500, 1.2, (g, c) => { g.say('렌트라가 어둠 속으로 모습을 감췄다!'); for (let i = 0; i < 5; i++) c.at(i * 0.52, () => { const [x, y] = g.near(78); g.blink(x, y); const a = g.aim(); g.pose('attack', 0.5, a); g.line('slash.volt', g.me.x, g.me.y, a, 26, 0.48, 15, { len: 170 }); }); return 5 * 0.52 + 0.6; }, { ph: 1 }],
  ], { body: 19, sting: 0.85 }),
  boss('klinklang', '맞물려 도는 세 개의 톱니', 2100, 28, 'keep', 'steel', ['기기기어르의 톱니가 빠르게 돌기 시작했다!', '기기기어르의 톱니가 붉게 달아오르며 폭주한다!'], [
    ['gears', 'geargrind', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); rep(c, 0.4, f.phase ? 6 : 4, 0.3, i => { const a = g.aim() + (i % 2 ? 0.5 : -0.5); g.shot('disc', g.me.x, g.me.y, a, 150, 9, 13, { bounce: 3, live: 5 }); }); return 2.2; }],
    ['saw', 'gearup', 3, 0, 500, 1.1, (g, c, f) => { const a = g.aim(), d = g.side, T = f.phase ? 3 : 2.4; g.pose('rotate', T + 1, a); for (let i = 0; i < 3; i++) g.line('slash.steel', f.x, f.y, a + PI / 3 + (i / 3) * TAU, 22, 1, 14, { len: 170, spin: d * (f.phase ? 1.25 : 1.05), live: T, tick: 0.7, on: true }); void c; return T + 1.3; }],
    ['shift', 'shiftgear', 3, 0, 500, 1, (g, c, f) => { g.pose('rotate', 2); return spiral(g, c, 0.4, f.phase ? 13 : 10, 0.14, 'disc', 3, 150, 6, 10, 0.32) + 0.7; }],
    ['bolts', 'chargebeam', 3, 0, 500, 1, (g, c, f) => { g.pose('shoot', 2, g.aim()); rep(c, 0, f.phase ? 4 : 3, 0.6, () => { const a = g.aim(); for (const d of [-0.42, 0, 0.42]) g.line('beam.volt', g.me.x, g.me.y, a + d, 13, 0.8, 13, { len: 460 }); }); return f.phase ? 3.4 : 2.8; }],
    ['overdrive', 'zapcannon', 2, 0, 500, 1.4, (g, c, f) => { const a = g.aim() + PI / 4, d = g.side; g.pose('rotate', 3, a); g.say('기기기어르가 멈추지 않고 돌기 시작했다!'); for (let i = 0; i < 4; i++) g.line('beam.volt', f.x, f.y, a + i * (PI / 2), 20, 1.2, 16, { len: 470, spin: d * 0.95, live: 2, tick: 0.7 }); rep(c, 1.4, 3, 0.6, i => g.around('disc', 8, 150, 6, 11, {}, i * 0.39)); return 3.7; }, { ph: 1, big: true }],
  ], { body: 20, float: true, sting: 0.93 }),
  boss('drifblim', '폭풍에 떠밀려 온 기구', 2300, 44, 'flit', 'ghost', ['둥실라이드가 몸을 부풀리며 떠올랐다!', '둥실라이드가 폭풍을 삼키고 터질 듯이 부풀었다!'], [
    ['gust', 'ominouswind', 3, 0, 260, 1, (g, c, f) => { const a = g.aim(); g.pose('shoot', 1.5, a); for (const d of [-0.7, 0, 0.7]) g.cone('breath', a + d, 0.3, 180, 0.75, 14, { live: 0.3 }); c.at(0.85, () => { const b = g.aim(); for (const d of f.phase ? [-1.05, -0.35, 0.35, 1.05] : [-0.35, 0.35]) g.cone('breath', b + d, 0.3, 180, 0.65, 14, { live: 0.3 }); }); return 2.1; }],
    ['drop', 'fly', 3, 0, 500, 1, (g, c, f) => dive(g, c, f, f.phase ? 3 : 2, 1, 'slam.ghost', 68, 0.8, 16, (x, y) => g.ring('wave.ghost', x, y, 0.3, 12, { rv: 140, live: 1.6 }))],
    ['wisps', 'willowisp', 3, 0, 500, 0.9, (g, c, f) => { g.pose('shoot', 1.6, g.aim()); const o = g.rnd(0, TAU); rep(c, 0.3, f.phase ? 6 : 4, 0.3, i => { const q = o + i * 1.6; g.shot('flame.bluefire', g.me.x + cos(q) * 30, g.me.y + sin(q) * 26, q, 115, 8, 13, { turn: 0.8, live: 3.8 }); }); return 2.2; }],
    ['tailwind', 'tailwind', 3, 0, 500, 1, (g, c, f) => { g.pose('charge', 2); const a = g.rng.next() < 0.5 ? 0 : PI / 2; lanes(g, 'lane.wind', a, 4, 150, 38, i => 1 + i * 0.1, 14); c.at(1, () => lanes(g, 'lane.wind', a, 3, 150, 38, i => 0.95 + i * 0.1, 14)); if (f.phase) c.at(1.9, () => lanes(g, 'lane.wind', a + PI / 2, 4, 150, 38, i => 0.95 + i * 0.1, 14)); return f.phase ? 3.7 : 2.8; }],
    ['pop', 'explosion', 2, 0, 500, 1.4, (g, c, f) => { g.pose('charge', 2); g.say('둥실라이드가 터지려 한다! 멀리 떨어지자!'); g.circ('blast.ghost', f.x, f.y, 140, 2, 23); c.at(2.05, () => { const o = g.rnd(0, TAU); for (let i = 0; i < 6; i++) g.shot('dorb', g.me.x, g.me.y, o + (i / 6) * TAU, 110, 8, 12, { turn: 0.7, live: 3.5 }); }); return 2.9; }, { ph: 1, big: true }],
  ], { body: 22, float: true, sting: 1.04 }),
];

/** What the second set adds to each zone. */
export const MORE_FOES: Partial<Record<ZoneId, string[]>> = { wood: ['illumise', 'scyther', 'yanma'], cave: ['lunatone', 'rhyhorn', 'boldore'], fort: ['salandit', 'pignite', 'heatmor'], rift: ['yamask', 'honedge', 'sigilyph'], lake: ['cryogonal', 'sealeo', 'vanillish'], tower: ['magneton', 'luxio', 'electabuzz'] };
export const MORE_BOSSES: Partial<Record<ZoneId, string[]>> = { wood: ['shiftry', 'ariados', 'noctowl', 'breloom', 'vespiquen', 'venomoth'], cave: ['crobat', 'golem', 'aggron', 'probopass', 'machamp', 'excadrill'], fort: ['camerupt', 'arcanine', 'rapidash', 'magcargo', 'darmanitan', 'turtonator'], rift: ['mismagius', 'bronzong', 'xatu', 'golurk', 'beheeyem', 'spiritomb'], lake: ['abomasnow', 'beartic', 'avalugg', 'vanilluxe', 'dewgong', 'jynx'], tower: ['magnezone', 'electrode', 'manectric', 'luxray', 'klinklang', 'drifblim'] };
