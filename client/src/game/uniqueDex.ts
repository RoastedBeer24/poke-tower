// 고유 요소 도감: everything this game has that the original games don't, and the originals it changed. Built at run time
// from the real definitions (battle/custom.ts, newMoves.ts, regionForms.ts, champions.ts, dex.ts's 운빨 texts), so a new
// move, ability, Mega or form shows up here by itself; only a little lore / credit text is curated below.
// Seen marks: `meta.uniqueSeen` keeps keys ('m:<move>', 'a:<ability>', 's:<species>', 'i:<item>', 'l?:<id>' for the 운빨
// versions, 'x:status') noted by BattleView (`noteUniqueEvents`); box Pokemon count as seen too (`ownedKeys`).
import {
  CUSTOM_KO, CUSTOM_LEVEL_MOVES, CUSTOM_MACHINE_MOVES, CUSTOM_DROP_MOVES, CUSTOM_MOVE_DESC_OVERRIDE, CUSTOM_ABILITY_DESC_OVERRIDE,
  FAN_MEGAS, REGION_FORMS, STAT_BUFFS, ABILITY_SLOTS, ABILITY_SLOTS_BEFORE,
} from './battle/custom';
import { NEW_MOVE_KO } from './battle/newMoves';
import { CHAMPIONS_MOVE_DIFF, CHAMPIONS_NEW, NEW_MEGAS } from './battle/champions';
import {
  Dex, toID, species, koSpecies, koMove, koMoveDesc, koAbility, koAbilityDesc, koItem, koItemDesc, koType, moveType, evolutions,
  evoConditionText, koMoveDescOriginal, koAbilityDescOriginal, LUCK_MOVE_DESC, LUCK_ABILITY_DESC, LUCK_ITEM_DESC,
} from './dex';
import type { Meta } from './types';
import { eul } from './battle/josa';

export type UTab = 'move' | 'ability' | 'mega' | 'region' | 'changed' | 'luck';
export const TAB_KO: Record<UTab, string> = { move: '기술', ability: '특성', mega: '메가진화', region: '리전폼', changed: '바뀐 원작 요소', luck: '운빨 전용' };
export const STAT_KO: Record<string, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };
export const CAT_KO: Record<string, string> = { Physical: '물리', Special: '특수', Status: '변화' };
const SLOT_KO: Record<string, string> = { 0: '특성 1', 1: '특성 2', H: '숨겨진 특성', S: '특별 특성' };

export interface Learners { how: string; mons: string[] }
interface Base { tab: UTab; id: string; name: string; types: string[]; keys: string[]; origin: string; search: string }
export interface MoveEntry extends Base { tab: 'move'; move: string; desc: string; learners: Learners[]; note?: string }
export interface AbilityEntry extends Base { tab: 'ability'; ability: string; desc: string; holders: string[] }
export interface MegaEntry extends Base { tab: 'mega'; mon: string; base: string; stone: string; ability: string; desc: string; note?: string }
export interface RegionEntry extends Base {
  tab: 'region'; mon: string; base: string; abilities: { slot: string; id: string }[]; signature: string[]; evo: string; lore?: string; drop: string[];
}
export interface Row { label: string; before: string; after: string }
export interface ChangedEntry extends Base { tab: 'changed'; kind: string; mon?: string; rows: Row[]; desc?: string }
export interface LuckEntry extends Base { tab: 'luck'; kind: '기술' | '특성' | '도구'; before: string; after: string }
export type UEntry = MoveEntry | AbilityEntry | MegaEntry | RegionEntry | ChangedEntry | LuckEntry;

