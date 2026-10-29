// 아스달 story auto-play: a new save walks the whole main story (1장 → 4장, the league, 기원단의 남은 자들) on the real
// maps, step by step as the 다음 목표 HUD (game/asdalGoal.ts) names it. Each step finds a way on foot / by surf / through
// warps to the person who moves the story on (tests/storyWalk.ts, Town.tsx's movement rules), with the talk spots of
// ui/asdal.ts regionWorld standing where they stand for the flags so far (guards, seals, rubble, rocks), then talks to
// them / beats them through the real story code (battles always won). A broken flag, a guard that never leaves or a place
// you can't reach fails here before a deploy. New chapters: add their steps to STORY (and to asdalGoal's list).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { Meta } from '../src/game/types';
import type { Spot, Talk } from '../src/ui/screens/Town';

// --- The UI around the story code: saving into one test save, battles won at once, scenes over at once.
const slot = { meta: null as unknown as Meta };
const travels: { map: string; at?: { x: number; y: number } }[] = [];
const battles: { kind: string; id: string }[] = [];
vi.mock('../src/ui/save', () => ({ updateSlot: (fn: (s: { meta: Meta }) => void) => fn(slot) }));
vi.mock('../src/ui/store', () => ({ toast: () => undefined, getState: () => ({ settings: {} }), setState: () => undefined }));
vi.mock('../src/ui/audio', () => ({ sfx: () => undefined, music: () => undefined }));
vi.mock('../src/ui/screens/Wild', () => ({
  LEVEL_CAPS: [15, 20, 25, 30, 35, 40, 45, 50, 60],
  adventureParty: (box: { hp: number }[]) => box.slice(0, 6),
  // Every battle is won (and a wild one caught).
  startEncounter: (e: { kind: string; id: string }, done: (e: unknown, won: boolean, caught: boolean) => void) => { battles.push({ kind: e.kind, id: e.id }); done(e, true, true); },
}));
vi.mock('../src/ui/screens/Town', () => ({
  playScene: () => Promise.resolve(),
  fieldMoveCutin: () => undefined,
  fastTravel: (map: string, at?: { x: number; y: number }) => { travels.push({ map, at }); },
}));

const { regionWorld, towerElevator, iceSealOpens, flags } = await import('../src/ui/asdal');
const { nextGoal } = await import('../src/game/asdalGoal');
const { createMon } = await import('../src/game/mon');
const { deposit } = await import('../src/game/storage');
const { FLOOD_MAPS, seasonal } = await import('../src/game/flood');
const W = await import('./storyWalk');
type RegionIndex = import('../src/ui/asdal').RegionIndex;
type Pos = import('./storyWalk').Pos;

const loadIndex = (): RegionIndex => {
  const j = JSON.parse(readFileSync(join(__dirname, '../public/region/asdal/index.json'), 'utf8')) as RegionIndex;
  for (const [k, v] of Object.entries(FLOOD_MAPS)) if (seasonal(k) === v && j[v]) j[k] = j[v];   // as TownLobby does
  return j;
};

