// 노점 거리 (타워 광장 동쪽, owner's call 2026-12): a market of stalls, each a vendor under one of Slateport's tents
// (drawn with PixelLab, owner's call: tools/stalls_pl.py -> tools/stalls/<id>.png -> tools/town/stalls.py -> chars/stall_<id>.png). Everything here is data: a stall is where it stands, who sells and a
// list of wares made from the save, so a new stall or a new kind of goods is one more entry in STALLS (the town reads
// STALLS for the tents, vendors and blockers; ui/components/Bazaar.tsx draws any stall's wares).
// Rods and fishing gear stay at 낚시의 집 (owner's call).
import type { Meta } from './types';
import { addTp, today } from './tp';
import { CROPS, CROP_IDS, FERTS, DECOR, DECOR_IDS, buyDecor, buyFert, buySeeds, farmLevel, goodIcon, seedPrice, type CropId, type FertId } from './home';
import { ORES, buyOre, oreCost, smithSkills, type Ore } from './forge';

/** A picture: an image (`src`), the first frame of a sheet (`frames`), or one of the ore pictures (`ore`). */
export interface WareIcon { src?: string; w?: number; h?: number; frames?: number; ore?: Ore }
export interface Ware {
  id: string;
  name: string;
  /** one short line: what it does */
  note?: string;
  /** price of one */
  price: number;
  icon?: WareIcon;
  /** how many you have now (shown beside the name) */
  have?: number;
  /** a one-off thing already owned: no buy button */
  owned?: boolean;
  /** why it can't be bought now ('' / undefined = it can) */
  block?: string;
  /** the amounts offered (default [1]) */
  lots?: number[];
  /** buy n: '' on success, else why not (nothing paid) */
  buy(meta: Meta, n: number): string;
}
export interface Stall {
  id: string;
  name: string;
  /** the vendor: field gfx and name */
  vendor: { gfx: string; name: string };
  /** the stall picture (chars/stall_<id>: the awning, the open inside, the counter on the bottom row; chars/stall_<id>_top =
   *  the awning alone, drawn over the vendor) and its footprint in tiles;
   *  `at` = top-left tile on the plaza (unpadded) */
  tent: string; w: number; h: number; at: [number, number];
  /** the vendor stands behind the counter (the row above it) at this column; customers talk across the counter */
  stand: number;
  greet: string;
  wares(meta: Meta): Ware[];
}

// --- tools: bought once, then upgraded at the private smithy (forge.ts TOOLS) ---
export type ToolFlag = 'pickaxe' | 'hoe' | 'can';
export const TOOL_PRICE: Record<ToolFlag, { name: string; price: number; icon: string; note: string }> = {
  pickaxe: { name: '낡은 곡괭이', price: 2000, icon: 't_pickaxe', note: '지하 발굴장의 광맥을 캘 수 있다.' },
  hoe: { name: '낡은 괭이', price: 1500, icon: 't_hoe', note: '마이 하우스의 풀밭을 갈아 밭으로 만든다.' },
  can: { name: '물뿌리개', price: 1500, icon: 't_can', note: '마이 하우스의 밭에 물을 준다.' },
};
export const hasTool = (meta: Meta, t: ToolFlag) => (meta.works?.flags ?? []).includes(t);
export function giveTool(meta: Meta, t: ToolFlag) {
  const w = (meta.works ??= {});
  w.flags = [...new Set([...(w.flags ?? []), t])];
}
export function buyTool(meta: Meta, t: ToolFlag): string {
  if (hasTool(meta, t)) return '이미 가지고 있어요.';
  const p = TOOL_PRICE[t].price;
  if ((meta.tp ?? 0) < p) return 'TP가 모자라요.';
  addTp(meta, -p, 'bazaar');
  giveTool(meta, t);
  return '';
}
/** Tools became paid (2026-12): saves that already farmed keep their hoe and can (the pickaxe was always a flag).
 *  Runs before the defaults fill the save (ui/save.ts migrate); new saves start with the marker (emptyMeta). */
export const TOOLS_MARK = 'tools2';
export function migrateTools(meta: Meta | undefined) {
  if (!meta || (meta.works?.flags ?? []).includes(TOOLS_MARK)) return;
  if (meta.home) { giveTool(meta, 'hoe'); giveTool(meta, 'can'); }
  if ((meta.works?.flags ?? []).includes('pickaxe')) giveTool(meta, 'smithhi' as ToolFlag); // 투발 장인's welcome ore was paid with the old free pickaxe
  giveTool(meta, TOOLS_MARK as ToolFlag);
}

const forgeIcon = (k: string): WareIcon => ({ src: `${import.meta.env.BASE_URL}forge/goods/${k}.png` });
const homeIcon = (k: string): WareIcon => ({ src: goodIcon(k as CropId) });

/** 오늘의 가구: a few pieces of furniture a day, the same on every device (day number seeded). */
export function decorOfDay(day = today(), n = 8): string[] {
  const ids = [...DECOR_IDS];
  let s = (day * 2654435761) >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j]!, ids[i]!]; }
  return ids.slice(0, n);
}

