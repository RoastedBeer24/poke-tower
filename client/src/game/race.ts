// 전차 경주 (N7): four courses at 니네베, each run on one kind of mount. Four racers in four lanes; hold the spur
// to run faster at the cost of stamina (spent out, you trot for a while), change lanes round obstacles, jump the
// fences. The simulation is here (pure, fixed steps); ui/components/Race.tsx draws it and reads the keys.

export type CourseId = 'grass' | 'dirt' | 'rock' | 'hurdle';
export type Obstacle = 'tallgrass' | 'boulder' | 'rock' | 'fence';
export interface Course { id: CourseId; name: string; mount: string; ground: string; obstacle: Obstacle; note: string }
export const COURSES: Course[] = [
  { id: 'grass', name: '잔디 코스', mount: 'zebstrika', ground: 'ground_grass', obstacle: 'tallgrass', note: '제브라이카를 탄다. 긴 풀숲에 들어가면 느려진다. 줄을 바꿔 피하자.' },
  { id: 'dirt', name: '더트 코스', mount: 'mudsdale', ground: 'ground_dirt', obstacle: 'boulder', note: '만마드를 탄다. 길을 막은 바위에 부딪히면 멈춰 선다.' },
  { id: 'rock', name: '돌파 코스', mount: 'rhyhorn', ground: 'ground_rock', obstacle: 'rock', note: '뿔카노를 탄다. 깨지는 바위는 충분히 빠르면 들이받아 부수고, 느리면 멈춘다.' },
  { id: 'hurdle', name: '장애물 코스', mount: 'rapidashgalar', ground: 'ground_road', obstacle: 'fence', note: '가라르 날쌩마를 탄다. 울타리는 뛰어넘어야 한다.' },
];
export const course = (id: CourseId) => COURSES.find(c => c.id === id)!;

export const LANES = 4;
export const LENGTH = 3200;          // px (16 px a tile)
export const FEE = 500;
export const PRIZE = [6000, 2500, 1000, 0];
const CRUISE = 92, SPUR = 152, TIRED = 58, ACC = 140, DEC = 70;
const DRAIN = 0.34, REGEN = 0.16, TIRED_FOR = 2;
const JUMP = 0.5, JUMP_CD = 0.35;
export const SMASH_SPEED = 128;

export interface Block { x: number; lane: number; kind: Obstacle }
export interface Racer {
  lane: number; y: number; x: number; v: number; stamina: number;
  stun: number; tired: number; jump: number; jumpCd: number; time?: number;
  broke: Set<number>;   // obstacles this racer is past (smashed, or knocked over on a second hit)
  hit: Set<number>;     // obstacles this racer ran into once
  skill: number;        // AI only: how well it reads the course
}
export interface Input { spur: boolean; jump: boolean; lane: -1 | 0 | 1 }
export interface RaceState { course: Course; blocks: Block[]; racers: Racer[]; t: number; over: boolean }

/** A seeded course: obstacles every 150-240 px from the first 300 px to 250 px before the end. */
export function newRace(id: CourseId, seed: number): RaceState {
  let s = seed >>> 0 || 1;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 0x100000000; };
  const c = course(id);
  const blocks: Block[] = [];
  for (let x = 300; x < LENGTH - 250; x += 150 + rnd() * 90) {
    const lanes = [0, 1, 2, 3].sort(() => rnd() - 0.5);
    const n = c.obstacle === 'fence' ? 4 : c.obstacle === 'rock' ? 2 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 2);
    for (const lane of lanes.slice(0, n)) blocks.push({ x: Math.round(x), lane, kind: c.obstacle });
  }
  const racers = [0, 1, 2, 3].map(lane => ({ lane, y: lane, x: 0, v: 0, stamina: 1, stun: 0, tired: 0, jump: 0, jumpCd: 0, broke: new Set<number>(), hit: new Set<number>(), skill: lane === 0 ? 1 : 0.55 + rnd() * 0.35 }));
  return { course: c, blocks, racers, t: 0, over: false };
}

const W = 14;   // how wide a racer / an obstacle counts, px
const ahead = (st: RaceState, r: Racer, lane: number, within: number) =>
  st.blocks.findIndex((b, i) => b.lane === lane && b.x > r.x && b.x - r.x < within && !r.broke.has(i));

