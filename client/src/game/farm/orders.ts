// 지시: one change of the farm, in words a player, 기본 상담 (advise.ts) and the API 상담 share: what it is in Korean, why it can't be done, what it costs, and doing it.
// Nothing from outside is trusted: `cleanOrder` keeps only what this farm really has.
import type { Meta } from '../types';
import { koSpecies } from '../dex';
import { eul } from '../battle/josa';
import { CROPS, CROP_IDS, GOOD_IDS, GOOD_NAME, PRODUCT_IDS, RECIPES, SEASON_KO, dayOf, type CropId, type GoodId, type ProductId } from '../home';
import { BUILDS, BUILD_IDS, ZONES, ZONE_IDS, ZONE_LINES, crewMax, levelOfXp, linesOf, lvOf, zoneName } from './build';
import { MUSHY, cropOf, newLine, seedCost, varOf } from './engine';
import { build, buildBlock, buildCost, buySeed, callPelipper, changed, craftMax, farmOf, farmRanks, linesFor, newCraft, openZone, setCrew, toCellar, type Did } from './farm';
import { GRADE_NAME } from './goods';
import { AGEABLE } from '../home';
import type { BuildId, CraftLine, CrewCfg, FarmCfg, FarmSave, Grade, Job, Line, Rule, SeedId, ShipRule, Then, When, ZoneId } from './types';
import { JOBS, JOB_IDS } from './work';

export type Order =
  | { k: 'line'; z: ZoneId; l: number[]; set: Partial<Line> }
  | { k: 'craft'; n: number; set: Partial<CraftLine> & { p: ProductId } }
  | { k: 'ship'; g: GoodId | 'all'; rule: ShipRule }
  | { k: 'budget'; tp: number }
  | { k: 'stockup'; c: CropId; at: number; to: number }
  | { k: 'crew'; u: string; cfg: CrewCfg }
  | { k: 'assign'; u: string[] }
  | { k: 'rule'; rule: Rule }
  | { k: 'norule'; id: string }
  | { k: 'plan'; d: number; z: ZoneId; l: number[]; set: Partial<Line> }
  | { k: 'noplan'; id: string }
  | { k: 'food'; g: GoodId[] }
  | { k: 'buy'; c: CropId; n: number }
  | { k: 'now'; z: ZoneId; l: number; what: 'pick' | 'clear' }
  | { k: 'cellar'; g: GoodId; s: Grade; n: number }
  | { k: 'pelipper' }
  | { k: 'build'; b: BuildId }
  | { k: 'zone' };
/** How much an order asks of the player: 0 a setting (undone at a press), 1 spends TP or uses things up, 2 builds (always confirmed by hand: owner's call). */
export const weightOf = (o: Order): 0 | 1 | 2 => (o.k === 'build' || o.k === 'zone' ? 2 : o.k === 'buy' || o.k === 'now' || o.k === 'cellar' || o.k === 'pelipper' ? 1 : 0);