/** One step of the story: what the HUD says, whom to see (in order), what must hold afterwards. */
interface Step { goal: RegExp; see: string[]; sets?: string[]; badge?: string; choose?: Record<string, RegExp> }
const STORY: Step[] = [
  // 1장 「하늘 거울」
  { goal: /시더 박사 만나기/, see: ['prof'], sets: ['starter'] },
  { goal: /리라와 겨루기/, see: ['hanui1'], sets: ['rival1'] },
  { goal: /세미라/, see: ['dodam'], badge: 'rock', sets: ['theft'] },
  { goal: /기원단 쫓기/, see: ['anu'], sets: ['anu', 'mirror1'] },
  { goal: /3번 도로에서 리라/, see: ['hanui2'], sets: ['rival2'] },
  { goal: /우트나에게 도전/, see: ['naru'], badge: 'water' },
  { goal: /부두의 시더 박사/, see: ['prof_dock'], sets: ['ch1'] },
  // 2장 「바다 건너」
  { goal: /우트나에게 말 걸기/, see: ['naru_pier'], sets: ['surf'] },
  { goal: /해송시티로/, see: ['hanui3'], sets: ['rival3'] },
  { goal: /에타나/, see: ['haram'], badge: 'wind' },
  { goal: /아지트에 들어가기/, see: ['mago1'], sets: ['hideout'] },
  { goal: /엔키두/, see: ['danya'], badge: 'fist' },
  // the plaques: north-east, south-east, south-west, north-west
  { goal: /석상 수수께끼/, see: ['rp_ne', 'rp_se', 'rp_sw', 'rp_nw'], sets: ['ruins_open'] },
  { goal: /이슈타르 막기/, see: ['mago2'], sets: ['mago2'] },
  { goal: /쇠의 왕/, see: ['registeel'], sets: ['registeel', 'mirror2', 'ch2'], choose: { registeel: /맞선다/ } },
  // 3장 「불과 얼음」
  { goal: /사르곤/, see: ['bulmi'], badge: 'fire' },
  { goal: /남동쪽 길의 리라/, see: ['hanui4'], sets: ['rival4'] },
  { goal: /아다파/, see: ['seori'], badge: 'ice' },
  { goal: /등대항/, see: ['anu2'], sets: ['ch3'] },
  // 4장 「탑의 문」
  { goal: /니사바/, see: ['nisaba'], badge: 'psy' },
  { goal: /토트/, see: ['thoth'], sets: ['t:thoth'] },
  { goal: /하늘기둥에 오르기/, see: ['nergal'], sets: ['t:nergal'] },
  { goal: /마르두크 막기/, see: ['marduk1'], sets: ['sky'] },
  { goal: /아루루/, see: ['aruru'], badge: 'garden' },
  { goal: /세크메트/, see: ['sekhmet'], sets: ['t:sekhmet'] },
  { goal: /아누비스/, see: ['anubis'], sets: ['t:anubis'] },
  { goal: /라 만나기/, see: ['ra'], sets: ['ujet'] },
  { goal: /타워 꼭대기/, see: ['elevator', 'marduk2'], sets: ['ch4'], choose: { elevator: /꼭대기/ } },
  // 아스달 리그
  { goal: /아스달 리그에 도전/, see: ['gilgamesh'], sets: ['t:gilgamesh'] },
  { goal: /아르테미시아/, see: ['artemisia'], sets: ['t:artemisia'] },
  { goal: /다리우스/, see: ['darius'], sets: ['t:darius'] },
  { goal: /쿠푸/, see: ['khufu'], sets: ['t:khufu'] },
  { goal: /니므롯/, see: ['nimrod'], sets: ['champion'] },
  { goal: /전당/, see: ['fame'], sets: ['fame'] },
  // 기원단의 남은 자들
  { goal: /서기관의 집/, see: ['nabu'], sets: ['nabu'] },
  { goal: /아지트로 다시/, see: ['nergal2', 'ereshkigal'], sets: ['giwon'] },
  // 5장 「문 너머」
  { goal: /타워 꼭대기의 문/, see: ['elevator', 'eresh5'], sets: ['ch5_gate'], choose: { elevator: /꼭대기/ } },
  { goal: /서쪽 바다의 불빛/, see: ['marduk3'], sets: ['ch5_marduk'] },
  { goal: /섬 동굴 가장 깊은 곳/, see: ['kyogre'], sets: ['ch5'], choose: { kyogre: /맞선다/ } },
];
/** Optional after the story (reported, not required): the three kings and the giant. */
const OPTIONAL: { name: string; see: string[]; sets: string[]; still?: boolean }[] = [
  { name: '해독표', see: ['glyph:1', 'glyph:2', 'glyph:3', 'glyph:4', 'glyph:5', 'glyph:6'], sets: [1, 2, 3, 4, 5, 6].map(n => `glyph:${n}`) },
  { name: '바위의 왕', see: ['dr_b3', 'regirock'], sets: ['dr_open', 'regi:regirock'] },
  { name: '얼음의 왕', see: ['ic_text', 'regice'], sets: ['ic_open', 'regi:regice'], still: true },
  { name: '거인', see: ['regigigas'], sets: ['regi:regigigas'] },
];
/** Maps reached through a menu or an item, not by walking (TownLobby: 탐사 키트, 비밀기지; the tower lobby elevator). */
const BY_MENU = ['asdal/base', 'asdal/underground', 'asdal/towertop'];
/** Maps a person takes you to (a choice that fast-travels): from the map they stand on, while they are there. */
const BY_TALK: { from: string; id: string; to: string; at: { x: number; y: number } }[] = [
  { from: 'asdal/towertop', id: 'ra_door', to: 'asdal/bd_harbor', at: { x: 8, y: 3 } },   // 5장: 라 holds the gate open
];
const ENDINGS = ['ch1', 'ch2', 'ch3', 'ch4', 'champion', 'fame', 'giwon', 'ch5'];
const BADGES = ['rock', 'water', 'wind', 'fist', 'fire', 'ice', 'psy', 'garden'];

