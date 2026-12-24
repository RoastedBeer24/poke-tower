// 낚시: played like Stardew Valley's fishing, at the beach west of 타워 광장 (tools/region/maps/beach.py: a lake, a river and
// the sea, each with its own Pokemon) and the farm's pond. Hold to charge the cast (a farther cast brings bigger and
// rarer Pokemon), wait for the bite and strike in time, then the bar: hold to push the green bar up, let go and it sinks;
// keep the Pokemon inside it until the catch meter is full. Each Pokemon swims its own way (`Motion`); sometimes a
// treasure shows up in the column too. Never letting the Pokemon slip out is a perfect catch. Each catch pays TP by its
// kind and size and is noted in `meta.fishDex` (caught Pokemon never go to the box: only the record and the TP count).
// Gear (낚시의 집, `meta.tackle`): a rod (낡은 / 좋은 / 대단한 낚싯대: which Pokemon bite), bait (used up a cast at a time),
// tackle (kept; 좋은 낚싯대 one slot, 대단한 two) and the reel the smithy forges (forge.ts TOOLS 'reel').
// Bosses (`Boss`): each pool's master, met now and then by a good angler (each once a day), each with its own way of
// fighting (`Trait`); 가이오가 only on a storm day (home.ts stormOfDay), to the 대단한 낚싯대 with 심해 미끼, level 15+.
// A TP source with a daily cap like the Game Corner games (games/common.ts 'fishing').
import { species } from '../dex';
import type { Meta } from '../types';
import { payTp } from '../tp';
import { gainXp, profLevel, profLevelStart, profNextAt, PROF_TITLES, type Ranks } from '../skills';

/** How a Pokemon swims in the bar (Stardew's kinds): mixed = now and then anywhere, dart = sudden long jumps,
 * smooth = slow steady glides, sinker = drifts down, floater = drifts up. */
export type Motion = 'mixed' | 'dart' | 'smooth' | 'sinker' | 'floater';
/** Where the line goes in: the beach's three waters and the farm's pond. */
export type Pool = 'lake' | 'river' | 'sea' | 'pond' | 'ice' | 'reef' | 'lagoon';
export const POOL_KO: Record<Pool, string> = { lake: '호수', river: '강', sea: '바다', pond: '연못', ice: '얼음 구멍', reef: '산호초', lagoon: '석호' };
/** A boss's way of fighting (reelStep): school = 약어리 gathers its school past half the meter (harder from then on);
 * quake = 메깅 shakes the bar now and then; intimidate = 빨간 갸라도스 shrinks the bar at first, then turns wild past 40%;
 * flash = 랜턴 shows only while it flashes; grace = 밀로틱 swims faster after each slip; frenzy = 메가샤크니아 speeds up
 * over time; heavy = 원시어 sinks like a stone but always brings treasure (twice the pay); lunge = 어써러셔 lunges across
 * the column, more often once 싸리용 joins (past 50%); kyogre = three phases (rain pulls the bar down / primal: a narrow
 * bar on waves / origin pulse: bursts that tear at the line); freeze = 라프라스 (얼음낚시): the hole slowly freezes over (the bar
 * shrinks) and now and then it sings, which holds the bar still for a moment; tide = 다크펀치 (외딴 섬의 산호초): the tide rocks
 * the bar up and down, and now and then it swings its anchor across the column. */
export type Trait = 'school' | 'quake' | 'intimidate' | 'flash' | 'grace' | 'frenzy' | 'heavy' | 'lunge' | 'kyogre' | 'freeze' | 'tide';
export interface Boss { trait: Trait; title: string; lv: number; what: string; storm?: boolean; bait?: BaitId; shiny?: boolean }
export interface Fish {
  /** the record's key (fishDex): the species id, or `boss_<x>` for a boss */ id: string;
  /** the species shown (default: id) */ sp?: string;
  pools: Pool[]; rod: 1 | 2 | 3; w: number; diff: number; tp: number; motion: Motion;
  night?: 'only' | 'more'; day?: true; boss?: Boss;
}
const f = (id: string, pools: Pool[], rod: 1 | 2 | 3, w: number, diff: number, tp: number, motion: Motion, more: Partial<Fish> = {}): Fish =>
  ({ id, pools, rod, w, diff, tp, motion, ...more });
