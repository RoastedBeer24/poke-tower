// 포켓몬 불가사의 던전: what is in the dungeon (floors, who lives there, items, traps, blessings). No rules here (engine.ts).
// Pictures: tools/dungeon.py (tiles of the original games, SpriteCollab's Pokemon) → data/dungeonmons.json lists what there is.
import { Dex, species } from '../../dex';
import mons from '../../../data/dungeonmons.json';

export interface AnimInfo { w: number; h: number; x: number; y: number; d: number[]; r: number; t: number; hit?: number }
export type AnimName = 'walk' | 'idle' | 'attack' | 'shoot' | 'hurt' | 'sleep';
export const PICS = mons as unknown as { tiles: { masks: number[]; sets: Record<string, { k: 'w' | 'g' | 'a'; m?: number[] }[]> }; mons: Record<string, Partial<Record<AnimName, AnimInfo>>>; portraits: number[] };
export const drawn = (sp: string) => !!PICS.mons[species(sp).num];

// ---------------- evolution (a run ends around Lv.35, so lines grow up sooner than in the main games) ----------------
/** [what it becomes, at which level], null = fully grown (or no picture of the next stage here). */
export function nextStage(sp: string): [string, number] | null {
  const s = species(sp), to = (s.evos ?? []).map(e => species(e)).find(e => !e.forme && drawn(e.id));
  if (!to) return null;
  const second = !!s.prevo && drawn(species(s.prevo).id), last = !(to.evos ?? []).some(e => drawn(species(e).id));
  return [to.id, second ? Math.min(to.evoLevel ?? 26, 26) : last ? Math.min(to.evoLevel ?? 20, 22) : Math.min(to.evoLevel ?? 14, 15)];
}
export const baseOf = (sp: string): string => { const s = species(sp); return s.prevo && drawn(species(s.prevo).id) ? baseOf(species(s.prevo).id) : s.id; };

// ---------------- floors ----------------
export const FLOORS = 30, PERK_EVERY = 5;
export interface Zone { from: number; to: number; name: string; tiles: string; bgm: string; dark?: boolean; mons: [string, number][] }
/** [species, weight]. The last floors of a zone also bring its evolved ones. */
export const ZONES: Zone[] = [
  { from: 1, to: 5, name: '푸른 숲', tiles: 'forest', bgm: 'forest', mons: [['wurmple', 10], ['hoothoot', 8], ['oddish', 9], ['sentret', 10], ['shroomish', 8], ['seedot', 9], ['paras', 7], ['shinx', 4], ['pikachu', 2]] },
  { from: 6, to: 10, name: '깊은 숲', tiles: 'darkforest', bgm: 'swamp', dark: true, mons: [['silcoon', 6], ['gloom', 8], ['spinarak', 10], ['murkrow', 8], ['nuzleaf', 8], ['noctowl', 7], ['parasect', 6], ['ralts', 4], ['pinsir', 4], ['heracross', 4], ['scyther', 3], ['breloom', 5]] },
  { from: 11, to: 15, name: '자수정 동굴', tiles: 'amethyst', bgm: 'cave', dark: true, mons: [['zubat', 9], ['geodude', 10], ['aron', 8], ['makuhita', 8], ['nosepass', 7], ['sableye', 6], ['mawile', 6], ['golbat', 5], ['riolu', 3]] },
  { from: 16, to: 20, name: '얼음 수정 동굴', tiles: 'icecrystal', bgm: 'ice_cave', dark: true, mons: [['snorunt', 9], ['swinub', 9], ['onix', 7], ['gligar', 6], ['lunatone', 7], ['solrock', 7], ['lairon', 6], ['graveler', 7], ['glalie', 5], ['piloswine', 5], ['hariyama', 5]] },
  { from: 21, to: 25, name: '용암 동굴', tiles: 'magma', bgm: 'volcano', mons: [['slugma', 8], ['numel', 9], ['houndour', 9], ['magmar', 6], ['torkoal', 7], ['growlithe', 6], ['ponyta', 7], ['vulpix', 6], ['magcargo', 5], ['camerupt', 5], ['houndoom', 5]] },
  { from: 26, to: 30, name: '하늘탑', tiles: 'skytower', bgm: 'space', mons: [['altaria', 8], ['xatu', 8], ['skarmory', 7], ['shelgon', 7], ['dragonair', 7], ['metang', 6], ['aerodactyl', 5], ['dusclops', 6], ['absol', 6], ['bagon', 4], ['beldum', 4], ['dratini', 4], ['natu', 4]] },
];
export const zoneOf = (f: number) => ZONES.find(z => f >= z.from && f <= z.to) ?? ZONES[ZONES.length - 1]!;
export interface Boss { sp: string; with: string[]; say: string; bgm: string }
export const BOSSES: Record<number, Boss> = {
  10: { sp: 'celebi', with: ['breloom', 'ariados'], say: '숲의 시간을 어지럽히는 것이 너희인가? 여기서 멈춰라!', bgm: 'battle_legendary_unova' },
  20: { sp: 'diancie', with: ['steelix', 'glalie'].filter(drawn).length === 2 ? ['steelix', 'glalie'] : ['onix', 'glalie'], say: '이 수정은 누구에게도 내줄 수 없어요. 돌아가지 않겠다면, 상대해 드리죠!', bgm: 'battle_legendary_unova' },
  30: { sp: 'rayquaza', with: ['salamence', 'altaria'], say: '하늘까지 올라온 자들이여, 그 힘을 증명해 보아라!', bgm: 'battle_legendary_unova' },
};
export const wildLevel = (f: number) => Math.round(2 + f * 1.06);