// ---------- the few curated texts ----------
/** The 포모나 forms' Pokedex lore (the owner's 리전폼 구상안). */
const REGION_LORE: Record<string, string> = {
  musharnapomona: '몸의 열이 높아 늘 깊이 잠들지 못한다. 괴로움에서 피어오른 연기가 주위에 공포를 퍼뜨린다.',
  starmiepomona: '코어에 금이 가서 사이코파워를 대부분 잃었다. 살아남으려고 모습을 바꾸며 난폭해졌다.',
  noctowlpomona: '숲을 지키려고 날개에 씨앗을 심어 키우다가 숲과 하나가 되었다. 침입자를 덫으로 꾀어 괴롭힌다.',
  mightyenapomona: '극지의 방사선으로 몸이 변했다. 여전히 난폭해서 주위의 모든 것을 공격하려 든다.',
  toxicroakpomona: '독에 찌든 늪에서 오래 살아 독이 매우 강해졌다. 높은 열과 압력으로 쏘는 독은 강철도 녹인다.',
  dragalgepomona: '맑은 물에 살면서 몸에서 독이 빠져나갔다. 독이 떠난 자리에 열이 감돌기 시작했고, 그 열을 다루게 되었다.',
  tsareenapomona: '사람들이 떨어뜨린 장신구를 주워 몸을 꾸미다가 성격이 바뀌었다. 힘은 그대로이니 발차기를 조심하자.',
  swannapomona: '사람과의 유대가 깊어질수록 몸을 더 아름답게 가꾸었다. 이제 자유롭게 날지 못하지만 만족스러워 보인다.',
  dustoxpomona: '극지의 추위에 적응하며 모습이 바뀌었다. 독은 여전히 강하니 함부로 만지면 안 된다.',
  lucariopomona: '옛 왕국에서 신으로 모셔졌다. 세월에 힘을 대부분 잃었지만 살아가기에는 충분한 힘이 남아 있다.',
  auroruspomona: '오랫동안 물속에서 살아 멸종을 피했다. 온순한 성격이라 그다지 강하지 않다.',
};
/** This game's own Mega Evolutions: the idea behind each; fan Megas: whose work it is. */
const MEGA_NOTE: Record<string, string> = {
  infernapemega: '손오공을 모티브로 한 포켓몬 타워 오리지널 메가진화. 금테 머리띠, 불꽃 갈기, 붉은 황금 갑옷과 여의봉.',
  empoleonmega: '포세이돈을 모티브로 한 포켓몬 타워 오리지널 메가진화. 삼지창 왕관과 바닷물의 망토.',
  torterramega: '세계를 떠받치는 거북을 모티브로 한 포켓몬 타워 오리지널 메가진화. 등껍질 위에 세계수와 산봉우리, 폭포가 있다.',
  serperiormega: '우로보로스를 모티브로 한 포켓몬 타워 오리지널 메가진화. 고리처럼 몸을 감은 황금 왕관의 뱀.',
  samurottmega: '롤랑을 모티브로 한 포켓몬 타워 오리지널 메가진화. 뿔은 성검 뒤랑달, 강철 갑옷과 망토를 둘렀다.',
  parasectmega: '동충하초를 모티브로 한 포켓몬 타워 오리지널 메가진화. 버섯이 숙주를 완전히 차지했다.',
  tropiusmega: '풍요의 뿔을 모티브로 한 포켓몬 타워 오리지널 메가진화. 날개는 꽃과 잎의 망토가 되어 더는 날지 않는다.',
  whiscashmega: '땅을 흔드는 거대 메기 전설을 모티브로 한 포켓몬 타워 오리지널 메가진화. 바위도 부수는 턱을 지녔다.',
  bronzongmega: '무아의 경지에 든 제의의 종을 모티브로 한 포켓몬 타워 오리지널 메가진화. 갈라진 틈으로 혼불이 새어 나온다.',
  torkoalmega: '증기기관을 모티브로 한 포켓몬 타워 오리지널 메가진화. 등껍질은 무쇠 보일러, 세 굴뚝에서 증기를 뿜는다.',
  palossandmega: '사막의 요새를 모티브로 한 포켓몬 타워 오리지널 메가진화. 모래가 돌처럼 굳었다.',
  flygonmega: '팬메이드 메가진화 (Articuno 작). 이 게임에서는 특수 공격형으로 바꿨다.',
  jumpluffmega: '팬메이드 메가진화 (Pokémon Azabache 작).',
};
const MOVE_NOTE: Record<string, string> = { nihillight: '지가르데가 메가진화하면 코어퍼니셔가 이 기술로 바뀐다.' };

// ---------- helpers ----------
const typesOf = (sp: string) => [...species(sp).types];
const uniq = <T,>(a: T[]) => [...new Set(a)];
const abilityName = (name: string | undefined) => (name ? koAbility(name) : '없음');
const fmt = (f: string, v: unknown) => {
  if (f === 'type') return koType(String(v));
  if (f === 'category') return CAT_KO[String(v)] ?? String(v);
  if (f === 'accuracy') return v === true ? '반드시 맞음' : String(v);
  return String(v);
};
const FIELD_KO: Record<string, string> = { type: '타입', category: '분류', basePower: '위력', accuracy: '명중', pp: 'PP', priority: '우선도' };