/** Every Pokemon that bites, by pool (diff 1-5 = how hard it fights; rod = the rod it needs). */
export const FISH: Fish[] = [
  // 호수 (and the farm's pond)
  f('magikarp', ['lake', 'river', 'pond', 'ice', 'lagoon'], 1, 40, 1, 15, 'smooth'),
  f('goldeen', ['lake', 'river', 'pond', 'lagoon'], 1, 18, 2, 30, 'mixed'),
  f('poliwag', ['lake', 'pond'], 1, 14, 2, 30, 'floater'),
  f('psyduck', ['lake'], 1, 12, 2, 35, 'floater'),
  f('wooper', ['lake', 'pond'], 1, 10, 2, 35, 'sinker'),
  f('lotad', ['lake', 'pond'], 1, 10, 1, 30, 'floater'),
  f('surskit', ['lake', 'pond'], 1, 8, 2, 40, 'floater', { day: true }),
  f('barboach', ['lake', 'river', 'pond'], 1, 10, 3, 45, 'sinker', { night: 'more' }),
  f('poliwhirl', ['lake'], 2, 4, 3, 80, 'floater'),
  f('lombre', ['lake'], 2, 4, 3, 75, 'smooth', { night: 'more' }),
  f('quagsire', ['lake'], 2, 3, 3, 90, 'sinker'),
  f('seaking', ['lake', 'river', 'pond', 'lagoon'], 2, 3, 4, 100, 'mixed'),
  f('golduck', ['lake'], 2, 3, 4, 110, 'mixed'),
  f('whiscash', ['lake', 'pond'], 2, 2, 5, 150, 'sinker', { night: 'more' }),
  f('feebas', ['lake', 'river', 'pond'], 2, 1.5, 4, 160, 'smooth'),
  f('gyarados', ['lake', 'pond'], 3, 1, 5, 260, 'dart'),
  // 강
  f('marill', ['river'], 1, 14, 2, 35, 'floater'),
  f('buizel', ['river'], 1, 9, 2, 45, 'dart', { day: true }),
  f('corphish', ['river', 'pond'], 1, 10, 3, 50, 'sinker'),
  f('chewtle', ['river'], 1, 9, 3, 50, 'sinker'),
  f('basculin', ['river'], 1, 10, 3, 55, 'dart'),
  f('arrokuda', ['river', 'sea'], 1, 8, 3, 55, 'dart'),
  f('azumarill', ['river'], 2, 3, 3, 110, 'floater'),
  f('crawdaunt', ['river'], 2, 3, 4, 130, 'sinker'),
  f('floatzel', ['river'], 2, 2, 4, 140, 'dart', { day: true }),
  f('drednaw', ['river'], 2, 2, 5, 170, 'sinker'),
  f('dratini', ['river'], 3, 1, 4, 220, 'smooth'),
  f('dragonair', ['river'], 3, 0.5, 5, 320, 'smooth'),
  // 바다
  f('tentacool', ['sea'], 1, 30, 1, 20, 'floater'),
  f('krabby', ['sea'], 1, 14, 2, 30, 'sinker'),
  f('horsea', ['sea', 'reef'], 1, 14, 2, 35, 'dart'),
  f('shellder', ['sea', 'ice'], 1, 12, 2, 35, 'sinker'),
  f('staryu', ['sea', 'reef'], 1, 10, 2, 40, 'mixed', { night: 'more' }),
  f('remoraid', ['sea'], 1, 10, 2, 40, 'dart'),
  f('finneon', ['sea'], 1, 10, 2, 45, 'smooth', { night: 'more' }),
  f('qwilfish', ['sea'], 1, 7, 3, 50, 'mixed'),
  f('skrelp', ['sea'], 1, 6, 3, 55, 'mixed'),
  f('clauncher', ['sea'], 1, 6, 3, 55, 'dart'),
  f('clamperl', ['sea', 'reef'], 1, 6, 3, 60, 'sinker'),
  f('luvdisc', ['sea', 'pond', 'reef', 'lagoon'], 1, 6, 2, 60, 'smooth'),
  f('chinchou', ['sea', 'pond'], 1, 8, 3, 60, 'floater', { night: 'only' }),
  f('carvanha', ['sea', 'pond'], 1, 6, 4, 70, 'dart'),
  f('mantyke', ['sea', 'reef'], 2, 5, 3, 70, 'floater'),
  f('wailmer', ['sea'], 2, 5, 3, 80, 'floater'),
  f('corsola', ['sea', 'reef'], 2, 4, 3, 90, 'sinker'),
  f('finizen', ['sea', 'reef'], 2, 3, 3, 100, 'dart', { day: true }),
  f('tentacruel', ['sea'], 2, 4, 4, 110, 'mixed'),
  f('lumineon', ['sea'], 2, 3, 3, 110, 'smooth', { night: 'more' }),
  f('seadra', ['sea'], 2, 3, 4, 120, 'dart'),
  f('kingler', ['sea'], 2, 3, 4, 120, 'sinker'),
  f('octillery', ['sea'], 2, 3, 4, 120, 'mixed'),
  f('alomomola', ['sea', 'reef'], 2, 2, 3, 140, 'smooth'),
  f('bruxish', ['sea', 'reef'], 2, 2, 4, 150, 'dart'),
  f('starmie', ['sea', 'reef'], 2, 2, 4, 150, 'mixed', { night: 'more' }),
  f('sharpedo', ['sea'], 2, 2, 5, 170, 'dart'),
  f('lanturn', ['sea', 'pond'], 2, 1.5, 5, 180, 'mixed', { night: 'only' }),
  f('mantine', ['sea', 'reef'], 3, 1.2, 4, 240, 'floater'),
  f('wailord', ['sea'], 3, 0.8, 5, 300, 'floater'),
  f('kingdra', ['sea'], 3, 0.6, 5, 360, 'dart'),
  // 얼음낚시 (은빛 설원의 언 호수, a hole drilled with the pickaxe): cold-water Pokemon of the original games
  f('seel', ['ice'], 1, 16, 2, 50, 'floater'),
  f('spheal', ['ice'], 1, 16, 2, 45, 'floater'),
  f('sealeo', ['ice'], 2, 6, 3, 110, 'mixed'),
  f('eiscue', ['ice'], 2, 4, 3, 140, 'floater'),
  f('dewgong', ['ice'], 2, 3, 4, 170, 'smooth'),
  f('cloyster', ['ice'], 2, 2.5, 4, 180, 'sinker'),
  f('walrein', ['ice'], 3, 1.2, 5, 300, 'sinker'),
  // 외딴 섬: the coral reef round the island (산호초) and the lagoon in its middle (석호), Alola's warm-water Pokemon (kinds
  // that live elsewhere too have 'reef' / 'lagoon' in their pools above)
  f('wishiwashi', ['reef', 'lagoon'], 1, 20, 2, 30, 'mixed'),
  f('pyukumuku', ['reef'], 1, 14, 1, 35, 'sinker'),
  f('mareanie', ['reef'], 1, 10, 3, 50, 'sinker'),
  f('toxapex', ['reef'], 2, 2.5, 5, 180, 'sinker'),
  f('tatsugiri', ['reef'], 2, 3, 4, 160, 'dart'),
  f('huntail', ['reef'], 2, 2, 4, 170, 'mixed', { night: 'more' }),
  f('gorebyss', ['reef'], 2, 2, 4, 170, 'smooth'),
  f('palafin', ['reef'], 3, 0.8, 5, 340, 'dart', { day: true }),
  f('dewpider', ['lagoon'], 1, 12, 2, 45, 'sinker'),
  f('tympole', ['lagoon'], 1, 12, 2, 35, 'floater'),
  f('frillish', ['lagoon'], 1, 8, 3, 55, 'floater'),
  f('araquanid', ['lagoon'], 2, 3, 4, 150, 'sinker'),
  f('palpitoad', ['lagoon'], 2, 4, 3, 90, 'floater'),
  f('jellicent', ['lagoon'], 2, 2, 4, 160, 'floater', { night: 'more' }),
  // 보스: each pool's master (once a day each)
  f('boss_wishiwashi', ['sea'], 2, 1, 4, 1500, 'mixed', { sp: 'wishiwashi', boss: { trait: 'school', title: '바다의 무리 약어리', lv: 5, what: '게이지가 반을 넘으면 무리를 지어 거세진다.' } }),
  f('boss_relicanth', ['sea'], 2, 1, 4, 2000, 'sinker', { sp: 'relicanth', boss: { trait: 'heavy', title: '살아있는 화석 시라칸', lv: 7, what: '돌처럼 가라앉는다. 대신 늘 보물을 품고 있다.' } }),
  f('boss_whiscash', ['lake'], 2, 1, 5, 1800, 'sinker', { sp: 'whiscash', boss: { trait: 'quake', title: '호수의 주인 메깅', lv: 6, what: '가끔 지진을 일으켜 막대를 흔든다.' } }),
  f('boss_lanturn', ['sea'], 2, 1, 5, 2200, 'mixed', { sp: 'lanturn', night: 'only', boss: { trait: 'flash', title: '심해의 등불 랜턴', lv: 8, what: '밤에만 나온다. 빛날 때만 모습이 보인다.' } }),
  f('boss_barraskewda', ['river'], 2, 1, 5, 2600, 'dart', { sp: 'barraskewda', boss: { trait: 'lunge', title: '급류의 사냥꾼 어써러셔', lv: 9, what: '막대를 가로질러 돌진한다. 싸리용이 합류하면 더 자주.' } }),
  f('boss_gyarados', ['lake'], 3, 1, 5, 3000, 'dart', { sp: 'gyarados', boss: { trait: 'intimidate', title: '빨간 갸라도스', lv: 10, shiny: true, what: '위협으로 막대를 줄이고, 화가 나면 날뛴다.' } }),
  f('boss_milotic', ['river'], 3, 1, 5, 3200, 'smooth', { sp: 'milotic', boss: { trait: 'grace', title: '강의 여신 밀로틱', lv: 11, what: '놓칠 때마다 더 빨라진다.' } }),
  f('boss_sharpedo', ['sea'], 3, 1, 5, 3500, 'dart', { sp: 'sharpedomega', boss: { trait: 'frenzy', title: '광란의 메가샤크니아', lv: 12, what: '시간이 갈수록 점점 빨라진다.' } }),
  f('boss_lapras', ['ice'], 3, 1, 5, 3400, 'smooth', { sp: 'lapras', boss: { trait: 'freeze', title: '얼음 호수의 가인 라프라스', lv: 12, what: '구멍이 점점 얼어 막대가 줄어든다. 노래하면 잠깐 막대가 굳는다.' } }),
  f('boss_dhelmise', ['reef'], 3, 1, 5, 3600, 'sinker', { sp: 'dhelmise', boss: { trait: 'tide', title: '침몰선의 닻 다크펀치', lv: 13, what: '밀물과 썰물이 막대를 흔든다. 가끔 닻을 크게 휘두른다.' } }),
  f('boss_kyogre', ['sea'], 3, 1, 6, 20000, 'mixed', { sp: 'kyogre', boss: { trait: 'kyogre', title: '바다의 화신 가이오가', lv: 15, storm: true, bait: 'abyss', what: '폭풍우 치는 날, 대단한 낚싯대와 심해 미끼로만. 비 → 원시회귀 → 근원의 파동.' } }),
];
export const SHINY_FISH = 1 / 200;
export const MOTION_KO: Record<Motion, string> = { mixed: '변덕', dart: '돌진', smooth: '유유', sinker: '바닥', floater: '수면' };
export const BOSSES = FISH.filter(x => x.boss);
export const spOf = (x: Fish) => x.sp ?? x.id;
/** Display name: a boss's title, else the species' Korean name (the caller has koSpecies). */
export const fishTitle = (x: Fish, ko: (id: string) => string) => x.boss?.title ?? ko(spOf(x));