const newMeta = (): Meta => ({ seen: [], caught: [], starters: [], eggMoves: [], bp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, asdal: {} }) as unknown as Meta;
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

/** A playthrough: the save, where the player stands, and what happened. */
class Play {
  index = loadIndex();
  pos: Pos = { map: 'asdal/home2f', x: 4, y: 4 };   // TownLobby NEW_START
  log: string[] = [];
  notices: Talk[] = [];
  constructor() { slot.meta = newMeta(); }
  get meta() { return slot.meta; }
  get f() { return flags(this.meta); }
  /** TownLobby's world for the story so far: the region maps plus the tower lobby's elevator. */
  world(): Record<string, Spot[]> {
    const w = regionWorld(this.index, {
      meta: this.meta, name: '테스트',
      talk: (gfx, name, text, choices) => ({ gfx, name, text, choices }),
      notice: t => { this.notices.push(t); },
      takeStarter: id => { const m = createMon(id, { level: 5 }); slot.meta.asdal = { ...slot.meta.asdal, starter: id }; deposit(slot.meta, [m]); },
      dexVerdict: () => '', quiz: () => undefined, shop: () => undefined, forge: () => undefined, dig: () => undefined, underground: () => undefined,
      daycare: () => undefined, dex: () => undefined, blender: () => undefined, contest: () => undefined, trader: () => undefined, baseEdit: () => undefined,
    });
    w.towerlobby = [{ id: 'elevator', kind: 'sign', x: 6, y: 1, talk: () => towerElevator(this.meta) }];
    return w;
  }
  field(world: Record<string, Spot[]>) {
    const f = this.f;
    return {
      world, canSurf: f.has('surf') && f.has('badge:water'),
      // Rocks with the badge for their field move, and item balls (picked up), can be cleared out of the way.
      clearable: (map: string, s: Spot) => { const n = this.index[map]?.npcs.find(x => x.id === s.id); return !!n && (!!n.item || (!!n.obstacle && f.has(n.obstacle.need))); },
    };
  }
  /** Answer a dialogue: the scripted choice (or the first), then what runs when the box closes. */
  answer(t: Talk, pick?: RegExp) {
    if (t.choices?.length) {
      const c = (pick && t.choices.find(x => pick.test(x.label))) ?? t.choices[0];
      c.run();
    }
    t.then?.();
    while (this.notices.length) { const n = this.notices.shift()!; n.then?.(); }
  }
  async use(spot: Spot, pick?: RegExp) {
    this.answer(spot.talk(), pick);
    await flush();
    const t = travels.shift();
    if (t) { const p = W.travel(t.map, t.at); if (p) this.pos = p; }
  }
  /** Walk to `id` (wherever it stands now) and talk to it. Returns why not, or null. */
  async see(id: string, pick?: RegExp): Promise<string | null> {
    const world = this.world();
    // 'glyph:<n>': whoever hands out that piece of the 해독표
    if (id.startsWith('glyph:')) id = Object.values(this.index).flatMap(m => m.npcs).find(n => `glyph:${n.glyph}` === id)?.id ?? id;
    const where = Object.entries(world).filter(([, ss]) => ss.some(s => s.id === id)).map(([k]) => k);
    if (!where.length) return `${id} is on no map for flags [${[...this.f].filter(x => !x.startsWith('visit:')).join(', ')}]`;
    const route = W.walk(this.pos, this.field(world), (p, m) => where.includes(p.map) && W.facing(p, m, world[p.map].find(s => s.id === id)!, world[p.map]));
    if (!route) {
      // Say where the way is cut: the maps you could reach with nobody in the way but can't now, and who stands at their edge.
      const open = new Set<string>(), now = this.reachable();
      W.walk(this.pos, { ...this.field(world), world: {} }, p => { open.add(p.map); return false; });
      const cut = [...open].filter(m => !now.has(m));
      const blockers = [...now].flatMap(k => (world[k] ?? []).filter(s => !s.wander && s.kind !== 'sign' && !s.onTouch).map(s => `${k.replace('asdal/', '')}:${s.id}`));
      return `no way from ${this.pos.map} (${this.pos.x},${this.pos.y}) to ${id} in ${where.join(', ')}; cut off: ${cut.join(' ') || '(no map: the way is shut on a map you can reach, by someone standing in it or by the map itself)'}; people on reachable maps: ${blockers.filter(b => /gate|guard|road|seal|grunt|rock|ob_/.test(b)).join(' ')}`;
    }
    for (const c of route.cleared) await this.use(c.spot);
    this.pos = route.to;
    this.log.push(`${id}: ${route.maps.join(' → ')}`);
    // Talk with the world as it is now (a rock cleared on the way changes the flags).
    const fresh = route.cleared.length ? this.world() : world;
    await this.use((fresh[route.to.map] ?? world[route.to.map]).find(s => s.id === id) ?? world[route.to.map].find(s => s.id === id)!, pick);
    return null;
  }
  /** Everyone who matters (trainers, story people, item balls, 해독표 pieces) that can't be reached from here now. */
  unreachable(): string[] {
    const world = this.world(), tiles = new Map<string, Set<number>>();
    W.walk(this.pos, this.field(world), p => { let t = tiles.get(p.map); if (!t) tiles.set(p.map, t = new Set()); t.add(p.y * 4096 + p.x); return false; });
    const out: string[] = [];
    for (const [key, m] of Object.entries(this.index)) {
      // Not walked into: the other season's 하피 강, and places you get to with an item or a menu (비밀기지, 지하대동굴).
      if (Object.values(FLOOD_MAPS).includes(key) || BY_MENU.includes(key)) continue;
      const md = W.loadMap(key), t = tiles.get(key);
      for (const n of m.npcs) {
        if (!(n.trainer || n.story || n.item || n.glyph)) continue;
        const sp = world[key]?.find(s => s.id === n.id);
        if (!sp || !md) continue;   // not there for these flags (beaten, picked up, gone)
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dx, dy]) => [1, 2].map(k => ({ map: key, x: sp.x + md.pad + dx * k, y: sp.y + md.pad + dy * k })));
        const ok = !!t && near.some(q => t.has(q.y * 4096 + q.x) && W.facing(q, md, sp, world[key]));
        if (!ok) out.push(`${key.replace('asdal/', '')}:${n.id}`);
      }
    }
    return out;
  }
  /** Every map you can get to from here right now. */
  reachable(): Set<string> {
    const seen = new Set<string>();
    const world = this.world(), field = this.field(world);
    W.walk(this.pos, field, p => { seen.add(p.map); return false; });
    // Also by elevator: 포켓몬 타워 꼭대기 is a menu away from the tower lobby (BY_MENU), so count it once the story opened it.
    if (seen.has('towerlobby') && towerElevator(this.meta).choices) seen.add('asdal/towertop');
    for (const l of BY_TALK) {
      if (!seen.has(l.from) || !world[l.from]?.some(sp => sp.id === l.id)) continue;
      const start = W.travel(l.to, l.at);
      if (start) W.walk(start, field, p => { seen.add(p.map); return false; });
    }
    return seen;
  }
}