/** Every species that has an ability in one of its slots (formes included). */
let HOLDERS: Map<string, string[]> | null = null;
function holdersOf(ability: string): string[] {
  if (!HOLDERS) {
    HOLDERS = new Map();
    for (const s of Dex.species.all()) {
      if (s.isNonstandard === 'CAP' || s.isNonstandard === 'Custom' || s.isNonstandard === 'LGPE' || s.num <= 0) continue;
      for (const a of Object.values(s.abilities as unknown as Record<string, string>)) {
        const id = toID(a);
        if (!id) continue;
        const l = HOLDERS.get(id) ?? [];
        if (!l.includes(s.id)) l.push(s.id);
        HOLDERS.set(id, l);
      }
    }
  }
  return HOLDERS.get(ability) ?? [];
}

/** Who learns a move from this game's own tables, by how. */
function learnersOf(move: string): Learners[] {
  const byLevel = new Map<number, string[]>();
  for (const [sp, list] of Object.entries(CUSTOM_LEVEL_MOVES)) for (const [lv, m] of list) if (m === move) byLevel.set(lv, [...(byLevel.get(lv) ?? []), sp]);
  const evo: string[] = [], machine: string[] = [];
  for (const [sp, f] of Object.entries(REGION_FORMS)) {
    if (f.evoMoves?.includes(move)) evo.push(sp);
    else if (f.level.includes(move)) byLevel.set(1, [...(byLevel.get(1) ?? []), sp]);
    if (f.machine.includes(move) && !f.level.includes(move) && !f.evoMoves?.includes(move)) machine.push(sp);
  }
  for (const [sp, list] of Object.entries(CUSTOM_MACHINE_MOVES)) if (list.includes(move)) machine.push(sp);
  const out: Learners[] = [...byLevel.entries()].sort((a, b) => a[0] - b[0]).map(([lv, mons]) => ({ how: `레벨 ${lv}에 배운다`, mons: uniq(mons) }));
  if (evo.length) out.push({ how: '진화할 때 배운다', mons: uniq(evo) });
  if (machine.length) out.push({ how: '기술머신으로 배운다 (2,500 TP)', mons: uniq(machine) });
  return out;
}

function search(...parts: (string | undefined)[]) { return parts.filter(Boolean).join(' ').toLowerCase(); }

// ---------- the book ----------
function moveEntries(): MoveEntry[] {
  const own = Dex.moves.all().filter(m => m.num >= 10000).sort((a, b) => a.num - b.num).map(m => m.id);
  const ids = uniq([...own, ...CHAMPIONS_NEW.moves.filter(id => Dex.moves.get(id).exists)]);
  return ids.map(id => {
    const learners = learnersOf(id);
    const origin = id in NEW_MOVE_KO ? '신기술' : Dex.moves.get(id).num >= 10000 ? '고유 기술' : '레전즈 Z-A · 챔피언스';
    const desc = koMoveDesc(id);
    return { tab: 'move', id, move: id, name: koMove(id), types: [moveType(id)], keys: [`m:${id}`], origin, desc, learners, note: MOVE_NOTE[id],
      search: search(koMove(id), desc, koType(moveType(id)), ...learners.flatMap(l => l.mons.map(koSpecies))) };
  });
}

function abilityEntries(): AbilityEntry[] {
  const own = Dex.abilities.all().filter(a => a.num >= 10000).map(a => a.id);
  const added = [...CHAMPIONS_NEW.abilities, ...Object.keys(CUSTOM_KO.abilities), ...Object.keys(CUSTOM_KO.abilityDesc)];
  const ids = uniq([...own, ...added]).filter(id => Dex.abilities.get(id).exists);
  return ids.map(id => {
    const holders = holdersOf(id);
    const desc = koAbilityDesc(id);
    return { tab: 'ability' as const, id, ability: id, name: koAbility(id), desc, holders, keys: [`a:${id}`],
      origin: Dex.abilities.get(id).num >= 10000 ? '고유 특성' : '레전즈 Z-A · 챔피언스',
      types: uniq(holders.flatMap(typesOf)), search: search(koAbility(id), desc, ...holders.map(koSpecies)) };
  }).sort((a, b) => (a.origin === b.origin ? 0 : a.origin === '고유 특성' ? -1 : 1));
}