// ---- gear (낚시의 집) ----
export type BaitId = 'honey' | 'lure' | 'superlure' | 'abyss';
export interface Bait { id: BaitId; name: string; tp: number; icon: string; rare: number; boss: number; delay: number; rod: number; what: string }
export const BAITS: Record<BaitId, Bait> = {
  honey: { id: 'honey', name: '달콤한 꿀 미끼', tp: 15, icon: 'honey', rare: 1, boss: 1, delay: 0.7, rod: 1, what: '입질이 빨리 온다.' },
  lure: { id: 'lure', name: '반짝 루어', tp: 60, icon: 'lure', rare: 1.6, boss: 1.5, delay: 0.85, rod: 1, what: '귀한 포켓몬이 잘 문다.' },
  superlure: { id: 'superlure', name: '황금 루어', tp: 250, icon: 'superlure', rare: 2.4, boss: 2, delay: 0.85, rod: 2, what: '귀한 포켓몬과 주인이 훨씬 잘 문다.' },
  abyss: { id: 'abyss', name: '심해 미끼', tp: 1000, icon: 'deepseascale', rare: 3, boss: 3, delay: 1, rod: 3, what: '가장 귀한 미끼. 바다의 화신을 부를 수 있다고 한다.' },
};
export const BAIT_IDS = Object.keys(BAITS) as BaitId[];
export type GearId = 'dowsing' | 'float' | 'quickhook' | 'grip' | 'baitbox';
export interface Gear { id: GearId; name: string; tp: number; icon: string; what: string; /** made at the private smithy (forge.ts 'baitbox'), never sold */ forged?: boolean }
export const GEARS: Record<GearId, Gear> = {
  dowsing: { id: 'dowsing', name: '보물 탐지기', tp: 2000, icon: 'dowsingmachine', what: '보물이 걸릴 확률 +12%p' },
  float: { id: 'float', name: '가벼운 찌', tp: 1500, icon: 'floatstone', what: '초록 막대가 조금 커진다' },
  quickhook: { id: 'quickhook', name: '재빠른 바늘', tp: 1200, icon: 'quickclaw', what: '입질이 빨리 오고 0.5초 더 기다려 준다' },
  grip: { id: 'grip', name: '꽉 잡는 갈고리', tp: 2500, icon: 'gripclaw', what: '포켓몬이 빠져나가도 게이지가 30% 덜 준다' },
  baitbox: { id: 'baitbox', name: '구리 미끼통', tp: 0, icon: 'baitbox', what: '미끼를 25% 확률로 아낀다 (대장간에서 만든다)', forged: true },
};
export const GEAR_IDS = Object.keys(GEARS) as GearId[];
export interface Rod { name: string; tp: number; ores?: Partial<Record<string, number>>; lv: number; zone: number; icon: string; slots: number; what: string }
/** Index = tier (0 = none). lv = the angler level needed to buy it. */
export const RODS: Rod[] = [
  { name: '낚싯대 없음', tp: 0, lv: 0, zone: 0, icon: '', slots: 0, what: '' },
  { name: '낡은 낚싯대', tp: 1000, lv: 1, zone: 0, icon: 'oldrod', slots: 0, what: '흔한 포켓몬이 문다.' },
  { name: '좋은 낚싯대', tp: 4000, ores: { iron: 25, copper: 20, coal: 20 }, lv: 4, zone: 1, icon: 'goodrod', slots: 1, what: '귀한 포켓몬과 주인들이 문다. 도구 1칸.' },
  { name: '대단한 낚싯대', tp: 12000, ores: { iron: 40, silver: 4, gold: 3, coal: 30 }, lv: 10, zone: 2, icon: 'superrod', slots: 2, what: '가장 귀한 포켓몬까지 문다. 도구 2칸.' },
];
export interface TackleState {
  rod: number;
  bait: Partial<Record<BaitId, number>>;
  /** the bait put on the hook (used up a cast at a time while any is left) */ baitOn?: BaitId | null;
  gear: GearId[]; use: GearId[];
  /** day number each boss was landed (once a day each) */ boss: Record<string, number>;
}
/** The angler's gear; anglers from before the beach get the 낡은 낚싯대 they fished with. */
export const tackleOf = (meta: Meta): TackleState => (meta.tackle ??= { rod: Object.keys(meta.fishDex ?? {}).length ? 1 : 0, bait: {}, gear: [], use: [], boss: {} });
const payFor = (meta: Meta, tp: number) => payTp(meta, tp, 'fishing');
/** Why the next rod can't be bought ('' = it can). */
export function rodBlock(meta: Meta, lv: number): string {
  const t = tackleOf(meta), next = RODS[t.rod + 1];
  if (!next) return '가장 좋은 낚싯대를 가지고 있다.';
  if (lv < next.lv) return `낚시 레벨 ${next.lv}부터 살 수 있다.`;
  if ((meta.tp ?? 0) < next.tp) return 'TP가 모자란다.';
  // ore from the smithy's store (owner's call, 2026-12: rods cost TP + resources)
  const ore = (meta.works?.forge?.ore ?? {}) as Record<string, number>;
  if (Object.entries(next.ores ?? {}).some(([o, n]) => (ore[o] ?? 0) < (n ?? 0))) return '광석이 모자란다.';
  return '';
}
export function buyRod(meta: Meta, lv: number): boolean {
  if (rodBlock(meta, lv)) return false;
  const t = tackleOf(meta);
  const next = RODS[t.rod + 1]!;
  payFor(meta, next.tp);
  const ore = meta.works?.forge?.ore as Record<string, number> | undefined;
  if (ore) for (const [o, n] of Object.entries(next.ores ?? {})) ore[o] = (ore[o] ?? 0) - (n ?? 0);
  t.rod++;
  return true;
}
export function buyBait(meta: Meta, id: BaitId, n: number): boolean {
  const t = tackleOf(meta), b = BAITS[id];
  if (t.rod < b.rod || n < 1 || !payFor(meta, b.tp * n)) return false;
  t.bait[id] = (t.bait[id] ?? 0) + n;
  t.baitOn ??= id;
  return true;
}
export function buyGear(meta: Meta, id: GearId): boolean {
  const t = tackleOf(meta);
  if (t.gear.includes(id) || t.rod < 2 || GEARS[id].forged || !payFor(meta, GEARS[id].tp)) return false;
  t.gear.push(id);
  if (t.use.length < RODS[t.rod]!.slots) t.use.push(id);
  return true;
}
/** Put a bought tackle on or take it off (as many as the rod has slots). */
export function toggleGear(meta: Meta, id: GearId): boolean {
  const t = tackleOf(meta);
  if (t.use.includes(id)) { t.use = t.use.filter(g => g !== id); return true; }
  if (!t.gear.includes(id) || t.use.length >= RODS[t.rod]!.slots) return false;
  t.use.push(id);
  return true;
}
/** The bait for the next cast, used up now (null = none left / none chosen). */
export function takeBait(meta: Meta, keep = 0, rnd: () => number = Math.random): BaitId | null {
  const t = tackleOf(meta), id = t.baitOn;
  if (!id || !(t.bait[id]! > 0)) return null;
  if (!(keep > 0 && rnd() < keep)) t.bait[id] = t.bait[id]! - 1;   // 미끼 아끼기 keeps it now and then
  return id;
}