// ---------------- heroes ----------------
export const FIRST_HEROES = ['bulbasaur', 'charmander', 'squirtle', 'chikorita', 'cyndaquil', 'totodile', 'treecko', 'torchic', 'mudkip', 'turtwig', 'chimchar', 'piplup'];

// ---------------- items ----------------
export type ItemKind = 'food' | 'berry' | 'seed' | 'stone' | 'orb' | 'held' | 'tm';
export interface ItemDef { ko: string; icon: string; kind: ItemKind; desc: string; price: number; w: number }
const I = (ko: string, icon: string, kind: ItemKind, desc: string, price: number, w: number): ItemDef => ({ ko, icon, kind, desc, price, w });
export const ITEMS: Record<string, ItemDef> = {
  apple: I('사과', 'sweetapple', 'food', '배를 50 채운다.', 50, 90), bigapple: I('큰사과', 'tartapple', 'food', '배를 가득 채우고 최대치가 5 오른다.', 120, 22),
  oran: I('오랭열매', 'oranberry', 'berry', 'HP를 최대 HP의 절반만큼 회복한다.', 80, 80), sitrus: I('자뭉열매', 'sitrusberry', 'berry', 'HP를 모두 회복한다.', 180, 22), lum: I('리샘열매', 'lumberry', 'berry', '상태 이상과 내려간 능력을 모두 고친다.', 80, 26), leppa: I('과사열매', 'leppaberry', 'berry', '모든 기술의 PP를 10씩 회복한다.', 100, 52),
  revive: I('부활의씨앗', 'maxrevive', 'seed', '가지고 있으면, 주인공이 쓰러졌을 때 한 번 HP를 모두 채우고 일어난다.', 400, 11), sleepseed: I('수면의씨앗', 'miracleseed', 'seed', '앞으로 던져 맞은 상대를 잠재운다.', 90, 24), blastseed: I('폭발의씨앗', 'flameorb', 'seed', '앞으로 던져 맞은 상대에게 큰 피해를 준다.', 120, 26), warpseed: I('순간이동의씨앗', 'smokeball', 'seed', '먹으면 층의 다른 곳으로 순간 이동한다.', 90, 22), hasteseed: I('재빠른씨앗', 'cellbattery', 'seed', '먹으면 10턴 동안 두 번씩 움직인다.', 120, 16),
  stone: I('뾰족한돌', 'hardstone', 'stone', '앞으로 던진다. 멀리 있는 상대에게도 피해를 준다. 한 묶음에 여러 개다.', 15, 46),
  sleeporb: I('수면구슬', 'blueorb', 'orb', '같은 방의 적을 모두 잠재운다.', 250, 14), blastorb: I('번개구슬', 'lightball', 'orb', '같은 방의 적에게 번개를 떨어뜨린다.', 250, 14), lightorb: I('빛의구슬', 'luminousmoss', 'orb', '층의 지도와 계단, 도구, 함정이 모두 보인다.', 180, 18), bindorb: I('속박구슬', 'toxicorb', 'orb', '같은 방의 적을 10턴 동안 움직이지 못하게 한다.', 250, 12), stairorb: I('내리막구슬', 'griseousorb', 'orb', '바로 다음 층으로 간다. (우두머리가 있는 층에서는 듣지 않는다)', 300, 7),
  muscleband: I('힘의머리띠', 'muscleband', 'held', '물리 기술 ×1.2', 300, 5), wiseglasses: I('박식안경', 'wiseglasses', 'held', '특수 기술 ×1.2', 300, 5), leftovers: I('먹다남은음식', 'leftovers', 'held', 'HP가 두 배로 빨리 차오른다.', 350, 4), shellbell: I('조개껍질방울', 'shellbell', 'held', '준 피해의 15%만큼 HP를 회복한다.', 350, 4), quickclaw: I('선제공격손톱', 'quickclaw', 'held', '공격한 뒤 15%로 한 번 더 움직인다.', 350, 4), focusband: I('기합의머리띠', 'focusband', 'held', '쓰러질 공격을 25%로 HP 1로 버틴다.', 350, 4), scopelens: I('초점렌즈', 'scopelens', 'held', '급소를 맞힐 확률 +15%', 300, 5), assaultvest: I('돌격조끼', 'assaultvest', 'held', '받는 피해 ×0.85', 350, 4), rockyhelmet: I('울퉁불퉁멧', 'rockyhelmet', 'held', '접촉해 온 상대의 HP를 8분의 1 깎는다.', 300, 4), luckyegg: I('행복의알', 'luckyegg', 'held', '경험치 ×1.3 (지닌 포켓몬만)', 300, 4), amuletcoin: I('부적금화', 'amuletcoin', 'held', '줍는 코인 ×1.5 (주인공이 지녀야 한다)', 250, 4),
};
/** Machines lying about: strong, common moves of every type. `tm:<move>` as an item id. */
export const TMS = ['thunderbolt', 'icebeam', 'flamethrower', 'energyball', 'surf', 'waterfall', 'earthquake', 'rockslide', 'shadowball', 'shadowclaw', 'psychic', 'brickbreak', 'aerialace', 'dragonclaw', 'darkpulse', 'crunch', 'flashcannon', 'ironhead', 'dazzlinggleam', 'playrough', 'sludgebomb', 'poisonjab', 'xscissor', 'bugbuzz', 'gigadrain', 'firepunch', 'thunderpunch', 'icepunch', 'swordsdance', 'calmmind', 'thunderwave', 'facade'];
export const isTm = (id: string) => id.startsWith('tm:');

