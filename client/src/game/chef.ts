// 요리사 (owner's pick 16, 2026-12): the sixth profession. Cooking of every kind gives its experience: café shifts
// (games/cafe.ts), sandwiches / curries / picnic dishes (sandwich.ts) and poffins (poffin.ts). `meta.chef` = the experience and
// 요리 도감 (each dish, café menu and poffin ever made, by id, with how many). The tree is skills.ts TREES.chef; what it changes
// is read here (chefTune). The 가공기 stays with farming.
import type { Meta } from './types';
import { MENU } from './games/cafe';
import { gainXp, rankIn } from './skills';
import { statOf } from './stats';
import { addGift } from './inbox';

export interface ChefSave { xp: number; /** 요리 도감: made so far, by id ('cook:<dish>', 'cafe:<menu>', 'poffin:<name>') */ dex?: Record<string, number> }
export const CHEF_XP = { dish: 6, perNeed: 2, poffin: 4, first: 10 } as const;

/** What the 요리사 tree changes. */
export function chefTune(meta: Meta) {
  const r = (id: string) => rankIn(meta, 'chef', id);
  return {
    /** poffins: the speed band's width, how long before a spill / burn, level, chance of a second one */
    band: 1 + 0.12 * r('stirhand'), hold: 1 + 0.25 * r('cleanpot'), poffinLv: 1 + 0.06 * r('richbatter'), twin: 0.15 * r('bigbatch'),
    /** meals: minutes more, a stronger effect, the same power added up, two powers at once */
    minutes: 5 * r('hearty'), strong: 1 + 0.1 * r('deeptaste'), stack: r('secondhelping') > 0, two: r('gourmet') > 0,
    /** ingredients kept, 새 요리법 */
    save: 0.1 * r('thrift'), recipes: r('newdish'),
    /** the café */
    cafe: { patience: 1 + 0.08 * r('welcome'), forgive: r('forgive'), tip: 1 + 0.15 * r('goodtip'), combo: 10 + 3 * r('teamwork'), premium: 1 + 0.1 * r('special'), bins: r('pantry'), income: (1 + 0.06 * r('regulars')) * (r('famous') ? 1.2 : 1) },
  };
}
export type CafeTune = ReturnType<typeof chefTune>['cafe'];

/** 요리 도감's poffins: every name a pot can give but 맛없는포핀 (tests/chef.test.ts cooks them all). */
export const POFFIN_NAMES = ['매운포핀', '떫은포핀', '단포핀', '쓴포핀', '신포핀', '매운떫은포핀', '매운단포핀', '매운쓴포핀', '매운신포핀', '떫은단포핀', '떫은쓴포핀', '떫은신포핀', '단쓴포핀', '단신포핀', '쓴신포핀', '리치포핀', '오버리치포핀', '마일드포핀'];
export const CHEF_STEPS: [number, number][] = [[0.25, 2000], [0.5, 5000], [0.75, 10000], [1, 25000]];
/** Every page of 요리 도감 (`cooks` = SANDWICHES' ids: sandwich.ts imports this file, so it hands them in). */
export const chefDexIds = (cooks: readonly string[]) => [...cooks.map(i => `cook:${i}`), ...MENU.map(d => `cafe:${d.id}`), ...POFFIN_NAMES.map(n => `poffin:${n}`)];
let allCooks: readonly string[] = [];
export const setCooks = (ids: readonly string[]) => { allCooks = ids; };
export function chefProgress(meta: Meta): { made: number; total: number } {
  const ids = chefDexIds(allCooks), d = meta.chef?.dex ?? {};
  return { made: ids.filter(i => d[i]).length, total: ids.length };
}
/** Notes a cooked thing (n of them) and gives its experience, more the first time. Returns the new level if it went up. */
export function noteCooked(meta: Meta, id: string, xp: number, n = 1): { lv: number; first: boolean } {
  const c = (meta.chef ??= { xp: 0 }), dex = (c.dex ??= {});
  const first = !dex[id];
  dex[id] = (dex[id] ?? 0) + n;
  const lv = gainXp(meta, 'chef', xp + (first ? CHEF_XP.first : 0));
  if (first) {
    const p = chefProgress(meta);
    for (const [k, tp] of CHEF_STEPS) if (p.made >= Math.ceil(p.total * k)) addGift(meta, `chefdex:${k * 100}`, `요리 도감 ${k * 100}% 달성 보상`, tp);
  }
  return { lv, first };
}
/** A café shift is over: every menu served goes in the dex, experience by customers served, tastes met and the longest run. */
export function noteShift(meta: Meta, s: { served: number; liked: number; bestCombo: number; dishes?: Record<string, number> }): { lv: number; xp: number; fresh: number } {
  let lv = 0, fresh = 0;
  for (const [d, n] of Object.entries(s.dishes ?? {})) { const r = noteCooked(meta, `cafe:${d}`, 0, n); if (r.first) fresh++; if (r.lv) lv = r.lv; }
  const xp = Math.round(s.served * 0.6 + s.liked * 0.4 + Math.floor(s.bestCombo / 5));
  const up = gainXp(meta, 'chef', xp);
  return { lv: up || lv, xp: xp + fresh * CHEF_XP.first, fresh };
}
/** Everything cooked before there was a profession counts (once; ui/save.ts migrate, the same on every copy of a save). */
export function migrateChef(meta: Meta) {
  if (meta.chef) return;
  meta.chef = { xp: 12 * statOf(meta, 'sandwich') + 14 * statOf(meta, 'cook') + 8 * statOf(meta, 'poffin') + 20 * statOf(meta, 'play:cafe') };
}