/** Everything that decides what bites. */
export interface Cast {
  pool: Pool; night: boolean;
  /** how far the cast went (0-1): rarer kinds up to twice as likely */ power: number;
  rod: number; bait?: BaitId | null;
  /** the angler level (1-20) */ lv: number; storm?: boolean;
  /** bosses already landed today */ done?: string[];
}
const at = (c: Partial<Cast>): Cast => ({ pool: 'pond', night: false, power: 0, rod: 3, lv: 1, ...c });
/** The ordinary Pokemon of a pool (no bosses), weighted. */
export function fishPool(c: Partial<Cast> = {}): Fish[] {
  const k = at(c), b = k.bait ? BAITS[k.bait] : null;
  return FISH.filter(x => !x.boss && x.pools.includes(k.pool) && x.rod <= k.rod && (k.night || x.night !== 'only') && !(k.night && x.day)).map(x => {
    let w = k.night && x.night === 'more' ? x.w * 2 : x.w;
    if (x.tp >= 60) w *= (1 + k.power) * (b?.rare ?? 1);
    return w === x.w ? x : { ...x, w };
  });
}
export const BOSS_RATE = 0.025;
/** The bosses that could bite this cast, with their chance. */
export function bossChances(c: Partial<Cast>): { fish: Fish; p: number }[] {
  const k = at(c), b = k.bait ? BAITS[k.bait] : null;
  return BOSSES.filter(x => x.pools.includes(k.pool) && x.rod <= k.rod && k.lv >= x.boss!.lv && !(k.done ?? []).includes(x.id)
    && (k.night || x.night !== 'only') && (!x.boss!.storm || k.storm) && (!x.boss!.bait || k.bait === x.boss!.bait))
    .map(x => ({ fish: x, p: x.boss!.trait === 'kyogre' ? 0.12 * (0.5 + k.power) : BOSS_RATE * (b?.boss ?? 1) * (0.5 + k.power) }));
}
export function drawFish(c: Partial<Cast> = {}, r: () => number = Math.random): Fish {
  for (const { fish, p } of bossChances(c)) if (r() < p) return fish;
  const pool = fishPool(c);
  let x = r() * pool.reduce((s, y) => s + y.w, 0);
  for (const y of pool) { x -= y.w; if (x < 0) return y; }
  return pool[0]!;
}
/** Size in cm: the Pokedex height ±35%, a bell curve; ratio 1 = average. A far cast (power) leans bigger, a perfect catch too;
 *  a boss is always a big one. */
