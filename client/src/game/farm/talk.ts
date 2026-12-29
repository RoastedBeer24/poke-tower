// AI 상담 (ui/farm/FarmTalk.tsx): what the model is told of the farm, the shape its answer must have, and its answer turned into this game's own orders (orders.ts). Everything it names is checked again by `cleanOrder`; it
// never writes the save itself. Short ids stand for Pokemon (w1 = a worker, b1 = one of the box), so nothing personal leaves the device.
import type { Meta, Mon } from '../types';
import { CROPS, CROP_IDS, GOOD_IDS, GOOD_NAME, PRICE, PRODUCT_IDS, RECIPES, SEASON_KO, dayOf, inSeason, seasonOfDay, weatherOfDay, type CropId, type GoodId, type ProductId } from '../home';
import { koSpecies } from '../dex';
import { BUILDS, BUILD_IDS, ZONES, barnMax, capOf, cellarMax, crewMax, lvOf, linesOf, openZones, zoneName } from './build';
import { GROW, lineAt, seedCost } from './engine';
import { buildCost, craftMax, farmOf, farmRanks, levelOf } from './farm';
import { countAll, countGood, countKey, lifeOf } from './goods';
import { lineText, newId, shipText, thenText, whenText, type Order } from './orders';
import { factorOf } from './ship';
import type { BuildId, Grade, Job, Line, SeedId, Then, When, ZoneId } from './types';
import { JOBS, JOB_IDS, skillsOf, worksAtNight } from './work';

