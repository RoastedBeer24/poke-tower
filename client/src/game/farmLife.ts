// 농장 포켓몬의 생활 (owner's picks H5-H8 / H10, 2026-12): the day's routine (stateOf), what each one likes to have on the farm
// (likesOf → 편안함), who gets along with whom (h.bonds: 서먹함 → 친구 → 단짝, families, rivals), one or two little wishes a day
// (h.asks) and the play furniture (TOYS, all Emerald's own pictures: tools/town/playdecor.py). Rules only; home.ts calls
// lifeDaily once a day (petDaily) and teamExtra for the job bonus, ui/home/* shows it.
// home.ts and this file import each other: nothing of home.ts may be read while this module loads.
import type { Meta, Mon } from './types';
import { species } from './dex';
import { Rng } from './rng';
import { natureTaste } from './games/cafe';
import { nocturnal, petName } from './farmPets';
import { addLog, EXTRA_TEXT } from './farmLog';
import { eul, eun, gwa, iga, ro } from './battle/josa';
import {
  CROPS, CROP_IDS, DECOR, FARM, GOOD_NAME, dayOf, farmLevel, giveItem, haveGood, homeOf, itemName, petsOf, seasonAt, takeGood,
  type CropId, type GoodId, type HomeSave, type Placed,
} from './home';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
const typesOf = (sp: string) => species(sp).types as string[];
const heightOf = (sp: string) => species(sp).heightm || 1;
const onFarm = (h: HomeSave) => h.placed.filter(p => p.map === FARM);

// ── 하루 일과 (H5) ─────────────────────────────────────────────────────────────────────────────────────────────────────
export type Phase = 'meal' | 'work' | 'nap' | 'gather' | 'sleep';
/** The farm's day: 5-8 breakfast, work, 12-14 nap time, work, 17-21 together at dusk, then sleep. */
export function phaseAt(now: number): Phase {
  const h = new Date(now).getHours();
  return h < 5 || h >= 21 ? 'sleep' : h < 8 ? 'meal' : h < 12 ? 'work' : h < 14 ? 'nap' : h < 17 ? 'work' : 'gather';
}
export type PetState = 'sleep' | 'nap' | 'meal' | 'gather' | 'shelter' | 'play' | 'work';
export const STATE_KO: Record<PetState, string> = { sleep: '자는 중', nap: '낮잠 자는 중', meal: '아침 먹는 중', gather: '모여서 쉬는 중', shelter: '비를 피하는 중', play: '신나게 노는 중', work: '일하는 중' };
/** What one farm Pokemon is up to now. Night ones (farmPets.ts nocturnal) doze by day and work at night; the sleepless never
 *  sleep; rain sends all but Water and Grass types under the eaves, snow delights Ice types. */
export function stateOf(m: { uid: string; species: string; ability?: string }, now: number, wx: string | null): PetState {
  const p = phaseAt(now), t = typesOf(m.species), awake = m.ability === 'insomnia' || m.ability === 'vitalspirit', night = nocturnal(m.species, m.ability);
  if (p === 'sleep') return night ? 'work' : 'sleep';
  if (night && !awake && p !== 'gather') return 'nap';
  if (wx === 'rain') return t.includes('Water') ? 'play' : t.includes('Grass') ? 'work' : 'shelter';
  if (wx === 'snow' && t.includes('Ice')) return 'play';
  if (p === 'nap') return !awake && hash(`nap:${m.uid}:${dayOf(now)}`) % 2 ? 'nap' : 'work';
  return p;
}
export const isResting = (s: PetState) => s === 'sleep' || s === 'nap';