export function rollSize(id: string, r: () => number = Math.random, power = 0, perfect = false, bonus = 0, boss = false): { cm: number; ratio: number } {
  const ratio = Math.min(1.35 + bonus + (boss ? 0.3 : 0), 0.65 + 0.7 * ((r() + r() + r()) / 3) + power * 0.12 + (perfect ? 0.06 : 0) + bonus + (boss ? 0.3 : 0));
  return { cm: Math.max(1, Math.round(species(id).heightm * 100 * ratio)), ratio };
}
/** TP for a catch: kind x size, x3 shiny (a boss that is always shiny is not), x1.25 perfect (more with 낚시왕), x `mul` (the 장사 skills). */
export const fishPay = (x: Fish, ratio: number, shiny: boolean, perfect = false, perfectMul = 1.25, mul = 1) =>
  Math.round(x.tp * (0.7 + 0.6 * ratio) * (shiny && !x.boss?.shiny ? 3 : 1) * (perfect ? perfectMul : 1) * mul);

/** The cast meter: power goes up and down while held (one way in 0.8 s). */
export const castPower = (heldMs: number) => { const t = (heldMs / 800) % 2; return t < 1 ? t : 2 - t; };
/** How long it takes to bite (ms) and how long the bite lasts before it lets go. */
export const biteDelay = (r: () => number = Math.random) => 1500 + r() * 3500;
/** 얼음낚시: the line drops straight down the hole (no cast meter), and bites come slower. */
export const ICE_POWER = 0.5, ICE_DELAY = 1.5;
export const BITE_WINDOW = 1300;