// ---------------- traps ----------------
/** `pic` = which of the original game's pictures (public/dungeon/traps.png, tools/dungeon.py `traps`). */
export const TRAPS: Record<string, { ko: string; w: number; pic: number }> = { pit: { ko: '구덩이 함정', w: 8, pic: 5 }, blast: { ko: '폭발 함정', w: 10, pic: 14 }, poison: { ko: '독침 함정', w: 10, pic: 12 }, sleep: { ko: '수면 함정', w: 9, pic: 9 }, warp: { ko: '워프 함정', w: 10, pic: 6 }, hunger: { ko: '오물 함정', w: 9, pic: 3 }, summon: { ko: '소환 함정', w: 7, pic: 4 }, seal: { ko: 'PP제로 함정', w: 8, pic: 15 }, spin: { ko: '회전 함정', w: 9, pic: 8 } };
export const STAIRS_PIC = 23, CARPET_PIC = 25;

// ---------------- blessings (one of three every five floors) ----------------
export const PERKS: Record<string, { ko: string; icon: string; desc: string }> = {
  regen: { ko: '샘솟는 활력', icon: 'leftovers', desc: '걷는 동안 HP가 두 배로 빨리 차오른다.' }, belly: { ko: '든든한 배', icon: 'sweetapple', desc: '배가 절반 속도로 꺼진다.' }, exp: { ko: '성장의 별', icon: 'rarecandy', desc: '모두가 얻는 경험치 +25%' }, friend: { ko: '친근한 기운', icon: 'soothebell', desc: '동료가 되고 싶어 하는 포켓몬이 두 배로 늘어난다.' },
  first: { ko: '기습의 달인', icon: 'quickclaw', desc: '아직 다치지 않은 적에게 주는 피해 ×1.4' }, crit: { ko: '날카로운 눈', icon: 'scopelens', desc: '모두의 급소 확률 +12%' }, pp: { ko: '아끼는 마음', icon: 'leppaberry', desc: '30%로 PP가 줄지 않는다.' }, traps: { ko: '함정 감지', icon: 'widelens', desc: '함정이 모두 보인다.' },
  radar: { ko: '육감', icon: 'lifeorb', desc: '지도에 적의 위치가 보인다.' }, stairs: { ko: '길잡이', icon: 'everstone', desc: '층에 들어서면 계단의 위치를 안다.' }, armor: { ko: '단단한 몸', icon: 'assaultvest', desc: '모두가 받는 피해 ×0.88' }, power: { ko: '넘치는 힘', icon: 'muscleband', desc: '모두의 기술 ×1.12' },
  pack: { ko: '넓은 가방', icon: 'nugget', desc: '가방이 8칸 늘어난다.' }, bargain: { ko: '단골손님', icon: 'amuletcoin', desc: '켈리몬 상점이 30% 싸고, 코인을 30% 더 줍는다.' }, second: { ko: '두 번째 기회', icon: 'maxrevive', desc: '부활의씨앗을 하나 얻고, 최대 HP가 10% 오른다.' }, lone: { ko: '고독한 늑대', icon: 'blackglasses', desc: '동료가 없으면 주인공의 기술 ×1.3, 받는 피해 ×0.8' },
  bond: { ko: '함께하는 힘', icon: 'expertbelt', desc: '함께 있는 동료 하나마다 모두의 기술 +6%' }, range: { ko: '긴 팔', icon: 'widelens', desc: '곧게 나가는 기술이 2칸 더 멀리 가고 빗나가지 않는다.' }, kill: { ko: '승리의 기운', icon: 'shellbell', desc: '적을 쓰러뜨리면 HP를 8% 회복한다.' }, floor: { ko: '새 출발', icon: 'sitrusberry', desc: '새 층에 들어설 때마다 HP와 PP를 3분의 1 회복한다.' },
  status: { ko: '맑은 정신', icon: 'lumberry', desc: '주인공이 잠들거나 혼란에 빠지지 않는다.' }, throw: { ko: '명투수', icon: 'hardstone', desc: '던지는 도구의 피해 ×2' }, luck: { ko: '주운 사람이 임자', icon: 'starpiece', desc: '층마다 도구가 2개 더 놓여 있다.' }, type: { ko: '타고난 재능', icon: 'expertbelt', desc: '자기 타입 기술 ×1.15' },
};
/** What a run may start with, opened by the best floor reached. */
export const STARTS: { id: string; from: number }[] = [{ id: 'apple', from: 0 }, { id: 'oran', from: 0 }, { id: 'stone', from: 5 }, { id: 'sleepseed', from: 5 }, { id: 'lightorb', from: 10 }, { id: 'leftovers', from: 15 }, { id: 'muscleband', from: 15 }, { id: 'wiseglasses', from: 15 }, { id: 'revive', from: 20 }, { id: 'luckyegg', from: 25 }, { id: 'quickclaw', from: 30 }];

