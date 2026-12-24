// 피카츄 배구 (the Smart Rotom's game app): the rules of Sachi Soft's Pikachu Volleyball (1997) on its own 432x304 court
// at 25 frames a second: ±6 a frame running, a jump of -16 with gravity 1, a dive (8 a frame) when the hit key is
// pressed on the ground with a direction, a power hit (spike) when it is pressed in the air; the ball bounces off the
// walls, the ceiling and the net pillar, and a touch on the ground scores for the other side. The computer plays the
// way the original's does (it reads the ball's landing point, jumps under it and aims its spikes away from you).
// No UI here: ui/components/games/Volley.tsx draws it with the original sprites.

export const W = 432, H = 304, HALF = 216;
export const P_HALF = 32, P_GROUND = 244, BALL_R = 20, BALL_GROUND = 252, NET_HALF = 25, NET_TOP = 176, NET_TOP_BOTTOM = 192;
export const WIN_SCORE = 10;

export interface Input { x: -1 | 0 | 1; y: -1 | 0 | 1; hit: boolean } // hit: pressed this frame (not held)
/** state: 0 normal, 1 jumping, 2 power hit (in the air), 3 diving, 4 lying down after a dive, 5 won, 6 lost */
export interface Pika { right: boolean; cpu: boolean; x: number; y: number; vy: number; state: number; frame: number; swing: number; delay: number; dive: number; lying: number; touching: boolean; bold: number; standBy: number }
export interface Ball { x: number; y: number; vx: number; vy: number; land: number; rot: number; fineRot: number; punchX: number; punchY: number; punchR: number; prevX: number; prevY: number; prev2X: number; prev2Y: number; power: boolean }
export interface Sounds { pika?: boolean; chu?: boolean; pipikachu?: boolean; powerhit?: boolean; ground?: boolean }
export interface Court { p: [Pika, Pika]; ball: Ball; rnd: () => number }

const ri = (rnd: () => number, n: number) => Math.floor(rnd() * n);
export function newPika(right: boolean, cpu: boolean, rnd: () => number): Pika {
  return { right, cpu, x: right ? W - 36 : 36, y: P_GROUND, vy: 0, state: 0, frame: 0, swing: 1, delay: 0, dive: 0, lying: -1, touching: false, bold: ri(rnd, 5), standBy: 0 };
}
export function newBall(rightServes: boolean): Ball {
  const x = rightServes ? W - 56 : 56;
  return { x, y: 0, vx: 0, vy: 1, land: x, rot: 0, fineRot: 0, punchX: 0, punchY: 0, punchR: 0, prevX: x, prevY: 0, prev2X: x, prev2Y: 0, power: false };
}
export function newCourt(rightServes: boolean, rnd: () => number = Math.random): Court {
  return { p: [newPika(false, false, rnd), newPika(true, true, rnd)], ball: newBall(rightServes), rnd };
}
/** A new rally: everyone back in place (the scores live outside). */
export function resetRally(c: Court, rightServes: boolean) {
  c.p = [newPika(false, c.p[0].cpu, c.rnd), newPika(true, c.p[1].cpu, c.rnd)];
  c.ball = newBall(rightServes);
}

/** One step of a ball (or a copy of one) against the walls, the ceiling and the net. true = it hit the ground. */
function moveBall(b: { x: number; y: number; vx: number; vy: number }, precise = true): boolean {
  if (b.x + b.vx < BALL_R || b.x + b.vx > W) b.vx = -b.vx;
  if (b.y + b.vy < 0) b.vy = 1;
  if (Math.abs(b.x - HALF) < NET_HALF && b.y > NET_TOP) {
    if (!precise || b.y <= NET_TOP_BOTTOM) { if (b.vy > 0) b.vy = -b.vy; }
    else b.vx = b.x < HALF ? -Math.abs(b.vx) : Math.abs(b.vx);
  }
  if (b.y + b.vy > BALL_GROUND) return true;
  b.y += b.vy; b.x += b.vx; b.vy += 1;
  return false;
}
function landingOf(b: { x: number; y: number; vx: number; vy: number }, precise = true): number {
  const c = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
  for (let k = 0; k < 1000; k++) {
    if (c.x + c.vx < BALL_R || c.x + c.vx > W) c.vx = -c.vx;
    if (c.y + c.vy < 0) c.vy = 1;
    if (Math.abs(c.x - HALF) < NET_HALF && c.y > NET_TOP) {
      if (!precise || c.y < NET_TOP_BOTTOM) { if (c.vy > 0) c.vy = -c.vy; }
      else c.vx = c.x < HALF ? -Math.abs(c.vx) : Math.abs(c.vx);
    }
    c.y += c.vy;
    if (c.y > BALL_GROUND) break;
    c.x += c.vx; c.vy += 1;
  }
  return c.x;
}

