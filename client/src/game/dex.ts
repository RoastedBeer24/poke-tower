import { Dex } from '@pkmn/sim';
import ko from '../data/gen/ko.json';
import specData from '../data/gen/species.json';
import learnData from '../data/gen/learnsets.json';
import type { Species } from '@pkmn/sim';

export { Dex };
export const toID = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

type SpecMeta = { growth: number; catchRate: number; baseExp: number; legendary: boolean; mythical: boolean; gen: number };
const SPEC = specData.species as Record<string, SpecMeta>;
const EXP = specData.exp as Record<string, number[]>;
const SPRITES = specData.sprites as Record<string, number>;
export const REGION_DEX = specData.regionDex as Record<string, number[]>;
export const STARTER_COSTS = specData.costs as Record<string, number>;
const KO = ko as { species: Record<string, string>; moves: Record<string, string>; abilities: Record<string, string>; items: Record<string, string>; natures: Record<string, string>; types: Record<string, string> };

export function species(id: string): Species {
  return Dex.species.get(id);
}

export function specMeta(id: string): SpecMeta {
  return SPEC[species(id).num] ?? { growth: 2, catchRate: 45, baseExp: 100, legendary: false, mythical: false, gen: 9 };
}

const FORME_KO: Record<string, string> = {
  Mega: '메가', 'Mega-X': '메가X', 'Mega-Y': '메가Y', Alola: '알로라', Galar: '가라르', Hisui: '히스이', Paldea: '팔데아',
  Gmax: '거다이맥스', Primal: '원시', Origin: '오리진', Therian: '영물', Black: '블랙', White: '화이트', Crowned: '검왕',
  'Paldea-Combat': '팔데아 컴뱃종', 'Paldea-Blaze': '팔데아 블레이즈종', 'Paldea-Aqua': '팔데아 워터종', Bloodmoon: '붉은달',
};
export function koSpecies(id: string): string {
  const s = species(id);
  const base = KO.species[s.num] ?? s.name;
  if (!s.forme) return base;
  return `${base} (${FORME_KO[s.forme] ?? s.forme})`;
}
export const koMove = (id: string) => KO.moves[toID(id)] ?? MOVE_KO_EXTRA[toID(id)] ?? Dex.moves.get(id).name;
/** Z-Moves and G-Max moves (Korean names from Sun / Moon and Sword / Shield; missing from the name data). */
const MOVE_KO_EXTRA: Record<string, string> = {
  breakneckblitz: '울트라대시어택', alloutpummeling: '전력무쌍격렬권', supersonicskystrike: '파이널다이브클래시', aciddownpour: '애시드포이즌딜리트',
  tectonicrage: '라이징랜드오버', continentalcrush: '월즈엔드폴', savagespinout: '절대포식회전참', neverendingnightmare: '무한암야로의유인',
  corkscrewcrash: '초월나선연격', infernooverdrive: '다이내믹풀플레임', hydrovortex: '슈퍼아쿠아토네이도', bloomdoom: '블룸샤인엑스트라',
  gigavolthavoc: '스파킹기가볼트', shatteredpsyche: '맥시멈사이브레이커', subzeroslammer: '레이징지오프리즈', devastatingdrake: '얼티밋드래곤번',
  blackholeeclipse: '블랙홀이클립스', twinkletackle: '러블리스타임팩트',
  gmaxvinelash: '거다이편타', gmaxwildfire: '거다이전화', gmaxcannonade: '거다이포격', gmaxbefuddle: '거다이갈팡질팡', gmaxvoltcrash: '거다이만뢰',
  gmaxgoldrush: '거다이금화', gmaxchistrike: '거다이회심격', gmaxterror: '거다이그림자숨기', gmaxresonance: '거다이선율', gmaxcuddle: '거다이포옹',
  gmaxreplenish: '거다이재생', gmaxmalodor: '거다이악취', gmaxmeltdown: '거다이용해', gmaxdrumsolo: '거다이난타', gmaxfireball: '거다이화구',
  gmaxhydrosnipe: '거다이저격', gmaxwindrage: '거다이폭풍', gmaxgravitas: '거다이천도', gmaxstonesurge: '거다이암진', gmaxvolcalith: '거다이분석',
  gmaxtartness: '거다이산격', gmaxsweetness: '거다이감로', gmaxsandblast: '거다이사진', gmaxstunshock: '거다이감전', gmaxcentiferno: '거다이백화',
  gmaxsmite: '거다이천벌', gmaxsnooze: '거다이수면', gmaxfinale: '거다이피날레', gmaxsteelsurge: '거다이강철', gmaxdepletion: '거다이감쇠',
  gmaxoneblow: '거다이일격', gmaxrapidflow: '거다이연격', gmaxfoamburst: '거다이거품',
};
export const koAbility = (id: string) => KO.abilities[toID(id)] ?? Dex.abilities.get(id).name;
export const koItem = (id: string) => KO.items[toID(id)] ?? ITEM_KO_EXTRA[toID(id)] ?? Dex.items.get(id).name ?? id;
export const koItemDesc = (id: string): string | undefined => (KO as { itemDesc?: Record<string, string> }).itemDesc?.[toID(id)];
const KD = KO as unknown as { moveDesc?: Record<string, string>; abilityDesc?: Record<string, string> };
export const koMoveDesc = (id: string) => KD.moveDesc?.[toID(id)] ?? Dex.moves.get(id).shortDesc ?? '';
export const koAbilityDesc = (id: string) => KD.abilityDesc?.[toID(id)] ?? Dex.abilities.get(id).shortDesc ?? '';
/** One-line move summary + description for tooltips. */
export function moveTip(id: string, power?: number): string {
  const m = Dex.moves.get(id);
  const cat = m.category === 'Physical' ? '물리' : m.category === 'Special' ? '특수' : '변화';
  const bits = [`${koType(m.type)} · ${cat}`];
  if (power ?? m.basePower) bits.push(`위력 ${power ?? m.basePower}`);
  bits.push(`명중 ${m.accuracy === true ? '—' : m.accuracy}`);
  if (m.priority) bits.push(`우선도 ${m.priority > 0 ? '+' : ''}${m.priority}`);
  if (m.flags.contact) bits.push('접촉');
  return `${koMove(m.id)} (${bits.join(' · ')})\n${koMoveDesc(m.id)}`;
}
export const abilityTip = (id: string) => `${koAbility(id)}: ${koAbilityDesc(id)}`;
export const koType = (t: string) => KO.types[toID(t)] ?? t;
export const koNature = (n: string) => KO.natures[toID(n)] ?? n;
const ITEM_KO_EXTRA: Record<string, string> = {
  linkingcord: '연결의끈', abilitycapsule: '특성캡슐', leek: '대파', mail: '메일',
  // Z-Crystals (Sun / Moon Korean names; missing from the name data)
  normaliumz: '노말Z', firiumz: '불꽃Z', wateriumz: '물Z', electriumz: '전기Z', grassiumz: '풀Z', iciumz: '얼음Z',
  fightiniumz: '격투Z', poisoniumz: '독Z', groundiumz: '땅Z', flyiniumz: '비행Z', psychiumz: '에스퍼Z', buginiumz: '벌레Z',
  rockiumz: '바위Z', ghostiumz: '고스트Z', dragoniumz: '드래곤Z', darkiniumz: '악Z', steeliumz: '강철Z', fairiumz: '페어리Z',
  pikaniumz: '피카츄Z', aloraichiumz: '라이츄Z', decidiumz: '모크나이퍼Z', inciniumz: '어흥염Z', primariumz: '누리레느Z',
  tapuniumz: '카푸Z', marshadiumz: '마샤도Z', snorliumz: '잠만보Z', eeviumz: '이브이Z', mewniumz: '뮤Z', pikashuniumz: '지우피카츄Z',
  solganiumz: '솔가레오Z', lunaliumz: '루나아라Z', ultranecroziumz: '울트라네크로Z', mimikiumz: '따라큐Z', lycaniumz: '루가루암Z',
  kommoniumz: '짜랑고우거Z',
  // Gen 2 items
  berry: '열매', berserkgene: '버서크유전자', bitterberry: '쓴열매', burntberry: '탄열매', goldberry: '금열매', iceberry: '얼음열매',
  mintberry: '박하열매', miracleberry: '기적의열매', mysteryberry: '신비의열매', pinkbow: '분홍리본', polkadotbow: '물방울리본',
  przcureberry: '마비치료열매', psncureberry: '독치료열매',
};