// ---- treasures (found in the bar now and then; paid with the catch) ----
export interface Treasure { id: string; name: string; tp: number; w: number }
export const TREASURES: Treasure[] = [
  { id: 'pearl', name: '진주', tp: 60, w: 50 },
  { id: 'stardust', name: '별의모래', tp: 80, w: 34 },
  { id: 'heartscale', name: '하트비늘', tp: 100, w: 26 },
  { id: 'reliccopper', name: '고대의동화', tp: 120, w: 22 },
  { id: 'bigpearl', name: '큰진주', tp: 150, w: 28 },
  { id: 'relicsilver', name: '고대의은화', tp: 250, w: 12 },
  { id: 'nugget', name: '금구슬', tp: 300, w: 16 },
  { id: 'starpiece', name: '별의조각', tp: 350, w: 9 },
  { id: 'pearlstring', name: '경단진주', tp: 500, w: 6 },
  { id: 'relicgold', name: '고대의금화', tp: 550, w: 5 },
  { id: 'bignugget', name: '큰금구슬', tp: 600, w: 6 },
  { id: 'cometshard', name: '혜성조각', tp: 900, w: 3 },
  { id: 'relicvase', name: '고대의꽃병', tp: 1200, w: 2 },
  { id: 'reliccrown', name: '고대의왕관', tp: 2500, w: 0.8 },
];
export const TREASURE_CHANCE = 0.18;
/** A treasure; `rich` (a boss that hoards them) draws from the dearer half. */
export function drawTreasure(r: () => number = Math.random, rich = false): Treasure {
  const list = rich ? TREASURES.filter(t => t.tp >= 250) : TREASURES;
  let x = r() * list.reduce((s, t) => s + t.w, 0);
  for (const t of list) { x -= t.w; if (x < 0) return t; }
  return list[0]!;
}