// ---------- words ----------
export const seedName = (f: FarmSave, s: SeedId) => varOf(f, s)?.name ?? CROPS[s as CropId]?.name ?? '?';
export const linesText = (z: ZoneId, l: number[]) => (l.length >= ZONE_LINES ? `${zoneName(z)} 전체` : `${zoneName(z)} ${l.map(x => x + 1).join(', ')}번 라인`);
export function lineText(f: FarmSave, s: Partial<Line>): string {
  const out: string[] = [];
  if (s.c) out.push(s.c.length ? `심을 작물: ${s.c.map(x => seedName(f, x)).join(' → ')}` : '쉬게 하기');
  if (s.m) out.push({ fixed: '한 작물만 계속', turn: '차례로 돌려 심기', season: '목록에서 제철 작물 골라 심기' }[s.m]);
  if (s.goal) out.push(s.goal.k === 'none' ? '목표 수량 없음' : s.goal.k === 'stock' ? `창고에 ${s.goal.n}개가 되면 멈춤` : `모두 ${s.goal.n}개를 거두면 멈춤`);
  if (s.at) out.push({ next: '목표를 채우면 다음 작물', keep: '목표를 채워도 계속', rest: '목표를 채우면 쉼' }[s.at]);
  if (s.no) out.push({ buy: '씨앗이 떨어지면 예산 안에서 구매', alt: `씨앗이 떨어지면 ${s.alt ? seedName(f, s.alt) : '다른 작물'}`, rest: '씨앗이 떨어지면 쉼' }[s.no]);
  if (s.off) out.push({ swap: '제철이 지나면 거둔 뒤 교체', keep: '제철이 지나도 계속', now: '제철이 지나면 바로 교체' }[s.off]);
  if (s.f) out.push({ none: '비료 없음', basic: '기본 비료', deluxe: '고급 비료', dear: '비싼 작물에만 고급 비료' }[s.f]);
  if (s.pri !== undefined) out.push(['우선순위 낮음', '우선순위 보통', '우선순위 높음'][s.pri]!);
  if (s.pick) out.push({ ripe: '익는 대로 거두기', batch: '라인이 다 익으면 한꺼번에 거두기', hand: '직접 시킬 때만 거두기' }[s.pick]);
  if (s.to) out.push(s.to === 'ship' ? '거두면 출하 창고로' : '거두면 농사 창고로');
  return out.join(' · ');
}
export function shipText(r: ShipRule): string {
  if (r.m === 'never') return '팔지 않기';
  const g = (['보통', '은별', '금별', '프리즘별'] as const).filter((_, i) => r.s[i]);
  return `${r.m === 'price' ? `시세가 평소의 ${Math.round(r.min * 100)}% 이상일 때, ` : ''}${r.keep ? `${r.keep}개를 남기고 ` : ''}${g.length === 4 ? '모든 등급' : g.length ? g.join(' · ') : '아무 등급도'} ${g.length ? '팔기' : '팔지 않기'}`;
}
export const goalText = (g: Line['goal']) => (g.k === 'none' ? '계속' : g.k === 'stock' ? `${g.n}개까지 유지` : `모두 ${g.n}개`);
export function whenText(w: When): string {
  switch (w.k) {
    case 'stock': return `${GOOD_NAME[w.g]} 재고가 ${w.n}개보다 ${w.op === '<' ? '적으면' : '많으면'}`;
    case 'price': return `${GOOD_NAME[w.g]} 시세가 ${w.n}%보다 ${w.op === '<' ? '낮으면' : '높으면'}`;
    case 'weather': return { rain: '비가 오는 날이면', snow: '눈이 오는 날이면', clear: '맑은 날이면' }[w.w];
    case 'full': return `${w.s === 'farm' ? '농사' : '출하'} 창고가 ${w.n}% 넘게 차면`;
    case 'energy': return `기운이 ${w.n}보다 낮은 일꾼이 있으면`;
    case 'season': return `계절이 ${SEASON_KO[w.s]}이면`;
    case 'hour': return `${w.a}시부터 ${w.b}시까지`;
  }
}
export function thenText(f: FarmSave, d: Then): string {
  switch (d.k) {
    case 'line': return `${linesText(d.z, d.l)}에 ${eul(seedName(f, d.c))} 심기`;
    case 'rest': return `${linesText(d.z, d.l)} 쉬게 하기`;
    case 'job': return `${JOBS[d.j].ko} ${d.on ? '하기' : '멈추기'}`;
    case 'boost': return `${eul(JOBS[d.j].ko)} 가장 먼저 하기`;
    case 'ship': return d.g === 'cheap' ? `값싼 물건은 ${d.keep}개만 남기고 팔기` : `${GOOD_NAME[d.g]} ${d.keep}개만 남기고 팔기`;
    case 'craft': return `가공 ${d.n + 1}번 라인 ${d.on ? '켜기' : '끄기'}`;
  }
}
const nameOf = (meta: Meta, u: string) => { const m = meta.storage?.mons.find(x => x.uid === u); return m ? m.nickname || koSpecies(m.species) : '?'; };
const dayText = (d: number) => { const t = new Date(d * 86_400_000 + new Date().getTimezoneOffset() * 60_000); return `${t.getMonth() + 1}월 ${t.getDate()}일`; };
export function orderText(meta: Meta, o: Order): string {
  const f = farmOf(meta);
  switch (o.k) {
    case 'line': return `${linesText(o.z, o.l)}: ${lineText(f, o.set)}`;
    case 'craft': return `가공 ${o.n + 1}번 라인: ${RECIPES[o.set.p].name}${o.set.goal ? ` (${goalText(o.set.goal)})` : ''}${o.set.on === false ? ', 끄기' : ''}${o.set.to === 'ship' ? ', 출하 창고로' : ''}`;
    case 'ship': return `출하 규칙 ${o.g === 'all' ? '(나머지 물건 전부)' : `「${GOOD_NAME[o.g]}」`}: ${shipText(o.rule)}`;
    case 'budget': return o.tp ? `하루 자동 구매 예산을 ${o.tp.toLocaleString()} TP로` : '자동 구매 끄기';
    case 'stockup': return `${CROPS[o.c].name} 씨앗이 ${o.at}개보다 적어지면 ${o.to}개까지 채우기`;
    case 'crew': { const c = o.cfg, p: string[] = []; if (c.order?.length) p.push(`먼저 할 일 ${c.order.map(j => JOBS[j].ko).join(' → ')}`); if (c.off?.length) p.push(`하지 않을 일 ${c.off.map(j => JOBS[j].ko).join(', ')}`); if (c.z?.length || c.b?.length) p.push(`맡는 곳 ${[...(c.z ?? []).map(zoneName), ...(c.b ?? []).map(b => BUILDS[b].name)].join(', ')}`); if (c.shift && c.shift !== 'auto') p.push(c.shift === 'day' ? '낮에 일하기' : '밤에 일하기'); return `${nameOf(meta, o.u)}: ${p.join(' · ') || '설정 지우기'}`; }
    case 'assign': return `일꾼 배치: ${o.u.map(u => nameOf(meta, u)).join(', ')}`;
    case 'rule': return `조건 규칙: ${whenText(o.rule.if)} ${thenText(f, o.rule.do)}`;
    case 'norule': { const r = f.cfg.rules.find(x => x.id === o.id); return `조건 규칙 지우기: ${r ? `${whenText(r.if)} ${thenText(f, r.do)}` : ''}`; }
    case 'plan': return `${dayText(o.d)}부터 ${linesText(o.z, o.l)}: ${lineText(f, o.set)}`;
    case 'noplan': { const p = f.cfg.plans.find(x => x.id === o.id); return `일정 지우기: ${p ? `${dayText(p.d)} ${linesText(p.z, p.l)}` : ''}`; }
    case 'food': return `먹이통에 넣을 것: ${o.g.map(g => GOOD_NAME[g]).join(', ') || '없음'}`;
    case 'buy': return `${CROPS[o.c].name} 씨앗 ${o.n}개 사기`;
    case 'now': return `${linesText(o.z, [o.l])} ${o.what === 'pick' ? '지금 거두기' : '갈아엎기'}`;
    case 'cellar': return `숙성고에 ${GRADE_NAME[o.s] ? `${GRADE_NAME[o.s]} ` : ''}${GOOD_NAME[o.g]} ${o.n}개 넣기`;
    case 'pelipper': return '출하 창고의 물건을 지금 보내기';
    case 'build': { const lv = lvOf(f, o.b); return lv ? `${BUILDS[o.b].name} ${lv + 1}단계로 늘리기` : `${BUILDS[o.b].name} 짓기`; }
    case 'zone': return `${f.zones + 1}구역 열기`;
  }
}
export function orderCost(meta: Meta, o: Order): number {
  const f = farmOf(meta), sk = farmRanks(meta);
  return o.k === 'buy' ? seedCost(o.c, sk) * o.n : o.k === 'build' ? buildCost(o.b, lvOf(f, o.b), sk)?.tp ?? 0 : o.k === 'zone' ? ZONES[f.zones]?.price ?? 0 : 0;
}