// 먹이통: filled once a day with a crop for each Pokemon there, all jobs count BOWL_BONUS more that day.
export const BOWL = 'decor_g_bowl', BOWL_BONUS = 0.1;
export const bowlFull = (h: HomeSave, now = Date.now()) => h.bowl?.d === dayOf(now);
export const bowlPlaced = (h: HomeSave) => onFarm(h).some(p => p.id === BOWL);
/** Crops that can fill it now (enough of one kind), cheapest first. */
export const bowlCrops = (h: HomeSave) => CROP_IDS.filter(c => haveGood(h, c) >= Math.max(1, h.pets.length)).sort((a, b) => CROPS[a].seed - CROPS[b].seed);
export function fillBowl(meta: Meta, c: CropId, now = Date.now()): string {
  const h = homeOf(meta), n = petsOf(meta).length;
  if (!bowlPlaced(h)) return '농장에 먹이통이 없어요.';
  if (!n) return '농장에 사는 포켓몬이 없어요.';
  if (bowlFull(h, now)) return '오늘은 이미 채웠어요.';
  if (haveGood(h, c) < n) return `${iga(GOOD_NAME[c])} ${n}개 필요해요.`;
  takeGood(h, c, n);
  h.bowl = { d: dayOf(now), g: c };
  addLog(h, { id: `meal:${dayOf(now)}`, t: now, k: 'meal', g: c, n });
  return '';
}

