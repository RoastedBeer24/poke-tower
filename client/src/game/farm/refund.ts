// 새 마이 하우스로: everything of the old farm is counted, given back and cleared, once (owner's call: full refund, TP and materials). What comes back waits in the 알림함, one notice a kind, so the player sees what each was for
// and two devices that both do this end with one of each (inbox.ts: a notice is known by its id, a gift claimed twice is paid once).
// Kept: smith level and skills, pickaxe and reel upgrades and their 각인, ores and bars, made goods, masterpieces, prize dolls, keepsake frames, the pond, the visiting rule, achievements.
import type { Meta } from '../types';
import { AGEABLE, CROPS, DECOR, DECOR_IDS, FERTS, GOOD_IDS, GRAMOPHONE, GRAMOPHONE_PRICE, HOUSE_LEVELS, OLD_PRICE, OLD_SEED, SKINS, STAR_PAY, itemKind, newHome, type CropId, type FertId, type GoodId, type HomeSave } from '../home';
import { BAG_PRICE, BARNS, CASKS, GREENHOUSE_PRICE, HIVES, LANDS, MAX_SPRINKLERS, MILL_PRICE, MUSHROOM_HOUSES, OLD_PIECES, SPRINKLER_PRICE, STORES, UNIT_NEEDS, agedStar, oldLevel, starsOf, type OldHome } from './old';
import { ENGRAVES, FACILITIES, FAC_IDS, RECIPES as FORGE, SMITHIES, TOOLS, ingotNeeds, toolRecipe, type EngraveId, type OreCost } from '../forge';
import { TOOL_PRICE, hasTool, toolFlag } from '../bazaar';
import { addInbox, addGift } from '../inbox';
import { dexCount, newFarm } from './farm';

export interface Refund { key: string; name: string; what: string; tp: number; ore: OreCost }
const addOre = (a: OreCost, b: OreCost = {}, n = 1) => { for (const k in b) a[k as keyof OreCost] = (a[k as keyof OreCost] ?? 0) + b[k as keyof OreCost]! * n; return a; };
const upTo = <T extends { price: number }>(list: T[], lv: number | undefined) => list.slice(1, 1 + Math.max(0, lv ?? 0)).reduce((a, x) => a + x.price, 0);
/** Things of the old farm that go on in the new one: prizes, rewards and 걸작. */
export const staysDecor = (id: string) => { const d = DECOR[id]; return !!d && (!!d.corner || !!d.gift || id.startsWith('decor_m_')); };

