// 성장 상담 (box screen, with a personal Claude API key; ui/ai.ts calls the model): what the model gets to know about one
// box Pokemon and this game (its own moves / abilities / Megas, Champions' balance, the stat-point rules), the shape of
// the plan it answers with, and turning that plan into the box's own paid changes. Nothing the model says is trusted:
// `cleanPlan` keeps only what this Pokemon can really have, `planCost` prices it with the box's fixed prices.
import type { Mon, Meta, StatId } from './types';
import { Dex, species, koSpecies, koMove, koAbility, koMoveDesc, koAbilityDesc, koItem, koType, koNature, moveType, TYPES, NATURES, toID } from './dex';
import { STAT_IDS } from './types';
import { learnableMoves, abilityOptions, knows, moveBpPrice, buyMove, setMove, changeAbility, changeNature, changeTera, buyItem, equip, itemBpPrice, BP_ITEMS, buySp, setSp, spBudget, SP_TOTAL, SP_MAX, SP_TP, NATURE_BP, TERA_BP, storageOf } from './storage';
import { CUSTOM_KO } from './battle/custom';

export interface Plan {
  moves: string[];        // up to 4 move ids
  ability: string;        // ability id
  nature: string;         // nature id
  item: string;           // item id ('' = none)
  sp: Partial<Record<StatId, number>>;
  tera: string;           // type name ('' = keep)
}
export interface CoachAnswer { advice: string; plan: Plan; why?: string }
export interface SavedPlan extends Plan { at: number; note: string }

const STAT_KO: Record<StatId, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };

/** The JSON schema the model must answer in (structured outputs). */
export const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['advice', 'plan'],
  properties: {
    advice: { type: 'string', description: '한국어 설명: 역할, 기술 하나하나를 고른 이유, 특성 · 성격 · 도구 · 스탯 포인트 · 테라스탈 타입, 운용 팁과 조심할 상대' },
    plan: {
      type: 'object',
      additionalProperties: false,
      required: ['moves', 'ability', 'nature', 'item', 'sp', 'tera'],
      properties: {
        moves: { type: 'array', items: { type: 'string' }, description: '기술 id 4개 (목록의 id 그대로)' },
        ability: { type: 'string', description: '특성 id (목록의 id 그대로)' },
        nature: { type: 'string', description: '성격 id (영어 소문자, 예: adamant)' },
        item: { type: 'string', description: '도구 id (영어 소문자, 예: choicescarf), 없으면 빈 문자열' },
        sp: {
          type: 'object', additionalProperties: false, required: [...STAT_IDS],
          properties: Object.fromEntries(STAT_IDS.map(s => [s, { type: 'integer', description: `${STAT_KO[s]} 스탯 포인트 (0-32)` }])),
        },
        tera: { type: 'string', description: '테라스탈 타입 (영어, 예: Fairy), 바꾸지 않으면 빈 문자열' },
      },
    },
  },
} as const;

/** AI 추천 파티's answer: the party (box uids) and the explanation. */
export const PARTY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['advice', 'uids'],
  properties: {
    advice: { type: 'string', description: '한국어 설명: 각 포켓몬의 역할과 고른 이유, 선봉 · 교체 운용, 조심할 상대, 손보면 좋을 점' },
    uids: { type: 'array', items: { type: 'string' }, description: '고른 포켓몬의 uid (목록 그대로)' },
  },
} as const;
export interface PartyAnswer { advice: string; uids: string[] }