function megaEntries(): MegaEntry[] {
  const fan = Object.keys(FAN_MEGAS);
  const ids = uniq([...fan.filter(id => MEGA_NOTE[id] && !MEGA_NOTE[id].startsWith('팬메이드')), ...fan, ...NEW_MEGAS]);
  return ids.map(id => {
    const s = species(id);
    const base = species(s.baseSpecies).id;
    const stone = toID(s.requiredItem ?? '');
    const ability = toID(Object.values(s.abilities as unknown as Record<string, string>)[0] ?? '');
    const origin = !(id in FAN_MEGAS) ? '레전즈 Z-A · 챔피언스' : MEGA_NOTE[id]?.startsWith('팬메이드') ? '팬메이드' : '포켓몬 타워 오리지널';
    return { tab: 'mega', id, mon: id, base, stone, ability, desc: koAbilityDesc(ability), note: MEGA_NOTE[id], origin,
      name: koSpecies(id), types: typesOf(id), keys: [`s:${id}`, ...(stone ? [`i:${stone}`] : [])],
      search: search(koSpecies(id), koItem(stone), koAbility(ability), ...typesOf(id).map(koType)) };
  });
}

function evoText(id: string): string {
  const f = REGION_FORMS[id];
  if (!f.evo) return '';
  const e = evolutions(f.evo.from).find(x => x.to === id);
  const extra = e ? evoConditionText(e) : '';
  const from = koSpecies(f.evo.from);
  if (f.evo.trade) return `${from}: ${f.evo.item ? `${eul(koItem(toID(f.evo.item)))} 지니고 ` : ''}통신 교환 (가방의 연결의끈, 박스의 TP 진화)`;
  if (f.evo.item) return `${from}: ${koItem(toID(f.evo.item))} 사용${extra ? ` (${extra})` : ''}`;
  return `${from}: 레벨업${extra ? ` (${extra})` : ''}`;
}

function regionEntries(): RegionEntry[] {
  return Object.entries(REGION_FORMS).map(([id, f]) => {
    const own = (m: string) => Dex.moves.get(m).num >= 10000;
    const signature = uniq([...(f.evoMoves ?? []), ...f.level, ...f.machine].filter(own));
    const abilities = Object.entries(f.abilities).map(([slot, a]) => ({ slot: SLOT_KO[slot] ?? slot, id: toID(a) }));
    return { tab: 'region', id, mon: id, base: f.base, abilities, signature, evo: evoText(id), lore: REGION_LORE[id], drop: f.drop,
      origin: '포모나', name: koSpecies(id), types: [...f.types], keys: [`s:${id}`],
      search: search(koSpecies(id), ...f.types.map(koType), ...abilities.map(a => koAbility(a.id)), ...signature.map(koMove), REGION_LORE[id]) };
  });
}