export const TYPES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
export const NATURES = Dex.natures.all().map(n => n.id);

// ---------- sprites ----------
const SPRITE_ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
export function spriteId(id: string): number {
  const s = species(id);
  return SPRITES[s.id] ?? s.num;
}
export function spriteUrls(id: string, opts: { back?: boolean; shiny?: boolean } = {}): string[] {
  const n = spriteId(id);
  const back = opts.back ? 'back/' : '';
  const shiny = opts.shiny ? 'shiny/' : '';
  return [
    `${SPRITE_ROOT}/pokemon/other/showdown/${back}${shiny}${n}.gif`,
    `${SPRITE_ROOT}/pokemon/${back}${shiny}${n}.png`,
    `${SPRITE_ROOT}/pokemon/${back}${species(id).num}.png`,
  ];
}
export const iconUrl = (id: string) => `${SPRITE_ROOT}/pokemon/${spriteId(id)}.png`;
export const itemIconUrl = (id: string) => {
  const name = Dex.items.get(id).name.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
  return `${SPRITE_ROOT}/items/${name}.png`;
};
export const cryUrl = (id: string) => `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${species(id).num}.ogg`;

// ---------- learnsets ----------
// Compact table built by tools/build-learnsets.mjs (the simulator's full learnsets are left out of the build).
type Compact = { L: [number, string][]; E: string[]; M: string[] };
const LEARN = learnData as unknown as Record<string, Compact>;
function learnsetOf(id: string): Compact | undefined {
  let s = species(id);
  for (let i = 0; i < 4; i++) {
    const ls = LEARN[s.id];
    if (ls) return ls;
    const next = s.changesFrom || s.baseSpecies;
    if (!next || toID(next) === s.id) break;
    s = species(next);
  }
  return undefined;
}
const usable = (m: string) => Dex.moves.get(m).exists && !Dex.moves.get(m).isNonstandard;
/** [level, moveId] pairs from the latest generation the species appeared in. */
export function levelMoves(id: string): [number, string][] {
  return (learnsetOf(id)?.L ?? []).filter(([, m]) => usable(m)).map(([l, m]) => [l, m] as [number, string]).sort((a, b) => a[0] - b[0]);
}
export function movesAtLevel(id: string, level: number): string[] {
  return levelMoves(id).filter(([l]) => l === level).map(([, m]) => m);
}
/** Default moveset: last four distinct level-up moves at or below `level`. */
export function defaultMoves(id: string, level: number): string[] {
  const learned = levelMoves(id).filter(([l]) => l <= level).map(([, m]) => m);
  const uniq = [...new Set(learned.reverse())];
  const attacking = uniq.filter(m => Dex.moves.get(m).category !== 'Status');
  const status = uniq.filter(m => Dex.moves.get(m).category === 'Status');
  const pick = [...attacking.slice(0, 3), ...status.slice(0, 1)];
  for (const m of uniq) if (pick.length < 4 && !pick.includes(m)) pick.push(m);
  // A few species have no level-up learnset in the data; fall back to what they can learn otherwise.
  if (!pick.length) {
    const other = tmMoves(id).filter(m => Dex.moves.get(m).category !== 'Status').slice(0, 4);
    return other.length ? other : ['tackle'];
  }
  return pick.slice(0, 4);
}
export function relearnable(id: string, level: number): string[] {
  return [...new Set(levelMoves(id).filter(([l]) => l <= level).map(([, m]) => m))];
}
function sourceMoves(id: string, kind: 'E' | 'M'): string[] {
  // Walk back to the base form for egg moves.
  let s = species(id);
  if (kind === 'E') while (s.prevo) s = species(s.prevo);
  return (learnsetOf(s.id)?.[kind] ?? []).filter(usable);
}
export const eggMoves = (id: string) => sourceMoves(id, 'E');
export const tmMoves = (id: string) => sourceMoves(id, 'M');