export interface TalkIds { mon: Map<string, string> }
const sk = (m: Mon) => { const s = skillsOf(m); return JOB_IDS.filter(j => s[j]).sort((a, b) => s[b] - s[a]).map(j => `${j}${s[j]}`).join(' ') || '없음'; };
/** The farm in words and numbers, and which short id is whom. */
export function farmBrief(meta: Meta): { text: string; ids: TalkIds } {
  const f = farmOf(meta), r = farmRanks(meta), day = dayOf(f.t), se = seasonOfDay(day), mon = new Map<string, string>(), box = new Map((meta.storage?.mons ?? []).map(m => [m.uid, m])), out: string[] = [];
  out.push(`농사 레벨 ${levelOf(f)}, 보유 TP ${meta.tp ?? 0}, 나무 ${f.wood}, 돌 ${f.stone}. 오늘 ${SEASON_KO[se]}, 날씨 ${weatherOfDay(day) ?? '맑음'}. 자동 구매 예산 하루 ${f.cfg.budget} TP.`);
  out.push(`창고: 농사 ${countAll(f.farm)}/${capOf(f, 'farm')}, 출하 ${countAll(f.ship)}/${capOf(f, 'ship')}. 최근 7일 하루 평균 수입 ${Math.round(f.days.slice(-7).reduce((a, d) => a + d.tp, 0) / Math.max(1, Math.min(7, f.days.length)))} TP, 시든 물건 ${f.days.slice(-7).reduce((a, d) => a + d.wilt, 0)}개.`);
  out.push('', '[라인] (번호는 1부터)'); for (const z of openZones(f)) for (let l = 0; l < linesOf(f, z); l++) { const L = lineAt(f.cfg, z, l); out.push(`${z}(${zoneName(z)}) ${l + 1}: ${lineText(f, L)}`); }
  out.push('', `[가공 라인 ${craftMax(meta)}줄]`); f.cfg.craft.forEach((c, i) => out.push(`${i + 1}: ${c.p} ${c.on ? '켜짐' : '꺼짐'}`));
  out.push('', `[출하 규칙] 공통: ${shipText(f.cfg.shipAll)}`); for (const g in f.cfg.ship) out.push(`${g}: ${shipText(f.cfg.ship[g as GoodId]!)}`);
  if (f.cfg.rules.length) { out.push('', '[조건 규칙]'); f.cfg.rules.forEach(x => out.push(`${whenText(x.if)} ${thenText(f, x.do)}${x.on ? '' : ' (꺼짐)'}`)); }
  out.push('', `[일꾼 ${f.crew.length}/${crewMax(f, r)}] id 이름: 적성(1-4)`); f.crew.forEach((w, i) => { const m = box.get(w.u); if (!m) return; mon.set(`w${i + 1}`, w.u); out.push(`w${i + 1} ${koSpecies(m.species)}: ${sk(m)} 기운 ${Math.round(w.e)} ${worksAtNight(m, f.cfg.crew[w.u]?.shift) ? '밤' : '낮'}`); });
  const here = new Set(f.crew.map(w => w.u)), rest = [...box.values()].filter(m => !here.has(m.uid) && !m.trialDay).map(m => ({ m, v: Math.max(...Object.values(skillsOf(m))) * 10 + Object.values(skillsOf(m)).reduce<number>((a, b) => a + b, 0) })).sort((a, b) => b.v - a.v).slice(0, 40);
  if (rest.length) { out.push('', '[박스에서 배치할 수 있는 포켓몬]'); rest.forEach(({ m }, i) => { mon.set(`b${i + 1}`, m.uid); out.push(`b${i + 1} ${koSpecies(m.species)}: ${sk(m)}`); }); }
  out.push('', '[창고 물건] id 이름 수량(그중 별 등급)'); for (const g of GOOD_IDS) { const n = countGood(f.farm, g); if (n) out.push(`${g} ${GOOD_NAME[g]} ${n}(${n - countKey(f.farm, g)}) 시세 ${Math.round(factorOf(f, g, day) * 100)}%`); }
  out.push('', '[작물] id 이름: 씨앗값, 개당 값, 수확량, 자라는 시간, 제철, 신선도(시간), 오늘 시세'); for (const c of CROP_IDS) { const d = CROPS[c]; if (!d.mutant) out.push(`${c} ${d.name}: ${seedCost(c, r)}, ${PRICE[c]}, ${d.yield.join('~')}, ${Math.round(d.hours * GROW * 10) / 10}h${d.regrow ? ` 다시 ${Math.round(d.regrow * GROW * 10) / 10}h` : ''}, ${d.seasons.map(s => SEASON_KO[s]).join('')}${inSeason(c, se) ? '(지금)' : ''}, ${lifeOf(c)}, ${Math.round(factorOf(f, c, day) * 100)}%`); }
  for (const v of f.vars) out.push(`v:${v.id} ${v.name} (${CROPS[v.c].name} 품종): ${Object.entries(v.fx).map(([k, n]) => `${k}+${n}%`).join(' ')} 씨앗 ${f.seeds[`v:${v.id}`] ?? 0}`);
  if (craftMax(meta)) { out.push('', '[가공품] id 이름: 재료 -> 값'); for (const p of PRODUCT_IDS) out.push(`${p} ${RECIPES[p].name}: ${RECIPES[p].from.join('/')} ${RECIPES[p].n}개 -> ${PRICE[p]}${RECIPES[p].mill ? ' (풍차 필요)' : ''}`); }
  out.push('', '[건물] id 이름 단계: 다음 단계'); for (const b of BUILD_IDS) { const n = lvOf(f, b), c = b === 'smithy' ? null : buildCost(b, n, r); out.push(`${b} ${BUILDS[b].name} ${n}단계${c ? `: 레벨 ${c.level}, ${c.tp} TP, 나무 ${c.wood}, 돌 ${c.stone} (${c.what})` : ''}`); }
  const z = ZONES[f.zones]; if (z) out.push(`다음 구역: 레벨 ${z.level}, ${z.price} TP`); if (lvOf(f, 'cellar')) out.push(`숙성고 ${f.cellar.length}/${cellarMax(f)}칸`); if (lvOf(f, 'barn')) out.push(`축사 ${f.barn.length}/${barnMax(f)}, 사료 ${f.fodder}끼`);
  return { text: out.join('\n'), ids: { mon } };
}
export const TALK_SYSTEM = [
  '너는 포켓몬 농장의 운영을 돕는 상담사다. 플레이어의 말과 농장 상태를 보고 한국어로 답하고, 필요하면 실행할 지시(orders)를 함께 낸다.',
  '농장의 규칙:',
  '- 구역은 4줄(라인), 라인마다 6칸이다. 일꾼 포켓몬이 밭갈이(till) 심기(sow) 물 주기(water) 거두기(pick) 나르기(carry)를 하고, 불 지피기(fire) 손재주(craft) 돌보기(care) 채집(gather) 식히기(cool) 조합(mix) 발전(power) 순찰(patrol)도 맡는다. 적성 숫자가 높을수록 빠르다. 적성이 없으면 아주 느리다.',
  '- 작물은 세 단계로 자라고 단계마다 물을 한 번 준다. 제철이면 빠르고 더 나온다. 온실은 늘 제철, 버섯 재배장은 버섯류만 된다.',
  '- 같은 물건을 많이 팔면 값이 내려갔다가 하루에 조금씩 돌아온다. 물건에는 신선도가 있어 오래 두면 시든다. 펠리퍼가 7시, 12시, 18시에 출하 창고의 물건을 판다.',
  '- 사람이 말하지 않은 큰 지출은 권하지 않는다. 건물(build)과 구역(zone)은 플레이어가 꼭 직접 확인한다.',
  '지시의 규칙: id는 목록에 있는 것만 쓴다. 라인 번호와 가공 라인 번호는 1부터다. 바꿀 것이 없으면 orders는 빈 배열로 둔다. 라인을 바꿀 때는 그 라인의 모든 항목을 채운다.',
  '설명(answer)은 마크다운 없이 짧은 문단과 「-」 목록으로 쓴다. 500자 안팎. 무엇을 왜 바꾸는지 먼저 말한다. 농장과 상관없는 부탁은 정중히 사양한다.',
].join('\n');