function changedEntries(): ChangedEntry[] {
  const out: ChangedEntry[] = [];
  const push = (e: Omit<ChangedEntry, 'tab' | 'search'>) => out.push({ ...e, tab: 'changed', search: search(e.name, e.kind, ...e.rows.flatMap(r => [r.label, r.before, r.after])) });
  for (const [sp, add] of Object.entries(STAT_BUFFS)) {
    const now = species(sp).baseStats as unknown as Record<string, number>;
    push({ id: `stat:${sp}`, kind: '종족값', origin: '포켓몬 타워', name: koSpecies(sp), mon: sp, types: typesOf(sp), keys: [`s:${sp}`],
      rows: Object.entries(add).map(([k, n]) => ({ label: STAT_KO[k], before: String(now[k] - n!), after: String(now[k]) })) });
  }
  for (const [sp, slots] of Object.entries(ABILITY_SLOTS)) {
    push({ id: `slot:${sp}`, kind: '특성', origin: '포켓몬 타워', name: koSpecies(sp), mon: sp, types: typesOf(sp),
      keys: [`s:${sp}`, ...Object.values(slots).map(a => `a:${toID(a)}`)],
      rows: Object.entries(slots).map(([k, a]) => ({ label: SLOT_KO[k] ?? k, before: abilityName(ABILITY_SLOTS_BEFORE[sp]?.[k]), after: koAbility(a) })) });
  }
  // Learnset additions of original moves (own moves are in the 기술 tab).
  const added = new Map<string, Row[]>();
  for (const [sp, list] of Object.entries(CUSTOM_LEVEL_MOVES)) for (const [lv, m] of list) if (Dex.moves.get(m).num < 10000) added.set(sp, [...(added.get(sp) ?? []), { label: '배우는 기술', before: '-', after: `${koMove(m)} (레벨 ${lv})` }]);
  for (const [sp, list] of Object.entries(CUSTOM_MACHINE_MOVES)) for (const m of list) if (Dex.moves.get(m).num < 10000) added.set(sp, [...(added.get(sp) ?? []), { label: '배우는 기술', before: '-', after: `${koMove(m)} (기술머신)` }]);
  for (const [sp, rows] of added) push({ id: `learn:${sp}`, kind: '배우는 기술', origin: '포켓몬 타워', name: koSpecies(sp), mon: sp, types: typesOf(sp), keys: [`s:${sp}`], rows });
  for (const [sp, list] of Object.entries(CUSTOM_DROP_MOVES)) {
    push({ id: `drop:${sp}`, kind: '배우는 기술', origin: '포켓몬 타워', name: koSpecies(sp), mon: sp, types: typesOf(sp), keys: [`s:${sp}`],
      rows: list.map(m => ({ label: '배울 수 없게 됨', before: koMove(m), after: '-' })) });
  }
  for (const [sp, f] of Object.entries(REGION_FORMS)) if (f.drop.length) {
    push({ id: `rdrop:${sp}`, kind: '배우는 기술', origin: '포모나', name: koSpecies(sp), mon: sp, types: [...f.types], keys: [`s:${sp}`],
      rows: [{ label: `${koSpecies(f.base)}에게서 빠진 기술`, before: f.drop.map(koMove).join(', '), after: '-' }] });
  }
  const moves = uniq([...Object.keys(CHAMPIONS_MOVE_DIFF), ...Object.keys(CUSTOM_MOVE_DESC_OVERRIDE)]).filter(id => Dex.moves.get(id).num < 10000 && Dex.moves.get(id).exists);
  for (const id of moves) {
    const rows: Row[] = Object.entries(CHAMPIONS_MOVE_DIFF[id] ?? {}).map(([f, [b, a]]) => ({ label: FIELD_KO[f] ?? f, before: fmt(f, b), after: fmt(f, a) }));
    const before = koMoveDescOriginal(id), after = CUSTOM_MOVE_DESC_OVERRIDE[id];
    if (after && before && after !== before) rows.push({ label: '효과', before, after });
    if (!rows.length) continue;
    push({ id: `move:${id}`, kind: '기술', origin: !(id in CHAMPIONS_MOVE_DIFF) && ['present', 'powershift'].includes(id) ? '포켓몬 타워' : '챔피언스',
      name: koMove(id), types: [moveType(id)], keys: [`m:${id}`], rows, desc: after ? undefined : koMoveDesc(id) });
  }
  for (const [id, after] of Object.entries(CUSTOM_ABILITY_DESC_OVERRIDE)) {
    const before = koAbilityDescOriginal(id);
    if (!before || before === after) continue;
    push({ id: `ability:${id}`, kind: '특성', origin: '챔피언스', name: koAbility(id), types: [], keys: [`a:${id}`], rows: [{ label: '효과', before, after }] });
  }
  push({ id: 'move:hiddenpower', kind: '기술', origin: '포켓몬 타워', name: koMove('hiddenpower'), types: ['Dark'], keys: ['m:hiddenpower'],
    rows: [{ label: '타입', before: '개체값에 따라 다름', after: '항상 악 (개체값이 모두 31이다)' }] });
  push({ id: 'status', kind: '상태이상', origin: '챔피언스', name: '상태이상 규칙', types: [], keys: ['x:status'], rows: [
    { label: '마비', before: '25% 확률로 움직이지 못한다', after: '1/8 확률로 움직이지 못한다' },
    { label: '잠듦', before: '1~3턴', after: '2~3턴' },
    { label: '얼음', before: '매 턴 20% 확률로 풀린다 (최대 턴 없음)', after: '최대 3턴이면 풀린다' },
  ] });
  return out;
}