export const STALLS: Stall[] = [
  {
    id: 'tools', name: '도구 노점', vendor: { gfx: 'man_3', name: '도구 상인' }, tent: 'stall_tools', w: 4, h: 4, at: [32, 4], stand: 2,
    greet: '어서 오게! 일하는 데 쓰는 도구는 여기서 다 판다네. 산 도구는 사설 대장간에서 더 좋게 고쳐 쓸 수 있지.',
    wares: meta => (Object.keys(TOOL_PRICE) as ToolFlag[]).map(t => ({
      id: t, name: TOOL_PRICE[t].name, note: TOOL_PRICE[t].note, price: TOOL_PRICE[t].price, icon: forgeIcon(TOOL_PRICE[t].icon),
      owned: hasTool(meta, t), buy: m => buyTool(m, t),
    })),
  },
  {
    id: 'garden', name: '원예 노점', vendor: { gfx: 'woman_2', name: '원예 상인' }, tent: 'stall_garden', w: 4, h: 4, at: [37, 4], stand: 1,
    greet: '씨앗이랑 비료 있어요! 농장 할머니 가게와 같은 값이니 오가는 길에 사 가세요.',
    wares: meta => {
      const h = meta.home, lv = h ? farmLevel(h.xp) : 1;
      const seeds: Ware[] = CROP_IDS.filter(c => CROPS[c].seed && !CROPS[c].mutant).map(c => ({
        id: `seed:${c}`, name: `${CROPS[c].name} 씨앗`, price: seedPrice(meta, c), icon: homeIcon(c), have: h?.seeds[c] ?? 0, lots: [1, 5, 10],
        note: `농사 Lv.${CROPS[c].level}`, block: lv < CROPS[c].level ? `농사 레벨 ${CROPS[c].level}부터` : '', buy: (m, n) => buySeeds(m, c, n),
      }));
      const ferts: Ware[] = (Object.keys(FERTS) as FertId[]).map(f => ({
        id: `fert:${f}`, name: FERTS[f].name, price: FERTS[f].price, icon: homeIcon(`fert_${f}`), have: h?.fert?.[f] ?? 0, lots: [1, 5],
        note: '심을 때 넣으면 별이 붙을 확률이 오른다.', buy: (m, n) => buyFert(m, f, n),
      }));
      return [...ferts, ...seeds];
    },
  },
  {
    id: 'ore', name: '광석 노점', vendor: { gfx: 'hiker', name: '광석 상인' }, tent: 'stall_ore', w: 4, h: 4, at: [32, 10], stand: 2,
    greet: '대장일에 쓸 광석이오. 금이나 은, 보석은 직접 캐야 하오. 광산은 대장간 앞 남쪽 길 끝이오.',
    wares: meta => (Object.keys(ORES) as Ore[]).filter(o => ORES[o].price).map(o => ({
      id: `ore:${o}`, name: ORES[o].name, price: oreCost(smithSkills(meta), o), icon: { ore: o }, have: meta.works?.forge?.ore[o] ?? 0, lots: [1, 5, 10],
      buy: (m, n) => (buyOre(m, o, n) ? '' : 'TP가 모자라요.'),
    })),
  },
  {
    id: 'decor', name: '가구 노점', vendor: { gfx: 'beauty', name: '가구 상인' }, tent: 'stall_decor', w: 4, h: 4, at: [37, 10], stand: 1,
    greet: '오늘 들어온 가구예요! 물건은 날마다 바뀌어요. 산 가구는 마이 하우스의 「꾸미기」에서 놓을 수 있어요.',
    wares: meta => decorOfDay().map(id => {
      const d = DECOR[id]!;
      return {
        id: `decor:${id}`, name: d.name, price: d.price, icon: { src: `${import.meta.env.BASE_URL}town/chars/${id}.png`, w: d.w, h: d.h, frames: d.frames },
        have: meta.home?.decor[id] ?? 0, buy: (m, n) => { const r = buyDecor(m, id, n); return r.ok ? '' : r.why ?? 'TP가 모자라요.'; },
      };
    }),
  },
];
export const stallById = (id: string) => STALLS.find(s => s.id === id);
/** Where a stall's vendor stands (plaza, unpadded). */
export const vendorAt = (s: Stall): [number, number] => [s.at[0] + s.stand, s.at[1] + s.h - 2];
/** The tent's picture spot: centred on the footprint (even widths are padded a tile on the right). */
export const tentSpot = (s: Stall): [number, number] => [s.at[0] + Math.floor(s.w / 2), s.at[1] + s.h - 1];
/** Every tile of a tent. */
export const tentCells = (s: Stall): [number, number][] => Array.from({ length: s.w * s.h }, (_, i) => [s.at[0] + (i % s.w), s.at[1] + Math.floor(i / s.w)]);
/** Buy n of a ware (re-reads the ware from the save so a stale list can't sell twice). */
export function buyWare(meta: Meta, stall: string, ware: string, n: number): string {
  const w = stallById(stall)?.wares(meta).find(x => x.id === ware);
  if (!w) return '지금은 팔지 않아요.';
  if (w.owned) return '이미 가지고 있어요.';
  if (w.block) return w.block;
  return w.buy(meta, n);
}