/** What a computer racer does this step. */
export function aiInput(st: RaceState, r: Racer, rnd: () => number): Input {
  const left = LENGTH - r.x;
  const spur = r.tired <= 0 && (r.stamina > 0.55 - 0.2 * r.skill || (left < 500 && r.stamina > 0.05));
  const i = ahead(st, r, r.lane, 70);
  let lane: Input['lane'] = 0, jump = false, sp = spur;
  if (i >= 0) {
    const b = st.blocks[i]!;
    if (b.kind === 'fence') jump = b.x - r.x < 26 && rnd() < r.skill * 0.6;
    else if (b.kind === 'rock') sp = r.stamina > 0.1;
    else if (rnd() < r.skill * 0.25) {
      const free = [-1, 1].filter(d => r.lane + d >= 0 && r.lane + d < LANES && ahead(st, r, r.lane + d, 90) < 0) as (-1 | 1)[];
      if (free.length) lane = free[Math.floor(rnd() * free.length)]!;
    }
  }
  return { spur: sp, jump, lane };
}

/** Move the race on by dt seconds (call with small steps). inputs[i] is racer i's input. */
export function step(st: RaceState, dt: number, inputs: Input[]) {
  if (st.over) return;
  st.t += dt;
  st.racers.forEach((r, k) => {
    if (r.time !== undefined) { r.x += r.v * dt; r.v = Math.max(0, r.v - DEC * dt); return; }
    const inp = inputs[k] ?? { spur: false, jump: false, lane: 0 };
    r.stun = Math.max(0, r.stun - dt); r.tired = Math.max(0, r.tired - dt); r.jump = Math.max(0, r.jump - dt); r.jumpCd = Math.max(0, r.jumpCd - dt);
    if (inp.lane && r.stun <= 0) r.lane = Math.min(LANES - 1, Math.max(0, r.lane + inp.lane));
    r.y += (r.lane - r.y) * Math.min(1, dt * 12);
    if (inp.jump && r.jump <= 0 && r.jumpCd <= 0 && r.stun <= 0) { r.jump = JUMP; r.jumpCd = JUMP + JUMP_CD; }
    const spur = inp.spur && r.tired <= 0 && r.stun <= 0;
    if (spur) { r.stamina -= DRAIN * dt; if (r.stamina <= 0) { r.stamina = 0; r.tired = TIRED_FOR; } }
    else r.stamina = Math.min(1, r.stamina + REGEN * dt);
    let cap = r.tired > 0 ? TIRED : spur ? SPUR : CRUISE;
    // In tall grass you wade.
    if (st.blocks.some(b => b.kind === 'tallgrass' && b.lane === r.lane && Math.abs(b.x - r.x) < W && Math.abs(r.y - r.lane) < 0.5)) cap = Math.min(cap, 48);
    if (r.stun > 0) cap = 0;
    r.v = r.v < cap ? Math.min(cap, r.v + ACC * dt) : Math.max(cap, r.v - DEC * 2 * dt);
    const nx = r.x + r.v * dt;
    // Hitting something solid between x and nx.
    st.blocks.forEach((b, i) => {
      if (b.kind === 'tallgrass' || r.broke.has(i) || Math.abs(r.y - b.lane) > 0.5) return;
      if (!(r.x < b.x - W / 2 && nx >= b.x - W / 2)) return;
      if (b.kind === 'fence' && r.jump > 0) return;
      if (b.kind === 'rock' && r.v >= SMASH_SPEED) { r.broke.add(i); r.v *= 0.8; return; }
      r.stun = b.kind === 'fence' ? 1 : b.kind === 'boulder' ? 0.8 : 0.6;
      r.v = 0;
      r.x = b.x - W / 2 - 1;
      // Run into it a second time and it gives way (no one is stuck behind it for good).
      if (r.hit.has(i)) r.broke.add(i); else r.hit.add(i);
    });
    if (r.stun <= 0) r.x = Math.max(r.x, nx);
    if (r.x >= LENGTH) r.time = st.t;
  });
  if (st.racers[0]!.time !== undefined && st.racers.every(r => r.time !== undefined || st.t - st.racers[0]!.time! > 6)) st.over = true;
}

/** Finishing places (0 = first), racers who never finished last. */
export function places(st: RaceState): number[] {
  const order = st.racers.map((r, i) => ({ i, t: r.time ?? Infinity, x: r.x })).sort((a, b) => a.t - b.t || b.x - a.x);
  const out: number[] = [];
  order.forEach((o, p) => { out[o.i] = p; });
  return out;
}