// ── 좋아하는 자리 (H6) ─────────────────────────────────────────────────────────────────────────────────────────────────
export interface Like { /** any of these on the farm will do */ ids: string[]; /** 「○○ 곁에서 쉬고 싶어 한다」 */ want: string; why: 'type' | 'nature' | 'size' }
const FLOWERS = ['decor_g_flower_red', 'decor_g_flower_pink', 'decor_g_flower_yellow', 'decor_g_flower_blue', 'decor_g_flowerbox', 'decor_g_flowerbox_red'];
const BUSHES = ['decor_g_bush', 'decor_g_bush_round'], TENTS = ['decor_g_tent_red', 'decor_g_tent_blue'];
const L = (want: string, ...ids: string[]) => ({ want, ids });
const TYPE_LIKE: Record<string, { want: string; ids: string[] }> = {
  Normal: L('공을 굴리며 놀고 싶어 한다', 'decor_g_ball'),
  Fire: L('장작불 곁에서 몸을 녹이고 싶어 한다', 'decor_g_campfire', 'fire_cushion'),
  Water: L('물가에서 첨벙거리고 싶어 한다', 'decor_g_pool', 'decor_g_fountain', 'water_cushion'),
  Electric: L('반짝이는 불빛을 바라보고 싶어 한다', 'decor_copper_lantern', 'decor_glitter_mat', 'decor_round_tv', 'decor_tv', 'decor_cute_tv'),
  Grass: L('꽃 사이에서 볕을 쬐고 싶어 한다', ...FLOWERS, 'grass_cushion'),
  Ice: L('차갑고 투명한 것 곁에 있고 싶어 한다', 'decor_g_glass', 'decor_g_fountain'),
  Fighting: L('몸을 단련할 도구를 찾고 있다', 'decor_tire', 'decor_jump_mat', 'decor_solid_board'),
  Poison: L('우거진 덤불 속에 숨고 싶어 한다', ...BUSHES),
  Ground: L('모래에 몸을 비비고 싶어 한다', 'decor_g_sand', 'decor_sand_ornament'),
  Flying: L('높은 곳에 앉아 바람을 쐬고 싶어 한다', 'decor_g_feeder', 'decor_weathervane', 'decor_g_slide'),
  Psychic: L('빙글빙글 도는 무늬를 보고 싶어 한다', 'decor_spin_mat', 'decor_glitter_mat', 'spin_cushion'),
  Bug: L('꽃과 덤불 사이를 날아다니고 싶어 한다', ...FLOWERS, ...BUSHES),
  Rock: L('바위 곁에 가만히 있고 싶어 한다', 'decor_g_rocks', 'decor_red_brick', 'decor_yellow_brick', 'decor_blue_brick'),
  Ghost: L('어둑한 그늘과 등불을 찾고 있다', 'decor_copper_lantern', ...TENTS),
  Dragon: L('빛나는 보물 곁을 지키고 싶어 한다', 'decor_g_glass', 'decor_glitter_mat', 'decor_m_blade', 'decor_m_shield', 'decor_m_statue', 'decor_m_crown'),
  Dark: L('어둑한 텐트나 덤불에 몸을 숨기고 싶어 한다', ...TENTS, ...BUSHES),
  Steel: L('쇠붙이 곁에 있고 싶어 한다', 'decor_weathervane', 'decor_copper_lantern', 'decor_tire'),
  Fairy: L('예쁜 꽃 상자 곁에 앉고 싶어 한다', 'decor_g_flowerbox', 'decor_g_flowerbox_red', 'decor_g_flower_pink', 'kiss_cushion'),
};
/** By the flavour its nature likes (the main games' nature table): the bold ones want action, the quick ones toys... */
const NATURE_LIKE: Record<string, { want: string; ids: string[] }> = {
  spicy: L('힘을 쏟아부을 놀이를 하고 싶어 한다', 'decor_tire', 'decor_jump_mat', 'decor_g_log'),
  sour: L('울타리를 두른 든든한 자리를 좋아하는 것 같다', 'decor_g_fence', 'decor_g_fence_post', 'decor_g_rocks'),
  dry: L('신기한 물건을 들여다보고 싶어 한다', 'decor_g_glass', 'decor_g_sign', 'decor_round_tv', 'decor_tv', 'decor_cute_tv', 'decor_weathervane'),
  bitter: L('조용한 텐트에서 쉬고 싶어 한다', ...TENTS, ...BUSHES),
  sweet: L('신나게 미끄러지며 놀고 싶어 한다', 'decor_g_slide', 'decor_g_ball', 'decor_jump_mat'),
  '': L('폭신한 쿠션에 앉고 싶어 한다', 'pika_cushion', 'round_cushion', 'kiss_cushion', 'zigzag_cushion', 'spin_cushion', 'diamond_cushion', 'ball_cushion', 'grass_cushion', 'fire_cushion', 'water_cushion'),
};
const SIZE_LIKE = {
  small: L('쏙 들어갈 작은 자리를 찾고 있다', 'decor_g_log', ...BUSHES, 'decor_g_flowerbox', 'decor_g_flowerbox_red'),
  mid: L('편하게 누울 곳을 찾고 있다', ...TENTS, 'decor_g_sand', 'decor_comfort_chair'),
  big: L('큰 몸을 뉘일 넓은 자리를 찾고 있다', 'decor_g_sand', 'decor_g_pool'),
};
export function likesOf(m: Pick<Mon, 'uid' | 'species' | 'nature'>): Like[] {
  const t = typesOf(m.species), ty = t[t.length > 1 ? hash(m.uid) % 2 : 0]!, cm = heightOf(m.species);
  return [
    { ...(TYPE_LIKE[ty] ?? TYPE_LIKE.Normal!), why: 'type' },
    { ...NATURE_LIKE[natureTaste((m.nature ?? '').toLowerCase())?.likes ?? '']!, why: 'nature' },
    { ...(cm < 0.7 ? SIZE_LIKE.small : cm <= 1.6 ? SIZE_LIKE.mid : SIZE_LIKE.big), why: 'size' },
  ];
}
export const liked = (h: HomeSave, l: Like) => onFarm(h).some(p => l.ids.includes(p.id));
/** 편안함 0-3: how many of the three things it likes stand on the farm. */
export const comfortOf = (h: HomeSave, m: Pick<Mon, 'uid' | 'species' | 'nature'>) => likesOf(m).filter(l => liked(h, l)).length;
export const COMFORT_KO = ['낯선 자리', '지낼 만함', '편안함', '아주 편안함'];
/** Which of `mons` like a piece (the 꾸미기 tab). */
export const likedBy = (mons: Mon[], id: string) => mons.filter(m => likesOf(m).some(l => l.ids.includes(id)));