// ---------- may it be done ----------
const isSeed = (f: FarmSave, s: unknown): s is SeedId => typeof s === 'string' && (s.startsWith('v:') ? !!varOf(f, s as SeedId) : CROP_IDS.includes(s as CropId));
const int = (n: unknown, a: number, b: number, d: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(a, Math.min(b, Math.round(n))) : d);
const one = <const T extends string>(x: unknown, list: readonly T[], d: NoInfer<T>): T => (list.includes(x as T) ? (x as T) : d);
function cleanSet(f: FarmSave, z: ZoneId, raw: Partial<Line>): Partial<Line> {
  const o: Partial<Line> = {};
  if (Array.isArray(raw.c)) o.c = [...new Set(raw.c)].filter(s => isSeed(f, s) && (z !== 'mush' || MUSHY.has(cropOf(f, s)!))).slice(0, 8);
  if (raw.m) o.m = one(raw.m, ['fixed', 'turn', 'season'], 'fixed'); if (raw.at) o.at = one(raw.at, ['next', 'keep', 'rest'], 'next'); if (raw.no) o.no = one(raw.no, ['buy', 'alt', 'rest'], 'buy');
  if (raw.goal) { const n = int((raw.goal as { n?: number }).n, 1, 9999, 0); o.goal = raw.goal.k !== 'none' && n ? { k: raw.goal.k === 'total' ? 'total' : 'stock', n } : { k: 'none' }; }
  if (raw.alt && isSeed(f, raw.alt)) o.alt = raw.alt; if (raw.off) o.off = one(raw.off, ['swap', 'keep', 'now'], 'swap'); if (raw.f) o.f = one(raw.f, ['none', 'basic', 'deluxe', 'dear'], 'none');
  if (raw.pri !== undefined) o.pri = int(raw.pri, 0, 2, 1) as 0 | 1 | 2; if (raw.pick) o.pick = one(raw.pick, ['ripe', 'batch', 'hand'], 'ripe'); if (raw.to) o.to = one(raw.to, ['farm', 'ship'], 'farm');
  for (const k of ['only', 'not'] as const) if (Array.isArray(raw[k])) o[k] = raw[k]!.filter(u => f.crew.some(w => w.u === u));
  return o;
}
const cleanLines = (l: unknown) => [...new Set((Array.isArray(l) ? l : []).filter((x): x is number => Number.isInteger(x) && x >= 0 && x < ZONE_LINES))].sort();
const cleanRule = (r: ShipRule): ShipRule => ({ keep: int(r?.keep, 0, 9999, 0), m: one(r?.m, ['over', 'price', 'never'], 'over'), min: Math.max(0.5, Math.min(1.5, Number(r?.min) || 1)), s: [0, 1, 2, 3].map(i => !!r?.s?.[i]) as ShipRule['s'] });
const good = (g: unknown): g is GoodId => GOOD_IDS.includes(g as GoodId);
let made = 0; export const newId = () => `${Date.now().toString(36)}${(made++).toString(36)}`;
/** An order as this farm can take it, or why not. */
export function cleanOrder(meta: Meta, o: Order): { ok: Order } | { why: string } {
  const f = farmOf(meta), zone = (z: ZoneId) => ZONE_IDS.includes(z) && linesOf(f, z) > 0, no = (why: string) => ({ why });
  switch (o?.k) {
    case 'line': case 'plan': {
      if (!zone(o.z)) return no('아직 열지 않은 구역이에요.'); const l = cleanLines(o.l).filter(x => x < linesOf(f, o.z)), set = cleanSet(f, o.z, o.set ?? {}); if (!l.length) return no('없는 라인이에요.'); if (!Object.keys(set).length) return no('바꿀 내용이 없어요.');
      if (Array.isArray(o.set.c) && o.set.c.length && !set.c!.length) return no('심을 수 없는 작물이에요.');
      if (o.k === 'line') return { ok: { ...o, l, set } }; const now = dayOf(f.t), d = int(o.d, now + 1, now + 60, now + 1); return { ok: { ...o, d, l, set } };
    }
    case 'craft': { if (!PRODUCT_IDS.includes(o.set?.p)) return no('없는 가공품이에요.'); const n = int(o.n, 0, 9, 9); if (n >= craftMax(meta)) return no('가공 라인이 모자라요.'); if (RECIPES[o.set.p].mill && !lvOf(f, 'mill')) return no('풍차가 있어야 해요.'); const from = RECIPES[o.set.p].from; return { ok: { k: 'craft', n, set: { ...newCraft(o.set.p), ...o.set, from: from.includes(o.set.from!) ? o.set.from : from[0], goal: cleanSet(f, 'z0', { goal: o.set.goal ?? { k: 'stock', n: 20 } }).goal!, on: o.set.on !== false, to: one(o.set.to, ['farm', 'ship'], 'farm') } } }; }
    case 'ship': return o.g === 'all' || good(o.g) ? { ok: { ...o, rule: cleanRule(o.rule) } } : no('없는 물건이에요.');
    case 'budget': return { ok: { k: 'budget', tp: int(o.tp, 0, 200_000, 0) } };
    case 'stockup': return CROP_IDS.includes(o.c) && !CROPS[o.c].mutant ? { ok: { ...o, at: int(o.at, 0, 999, 0), to: int(o.to, 0, 999, 0) } } : no('살 수 없는 씨앗이에요.');
    case 'crew': { if (!f.crew.some(w => w.u === o.u)) return no('일꾼이 아니에요.'); const c = o.cfg ?? {}, js = (l?: Job[]) => [...new Set((l ?? []).filter(j => JOB_IDS.includes(j)))]; return { ok: { k: 'crew', u: o.u, cfg: { ...(c.order?.length ? { order: js(c.order) } : {}), ...(c.off?.length ? { off: js(c.off) } : {}), ...(c.z?.length ? { z: c.z.filter(z => ZONE_IDS.includes(z)) } : {}), ...(c.b?.length ? { b: c.b.filter(b => BUILD_IDS.includes(b)) } : {}), ...(c.shift ? { shift: one(c.shift, ['auto', 'day', 'night'], 'auto') } : {}) } } }; }
    case 'assign': { const u = [...new Set(o.u ?? [])].filter(x => meta.storage?.mons.some(m => m.uid === x && !m.trialDay)); return !u.length ? no('배치할 포켓몬이 없어요.') : u.length > crewMax(f, farmRanks(meta)) ? no(`일꾼은 ${crewMax(f, farmRanks(meta))}마리까지예요.`) : { ok: { k: 'assign', u } }; }
    case 'rule': { const r = cleanCond(f, o.rule); return !r ? no('쓸 수 없는 조건이에요.') : f.cfg.rules.length >= 20 && !f.cfg.rules.some(x => x.id === r.id) ? no('조건 규칙은 20개까지예요.') : { ok: { k: 'rule', rule: r } }; }
    case 'norule': return f.cfg.rules.some(r => r.id === o.id) ? { ok: o } : no('없는 규칙이에요.');
    case 'noplan': return f.cfg.plans.some(r => r.id === o.id) ? { ok: o } : no('없는 일정이에요.');
    case 'food': return { ok: { k: 'food', g: [...new Set(o.g ?? [])].filter(g => good(g) && (CROP_IDS as string[]).includes(g)).slice(0, 12) } };
    case 'buy': return CROP_IDS.includes(o.c) && !CROPS[o.c].mutant ? { ok: { ...o, n: int(o.n, 1, 999, 1) } } : no('살 수 없는 씨앗이에요.');
    case 'now': return zone(o.z) && o.l >= 0 && o.l < linesOf(f, o.z) ? { ok: { ...o, what: one(o.what, ['pick', 'clear'], 'pick') } } : no('없는 라인이에요.');
    case 'cellar': return AGEABLE[o.g] ? { ok: { ...o, s: int(o.s, 0, 3, 0) as Grade, n: int(o.n, 1, 12, 1) } } : no('숙성할 수 없는 물건이에요.');
    case 'pelipper': return { ok: o };
    case 'build': return BUILD_IDS.includes(o.b) ? { ok: o } : no('없는 건물이에요.');
    case 'zone': return { ok: o };
    default: return no('모르는 지시예요.');
  }
}
function cleanCond(f: FarmSave, r: Rule): Rule | null {
  const w = r?.if as When, d = r?.do as Then; let i: When | null = null, t: Then | null = null; const op = (x: unknown) => one(x, ['<', '>'], '<');
  switch (w?.k) {
    case 'stock': if (good(w.g)) i = { k: 'stock', g: w.g, op: op(w.op), n: int(w.n, 0, 9999, 0) }; break;
    case 'price': if (good(w.g)) i = { k: 'price', g: w.g, op: op(w.op), n: int(w.n, 40, 200, 100) }; break;
    case 'weather': i = { k: 'weather', w: one(w.w, ['rain', 'snow', 'clear'], 'rain') }; break;
    case 'full': i = { k: 'full', s: one(w.s, ['farm', 'ship'], 'farm'), n: int(w.n, 10, 100, 90) }; break;
    case 'energy': i = { k: 'energy', n: int(w.n, 5, 95, 30) }; break;
    case 'season': i = { k: 'season', s: one(w.s, ['spring', 'summer', 'autumn', 'winter'], 'spring') }; break;
    case 'hour': i = { k: 'hour', a: int(w.a, 0, 23, 0), b: int(w.b, 0, 24, 24) }; break;
  }
  switch (d?.k) {
    case 'line': if (ZONE_IDS.includes(d.z) && isSeed(f, d.c) && cleanLines(d.l).length) t = { k: 'line', z: d.z, l: cleanLines(d.l), c: d.c }; break;
    case 'rest': if (ZONE_IDS.includes(d.z) && cleanLines(d.l).length) t = { k: 'rest', z: d.z, l: cleanLines(d.l) }; break;
    case 'job': if (JOB_IDS.includes(d.j)) t = { k: 'job', j: d.j, on: !!d.on }; break;
    case 'boost': if (JOB_IDS.includes(d.j)) t = { k: 'boost', j: d.j }; break;
    case 'ship': if (d.g === 'cheap' || good(d.g)) t = { k: 'ship', g: d.g, keep: int(d.keep, 0, 9999, 0) }; break;
    case 'craft': t = { k: 'craft', n: int(d.n, 0, 9, 0), on: !!d.on }; break;
  }
  return i && t ? { id: r.id || newId(), on: r.on !== false, if: i, do: t } : null;
}

