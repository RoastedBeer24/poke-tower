// The rare individuals that are no legends of the Pokedex: 다투곰 of the blood-red moon, and this game's own 루카리오 of 포모나.
import type { BossDef } from '../engine';
import { atan2, boss, cos, hypot, more, PI, rep, sin, TAU } from '../kit';

export const rare: BossDef[] = [
  // 다투곰 (붉은 달): the one bear that crossed over long ago. One good eye, that sees in the dark; huge, slow, and it shoots the moon itself. Its red moon can't be fired twice in a row, so it always does something else between.
  boss('ursalunabloodmoon', '붉은 달을 품은 곰', '붉은 달이 뜬 숲', { look: 'blood', drift: 'chase', walk: 52, body: 23, intro: '숲이 조용해졌다. 어둠 속에서 외눈 하나가 붉게 빛난다…', two: '구름이 걷히고, 다투곰의 이마가 달처럼 붉어진다!', three: '붉은 달이 떠올랐다. 다투곰이 두 발로 일어서 포효한다!' }, [
    // the moon on its brow, fired as one broad ray that is dragged across the wood
    ['moonray', 'bloodmoon', '012', 11, 1.0, (g, c) => { const n = 1 + more(g, 0, 1); c.at(0, () => { g.pose('charge', 0.9); g.boom('charge', g.boss.x, g.boss.y); }); return rep(c, 0.25, n, 2.5, () => { const s = g.side, a = g.aim(); g.pose('shoot', 1.9, a); g.line('beam.blood', g.boss.x, g.boss.y, a - s * 0.75, 40, 1.05, 25, { len: 470, spin: s * 1.05, live: 1.35, tick: 0.7 }); }) + 0.3; }, g => { const ok = g.mem.moon !== 1; g.mem.moon = 0; return ok; }],
    // both fists into the earth: two furrows run out, bend and meet behind you
    ['furrow', 'earthpower', '012', 13, 0.8, (g, c) => { const n = 2 + more(g); return rep(c, 0.1, n, 1.2, () => { const a = g.aim(0.2), b = g.boss, d = g.dist(); g.pose('stomp', 0.8); for (const s of [-1, 1]) for (let k = 1; k <= 8; k++) { const u = k / 8, r = (d + 70) * u, o = s * sin(u * PI) * 0.62, x = b.x + cos(a + o) * r, y = b.y + sin(a + o) * r; if (hypot(x / 250, y / 168) < 1.02) g.circ('spike.ground', x, y, 24, 0.62 + k * 0.055, 20); } }) + 0.7; }],
    // a roar that shakes the wood: walls of sound, each open on the other side
    ['roar', 'hypervoice', '012', 11, 0.8, (g, c) => { const n = 3 + more(g), o = g.aim(); c.at(0, () => g.pose('emit', 0)); return rep(c, 0.35, n, 0.8, i => { const p = o + (i % 2 ? 0.85 : -0.85); g.ring('wave.normal', g.boss.x, g.boss.y, 0.45, 18, { rv: 150, live: 2.4, w: 17, gaps: [{ p, w: 0.5 }, { p: p + PI, w: 0.5 }] }); }) + 1.1; }],
    // the wood goes black and it comes out of the dark, claws first
    ['stalk', 'headlongrush', '012', 12, 0.7, (g, c) => { let t = 0.15; c.at(0, () => { g.dark = g.t + 5.5; }); for (let i = 0; i < 2 + more(g); i++) t = g.rush(c, t, { look: 'dash.blood', tell: 0.68, v: 500, w: 44, dmg: 24, past: 30, done: () => { const a = g.aim(); g.cone('claw.blood', a, 0.75, 92, 0.5, 18); } }) + 0.35; return t + 0.5; }],
    // little moons thrown high; they hang, then come down one after another along your way
    ['moons', 'moonblast', '012', 11, 0.8, (g, c) => { const n = 5 + more(g, 2); c.at(0, () => g.pose('hop', 0.7)); return rep(c, 0.45, n, 0.4, i => { const [x, y] = i % 3 === 2 ? g.near(70) : g.lead(0.35); g.circ('fall.blood', x, y, 32, 0.95, 19); c.at(g.cur!.t + 0.95, () => { if (i % 2) g.around('dorb.blood', 5, 104, 6, 12, { x, y, live: 1.5 }); }); }) + 1.3; }],
    // moonlight mends it while it stands still: four pale columns walk round and guard it
    ['moonlight', 'moonlight', '12', 8, 0.8, (g, c) => { const s = g.side, o = g.rnd(0, TAU); c.at(0, () => { g.pose('charge', 0); g.boss.dr = { k: 0.4, until: g.t + 4.4 }; }); return rep(c, 0.2, 9, 0.46, i => { for (let k = 0; k < 4; k++) { const q = o + s * i * 0.3 + (k / 4) * TAU, r = 66 + (i % 3) * 40; const x = g.boss.x + cos(q) * r, y = g.boss.y + sin(q) * r * 0.9; if (hypot(x / 250, y / 168) < 1.02) g.circ('pillar.moon', x, y, 25, 0.72, 17); } }) + 0.7; }],
    // the red moon itself: its light turns round the whole wood, one way and then the other, while the earth answers
    ['bloodmoon', 'bloodmoon', '2', 0, 0, (g, c) => {
      c.at(0, () => { g.go(0, 0, 200); g.boom('charge', 0, 0); g.pose('charge', 0); g.dark = g.t + 9.2; });
      const s = g.side, o = g.rnd(0, TAU); g.mem.moon = 1;
      c.at(0.9, () => { for (let k = 0; k < 3; k++) g.line('beam.blood', 0, 0, o + (k / 3) * TAU, 32, 1.2, 27, { len: 320, spin: s * 0.75, live: 2.4, tick: 0.8 }); });
      c.at(4.4, () => { for (let k = 0; k < 3; k++) g.line('beam.blood', 0, 0, o + 0.6 + (k / 3) * TAU, 32, 1.2, 27, { len: 320, spin: -s * 0.75, live: 2.4, tick: 0.8 }); });
      rep(c, 2.4, 8, 0.62, () => { const [x, y] = g.lead(0.25); g.circ('fall.blood', x, y, 26, 0.95, 18); });
      c.at(8.0, () => g.circ('blast.blood', 0, 0, 132, 1.25, 38)); return 9.7;
    }],
  ]),
  // 루카리오 (포모나): the one that weighs hearts at the door of the tombs. Bones of shadow that come back, bandages, sand, and a pair of scales as wide as the hall.
  boss('lucariopomona', '무덤을 지키는 심판자', '심장을 다는 신전', { look: 'ghost', drift: 'circle', walk: 118, body: 14, weather: [undefined, 'sandstorm', 'sandstorm'], intro: '검은 귀가 이쪽을 향한다. 저울의 한쪽 접시가 비어 있다…', two: '루카리오가 황금 장식을 울리자 모래바람이 인다!', three: '저울이 기울었다. 루카리오가 마지막 심판을 내린다!' }, [
    // a bone in each hand: they go wide, bend and cross where you stand
    ['bones', 'shadowbone', '012', 14, 0.6, (g, c) => { const n = 4 + more(g); return rep(c, 0.05, n, 0.56, i => { const a = g.aim(0.2); g.pose('attack', 0.3, a); for (const s of [-1, 1]) g.shot('dorb.ghost', g.boss.x, g.boss.y, a + s * (0.62 - (i % 2) * 0.18), 185, 9, 16, { tell: 0.36, bend: -s * 0.95, live: 2.2 }); }) + 0.9; }],
    // the scales: one half of the hall sinks, then the other, then crosswise
    ['scales', 'highhorsepower', '012', 12, 0.8, (g, c) => { const n = 3 + more(g), f = g.side; c.at(0, () => g.pose('hover', 0)); return rep(c, 0.25, n, 1.2, i => { const v = i % 4 > 1, s = i % 2 ? f : -f; if (v) g.line('lane.ground', -290, s * 88, 0, 160, 1.12, 23, { len: 580, live: 0.3 }); else g.line('lane.ground', s * 130, -200, PI / 2, 236, 1.12, 23, { len: 400, live: 0.3 }); if (i % 2) g.around('rock.ground', 6, 110, 6, 13); }) + 0.9; }],
    // bandages shot out of the walls, crossing over your place
    ['wraps', 'poltergeist', '012', 11, 0.7, (g, c) => { const n = 5 + more(g, 2); c.at(0, () => g.pose('charge', 0.4)); return rep(c, 0.2, n, 0.5, i => { const h = g.hero, a = g.rnd(0, TAU), m = i % 3 === 2 ? 2 : 1; for (let k = 0; k < m; k++) { const q = a + k * (PI / 2), x = h.x - cos(q) * 250, y = h.y - sin(q) * 250; g.line('lance.light', x, y, q, 22, 0.78, 17, { len: 500, live: 0.26 }); } }) + 0.7; }],
    // three points of a pyramid run in one breath; then the pyramid rises
    ['pyramid', 'shadowsneak', '012', 11, 0.7, (g, c) => { const l: [number, number][] = []; let t = 0.05, o = 0; c.at(0, () => { o = g.aim(); }); for (let i = 0; i < 3; i++) t = g.rush(c, t, { look: 'dash.ghost', tell: 0.44, v: 720, w: 26, dmg: 18, len: 150, a: () => { const h = g.hero, q = o + (i / 3) * TAU + PI / 6; return atan2(h.y + sin(q) * 84 - g.boss.y, h.x + cos(q) * 96 - g.boss.x); }, done: () => { l.push([g.boss.x, g.boss.y]); g.circ('zone.ground', g.boss.x, g.boss.y, 13, 0.05, 0, { live: 1.4 }); } }) + 0.02; c.at(t + 0.15, () => { const m = l.length || 1, x = l.reduce((a, p) => a + p[0], 0) / m, y = l.reduce((a, p) => a + p[1], 0) / m; g.circ('pillar.ground', x, y, 50, 0.8, 22); for (const p of l) g.circ('spike.ground', p[0], p[1], 30, 0.95, 19); if (g.boss.phase) g.around('dorb.ghost', 8, 112, 6, 13, { x, y, tell: 0.9 }); }); return t + 1.5; }],
    // the last stand: it plants its feet, and then the blows come one on another
    ['stand', 'finalstand', '12', 9, 0.8, (g, c) => { c.at(0, () => { g.pose('charge', 1.1); g.boom('charge', g.boss.x, g.boss.y); g.boss.dr = { k: 0.3, until: g.t + 1.3 }; g.ring('wave.gold', g.boss.x, g.boss.y, 0.7, 15, { rv: 170, live: 1.8, w: 13 }); }); const n = 5 + more(g, 0, 2); return rep(c, 1.25, n, 0.5, i => { const [x, y] = g.near(54); g.go(x, y, 820); c.at(g.cur!.t + 0.08, () => { const a = g.aim(); g.pose('attack', 0.3, a); g.cone(i % 2 ? 'claw.gold' : 'claw.ghost', a, 0.52, 96, 0.44, 17); }); }) + 0.6; }],
    // the last weighing: the hall is measured in squares, souls come in from the edge, and only a light heart (a safe place) is spared
    ['verdict', 'finalstand', '2', 0, 0, (g, c) => {
      c.at(0, () => { g.blink(0, -20); g.boom('charge', 0, -20); g.pose('charge', 0); }); const s = g.side, o = g.rnd(0, TAU);
      rep(c, 0.7, 5, 1.15, i => { const v = i % 2 === 0; for (let k = -2; k <= 2; k++) if ((k + i + 8) % 2 === 0) { const p = k * (v ? 96 : 66); g.line('lane.ground', v ? p : -285, v ? -190 : p, v ? PI / 2 : 0, v ? 78 : 54, 1.05, 25, { len: v ? 380 : 570 }); } });
      rep(c, 1.2, 9, 0.55, i => { for (let k = 0; k < 2; k++) { const q = o + s * i * 0.62 + k * PI, [x, y] = g.ell(q, 0.98); g.shot('dorb.ghost', x, y, atan2(-y, -x) + s * 0.5, 92, 7, 14, { tell: 0.4, live: 4 }); } });
      c.at(6.9, () => g.field('field.ghost', g.safes(3, 36, 0.4, 0.78), 1.9, 40)); return 9.3;
    }],
  ]),
];