// ---------------- moves ----------------
export type Reach = 'front' | 'line' | 'around' | 'room' | 'self';
export interface DMove { id: string; type: string; bp: number; phys: boolean; status: boolean; acc: number; pp: number; reach: Reach; len: number; contact: boolean; hits: number; crit: number; drain: number; recoil: number; self?: Partial<Record<string, number>>; foe?: Partial<Record<string, number>>; foeP: number; st?: string; stP: number; flinch: number; conf: number; heal: number }
const cache = new Map<string, DMove | null>();
const STAT = ['atk', 'def', 'spa', 'spd'];
const only = (b?: Record<string, number | undefined>) => { const o: Record<string, number> = {}; for (const k of STAT) if (b?.[k]) o[k] = b[k]!; return Object.keys(o).length ? o : undefined; };
/** What a move does in the dungeon, null = nothing it could do here. Contact = in front, others fly along a line, spread ones hit all round or the whole room. */
export function dmove(id: string): DMove | null {
  if (cache.has(id)) return cache.get(id)!;
  const m = Dex.moves.get(id), h = m.multihit, hits = Array.isArray(h) ? 3 : (h ?? 1), status = m.category === 'Status', fixed: Record<string, number> = { seismictoss: 50, nightshade: 50, dragonrage: 40, sonicboom: 30, superfang: 50, lowkick: 60, grassknot: 60, gyroball: 60, electroball: 60, heavyslam: 70, heatcrash: 70, flail: 50, reversal: 50, magnitude: 70, return: 80, frustration: 50, naturepower: 60, counter: 50, mirrorcoat: 50, bide: 50, endeavor: 40, ancientpower: 60 };
  const spread = m.target === 'allAdjacentFoes' || m.target === 'allAdjacent' || (!status && !!m.flags.sound), sec = m.secondaries ?? (m.secondary ? [m.secondary] : []);
  const bad = !m.exists || m.isZ || m.isMax || m.ohko || m.selfdestruct || ['struggle', 'dreameater', 'snore', 'sleeptalk', 'focuspunch', 'fakeout', 'firstimpression', 'suckerpunch', 'futuresight', 'doomdesire', 'lastresort', 'belch', 'synchronoise', 'fling', 'naturalgift', 'spitup', 'finalgambit', 'uproar', 'stormthrow'].includes(m.id) && m.id !== 'stormthrow';
  const t: DMove = { id: m.id, type: m.type, bp: status ? 0 : Math.min(130, (m.basePower || fixed[m.id] || 0) * (m.flags.charge || m.flags.recharge ? 0.7 : 1)), phys: m.category === 'Physical', status, acc: m.accuracy === true ? 101 : m.accuracy, pp: Math.max(5, Math.min(25, m.pp)), reach: 'front', len: 1, contact: !!m.flags.contact, hits, crit: m.willCrit ? 100 : [4, 4, 13, 30, 60][Math.min(4, m.critRatio ?? 1)]!, drain: m.drain ? m.drain[0] / m.drain[1] : 0, recoil: m.recoil ? m.recoil[0] / m.recoil[1] : 0, foeP: 0, stP: 0, flinch: 0, conf: 0, heal: m.flags.heal && m.heal ? m.heal[0] / m.heal[1] : ['synthesis', 'moonlight', 'morningsun', 'roost'].includes(m.id) ? 0.5 : 0 };
  if (status) {
    if (m.target === 'self' || m.target === 'allySide' || m.target === 'allies') { t.reach = 'self'; t.self = only(m.boosts ?? m.self?.boosts); if (!t.self && !t.heal) return cache.set(id, null), null; }
    else { t.reach = spread ? 'around' : m.flags.contact ? 'front' : 'line'; t.len = 6; t.foe = only(m.boosts); t.foeP = 100; if (m.status) { t.st = m.status === 'tox' ? 'psn' : m.status; t.stP = 100; } if (m.volatileStatus === 'confusion') t.conf = 100; if (!t.foe && !t.st && !t.conf) return cache.set(id, null), null; }
  } else {
    if (spread) { t.reach = t.bp >= 75 && !t.phys ? 'room' : 'around'; if (m.id === 'earthquake') t.reach = 'room'; t.bp *= t.reach === 'room' ? 0.7 : 0.85; }
    else if (!t.contact) { t.reach = 'line'; t.len = t.phys ? 5 : 8; t.bp *= 0.9; }
    else if ((m.priority ?? 0) > 0) { t.reach = 'line'; t.len = 2; }
    t.self = only(m.self?.boosts);
    for (const s of sec) { const p = s.chance ?? 100; if (s.status) { t.st = s.status === 'tox' ? 'psn' : s.status; t.stP = p; } if (s.volatileStatus === 'flinch') t.flinch = p; if (s.volatileStatus === 'confusion') t.conf = p; if (s.boosts) { const f = only(s.boosts); if (f) { t.foe = f; t.foeP = p; } } if (s.self?.boosts) { const f = only(s.self.boosts); if (f && p >= 100) t.self = f; } }
  }
  const out = bad || (!status && !t.bp) ? null : t;
  cache.set(id, out); return out;
}
export const REACH_KO: Record<Reach, string> = { front: '바로 앞', line: '곧게', around: '둘레', room: '방 전체', self: '자신' };