// ── 놀이 가구 (H10) ────────────────────────────────────────────────────────────────────────────────────────────────────
export interface Toy { /** 「○○와 ○○가 …」 */ play: string; /** alone: 「○○가 …」 */ solo: string; note: string; fits: (sp: string) => boolean; /** the tile it plays on, from the piece's own */ at: [number, number] }
const anyType = (sp: string, ...t: string[]) => typesOf(sp).some(x => t.includes(x));
export const TOYS: Record<string, Toy> = {
  decor_g_ball: { play: '공을 주고받으며 놀았다', solo: '공을 이리저리 굴리며 놀았다', note: '작고 날쌘 포켓몬이 좋아해요 (키 1.7m까지)', fits: sp => heightOf(sp) <= 1.7, at: [0, 0] },
  decor_g_slide: { play: '미끄럼틀을 번갈아 탔다', solo: '미끄럼틀을 타고 또 탔다', note: '키 1.2m까지의 포켓몬이 타고 놀아요', fits: sp => heightOf(sp) <= 1.2, at: [0, 0] },
  decor_g_pool: { play: '물놀이장에서 물장구를 쳤다', solo: '물놀이장에 둥둥 떠 있었다', note: '물 · 얼음 · 드래곤 타입이 좋아해요', fits: sp => anyType(sp, 'Water', 'Ice', 'Dragon'), at: [0, -1] },
  decor_g_sand: { play: '모래밭에서 모래성을 쌓았다', solo: '모래밭에서 뒹굴며 놀았다', note: '땅 · 바위 · 강철 · 불꽃 타입과 몸집이 큰 포켓몬이 좋아해요', fits: sp => anyType(sp, 'Ground', 'Rock', 'Steel', 'Fire') || heightOf(sp) > 1.6, at: [0, -1] },
  decor_g_log: { play: '통나무를 넘고 구르며 놀았다', solo: '통나무 위에서 균형을 잡으며 놀았다', note: '풀 · 벌레 · 노말 · 독 타입과 키 0.7m보다 작은 포켓몬이 좋아해요', fits: sp => anyType(sp, 'Grass', 'Bug', 'Normal', 'Poison') || heightOf(sp) < 0.7, at: [0, 0] },
  decor_jump_mat: { play: '점프 매트에서 누가 더 높이 뛰나 겨뤘다', solo: '점프 매트에서 통통 뛰며 놀았다', note: '격투 · 전기 · 에스퍼 · 비행 · 페어리 타입이 좋아해요', fits: sp => anyType(sp, 'Fighting', 'Electric', 'Psychic', 'Flying', 'Fairy'), at: [0, 0] },
  decor_tire: { play: '타이어를 굴리며 힘을 겨뤘다', solo: '타이어를 굴리며 힘을 길렀다', note: '격투 · 악 · 강철 · 바위 타입이 좋아해요', fits: sp => anyType(sp, 'Fighting', 'Dark', 'Steel', 'Rock'), at: [0, 0] },
};
/** Places to nap: cushions (small ones) and tents (anyone), on the farm. */
export const NAP_PIECES = (h: HomeSave) => onFarm(h).filter(p => TENTS.includes(p.id) || DECOR[p.id]?.cat === 'cushion');
export interface PlacedToy { id: string; x: number; y: number }
export const toysOn = (placed: Placed[]): PlacedToy[] => placed.filter(p => p.map === FARM && TOYS[p.id]).map(p => ({ id: p.id, x: p.x + TOYS[p.id]!.at[0], y: p.y + TOYS[p.id]!.at[1] }));