/** Day and night, a dry week and a flood week (time-of-day people, 하피 강): the story must go through in both. */
const RUNS = [
  { name: 'day', at: new Date(2026, 5, 10, 12, 0) },
  { name: 'night, the other week', at: new Date(2026, 5, 17, 22, 0) },
];

describe.each(RUNS)('아스달 story playthrough ($name)', ({ at }) => {
  beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(at); });
  afterAll(() => { vi.useRealTimers(); });

  it('a new save reaches every ending flag, step by step as the 다음 목표 says', async () => {
    const play = new Play();
    const everReached = new Set<string>();
    for (const step of STORY) {
      const goal = nextGoal(play.meta);
      expect(goal?.text, `before 「${step.goal.source}」`).toMatch(step.goal);
      for (const m of play.reachable()) everReached.add(m);
      for (const id of step.see) {
        const why = await play.see(id, step.choose?.[id]);
        expect(why, `「${goal!.text}」: ${id}`).toBeNull();
      }
      const f = play.f;
      for (const fl of step.sets ?? []) expect(f.has(fl), `「${goal!.text}」 sets ${fl}`).toBe(true);
      if (step.badge) expect(play.meta.asdal?.badges, `「${goal!.text}」 gives the badge`).toContain(step.badge);
      // The HUD moved on.
      expect(nextGoal(play.meta)?.text ?? '', `after 「${goal!.text}」`).not.toMatch(step.goal);
    }
    const f = play.f;
    for (const e of ENDINGS) expect(f.has(e), e).toBe(true);
    expect(play.meta.asdal?.badges).toEqual(BADGES);
    // Nothing got shut for good: every map reachable along the way is still reachable at the end.
    const now = play.reachable();
    // (포켓몬 타워 꼭대기 is reached by the lobby elevator: it must still go up.)
    const lost = [...everReached].filter(m => !now.has(m) && !BY_MENU.includes(m));
    expect(lost, 'maps cut off after the story').toEqual([]);
    expect(towerElevator(play.meta).choices?.[0]?.label).toMatch(/꼭대기/);

    // Optional content: walk it too, but only report what can't be done.
    const report: string[] = [];
    for (const o of OPTIONAL) {
      let why: string | null = null;
      for (const id of o.see) {
        why = await play.see(id, /맞선다/);
        if (why) break;
        // 얼음의 왕: the seal opens when you keep still a minute after reading (TownLobby's timer).
        if (o.still && iceSealOpens(play.meta, 60_000)) slot.meta.asdal!.flags = [...(slot.meta.asdal!.flags ?? []), 'ic_open'];
      }
      const miss = o.sets.filter(s => !play.f.has(s));
      report.push(`${o.name}: ${why ?? (miss.length ? `missing ${miss.join(', ')}` : 'ok')}`);
    }
    const far = play.unreachable();
    console.info(`[story] ${play.log.length} visits, ${battles.length} battles\n  optional: ${report.join(' / ')}\n  out of reach after the story: ${far.join(' ') || 'none'}`);
    lastFlags = play.f;
    lastIndex = play.index;
  });
});