/** The game's own rules the model must keep in mind (shown before every question). */
export const GAME_RULES = [
  '이 게임은 포켓몬 팬게임 「포켓몬 타워」다. 배틀은 Pokémon Showdown 시뮬레이터에 Pokémon Champions의 최신 밸런스(기술 · 특성 · 도구 · 상태이상 변경)를 얹어 돌아간다.',
  '레벨 50 기준 배틀이 기본이다 (시설 · PvP). 개체값은 모두 31로 고정.',
  '노력치 대신 Champions식 스탯 포인트를 쓴다: 모두 66, 한 능력치에 최대 32 (32 = 노력치 252와 같음). 포인트 하나에 50 TP, 산 뒤에는 자유롭게 다시 나눌 수 있다.',
  '가격: 레벨업 기술은 무료, 그 밖에 배울 수 있는 기술(유전 · 기술머신)은 하나 2,500 TP(한 번 사면 계속 쓸 수 있음). 특성 1,000 TP / 숨겨진 특성 7,500 TP, 성격 2,500 TP, 테라스탈 타입 300 TP, 도구 1,000 TP (메가스톤 10,000 / Z크리스탈 7,500).',
  '이 게임만의 고유 기술 · 특성 · 메가진화 · 리전폼(포모나)이 있다. 목록에 [고유]로 표시된 것은 설명을 반드시 읽고 판단할 것.',
  '시설 · PvP 규칙: 같은 포켓몬 · 같은 도구는 한 팀에 하나, 600족 · 준전설 · 희귀는 합쳐서 하나, 초전설은 보통 하나까지.',
];

/** Everything about one Pokemon the model needs, as plain text (Korean names with ids). */
export function monBrief(m: Mon): string {
  const sp = species(m.species);
  const lines: string[] = [];
  lines.push(`포켓몬: ${koSpecies(m.species)} (id ${toID(m.species)}), 타입 ${sp.types.map(koType).join('/')}, Lv.${m.level}`);
  lines.push(`종족값: ${STAT_IDS.map(s => `${STAT_KO[s]} ${sp.baseStats[s]}`).join(' · ')} (합계 ${Object.values(sp.baseStats).reduce((a, b) => a + b, 0)})`);
  lines.push(`지금 설정: 특성 ${koAbility(m.ability ?? '')}(${m.ability}), 성격 ${koNature(m.nature ?? '')}(${m.nature}), 도구 ${m.item ? `${koItem(m.item)}(${m.item})` : '없음'}, 테라스탈 ${m.teraType ? koType(m.teraType) : '기본'}, 기술 ${m.moves.map(x => `${koMove(x.id)}(${x.id})`).join(', ')}`);
  lines.push(`스탯 포인트: 산 것 ${spBudget(m)} / ${SP_TOTAL}, 나눔 ${STAT_IDS.map(s => `${STAT_KO[s]} ${m.sp?.[s] ?? 0}`).join(' · ')}`);
  lines.push('', '고를 수 있는 특성:');
  for (const a of abilityOptions(m)) lines.push(`- ${a.id}: ${koAbility(a.id)}${a.hidden ? ' (숨겨진 특성)' : ''}${CUSTOM_KO.abilities[a.id] ? ' [고유]' : ''} — ${koAbilityDesc(a.id)} (${m.ability === a.id ? '지금 특성' : `${a.price.toLocaleString()} TP`})`);
  lines.push('', '배울 수 있는 기술 (id: 이름, 타입, 분류, 위력/명중, 가격):');
  for (const { id, source } of learnableMoves(m)) {
    const mv = Dex.moves.get(id);
    const custom = !!CUSTOM_KO.moves[id];
    const price = knows(m, id) ? '보유' : moveBpPrice(id, source) ? `${moveBpPrice(id, source).toLocaleString()} TP` : '무료';
    const cat = mv.category === 'Physical' ? '물리' : mv.category === 'Special' ? '특수' : '변화';
    const desc = custom || mv.category === 'Status' ? ` — ${koMoveDesc(id)}` : '';
    lines.push(`- ${id}: ${koMove(id)}${custom ? ' [고유]' : ''}, ${koType(moveType(id))}, ${cat}, ${mv.basePower || '-'}/${mv.accuracy === true ? '-' : mv.accuracy}, ${price}${desc}`);
  }
  const megas = BP_ITEMS.filter(k => { const it = Dex.items.get(k); return it.megaStone && Object.keys(it.megaStone).some(b => toID(b) === toID(sp.baseSpecies)); });
  if (megas.length) {
    lines.push('', '메가진화:');
    for (const k of megas) {
      const to = Object.values(Dex.items.get(k).megaStone as Record<string, string>)[0];
      const ms = species(to);
      lines.push(`- ${k}: ${koItem(k)} → ${ms.name}, 타입 ${ms.types.map(koType).join('/')}, 특성 ${koAbility(ms.abilities[0])} — ${koAbilityDesc(ms.abilities[0])}, 종족값 ${STAT_IDS.map(s => ms.baseStats[s]).join('/')}`);
    }
  }
  return lines.join('\n');
}