// ── 사이 (H7) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export const FRIENDS_AT = 6, BUDDY_AT = 18, BONDS_KEPT = 120;
export const bondKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const rootOf = (sp: string): string => { let s = species(sp); for (let k = 0; k < 4 && s.prevo; k++) s = species(s.prevo); return s.id; };
export const sameFamily = (a: string, b: string) => rootOf(a) === rootOf(b);
/** The older one of a family pair (the more evolved): the younger follows it about. */
export const stageOf = (sp: string) => { let s = species(sp), n = 0; while (s.prevo && n < 4) { s = species(s.prevo); n++; } return n; };
/** Known rivals and friends of the games (by the first of their line). */
const RIVALS = ['seviper|zangoose', 'durant|heatmor', 'carbink|sableye', 'corsola|mareanie', 'heracross|pinsir', 'groudon|kyogre'];
const CLOSE = ['minun|plusle', 'illumise|volbeat', 'karrablast|shelmet', 'mantyke|remoraid', 'shellder|slowpoke', 'lunatone|solrock', 'nidoranf|nidoranm', 'latias|latios', 'miltank|tauros'];
const pairIn = (l: string[], a: string, b: string) => l.includes([rootOf(a), rootOf(b)].sort().join('|'));
export const areRivals = (a: string, b: string) => pairIn(RIVALS, a, b);
/** Where two start: rivals below zero, a family or an old pair well ahead. */
export const startBond = (a: string, b: string) => (areRivals(a, b) ? -6 : sameFamily(a, b) ? 10 : pairIn(CLOSE, a, b) ? 8 : 0);
export type BondLevel = 'feud' | 'shy' | 'friend' | 'buddy';
export const bondLevel = (n: number): BondLevel => (n < 0 ? 'feud' : n < FRIENDS_AT ? 'shy' : n < BUDDY_AT ? 'friend' : 'buddy');
export const BOND_KO: Record<BondLevel, string> = { feud: '으르렁거리는 사이', shy: '서먹한 사이', friend: '친구', buddy: '단짝' };
type Pet = Pick<Mon, 'uid' | 'species' | 'nickname'>;
export const bondOf = (h: HomeSave, a: Pet, b: Pet) => h.bonds?.[bondKey(a.uid, b.uid)] ?? startBond(a.species, b.species);
/** Bring two closer by n; a new level is noted in the 농장 일지. */
export function addBond(h: HomeSave, a: Pet, b: Pet, n: number, t: number): BondLevel | null {
  const was = bondOf(h, a, b), now = Math.min(60, was + n), l0 = bondLevel(was), l1 = bondLevel(now);
  (h.bonds ??= {})[bondKey(a.uid, b.uid)] = now;
  if (l0 === l1) return null;
  addLog(h, { id: `bond:${l1}:${bondKey(a.uid, b.uid)}`, t, k: l0 === 'feud' ? 'peace' : 'bond', who: petName(a), to: petName(b), v: l1 });
  return l1;
}
export function pairsOf<T extends Pet>(pets: T[]): [T, T][] { return pets.flatMap((a, i) => pets.slice(i + 1).map(b => [a, b] as [T, T])); }
/** Its best friend among those living there (friend or closer). */
export function bestOf<T extends Pet>(h: HomeSave, m: T, pets: T[]): { with: T; n: number; level: BondLevel } | null {
  let out: { with: T; n: number; level: BondLevel } | null = null;
  for (const o of pets) if (o.uid !== m.uid) { const n = bondOf(h, m, o); if (n >= FRIENDS_AT && (!out || n > out.n)) out = { with: o, n, level: bondLevel(n) }; }
  return out;
}
/** Extra weight of one Pokemon in its jobs: a filled bowl, a 단짝 living there too. */
export const BUDDY_BONUS = 0.1;
export function teamExtra(h: HomeSave, m: Pet, pets: Pet[], now: number): number {
  return (bowlFull(h, now) ? BOWL_BONUS : 0) + (pets.some(o => o.uid !== m.uid && bondOf(h, m, o) >= BUDDY_AT) ? BUDDY_BONUS : 0);
}
/** Bonds of Pokemon no longer in the box go; at most BONDS_KEPT stay (saveSize.ts). */
export function trimBonds(h: HomeSave, has: (uid: string) => boolean) {
  if (!h.bonds) return;
  const keep = Object.entries(h.bonds).filter(([k]) => k.split('|').every(has)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, BONDS_KEPT);
  if (keep.length) h.bonds = Object.fromEntries(keep); else delete h.bonds;
}