/** Ogerpon's four 면영활성 share one Korean name: the mask tells them apart. */
const MASK: Record<string, string> = { embodyaspectteal: '벽록의 가면', embodyaspecthearthflame: '화덕의 가면', embodyaspectwellspring: '우물의 가면', embodyaspectcornerstone: '주춧돌의 가면' };
function luckEntries(): LuckEntry[] {
  const out: LuckEntry[] = [];
  for (const [id, after] of Object.entries(LUCK_MOVE_DESC)) out.push({ tab: 'luck', id: `m:${id}`, kind: '기술', name: koMove(id), types: [moveType(id)], keys: [`lm:${id}`],
    origin: '완전 운빨 대전', before: koMoveDescOriginal(id) || koMoveDesc(id), after, search: search(koMove(id), after) });
  for (const [id, after] of Object.entries(LUCK_ABILITY_DESC)) out.push({ tab: 'luck', id: `a:${id}`, kind: '특성', name: koAbility(id) + (MASK[id] ? ` (${MASK[id]})` : ''), types: [], keys: [`la:${id}`],
    origin: '완전 운빨 대전', before: CUSTOM_ABILITY_DESC_OVERRIDE[id] ?? koAbilityDescOriginal(id), after, search: search(koAbility(id), after) });
  for (const [id, after] of Object.entries(LUCK_ITEM_DESC)) out.push({ tab: 'luck', id: `i:${id}`, kind: '도구', name: koItem(id), types: [], keys: [`li:${id}`],
    origin: '완전 운빨 대전', before: luckFreeItemDesc(id), after, search: search(koItem(id), after) });
  return out;
}
/** An item's own text (koItemDesc adds the 운빨 one only while a 운빨 screen asks for it). */
const luckFreeItemDesc = (id: string) => (koItemDesc(id) ?? '').replace(/^\[운빨\] /, '');

export interface UBook { move: MoveEntry[]; ability: AbilityEntry[]; mega: MegaEntry[]; region: RegionEntry[]; changed: ChangedEntry[]; luck: LuckEntry[] }
let BOOK: UBook | null = null;
/** The whole book, built once. */
export function uniqueDex(): UBook {
  BOOK ??= { move: moveEntries(), ability: abilityEntries(), mega: megaEntries(), region: regionEntries(), changed: changedEntries(), luck: luckEntries() };
  return BOOK;
}
export const UTABS = Object.keys(TAB_KO) as UTab[];

let KEYS: Set<string> | null = null;
/** Every key the book watches for (BattleView notes only these). */
export function uniqueKeys(): Set<string> {
  KEYS ??= new Set(Object.values(uniqueDex()).flat().flatMap(e => e.keys));
  return KEYS;
}

/** Keys the player's box Pokemon stand for (owned = seen). */
export function ownedKeys(meta: Meta): Set<string> {
  const out = new Set<string>();
  for (const m of [...(meta.storage?.mons ?? []), ...(meta.storage?.ranch ?? [])]) {
    out.add(`s:${m.species}`);
    if (m.ability) out.add(`a:${m.ability}`);
    if (m.item) out.add(`i:${m.item}`);
    for (const mv of m.moves) out.add(`m:${mv.id}`);
    for (const mv of m.learned ?? []) out.add(`m:${mv}`);
  }
  return out;
}

export const isSeen = (e: UEntry, seen: Set<string>) => e.keys.some(k => seen.has(k));

/** The keys a battle's events stand for (BattleView passes each batch; `luck`: a 완전 운빨 대전 battle). Unfiltered: the
 *  caller keeps only `uniqueKeys()` ones when it saves, so a battle never builds the book. */
export function eventKeys(evs: readonly { t: string; [k: string]: unknown }[], luck: boolean): string[] {
  const out: string[] = [];
  for (const ev of evs) {
    if (ev.t === 'move') { const id = String(ev.move); out.push(`m:${id}`); if (luck) out.push(`lm:${id}`); }
    else if (ev.t === 'ability') { const id = String(ev.ability); out.push(`a:${id}`); if (luck) out.push(`la:${id}`); }
    else if (ev.t === 'item') { const id = String(ev.item); out.push(`i:${id}`); if (luck) out.push(`li:${id}`); }
    else if ((ev.t === 'switch' || ev.t === 'forme' || ev.t === 'gimmick') && ev.species) out.push(`s:${toID(String(ev.species))}`);
    else if (ev.t === 'status' && ['par', 'slp', 'frz'].includes(String(ev.status))) out.push('x:status');
  }
  return out;
}