// ---------- evolution ----------
export const prevoOf = (id: string): string | undefined => { const p = species(id).prevo; return p ? species(p).id : undefined; };
export function baseForm(id: string): string {
  let s = species(id);
  if (s.battleOnly) s = species(Array.isArray(s.battleOnly) ? s.battleOnly[0] : s.battleOnly);
  while (s.prevo) s = species(s.prevo);
  return s.id;
}

export interface EvoOption {
  to: string;
  by: 'level' | 'item' | 'trade' | 'friendship' | 'other';
  level?: number;
  item?: string;
}
export function evolutions(id: string): EvoOption[] {
  const s = species(id);
  const out: EvoOption[] = [];
  for (const e of s.evos ?? []) {
    const t = species(e);
    if (!t.exists || t.isNonstandard === 'CAP' || t.isNonstandard === 'Custom') continue;
    if (t.evoType === 'useItem') out.push({ to: t.id, by: 'item', item: toID(t.evoItem ?? '') });
    else if (t.evoType === 'trade') out.push({ to: t.id, by: 'trade', item: t.evoItem ? toID(t.evoItem) : undefined });
    else if (t.evoType === 'levelFriendship') out.push({ to: t.id, by: 'friendship', level: 20 });
    else if (!t.evoType && t.evoLevel) out.push({ to: t.id, by: 'level', level: t.evoLevel });
    else out.push({ to: t.id, by: 'other', level: t.evoLevel ?? 32 });
  }
  return out;
}
/** Evolutions that trigger on level up at `level`. */
export function levelEvos(id: string, level: number): string[] {
  return evolutions(id).filter(e => e.by !== 'item' && e.by !== 'trade' && level >= (e.level ?? 999)).map(e => e.to);
}
/** For generated enemies: evolve the species as far as its level reasonably allows. */
export function evolveForLevel(id: string, level: number, pick: <T>(a: T[]) => T): string {
  let cur = id;
  for (let i = 0; i < 3; i++) {
    const evos = evolutions(cur).filter(e => {
      if (e.by === 'item' || e.by === 'trade') return level >= 34;
      return level >= (e.level ?? 32);
    });
    if (!evos.length) break;
    cur = pick(evos).to;
  }
  return cur;
}

// ---------- exp ----------
export function expForLevel(id: string, level: number): number {
  const table = EXP[specMeta(id).growth] ?? EXP[2];
  return table[Math.min(100, Math.max(1, level))] ?? 0;
}

export function bst(id: string): number {
  const b = species(id).baseStats;
  return b.hp + b.atk + b.def + b.spa + b.spd + b.spe;
}

export function isLegendary(id: string): boolean {
  const m = specMeta(id);
  return m.legendary || m.mythical || species(id).tags.includes('Sub-Legendary') || species(id).tags.includes('Paradox');
}

/** Species that can appear in the game (no CAP, no Pokestar etc). */
export const ALL_SPECIES = Dex.species
  .all()
  .filter(s => s.num > 0 && s.num <= 1025 && !s.forme && s.isNonstandard !== 'CAP' && s.isNonstandard !== 'Custom' && s.isNonstandard !== 'LGPE')
  .map(s => s.id);
