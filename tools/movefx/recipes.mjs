// Move effects made with pixelfx (https://github.com/patch-gg/pixelfx, MIT): which effects each move plays, where and when.
// `node tools/movefx/build.mjs` bakes them into client/public/movefx (sheets + index.json); `ui/battleAnim.ts` plays them.
//
// A move: { layers, dash?, shake? }
//   dash: the user lunges at the target (a contact move); shake: seconds after the start when the target shakes.
// A layer: { fx, opts, at, t, speed, cut, scale, dir, dx, dy }
//   fx: a pixelfx effect id; opts: its options (palette...); at: 'user' | 'target' | 'travel' (flies user -> target);
//   anchor: 'center' (default) or 'feet' (the effect's ground line under the Pokemon); t: start (s); speed: playback rate;
//   cut: seconds of the effect to keep (faded out at the end); scale: size (1 = one pixelfx pixel per arena pixel of
//   PokeRogue's 320x180 screen); dir: the effect faces the target (mirrored when the target is to the left);
//   dx, dy: offset in those pixels (dx toward the target).

export const PAL = {
  volt: ['#24160a', '#5e3a0c', '#a8680f', '#e8a218', '#ffd23c', '#fff08a', '#ffffff'],
  voltBolt: ['#24160a', '#5e3a0c', '#a8680f', '#e8a218', '#ffd23c', '#fff08a', '#fffbe0', '#ffffff'],
  crimson: ['#1a0408', '#4a0a14', '#8c1020', '#c81a2a', '#f0303a', '#ff6a5a', '#ffb09a', '#fff0e6', '#ffffff'],
  sparksVolt: ['#fffbe0', '#fff08a', '#ffd23c', '#e8a218'],
};

export const MOVES = {
  // 일섬: an unseen electric dash, a crossing cut and a jolt
  itsen: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'melee/double-slash', opts: { palette: PAL.volt, sparks: PAL.sparksVolt }, at: 'target', t: 0.05, dir: true, dx: -30, dy: 26, speed: 1.2, scale: 1.3 },
      { fx: 'lightning/zap-hit', opts: { palette: PAL.voltBolt }, at: 'target', t: 0.15, dir: true, cut: 0.7 },
    ],
  },
  // 홍련의불꽃: a ring of crimson fire round the target, then a pillar of it
  crimsonlotus: {
    shake: 0.45,
    layers: [
      { fx: 'fire/fire-ring', opts: { palette: PAL.crimson, reach: 70 }, at: 'target', anchor: 'feet', t: 0, speed: 1.8, cut: 2.6 },
      { fx: 'fire/flame-pillar', opts: { palette: PAL.crimson, height: 84 }, at: 'target', anchor: 'feet', t: 0.25, speed: 1.8, cut: 3.2 },
    ],
  },
  // 타임리콜: a clock face over the user, its hands running back, then it breaks into light
  timerecall: {
    layers: [
      { fx: 'arcane/time-stop', at: 'user', t: 0, speed: 1.7, dy: 50, scale: 1.2 },
    ],
  },
  // 썬더애로: a bolt of lightning shot like an arrow, sparks where it lands
  thunderarrow: {
    shake: 0.32,
    layers: [
      { fx: 'projectiles/laser-bolt', opts: { palette: PAL.voltBolt, length: 34 }, at: 'travel', t: 0, cut: 0.32, dir: true, scale: 1.4 },
      { fx: 'impacts/hit-spark', opts: { palette: PAL.volt }, at: 'target', t: 0.3, dir: true, dx: -20, dy: 10, scale: 1.5 },
    ],
  },
};