// ---------- doing it ----------
/** The settings after an order (weight 0 only), on a copy: what 상담 runs ahead of time. */
export function applyCfg(cfg: FarmCfg, o: Order): FarmCfg {
  const c = structuredClone(cfg);
  if (o.k === 'line') { const ls = (c.lines[o.z] ??= Array.from({ length: ZONE_LINES }, newLine)); for (const l of o.l) ls[l] = { ...(ls[l] ?? newLine()), ...o.set }; }
  else if (o.k === 'craft') { while (c.craft.length < o.n) c.craft.push({ ...newCraft('pickle'), on: false }); c.craft[o.n] = { ...newCraft(o.set.p), ...o.set }; }
  else if (o.k === 'ship') { if (o.g === 'all') c.shipAll = o.rule; else c.ship[o.g] = o.rule; }
  else if (o.k === 'budget') c.budget = o.tp;
  else if (o.k === 'stockup') { if (o.to > 0) c.buy[o.c] = { at: o.at, to: o.to }; else delete c.buy[o.c]; }
  else if (o.k === 'crew') { if (Object.keys(o.cfg).length) c.crew[o.u] = o.cfg; else delete c.crew[o.u]; }
  else if (o.k === 'rule') { const i = c.rules.findIndex(r => r.id === o.rule.id); if (i >= 0) c.rules[i] = o.rule; else c.rules.push(o.rule); }
  else if (o.k === 'norule') c.rules = c.rules.filter(r => r.id !== o.id);
  else if (o.k === 'plan') { c.plans.push({ id: newId(), d: o.d, z: o.z, l: o.l, set: o.set }); c.plans.sort((a, b) => a.d - b.d); }
  else if (o.k === 'noplan') c.plans = c.plans.filter(p => p.id !== o.id);
  else if (o.k === 'food') c.food = o.g;
  return c;
}
/** Do it. A line given new crops starts counting its `total` goal anew. */
export function doOrder(meta: Meta, raw: Order): Did {
  const r = cleanOrder(meta, raw); if ('why' in r) return { ok: false, why: r.why }; const o = r.ok, f = farmOf(meta);
  let did: Did = { ok: true };
  switch (o.k) {
    case 'assign': did = setCrew(meta, o.u); break;
    case 'buy': did = buySeed(meta, o.c, o.n); break;
    case 'now': f.now = [...f.now.filter(x => x.z !== o.z || x.l !== o.l), { z: o.z, l: o.l, k: o.what }]; break;
    case 'cellar': did = toCellar(f, o.g, o.s, o.n); break;
    case 'pelipper': did = callPelipper(meta); break;
    case 'zone': did = openZone(meta); if (did.ok) linesFor(f, `z${f.zones - 1}` as ZoneId); break;
    case 'build': did = lvOf(f, o.b) ? build(meta, o.b) : { ok: false, why: '새 건물은 관리 모드에서 자리를 골라 지어 주세요.' }; break;
    default: f.cfg = applyCfg(f.cfg, o); if (o.k === 'line' && (o.set.c || o.set.goal)) for (const l of o.l) f.done[`${o.z}:${l}`] = 0;
  }
  if (did.ok) changed(f); return did;
}
export { buildBlock, levelOfXp };