/** What the old home comes to, kind by kind (nothing is changed). */
export function refundOf(meta: Meta): Refund[] {
  const h = meta.home as OldHome | undefined, f = meta.works?.forge, out: Refund[] = []; if (!h) return out;
  const row = (key: string, name: string, what: string[], tp: number, ore: OreCost = {}) => { if (tp > 0 || Object.values(ore).some(n => n! > 0)) out.push({ key, name, what: what.filter(Boolean).join(', '), tp: Math.round(tp), ore }); };
  row('house', '집과 땅', [h.level ? HOUSE_LEVELS[Math.min(2, h.level)]!.name : '', h.land ? `땅 넓히기 ${h.land}번` : ''], upTo(HOUSE_LEVELS, h.level) + upTo(LANDS, h.land));
  const spr = Math.min(MAX_SPRINKLERS, (h.sprinklers?.length ?? 0) + (h.sprSpare ?? 0) + (h.bag ?? []).reduce((a, x) => a + (x?.id === 'spr' ? x.n : 0), 0)), hive = Math.min(HIVES.max, h.hives ?? 0), cask = Math.min(CASKS.max, h.casks ?? 0);
  row('builds', '농장 건물', [h.green ? '온실' : '', h.store ? STORES[h.store]!.name : '', h.barn ? BARNS[h.barn]!.name : '', h.mush ? MUSHROOM_HOUSES[h.mush]!.name : '', h.mill ? '풍차' : '', hive ? `양봉통 ${hive}개` : '', cask ? `숙성통 ${cask}개` : '', spr ? `스프링클러 ${spr}개` : '', h.bagLv ? '가방 넓히기' : ''],
    (h.green ? GREENHOUSE_PRICE : 0) + upTo(STORES, h.store) + upTo(BARNS, h.barn) + upTo(MUSHROOM_HOUSES, h.mush) + (h.mill ? MILL_PRICE : 0) + hive * HIVES.price + cask * CASKS.price + spr * SPRINKLER_PRICE + (h.bagLv ? BAG_PRICE : 0));
  if (f) {
    const ore: OreCost = {}; let tp = 0; const lv = Math.min(SMITHIES.length, f.home ?? Math.max(0, ...Object.values(f.fac ?? {}).map(x => x ?? 0))); for (const s of SMITHIES.slice(0, lv)) { tp += s.price; addOre(ore, s.ores); }
    let steps = 0; for (const id of FAC_IDS) for (let k = 0; k < Math.min(FACILITIES[id].prices.length, f.fac?.[id] ?? 0); k++) { tp += FACILITIES[id].prices[k]!; addOre(ore, FACILITIES[id].ores[k]); steps++; }
    row('smithy', '사설 대장간', [lv ? SMITHIES[lv - 1]!.name : '', steps ? `시설 ${steps}단계` : ''], tp, ore);
  }
  { // the tools of the old way of farming
    const ore: OreCost = {}, what: string[] = []; let tp = 0;
    for (const t of ['hoe', 'can', 'sickle'] as const) if (hasTool(meta, t)) { tp += TOOL_PRICE[t].price; what.push(TOOL_PRICE[t].name); }
    for (const [t, n] of [['hoe', h.hoe ?? 0], ['can', h.can ?? 0]] as const) TOOLS[t].tiers.slice(0, n).forEach((s, i) => { tp += s.tp; addOre(ore, toolRecipe(t, i + 1)!.needs); what.push(s.name); });
    for (const t of ['hoe', 'can'] as const) { const e = f?.engrave?.[t] as EngraveId | undefined; if (e && ENGRAVES[e]) { tp += ENGRAVES[e].tp; addOre(ore, ENGRAVES[e].needs); what.push(`각인 「${ENGRAVES[e].name}」`); } }
    const p = /^t_(hoe|can)_(\d)$/.exec(f?.pending?.recipe ?? ''), up = p && TOOLS[p[1] as 'hoe' | 'can'].tiers[+p[2]! - 1]; if (up) { tp += up.tp; what.push(`만들던 ${up.name}`); }   // paid for, not finished (its ores were not taken yet)
    row('tools', '농사 도구', what, tp, ore);
  }
  { // 자동 설비: what each unit was forged from, and the coal left in it
    const ore: OreCost = {}; let n = 0; for (const u in UNIT_NEEDS) { const k = h.line?.own?.[u] ?? 0; if (k) { addOre(ore, (u === 'harvester' || u === 'casker' ? ingotNeeds(UNIT_NEEDS[u]!) : UNIT_NEEDS[u]) as OreCost, k); n += k; } } if (h.line?.fuel) addOre(ore, { coal: Math.ceil(h.line.fuel / 3) } as OreCost); row('units', '자동 설비', [n ? `설비 ${n}대` : ''], 0, ore);
  }
  { const ore: OreCost = {}; let tp = 0, n = 0; for (const id of DECOR_IDS) { if (staysDecor(id)) continue; const k = Math.max(0, h.decor[id] ?? 0) + (h.bag ?? []).reduce((a, x) => a + (x?.id === `decor:${id}` ? x.n : 0), 0); if (!k) continue; n += k; const d = DECOR[id]!, r = d.forged ? FORGE.find(x => x.decor === id) : undefined; if (r) addOre(ore, r.needs, k); else tp += (id === GRAMOPHONE ? GRAMOPHONE_PRICE : d.price) * k; }
    let s = 0; for (const x of h.skins ?? []) { const [kind, id] = x.split(':'), def = SKINS[kind as 'floor' | 'wall']?.find(q => q.id === id); if (def) { tp += def.price; s++; } } row('decor', '가구와 바닥 · 벽지', [n ? `가구 ${n}개` : '', s ? `바닥 · 벽지 ${s}종` : ''], tp, ore); }
  { // crops, seeds, fertilizer; what was growing, being made or ageing counts as finished
    let tp = 0, n = 0; const add = (g: GoodId, k: number, star = 0) => { if (k > 0 && OLD_PRICE[g]) { tp += OLD_PRICE[g] * STAR_PAY[star]! * k; n += k; } };
    for (const g of GOOD_IDS) { const st = starsOf(h, g); add(g, st[0], 1); add(g, st[1], 2); add(g, (h.goods?.[g] ?? 0) - st[0] - st[1]); }
    for (const x of h.bag ?? []) { const it = x && itemKind(x.id); if (!x || !it) continue; if (it.kind === 'good') add(it.key as GoodId, x.n, it.star ?? 0); else if (it.kind === 'seed') tp += OLD_SEED[it.key as CropId] * x.n; else if (it.kind === 'fert') tp += FERTS[it.key as FertId].price * x.n; }
    for (const c in h.seeds ?? {}) tp += (OLD_SEED[c as CropId] ?? 0) * h.seeds![c as CropId]!; for (const k in h.fert ?? {}) tp += (FERTS[k as FertId]?.price ?? 0) * h.fert![k as FertId]!;
    for (const p of Object.values(h.field ?? {})) if (p.c) add(p.c, CROPS[p.c].yield[1]); for (const b of h.machines ?? []) add(b.p, b.n ?? 1); for (const a of h.aging ?? []) if (a) add(a.g, a.n, AGEABLE[a.g] ? Math.max(1, agedStar(a, Date.now())) : 0);
    for (const o of Object.values(h.barnOut ?? {})) o.q.forEach((k, s) => add(o.g, k, s)); for (const l of h.logs ?? []) if (l) tp += OLD_SEED[l.c];
    row('goods', '남은 작물과 씨앗', [n ? `작물과 가공품 ${n}개` : '', '씨앗', '비료'], tp);
  }
  const xp = h.xp ?? 0, lv = oldLevel(xp); row('level', '농사 레벨 보상', [`옛 농사 레벨 ${lv}`, `경험치 ${xp.toLocaleString()}`], lv > 1 || xp > 0 ? lv * 1000 + xp * 5 : 0);
  return out;
}
export const refundTotal = (r: Refund[]) => ({ tp: r.reduce((a, x) => a + x.tp, 0), ore: r.reduce((a, x) => addOre(a, x.ore), {} as OreCost) });