// ── 작은 부탁 (H8) ─────────────────────────────────────────────────────────────────────────────────────────────────────
export type AskKind = 'crop' | 'ball' | 'decor' | 'friend' | 'outing';
export interface Ask { uid: string; k: AskKind; /** a crop / a furniture id / a box Pokemon's uid / a map */ a?: string; done?: 1 }
export interface AsksSave { d: number; list: Ask[] }
export const OUTINGS: Record<string, string> = { 'asdal/beach': '물빛 해변', 'asdal/forest': '초록 숲길', 'asdal/flowerhill': '꽃밭 언덕' };
/** A memorial piece after this many wishes granted for one Pokemon. */
export const KEEP_AT = 5, KEEP = 'decor_g_keep', ASK_LOVE = 10;
export interface Keepsake { id: string; who: string; sp: string; d: number }
export const asksNow = (h: HomeSave, now = Date.now()): Ask[] => (h.asks?.d === dayOf(now) ? h.asks.list : []);
export const askFor = (h: HomeSave, uid: string, now = Date.now()) => asksNow(h, now).find(a => a.uid === uid && !a.done);
/** The day's wishes: 1, sometimes 2, of different Pokemon. */
export function makeAsks(meta: Meta, h: HomeSave, pets: Mon[], rng: Rng, now = Date.now()): Ask[] {
  const season = seasonAt(now);
  const out: Ask[] = [], lv = farmLevel(h.xp), left = [...pets];
  for (let n = rng.chance(0.4) ? 2 : 1; n > 0 && left.length; n--) {
    const m = left.splice(rng.int(0, left.length - 1), 1)[0]!, can: Ask[] = [{ uid: m.uid, k: 'ball' }];
    const crops = CROP_IDS.filter(c => CROPS[c].level <= lv && !CROPS[c].berry && CROPS[c].seed > 0);
    const near = crops.filter(c => haveGood(h, c) > 0 || CROPS[c].seasons.includes(season));   // something it can get now
    if (near.length) crops.splice(0, crops.length, ...near);
    if (crops.length) { const a: Ask = { uid: m.uid, k: 'crop', a: rng.pick(crops) }; can.push(a, a); }
    const want = likesOf(m).filter(l => !liked(h, l)).flatMap(l => l.ids).filter(id => { const d = DECOR[id]; return d && !d.forged && !d.corner && !d.gift; });
    if (want.length) can.push({ uid: m.uid, k: 'decor', a: rng.pick(want) });
    const others = (meta.storage?.mons ?? []).filter(o => !o.trialDay && !h.pets.includes(o.uid));
    if (others.length) { const kin = others.filter(o => sameFamily(o.species, m.species)); can.push({ uid: m.uid, k: 'friend', a: rng.pick(kin.length ? kin : others).uid }); }
    can.push({ uid: m.uid, k: 'outing', a: rng.pick(Object.keys(OUTINGS)) });
    out.push(rng.pick(can));
  }
  return out;
}
/** 「…」 what it seems to want. */
export function askText(meta: Meta, a: Ask): string {
  switch (a.k) {
    case 'crop': return `${iga(GOOD_NAME[a.a as GoodId] ?? '작물')} 먹고 싶은 눈치다`;
    case 'ball': return '공놀이를 하고 싶은 눈치다';
    case 'decor': return `농장에 ${iga(DECOR[a.a!]?.name ?? '가구')} 있었으면 하는 눈치다`;
    case 'friend': { const o = (meta.storage?.mons ?? []).find(m => m.uid === a.a); return o ? `박스에 있는 ${gwa(petName(o))} 함께 지내고 싶은 눈치다` : '친구를 만나고 싶은 눈치다'; }
    case 'outing': return `함께 ${ro(OUTINGS[a.a!] ?? '물빛 해변')} 놀러 가고 싶은 눈치다`;
  }
}
export const ASK_HOW: Record<AskKind, string> = { crop: '말을 걸어 작물을 건네주세요', ball: '말을 걸어 공을 던져 주세요', decor: '농장에 놓아 주세요', friend: '농장에 데려와 주세요', outing: '트레이너 카드의 대표 포켓몬으로 정하고 함께 가 주세요' };
export interface Granted { who: string; k: AskKind; love: number; gift?: { id: string; n: number }; keep?: boolean }
function grant(meta: Meta, h: HomeSave, a: Ask, now: number): Granted | null {
  const m = (meta.storage?.mons ?? []).find(x => x.uid === a.uid);
  if (a.done || !m) return null;
  a.done = 1;
  m.friendship = Math.min(255, (m.friendship ?? 70) + ASK_LOVE);
  const n = ((h.askDone ??= {})[m.uid] = (h.askDone[m.uid] ?? 0) + 1), d = dayOf(now), rng = new Rng(hash(`thanks:${m.uid}:${d}`));
  const seeds = CROP_IDS.filter(c => CROPS[c].level <= farmLevel(h.xp) && CROPS[c].seed > 0 && !CROPS[c].berry);
  const gift = seeds.length && rng.chance(0.6) ? { id: `seed:${rng.pick(seeds)}`, n: 3 } : { id: 'fert:basic', n: 2 };
  giveItem(h, gift.id, gift.n);
  addLog(h, { id: `ask:${d}:${m.uid}`, t: now, k: 'ask', who: petName(m), v: a.k, ...(a.k === 'crop' || a.k === 'decor' || a.k === 'outing' ? { g: a.a! } : {}) });
  let keep = false;
  if (n >= KEEP_AT && !h.keeps?.some(k => k.id === m.uid)) {
    keep = true;
    (h.keeps ??= []).push({ id: m.uid, who: petName(m), sp: m.species, d });
    h.decor[KEEP] = (h.decor[KEEP] ?? 0) + 1;
    addLog(h, { id: `keep:${m.uid}`, t: now, k: 'keep', who: petName(m) });
  }
  return { who: petName(m), k: a.k, love: ASK_LOVE, gift, ...(keep ? { keep } : {}) };
}
/** Something happened that may grant a wish: a crop handed over / a ball thrown for `uid`, an outing with it at map `a`;
 *  with no event: furniture now standing on the farm and friends now living there. */