// ---------- 프리셋 · 되돌리기 ----------
const past: { id: string; cfg: FarmCfg }[] = [];
/** Remember the settings before a change (this visit's last thirty). */
export function remember(f: FarmSave) { past.push({ id: `${f.r}`, cfg: structuredClone(f.cfg) }); if (past.length > 30) past.shift(); }
export const canUndo = () => past.length > 0;
export function undo(f: FarmSave): boolean { const p = past.pop(); if (!p) return false; f.cfg = p.cfg; changed(f); return true; }
export const forgetPast = () => { past.length = 0; };
export const PRESETS_MAX = 8;
export function savePreset(f: FarmSave, name: string, now: number): Did { if (f.presets.length >= PRESETS_MAX) return { ok: false, why: `프리셋은 ${PRESETS_MAX}개까지예요.` }; f.presets.push({ id: newId(), name: name.trim().slice(0, 16) || `설정 ${f.presets.length + 1}`, at: now, cfg: structuredClone(f.cfg) }); return { ok: true }; }
/** Settings from elsewhere (a preset, a friend's farm): crops, goods and Pokemon this farm doesn't have are left out. */
export function fitCfg(meta: Meta, c: FarmCfg): FarmCfg {
  const f = farmOf(meta), n = structuredClone(c), here = new Set(f.crew.map(w => w.u));
  for (const z of ZONE_IDS) if (n.lines[z]) n.lines[z] = n.lines[z]!.slice(0, ZONE_LINES).map(l => ({ ...newLine(), ...cleanSet(f, z, l) }));
  n.craft = (n.craft ?? []).filter(x => PRODUCT_IDS.includes(x.p)).slice(0, 8); n.shipAll = cleanRule(n.shipAll); for (const g of Object.keys(n.ship) as GoodId[]) if (good(g)) n.ship[g] = cleanRule(n.ship[g]!); else delete n.ship[g];
  n.rules = (n.rules ?? []).map(r => cleanCond(f, r)).filter((r): r is Rule => !!r).slice(0, 20); n.plans = (n.plans ?? []).filter(p => p.d > dayOf(f.t)); for (const u of Object.keys(n.crew)) if (!here.has(u)) delete n.crew[u];
  n.budget = int(n.budget, 0, 200_000, 0); return n;
}
export function usePreset(meta: Meta, id: string): Did { const f = farmOf(meta), p = f.presets.find(x => x.id === id); if (!p) return { ok: false, why: '없는 프리셋이에요.' }; remember(f); f.cfg = fitCfg(meta, p.cfg); changed(f); return { ok: true }; }