/** A short line per box Pokemon (party advice). */
export const boxLine = (m: Mon) => `- uid ${m.uid}: ${koSpecies(m.species)} (${species(m.species).types.map(koType).join('/')}) 특성 ${koAbility(m.ability ?? '')}, 도구 ${m.item ? koItem(m.item) : '없음'}, 기술 ${m.moves.map(x => koMove(x.id)).join(' · ')}, 스탯 포인트 ${STAT_IDS.map(s => m.sp?.[s] ?? 0).join('/')}, 전적 ${m.rec?.battles ?? 0}전 ${m.rec?.wins ?? 0}승`;

/** Keeps only what this Pokemon can have; returns the plan and what was dropped. */
export function cleanPlan(m: Mon, raw: Partial<Plan> | undefined): { plan: Plan; dropped: string[] } {
  const dropped: string[] = [];
  const learn = new Set(learnableMoves(m).map(x => x.id));
  const moves: string[] = [];
  for (const id0 of raw?.moves ?? []) {
    const id = toID(id0);
    if (moves.length >= 4 || moves.includes(id)) continue;
    if (learn.has(id) || knows(m, id)) moves.push(id); else dropped.push(`기술 ${koMove(id) || id0}`);
  }
  const ab = toID(raw?.ability ?? '');
  const ability = abilityOptions(m).some(a => a.id === ab) ? ab : (ab && dropped.push(`특성 ${ab}`), m.ability ?? '');
  const nat = toID(raw?.nature ?? '');
  const nature = (NATURES as string[]).includes(nat) ? nat : (nat && dropped.push(`성격 ${nat}`), m.nature ?? '');
  const it = toID(raw?.item ?? '');
  const item = !it ? (m.item ?? '') : BP_ITEMS.includes(it) ? it : (dropped.push(`도구 ${it}`), m.item ?? '');
  const sp: Partial<Record<StatId, number>> = {};
  let left = SP_TOTAL;
  for (const s of STAT_IDS) { const v = Math.max(0, Math.min(SP_MAX, Math.floor(Number(raw?.sp?.[s] ?? 0)), left)); sp[s] = v; left -= v; }
  const t = TYPES.find(x => x.toLowerCase() === String(raw?.tera ?? '').toLowerCase()) ?? '';
  return { plan: { moves: moves.length ? moves : m.moves.map(x => x.id), ability, nature, item, sp, tera: t }, dropped };
}