/** The old farm out, the new one in. Once: a home that is new already is left alone. */
export function resetForFarm(meta: Meta, now = Date.now()): Refund[] {
  const h = meta.home as OldHome | undefined, had = !!h && ((h.xp ?? 0) > 0 || (h.level ?? 0) > 0 || Object.keys(h.field ?? {}).length > 0 || (meta.works?.forge?.home ?? 0) > 0 || Object.keys(h.decor ?? {}).length > 0), rows = h ? refundOf(meta) : [], old = h;
  const n: HomeSave = newHome();
  if (old) {
    n.visit = old.visit; for (const k of ['pond', 'keeps', 'helpSeen'] as const) if (old[k] !== undefined) (n as unknown as Record<string, unknown>)[k] = old[k];
    n.forged = { ...(old.forged ?? {}) }; for (const x of old.bag ?? []) if (x?.id.startsWith('forge:')) n.forged[x.id.slice(6)] = (n.forged[x.id.slice(6)] ?? 0) + x.n; if (!Object.keys(n.forged).length) delete n.forged;
    for (const id of Object.keys(old.decor ?? {})) if (staysDecor(id) && (old.decor[id] ?? 0) > 0) n.decor[id] = old.decor[id]; for (const x of old.bag ?? []) if (x?.id.startsWith('decor:') && staysDecor(x.id.slice(6))) n.decor[x.id.slice(6)] = (n.decor[x.id.slice(6)] ?? 0) + x.n;
  }
  meta.home = n;
  // the seed of its chances: from what the save was, so two devices make the same farm
  const s = JSON.stringify([old?.xp ?? 0, old?.level ?? 0, meta.playMs ?? 0, meta.caught.length]); let r = 7; for (let i = 0; i < s.length; i++) r = Math.imul(r ^ s.charCodeAt(i), 0x01000193) >>> 0;
  meta.farm = newFarm(now, r); if (old?.shipped) { meta.farm.shipped = { ...old.shipped }; meta.farm.dex = dexCount(meta.farm); }
  const f = meta.works?.forge; if (f) { if (f.pending && (OLD_PIECES.has(f.pending.recipe) || /^t_(hoe|can)_/.test(f.pending.recipe))) delete f.pending; f.home = 0; delete f.fac; if (f.engrave) { delete f.engrave.hoe; delete f.engrave.can; } }
  if (meta.works?.flags) meta.works.flags = meta.works.flags.filter(x => x !== toolFlag('hoe') && x !== toolFlag('can') && x !== toolFlag('sickle'));
  delete (meta.skills as { farmer?: unknown } | undefined)?.farmer;
  if (!had) return [];
  const total = refundTotal(rows);
  addInbox(meta, 'note', `🏡 마이 하우스가 완전히 새로워졌어요! 이제 배치한 포켓몬이 농사를 지어요. 그동안 쓴 비용은 알림함의 선물 ${rows.length}개로 모두 돌려드려요. (모두 ${total.tp.toLocaleString()} TP와 광석)`, undefined, now, 'newfarm');
  rows.forEach((x, i) => addGift(meta, `newfarm:${x.key}`, `마이 하우스 환불 「${x.name}」: ${x.what}`, x.tp, now + 1 + i, x.ore));
  return rows;
}