function stepBall(ball: Ball, snd: Sounds): boolean {
  ball.prev2X = ball.prevX; ball.prev2Y = ball.prevY; ball.prevX = ball.x; ball.prevY = ball.y;
  let fr = ball.fineRot + Math.trunc(ball.vx / 2);
  if (fr < 0) fr += 50; else if (fr > 50) fr -= 50;
  ball.fineRot = fr; ball.rot = Math.trunc(fr / 10);
  const ground = moveBall(ball);
  if (ground) {
    snd.ground = true;
    ball.vy = -ball.vy;
    ball.punchX = ball.x; ball.y = BALL_GROUND; ball.punchR = BALL_R; ball.punchY = BALL_GROUND + BALL_R;
  }
  return ground;
}

function hitBall(c: Court, p: Pika, inp: Input, snd: Sounds) {
  const b = c.ball;
  if (b.x < p.x) b.vx = -Math.trunc(Math.abs(b.x - p.x) / 3);
  else if (b.x > p.x) b.vx = Math.trunc(Math.abs(b.x - p.x) / 3);
  if (b.vx === 0) b.vx = ri(c.rnd, 3) - 1;
  const ay = Math.abs(b.vy);
  b.vy = -Math.max(15, ay);
  if (p.state === 2) {
    b.vx = (b.x < HALF ? 1 : -1) * (Math.abs(inp.x) + 1) * 10;
    b.punchX = b.x; b.punchY = b.y; b.punchR = BALL_R;
    b.vy = Math.abs(b.vy) * inp.y * 2;
    b.power = true; snd.powerhit = true;
  } else b.power = false;
  b.land = landingOf(b);
}

function stepPika(c: Court, i: 0 | 1, inp: Input, snd: Sounds, ended: boolean, winner: boolean) {
  const p = c.p[i], other = c.p[1 - i]!, b = c.ball;
  if (p.cpu) cpuInput(c, p, other, inp);
  if (p.state === 4) { p.lying -= 1; if (p.lying < -1) p.state = 0; return; }
  let vx = 0;
  if (p.state < 5) vx = p.state < 3 ? inp.x * 6 : p.dive * 8;
  p.x += vx;
  const lo = p.right ? HALF + P_HALF : P_HALF, hi = p.right ? W - P_HALF : HALF - P_HALF;
  p.x = Math.max(lo, Math.min(hi, p.x));
  if (p.state < 3 && inp.y === -1 && p.y === P_GROUND) { p.vy = -16; p.state = 1; p.frame = 0; snd.chu = true; }
  p.y += p.vy;
  if (p.y < P_GROUND) p.vy += 1;
  else if (p.y > P_GROUND) {
    p.vy = 0; p.y = P_GROUND; p.frame = 0;
    if (p.state === 3) { p.state = 4; p.lying = 3; } else p.state = 0;
  }
  if (inp.hit) {
    if (p.state === 1) { p.delay = 5; p.frame = 0; p.state = 2; snd.pika = true; }
    else if (p.state === 0 && inp.x !== 0) { p.state = 3; p.frame = 0; p.dive = inp.x; p.vy = -5; snd.chu = true; }
  }
  if (p.state === 1) p.frame = (p.frame + 1) % 3;
  else if (p.state === 2) {
    if (p.delay < 1) { p.frame += 1; if (p.frame > 4) { p.frame = 0; p.state = 1; } } else p.delay -= 1;
  } else if (p.state === 0) {
    p.delay += 1;
    if (p.delay > 3) { p.delay = 0; if (p.frame + p.swing < 0 || p.frame + p.swing > 4) p.swing = -p.swing; p.frame += p.swing; }
  }
  if (ended) {
    if (p.state === 0) { p.state = winner ? 5 : 6; if (winner) snd.pipikachu = true; p.delay = 0; p.frame = 0; }
    if (p.frame < 4) { p.delay += 1; if (p.delay > 4) { p.delay = 0; p.frame += 1; } }
  }
  void b;
}