export interface PlanCost { tp: number; lines: string[] }
/** What applying the plan costs (fixed box prices) and the changes it makes, line by line. */
export function planCost(meta: Meta, m: Mon, p: Plan): PlanCost {
  const lines: string[] = [];
  let tp = 0;
  const src = new Map(learnableMoves(m).map(x => [x.id, x.source]));
  for (const id of p.moves) {
    if (m.moves.some(x => x.id === id)) continue;
    const price = knows(m, id) ? 0 : moveBpPrice(id, src.get(id) ?? 'tm');
    tp += price; lines.push(`기술 ${koMove(id)}${price ? ` (${price.toLocaleString()} TP)` : ''}`);
  }
  if (p.ability && p.ability !== m.ability) { const o = abilityOptions(m).find(a => a.id === p.ability)!; tp += o.price; lines.push(`특성 → ${koAbility(p.ability)} (${o.price.toLocaleString()} TP)`); }
  if (p.nature && p.nature !== m.nature) { tp += NATURE_BP; lines.push(`성격 → ${koNature(p.nature)} (${NATURE_BP.toLocaleString()} TP)`); }
  if (p.tera && p.tera !== m.teraType) { tp += TERA_BP; lines.push(`테라스탈 → ${koType(p.tera)} (${TERA_BP} TP)`); }
  if (p.item && p.item !== m.item) {
    const inBag = (meta.itemBag?.[p.item] ?? 0) > 0;
    if (!inBag) tp += itemBpPrice(p.item);
    lines.push(`도구 → ${koItem(p.item)}${inBag ? ' (가방에 있음)' : ` (${itemBpPrice(p.item).toLocaleString()} TP)`}`);
  }
  const want = STAT_IDS.reduce((a, s) => a + (p.sp[s] ?? 0), 0);
  const more = Math.max(0, want - spBudget(m));
  if (more) { tp += more * SP_TP; lines.push(`스탯 포인트 ${more}개 더 사기 (${(more * SP_TP).toLocaleString()} TP)`); }
  if (STAT_IDS.some(s => (p.sp[s] ?? 0) !== (m.sp?.[s] ?? 0))) lines.push(`스탯 포인트 → ${STAT_IDS.filter(s => p.sp[s]).map(s => `${STAT_KO[s]} ${p.sp[s]}`).join(' · ')}`);
  return { tp, lines };
}

/** Applies a plan with the box's own paid changes. False (nothing changed) if TP is short. */
export function applyPlan(meta: Meta, uid: string, p: Plan): boolean {
  const m = storageOf(meta).mons.find(x => x.uid === uid);
  if (!m || planCost(meta, m, p).tp > (meta.tp ?? 0)) return false;
  const src = new Map(learnableMoves(m).map(x => [x.id, x.source]));
  for (const id of p.moves) if (!knows(m, id)) buyMove(meta, m, id, src.get(id) ?? 'tm');
  const keep = m.moves.filter(x => p.moves.includes(x.id)).map(x => x.id);
  const order = [...keep, ...p.moves.filter(id => !keep.includes(id))];
  m.moves = [];
  for (const id of order) setMove(m, m.moves.length, id);
  if (p.ability && p.ability !== m.ability) changeAbility(meta, m, p.ability);
  if (p.nature && p.nature !== m.nature) changeNature(meta, m, p.nature);
  if (p.tera && p.tera !== m.teraType) changeTera(meta, m, p.tera);
  if (p.item && p.item !== m.item) { if (!(meta.itemBag?.[p.item])) buyItem(meta, p.item); equip(meta, m, p.item); }
  const want = STAT_IDS.reduce((a, s) => a + (p.sp[s] ?? 0), 0);
  if (want > spBudget(m)) buySp(meta, m, want - spBudget(m));
  for (const s of STAT_IDS) setSp(m, s, 0);
  for (const s of STAT_IDS) setSp(m, s, p.sp[s] ?? 0);
  return true;
}

/** A plan in words (the saved plan on the box screen). */
export const planText = (p: Plan) => [
  `기술: ${p.moves.map(koMove).join(' · ')}`,
  `특성 ${koAbility(p.ability)} · 성격 ${koNature(p.nature)} · 도구 ${p.item ? koItem(p.item) : '없음'}${p.tera ? ` · 테라스탈 ${koType(p.tera)}` : ''}`,
  `스탯 포인트: ${STAT_IDS.filter(s => p.sp[s]).map(s => `${STAT_KO[s]} ${p.sp[s]}`).join(' · ') || '없음'}`,
].join('\n');