// ---- the bar (60 fps steps on a 0-100 column, 0 = bottom) ----
export const ZONE = 28;
/** The Pokemon's icon counts as inside a little past the bar's edges. */
export const GRACE = 2.5;
/** Something a boss did this frame, for the screen's effects. */
export type ReelEvent = 'school' | 'quake' | 'roar' | 'rage' | 'ally' | 'lunge' | 'phase2' | 'phase3' | 'pulse' | 'sing' | 'slip';
export interface Reel {
  /** the bar's height (ZONE + 릴 숙련 + gear; a boss may squeeze it) */ size: number;
  /** how fast the meter drains while the Pokemon is out (1 = plain; 드래그 조절 lowers it) */ drain: number;
  zone: number; zv: number; fish: number; target: number; fv: number; line: number; t: number;
  /** never slipped out of the bar */ perfect: boolean;
  /** the treasure: where it sits, how far it is caught (0-100), when it shows up; null = none this time */
  chest: { y: number; got: number; at: number; done: boolean } | null;
  /** bosses: the bar's size before any squeeze, times it slipped out, the phase (가이오가 1-3), whether the Pokemon
   *  shows (랜턴), a partner joined (싸리용), the next quake / lunge / pulse frame, and this frame's event */
  base: number; slips: number; was: boolean; phase: number; shown: boolean; ally: boolean; next: number; ev: ReelEvent | null;
  /** frames the bar stays still (라프라스's song) */ still: number;
}
/** A boss squeezes the bar to this much of its size (가이오가's primal phase squeezes it further). */
export const BOSS_BAR = 0.85;
export const newReel = (r: () => number = Math.random, t: FishTune = BASE_TUNE, trait?: Trait): Reel => ({
  size: trait ? t.zone * Math.min(1, BOSS_BAR + t.bossBar) : t.zone, base: trait ? t.zone * Math.min(1, BOSS_BAR + t.bossBar) : t.zone, drain: t.drain,
  zone: 0, zv: 0, fish: 20 + r() * 30, target: -1, fv: 0, line: t.startLine, t: 0, perfect: true,
  chest: trait === 'heavy' ? { y: 8 + r() * 30, got: 0, at: 60 + Math.floor(r() * 120), done: false }
    : r() < t.treasure ? { y: 12 + r() * 76, got: 0, at: 90 + Math.floor(r() * 150), done: false } : null,
  slips: 0, was: true, phase: 1, shown: true, ally: false, next: 150 + Math.floor(r() * 120), ev: null, still: 0,
});
const rand = (r: () => number, a: number, b: number) => a + r() * (b - a);
/** One frame; returns 'caught' / 'lost' when it ends. `trait` = a boss's way of fighting. */
export function reelStep(s: Reel, hold: boolean, diff: number, r: () => number = Math.random, motion: Motion = 'mixed', trait?: Trait): 'caught' | 'lost' | null {
  s.t++;
  s.ev = null;
  // ---- the boss's turn ----
  let spd = 1, often = motion === 'dart' ? 1.25 : motion === 'smooth' ? 0.6 : 1, sink = 0, pull = 0;
  if (trait === 'school') {
    if (s.line >= 50 && s.phase === 1) { s.phase = 2; s.ev = 'school'; }
    if (s.phase === 2) { diff += 1.5; spd = 1.3; }
  } else if (trait === 'quake') {
    if (s.t >= s.next) { s.next = s.t + 200 + Math.floor(r() * 160); s.zv += (r() < 0.5 ? -1 : 1) * rand(r, 1.6, 2.6); s.ev = 'quake'; }
  } else if (trait === 'intimidate') {
    if (s.t === 1) s.ev = 'roar';
    s.size = s.base * (s.t < 150 ? 1 - 0.3 * (s.t / 150) : 0.7);
    if (s.line >= 40 && s.phase === 1) { s.phase = 2; s.ev = 'rage'; }
    if (s.phase === 2) { often *= 1.6; spd = 1.15; }
  } else if (trait === 'flash') {
    s.shown = (s.t % 100) < 38;   // a flash of about 0.6 s every 1.7 s
  } else if (trait === 'grace') {
    spd = 1.15 + 0.25 * s.slips;
  } else if (trait === 'frenzy') {
    spd = 1 + Math.min(1.2, s.t / 1500);
  } else if (trait === 'heavy') {
    sink = 0.022 * diff;
  } else if (trait === 'lunge') {
    if (s.line >= 50 && !s.ally) { s.ally = true; s.ev = 'ally'; }
    if (s.t >= s.next) {
      s.next = s.t + Math.floor((s.ally ? 110 : 190) + r() * 90);
      s.target = s.fish > 50 ? rand(r, 2, 18) : rand(r, 82, 98);
      s.fv = (s.target - s.fish) / 14;
      s.ev = 'lunge';
    }
    if (s.ally) spd = 1.2;
  } else if (trait === 'freeze') {
    s.size = s.base * Math.max(0.6, 1 - s.t / 3000);                  // the hole freezes over
    if (s.t >= s.next) { s.next = s.t + 260 + Math.floor(r() * 140); s.still = 45; s.ev = 'sing'; }
  } else if (trait === 'tide') {
    pull = Math.sin(s.t / 45) * 0.085;                                 // the tide rocks the bar
    if (s.t >= s.next) {                                               // the anchor swings across the column
      s.next = s.t + 170 + Math.floor(r() * 110);
      s.target = s.fish > 50 ? rand(r, 4, 20) : rand(r, 80, 96);
      s.fv = (s.target - s.fish) / 12;
      s.ev = 'lunge';
    }
  } else if (trait === 'kyogre') {
    const ph = s.line >= 67 ? 3 : s.line >= 34 ? 2 : 1;
    if (ph > s.phase) { s.phase = ph; s.ev = ph === 2 ? 'phase2' : 'phase3'; }
    if (s.phase === 1) pull = -0.06;                                   // 비: the rain drags the bar down
    if (s.phase >= 2) { s.size = s.base * 0.8; pull = Math.sin(s.t / 22) * 0.11; spd = 1.15; }   // 원시회귀: a narrow bar on the waves
    if (s.phase === 3 && s.t >= s.next) {                              // 근원의 파동: a burst throws the Pokemon and tears at the line
      s.next = s.t + 150 + Math.floor(r() * 90);
      s.target = rand(r, 0, 100); s.fv = (s.target - s.fish) / 16;
      s.ev = 'pulse';
    }
  }
  // the bar: pushed up while held, falls otherwise, bounces off the bottom
  // (gentler than Stardew's: a tap nudges it, holding climbs steadily, so it can be steered with one key)
  if (s.still > 0) { s.still--; s.zv = 0; } else s.zv += (hold ? 0.17 : -0.15) + pull;
  s.zv = Math.max(-2.4, Math.min(2.4, s.zv));
  s.zone += s.zv;
  if (s.zone < 0) { s.zone = 0; s.zv = Math.abs(s.zv) > 0.6 ? -s.zv * 0.35 : 0; }
  if (s.zone > 100 - s.size) { s.zone = 100 - s.size; s.zv = Math.min(0, s.zv); }
  // the Pokemon (after Stardew's bobber bar): now and then it picks a new depth, as far as its difficulty allows
  const d = 12 + Math.min(diff, 5) * 17 + Math.max(0, diff - 5) * 8; // 29..97, more past 5
  if (r() < (d * often) / 1000 && (motion !== 'smooth' || s.target < 0)) {
    const pct = Math.min(0.9, (d + rand(r, 5, 35)) / 100) * (motion === 'dart' ? 1.1 : 1);
    s.target = Math.max(0, Math.min(100, s.fish + rand(r, -s.fish, 100 - s.fish) * pct));
  }
  if (s.target >= 0) {
    const tow = (s.target - s.fish) / (motion === 'smooth' ? 70 : motion === 'dart' ? 24 : 36);
    s.fv += (tow * spd - s.fv) / (motion === 'smooth' ? 12 : 5);
    if (Math.abs(s.target - s.fish) < 2) s.target = -1;
  } else s.fv *= 0.9;
  if (motion === 'sinker') s.fv -= 0.008 * diff;
  if (motion === 'floater') s.fv += 0.008 * diff;
  s.fv -= sink;
  s.fish += s.fv;
  if (s.fish < 0 || s.fish > 100) { s.fish = Math.max(0, Math.min(100, s.fish)); s.fv = 0; }
  const inBar = (y: number) => y >= s.zone - GRACE && y <= s.zone + s.size + GRACE;
  // the treasure: caught by holding it inside the bar; while it is being caught the catch meter never falls
  let chestIn = false;
  const c = s.chest;
  if (c && !c.done && s.t >= c.at) {
    chestIn = inBar(c.y);
    c.got = Math.max(0, c.got + (chestIn ? 0.75 : -0.3));
    if (c.got >= 100) { c.got = 100; c.done = true; }
  }
  const on = inBar(s.fish);
  if (!on) s.perfect = false;
  if (s.was && !on) { s.slips++; if (!s.ev) s.ev = 'slip'; }
  s.was = on;
  // a boss's line fills far slower (a long fight) and slips cost more
  const slow = trait === 'kyogre' ? 0.3 : trait ? 0.5 : 1, bite = trait ? 1.1 : 1;
  s.line += on ? (0.32 - Math.min(diff, 6) * 0.015) * slow : chestIn ? 0 : -(0.17 + Math.min(diff, 6) * 0.03) * s.drain * bite;
  if (s.ev === 'pulse' && !on) s.line -= 6;
  if (s.line >= 100) { s.line = 100; return 'caught'; }
  if (s.line <= 0) { s.line = 0; return 'lost'; }
  return null;
}

/** `fast` = the quickest landing in seconds (bosses' 도전 기록). */
export interface FishEntry { n: number; best: number; shiny?: boolean; fast?: number }
/** Seconds a reel took (the bar runs at 60 steps a second), to a tenth. */
export const reelSecs = (r: Reel) => Math.round(r.t / 6) / 10;
export function noteCatch(dex: Record<string, FishEntry>, id: string, cm: number, shiny: boolean, secs?: number): boolean {
  const e = (dex[id] ??= { n: 0, best: 0 });
  e.n++;
  if (secs !== undefined && secs > 0 && (e.fast === undefined || secs < e.fast)) e.fast = secs;
  if (shiny) e.shiny = true;
  const record = cm > e.best;
  if (record) e.best = cm;
  return record;
}