const S = { type: 'string' } as const, I = { type: 'integer' } as const, B = { type: 'boolean' } as const, E = (...v: string[]) => ({ type: 'string', enum: v }) as const, L = (items: object) => ({ type: 'array', items }) as const;
const obj = (k: string, p: Record<string, object>) => ({ type: 'object', properties: { k: { type: 'string', enum: [k] }, ...p }, required: ['k', ...Object.keys(p)], additionalProperties: false });
const GOAL = { goal: E('none', 'stock', 'total'), goal_n: I };
export const TALK_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['answer', 'orders'],
  properties: { answer: S, orders: L({ anyOf: [
    obj('line', { zone: S, lines: L(I), crops: L(S), mode: E('fixed', 'turn', 'season'), ...GOAL, at_goal: E('next', 'keep', 'rest'), no_seed: E('buy', 'rest'), off_season: E('swap', 'keep', 'now'), fert: E('none', 'basic', 'deluxe', 'dear'), priority: I, pick: E('ripe', 'batch', 'hand'), to: E('farm', 'ship') }),
    obj('rest', { zone: S, lines: L(I) }), obj('plan', { days_later: I, zone: S, lines: L(I), crops: L(S) }),
    obj('craft', { line: I, product: S, ...GOAL, on: B, to: E('farm', 'ship') }), obj('ship', { good: S, mode: E('over', 'price', 'never'), keep: I, min_percent: I, grades: L(I) }),
    obj('budget', { tp: I }), obj('stockup', { crop: S, below: I, up_to: I }), obj('crew', { worker: S, first: L(E(...JOB_IDS)), never: L(E(...JOB_IDS)), zones: L(S), shift: E('auto', 'day', 'night') }), obj('assign', { workers: L(S) }),
    obj('rule', { when: E('stock', 'price', 'weather', 'full', 'energy', 'season', 'hour'), when_id: S, when_op: E('<', '>'), when_n: I, when_n2: I, then: E('line', 'rest', 'job', 'boost', 'ship', 'craft'), then_zone: S, then_lines: L(I), then_id: S, then_n: I, then_on: B }),
    obj('buy', { crop: S, n: I }), obj('pick_now', { zone: S, line: I }), obj('cellar', { good: S, grade: I, n: I }), obj('pelipper', {}), obj('build', { building: S }), obj('zone', {}),
  ] }) },
} as const;
export interface TalkAnswer { answer: string; orders: Record<string, unknown>[] }
/** One of the model's orders as ours (null = nonsense). Still to be checked by cleanOrder. */
export function toOrder(meta: Meta, w: Record<string, unknown>, ids: TalkIds): Order | null {
  const f = farmOf(meta), s = (k: string) => String(w[k] ?? ''), n = (k: string) => (Number.isFinite(Number(w[k])) ? Math.round(Number(w[k])) : 0), li = (k: string) => (Array.isArray(w[k]) ? (w[k] as unknown[]) : []), ls = (k: string) => li(k).map(x => Number(x) - 1).filter(x => Number.isInteger(x) && x >= 0), z = s('zone') as ZoneId;
  const goal = (): Line['goal'] => (s('goal') === 'none' || n('goal_n') < 1 ? { k: 'none' } : { k: s('goal') as 'stock' | 'total', n: n('goal_n') });
  switch (w.k) {
    case 'line': return { k: 'line', z, l: ls('lines'), set: { c: li('crops') as SeedId[], m: s('mode') as Line['m'], goal: goal(), at: s('at_goal') as Line['at'], no: s('no_seed') as Line['no'], off: s('off_season') as Line['off'], f: s('fert') as Line['f'], pri: Math.max(0, Math.min(2, n('priority'))) as 0 | 1 | 2, pick: s('pick') as Line['pick'], to: s('to') as Line['to'] } };
    case 'rest': return { k: 'line', z, l: ls('lines'), set: { c: [] } };
    case 'plan': return { k: 'plan', d: dayOf(f.t) + Math.max(1, n('days_later')), z, l: ls('lines'), set: { c: li('crops') as SeedId[] } };
    case 'craft': return PRODUCT_IDS.includes(s('product') as ProductId) ? { k: 'craft', n: n('line') - 1, set: { p: s('product') as ProductId, from: RECIPES[s('product') as ProductId].from[0], goal: goal(), on: !!w.on, to: s('to') as 'farm' | 'ship' } } : null;
    case 'ship': { const g = new Set(li('grades').map(Number)); return { k: 'ship', g: s('good') as GoodId | 'all', rule: { keep: n('keep'), m: s('mode') as 'over', min: (n('min_percent') || 100) / 100, s: [0, 1, 2, 3].map(i => g.has(i)) as [boolean, boolean, boolean, boolean] } }; }
    case 'budget': return { k: 'budget', tp: n('tp') };
    case 'stockup': return { k: 'stockup', c: s('crop') as CropId, at: n('below'), to: n('up_to') };
    case 'crew': { const u = ids.mon.get(s('worker')); if (!u) return null; const zs = li('zones') as ZoneId[]; return { k: 'crew', u, cfg: { ...f.cfg.crew[u], order: li('first') as Job[], off: li('never') as Job[], z: zs.length ? zs : undefined, ...(s('shift') !== 'auto' ? { shift: s('shift') as 'day' } : { shift: undefined }) } }; }
    case 'assign': return { k: 'assign', u: li('workers').map(x => ids.mon.get(String(x))).filter((x): x is string => !!x) };
    case 'rule': {
      const id = s('when_id'), op = s('when_op') as '<', q = n('when_n'); const i: When | null = ({ stock: { k: 'stock', g: id as GoodId, op, n: q }, price: { k: 'price', g: id as GoodId, op, n: q }, weather: { k: 'weather', w: id as 'rain' }, full: { k: 'full', s: id === 'ship' ? 'ship' : 'farm', n: q }, energy: { k: 'energy', n: q }, season: { k: 'season', s: id as 'spring' }, hour: { k: 'hour', a: q, b: n('when_n2') } } as Record<string, When>)[s('when')] ?? null;
      const tz = s('then_zone') as ZoneId, t = s('then_id'), d: Then | null = ({ line: { k: 'line', z: tz, l: ls('then_lines'), c: t as SeedId }, rest: { k: 'rest', z: tz, l: ls('then_lines') }, job: { k: 'job', j: t as Job, on: !!w.then_on }, boost: { k: 'boost', j: t as Job }, ship: { k: 'ship', g: t as GoodId, keep: n('then_n') }, craft: { k: 'craft', n: n('then_n') - 1, on: !!w.then_on } } as Record<string, Then>)[s('then')] ?? null;
      return i && d ? { k: 'rule', rule: { id: newId(), on: true, if: i, do: d } } : null;
    }
    case 'buy': return { k: 'buy', c: s('crop') as CropId, n: n('n') };
    case 'pick_now': return { k: 'now', z, l: n('line') - 1, what: 'pick' };
    case 'cellar': return { k: 'cellar', g: s('good') as GoodId, s: n('grade') as Grade, n: n('n') };
    case 'pelipper': return { k: 'pelipper' }; case 'build': return { k: 'build', b: s('building') as BuildId }; case 'zone': return { k: 'zone' };
    default: return null;
  }
}
export { JOBS };