export function checkAsks(meta: Meta, ev?: { k: 'crop' | 'ball' | 'outing'; uid: string; a?: string }, now = Date.now()): Granted[] {
  if (!meta.home?.asks) return [];
  const h = homeOf(meta), out: Granted[] = [];
  for (const a of asksNow(h, now)) {
    if (a.done || !h.pets.includes(a.uid)) continue;
    let ok = false;
    if (a.k === 'decor') ok = onFarm(h).some(p => p.id === a.a);
    else if (a.k === 'friend') ok = h.pets.includes(a.a!);
    else if (ev && ev.uid === a.uid && ev.k === a.k) {
      if (a.k === 'crop') { ok = haveGood(h, a.a as GoodId) > 0; if (ok) takeGood(h, a.a as GoodId, 1); } else ok = a.k === 'ball' || a.a === ev.a;
    }
    const g = ok ? grant(meta, h, a, now) : null;
    if (g) out.push(g);
  }
  return out;
}
export const grantedText = (g: Granted) => `${g.who}의 부탁을 들어줬다! 친밀도가 크게 올랐다.${g.gift ? ` 답례로 ${itemName(g.gift.id)} ${g.gift.n}개를 받았다.` : ''}${g.keep ? ` 그동안의 고마움을 담은 「${g.who}의 추억 액자」도 받았다! (꾸미기의 놀이 가구)` : ''}`;
/** The keepsake a placed frame shows (frames are given to the earned ones in the order they were put down). */
export const keepOf = (h: HomeSave, p: Placed): Keepsake | undefined => (h.keeps ?? []).find(k => k.id === p.k);
/** Placing a frame: the first earned one not shown yet. */
export const nextKeep = (h: HomeSave) => (h.keeps ?? []).find(k => !h.placed.some(p => p.id === KEEP && p.k === k.id))?.id;