// ---- 낚시꾼 등급 and the skill tree (like the smithy's: one point per level, reset for TP) ----
/** Experience for a catch: the Pokemon's difficulty, +1 for a perfect catch, +1 for a treasure. A lost one teaches a little. */
export const fishXp = (x: Fish, perfect: boolean, treasure: boolean) => (x.boss ? 10 * x.diff : x.diff) + (perfect ? 1 : 0) + (treasure ? 1 : 0);
export const FISH_XP_LOST = 1;
// Levels and the skill tree live in game/skills.ts (profession 'angler'): 20 levels, one point a level.
export const fishLevelOf = (xp: number) => profLevel('angler', xp) - 1;
export const fishNextAt = (xp: number) => profNextAt('angler', xp);
export const fishLevelStart = (xp: number) => profLevelStart('angler', xp);
export const FISH_LEVEL_NAME = PROF_TITLES.angler;
export interface AnglerState { xp: number }
export const anglerOf = (meta: Meta): AnglerState => (meta.angler ??= { xp: 0 });
/** Adds experience; true when the level went up. */
export const gainFishXp = (meta: Meta, n: number): boolean => gainXp(meta, 'angler', n) > 0;

/** Everything the skills change. */
export interface FishTune {
  zone: number; drain: number; startLine: number; treasure: number;
  bite: number; delay: number; castBonus: number; shiny: number; size: number;
  perfectMul: number; pay: number; recordMul: number; treasurePay: number;
  /** 대어 제압: what a boss squeezes off the bar is this much smaller; pay of bosses / of the others (폭풍의 낚시꾼 / 그물질 장인) */
  bossBar: number; bossPay: number; plainPay: number;
  /** 미끼 아끼기: chance a cast keeps its bait */ baitKeep: number;
}
export const BASE_TUNE: FishTune = {
  zone: ZONE, drain: 1, startLine: 28, treasure: TREASURE_CHANCE, bite: BITE_WINDOW, delay: 1, castBonus: 0, shiny: SHINY_FISH, size: 0,
  perfectMul: 1.25, pay: 1, recordMul: 1, treasurePay: 1, bossBar: 0, bossPay: 1, plainPay: 1, baitKeep: 0,
};
/** The angler's knobs from the learnt ranks (game/skills.ts ranksOf(meta, 'angler')). */
export function fishTune(sk: Ranks | undefined): FishTune {
  const r = (id: string) => sk?.[id] ?? 0;
  return {
    zone: ZONE + 3 * r('reel'), drain: 1 - 0.12 * r('drag'), startLine: 28 + 10 * r('line'),
    treasure: TREASURE_CHANCE + 0.06 * r('treasure') + (r('netter') ? 0.05 : 0), bite: BITE_WINDOW + 400 * r('hook'), delay: 1 - 0.15 * r('patience'),
    castBonus: 0.15 * r('cast'), shiny: SHINY_FISH * (1 + 0.5 * r('shiny')), size: 0.04 * r('trophy'),
    perfectMul: r('king') ? 1.5 : 1.25, pay: 1 + 0.08 * r('market'), recordMul: r('record') ? 1.5 : 1,
    treasurePay: 1 + 0.15 * r('appraise'),
    bossBar: 0.05 * r('bossbar'), bossPay: r('storm') ? 1.5 : 1, plainPay: r('netter') ? 1.15 : 1, baitKeep: 0.2 * r('baitsave'),
  };
}
/** How far a cast went once 멀리 던지기 adds to it (0-1). */
export const castWith = (power: number, t: FishTune) => Math.min(1, power + t.castBonus * (0.5 + power / 2));
/** The skills' knobs with the gear on top: the rod and the smithy's reel (forge.ts TOOLS 'reel', tier 0-3) widen the bar,
 *  tackle in use adds its own, the bait shortens the wait. */
export function gearTune(t: FishTune, rod: number, reel: number, use: GearId[], bait?: BaitId | null, engrave?: string): FishTune {
  const has = (g: GearId) => use.includes(g);
  // 릴 각인 (forge.ts ENGRAVES): 인내 = the meter drains less, 보물찾기 = more treasure
  return {
    ...t,
    zone: t.zone + (RODS[rod]?.zone ?? 0) + 1.5 * reel + (has('float') ? 3 : 0),
    drain: t.drain * (1 - 0.06 * reel) * (has('grip') ? 0.7 : 1) * (engrave === 'r_calm' ? 0.88 : 1),
    treasure: t.treasure + (has('dowsing') ? 0.12 : 0) + (engrave === 'r_find' ? 0.06 : 0),
    baitKeep: Math.min(0.9, t.baitKeep + (has('baitbox') ? 0.25 : 0)),
    bite: t.bite + (has('quickhook') ? 500 : 0),
    delay: t.delay * (has('quickhook') ? 0.85 : 1) * (bait ? BAITS[bait].delay : 1),
    castBonus: t.castBonus + (reel >= 3 ? 0.1 : 0),
  };
}
/** Bosses landed today (each once a day). */
export const bossesDone = (meta: Meta, day: number) => Object.entries(tackleOf(meta).boss).filter(([, d]) => d === day).map(([id]) => id);

/** 요리 재료 (game/sandwich.ts): a landed fish now and then leaves a 훈제토막 (a boss always two), into the bag / shed. */
export const FILLET_CHANCE = 0.35;
export const filletDrop = (boss: boolean, r: number) => (boss ? 2 : r < FILLET_CHANCE ? 1 : 0);