let lastFlags: Set<string> = new Set();
let lastIndex: RegionIndex = {};

describe('story flags', () => {
  it('everything that waits for a flag gets it somewhere (no dead content)', () => {
    expect(lastFlags.size).toBeGreaterThan(0);
    const dead: string[] = [];
    for (const [key, m] of Object.entries(lastIndex)) {
      for (const n of m.npcs) {
        if (n.when && !lastFlags.has(n.when)) dead.push(`${key} ${n.id} when=${n.when}`);
        for (const [fl] of n.later ?? []) if (!lastFlags.has(fl)) dead.push(`${key} ${n.id} later=${fl}`);
      }
      for (const w of [...(m.wild ?? []), ...(m.surfwild ?? [])]) if (w.when && !lastFlags.has(w.when)) dead.push(`${key} wild ${w.species} when=${w.when}`);
    }
    expect(dead).toEqual([]);
  });
  it('every gate opens (guards, seals, rubble: their unless flag is set by the end)', () => {
    const shut: string[] = [];
    for (const [key, m] of Object.entries(lastIndex)) {
      for (const n of m.npcs) if (n.unless && /gate|guard|road\d|cave_grunt|seal|rp_door/.test(n.id) && !lastFlags.has(n.unless)) shut.push(`${key} ${n.id} unless=${n.unless}`);
    }
    expect(shut).toEqual([]);
  });
});