// ── once a day ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Called by home.ts petDaily on the first tick of a day: bonds, playing, comfort, the day's wishes. */
export function lifeDaily(meta: Meta, h: HomeSave, pets: Mon[], now: number) {
  const d = dayOf(now), rng = new Rng(hash(`farmlife:${meta.wildSalt ?? 0}:${d}`));
  const love = (m: Mon, n: number) => { m.friendship = Math.min(255, (m.friendship ?? 70) + n); };
  for (const [a, b] of pairsOf(pets)) {
    const fresh = h.bonds?.[bondKey(a.uid, b.uid)] === undefined;
    if (fresh && areRivals(a.species, b.species)) addLog(h, { id: `feud:${bondKey(a.uid, b.uid)}`, t: now, k: 'feud', who: petName(a), to: petName(b) });
    addBond(h, a, b, 1, now);
  }
  const busy = new Set<string>();
  for (const id of new Set(toysOn(h.placed).map(t => t.id))) {
    const who = pets.filter(m => TOYS[id]!.fits(m.species) && !busy.has(m.uid));
    if (!who.length) continue;
    const a = rng.pick(who), rest = who.filter(m => m.uid !== a.uid), b = rest.length ? rng.pick(rest) : null;
    for (const m of [a, b]) if (m) { busy.add(m.uid); love(m, 1); }
    if (b) addBond(h, a, b, 2, now);
    addLog(h, { id: `toy:${d}:${id}`, t: now, k: 'toy', who: petName(a), ...(b ? { to: petName(b) } : {}), g: id });
  }
  for (const m of pets) if (comfortOf(h, m) === 3) love(m, 1);
  if (h.asks?.d !== d) h.asks = { d, list: makeAsks(meta, h, pets, rng, now) };
  checkAsks(meta, undefined, now);
}

// ── what the farm log says ────────────────────────────────────────────────────────────────────────────────────────────
Object.assign(EXTRA_TEXT, {
  bond: e => (e.v === 'buddy' ? `${gwa(e.who ?? '')} ${iga(e.to ?? '')} 단짝이 되었다!` : `${gwa(e.who ?? '')} ${iga(e.to ?? '')} 친구가 되었다.`),
  feud: e => `${gwa(e.who ?? '')} ${iga(e.to ?? '')} 마주치자마자 으르렁거렸다. 옛날부터 앙숙인 모양이다.`,
  peace: e => `으르렁거리던 ${gwa(e.who ?? '')} ${iga(e.to ?? '')} 화해했다!`,
  ask: (e, g) => (e.v === 'crop' ? `${eun(e.who ?? '')} 먹고 싶던 ${eul(g)} 받고 뛸 듯이 기뻐했다.` : e.v === 'ball' ? `${eun(e.who ?? '')} 실컷 공놀이를 했다.`
    : e.v === 'decor' ? `${eun(e.who ?? '')} 바라던 ${iga(DECOR[e.g ?? '']?.name ?? '가구')} 생겨 빙글빙글 돌았다.` : e.v === 'friend' ? `${eun(e.who ?? '')} 보고 싶던 친구와 함께 지내게 되었다.`
      : `${gwa(e.who ?? '')} 함께 ${ro(OUTINGS[e.g ?? ''] ?? '밖으')} 나들이를 다녀왔다.`),
  keep: e => `${iga(e.who ?? '')} 고마운 마음을 담아 추억 액자를 선물했다.`,
  toy: e => `${e.to ? `${gwa(e.who ?? '')} ${iga(e.to)}` : iga(e.who ?? '')} ${TOYS[e.g ?? '']?.[e.to ? 'play' : 'solo'] ?? '신나게 놀았다'}.`,
  meal: (_e, g) => `모두 모여 먹이통의 ${ro(g)} 배를 채웠다. 오늘은 힘이 넘친다!`,
} satisfies typeof EXTRA_TEXT);