/** The original computer player's choices. */
function cpuInput(c: Court, p: Pika, other: Pika, inp: Input) {
  const b = c.ball;
  inp.x = 0; inp.y = 0; inp.hit = false;
  const side = p.right ? 1 : 0;
  let target = b.land;
  if (Math.abs(b.x - p.x) > 100 && Math.abs(b.vx) < p.bold + 5) {
    const left = side * HALF;
    if ((b.land <= left || b.land >= side * W + HALF) && p.standBy === 0) target = left + HALF / 2;
  }
  if (Math.abs(target - p.x) > p.bold + 8) inp.x = p.x < target ? 1 : -1;
  else if (ri(c.rnd, 20) === 0) p.standBy = ri(c.rnd, 2);
  if (p.state === 0) {
    if (Math.abs(b.vx) < p.bold + 3 && Math.abs(b.x - p.x) < P_HALF && b.y > -36 && b.y < 10 * p.bold + 84 && b.vy > 0) inp.y = -1;
    const left = side * HALF, right = (side + 1) * HALF;
    if (b.land > left && b.land < right && Math.abs(b.x - p.x) > p.bold * 5 + 64 && b.x > left && b.x < right && b.y > 174) {
      inp.hit = true; inp.x = p.x < b.x ? 1 : -1;
    }
  } else if (p.state === 1 || p.state === 2) {
    if (Math.abs(b.x - p.x) > 8) inp.x = p.x < b.x ? 1 : -1;
    if (Math.abs(b.x - p.x) < 48 && Math.abs(b.y - p.y) < 48) {
      // aim a spike that lands on the other side, away from the other Pikachu
      const tries: [-1 | 0 | 1, -1 | 0 | 1][] = [];
      const ys: (-1 | 0 | 1)[] = ri(c.rnd, 2) === 0 ? [-1, 0, 1] : [1, 0, -1];
      for (const x of [1, 0] as const) for (const y of ys) tries.push([x, y]);
      for (const [x, y] of tries) {
        const copy = { x: b.x, y: b.y, vx: (b.x < HALF ? 1 : -1) * (Math.abs(x) + 1) * 10, vy: Math.abs(b.vy) * y * 2 };
        const land = landingOf(copy, false); // like the original, it forgets the pillar's side: its occasional mistake
        if ((land <= side * HALF || land >= side * W + HALF) && Math.abs(land - other.x) > 64) {
          inp.x = x as -1 | 0 | 1; inp.y = y; inp.hit = true;
          if (Math.abs(other.x - p.x) < 80 && inp.y !== -1) inp.y = -1;
          break;
        }
      }
    }
  }
}

/** One frame. Returns true when the ball touched the ground (a point; the side is `c.ball.x < HALF` = the left lost it). */
export function step(c: Court, inputs: [Input, Input], snd: Sounds, ended = false, winnerRight = false): boolean {
  const ground = stepBall(c.ball, snd);
  for (const i of [0, 1] as const) {
    c.ball.land = landingOf(c.ball);
    stepPika(c, i, inputs[i], snd, ended, winnerRight === (i === 1));
  }
  for (const i of [0, 1] as const) {
    const p = c.p[i];
    const touch = Math.abs(c.ball.x - p.x) <= P_HALF && Math.abs(c.ball.y - p.y) <= P_HALF;
    if (touch) { if (!p.touching) { hitBall(c, p, inputs[i], snd); p.touching = true; } }
    else p.touching = false;
  }
  return ground;
}

/** TP for a finished match: a win pays more the bigger the margin; a loss pays a little for each point taken. */
export const volleyPay = (mine: number, theirs: number) => (mine > theirs ? 450 + 25 * (mine - theirs) : 15 * mine);
