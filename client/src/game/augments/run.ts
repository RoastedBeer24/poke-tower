// Augment Climb: what a run remembers about augments, the picks, enemy trainer augments and the
// player-only effects that hook into the run (money, shop, exp, map...).
// Augments belong to a player ("owner"): in solo that is SOLO, in co-op the player's id. Run-wide
// effects (money, shop, map) use the best tier any player has; they do not stack between players.
import type { Mon, Run, RunOptions } from '../types';
import type { Rng } from '../rng';
import { uid } from '../rng';
import { CONCEPTS, CONCEPT, augment, toSet, hasTier, type Tier, type AugSet } from './defs';
import { HELD, TM_POOL, MEGA_STONES, itemDef, itemName } from '../items';
import { maxHp, setLevel, scaledEvs, evTotal, MAX_EV_TOTAL, MAX_EV_STAT, isFainted } from '../mon';
import { Dex, species } from '../dex';
import { MID_ROW, FLOORS } from '../map';
import { eul } from '../battle/josa';

export const SOLO = 'solo';
export const ownerKey = (m?: { owner?: string }) => m?.owner ?? SOLO;

export interface RunAugments {
  owned: Record<string, string[]>; // owner -> augment keys
  offers: Record<string, string[]>; // owner -> the 3 keys on offer right now
  rerolled?: Record<string, boolean[]>; // owner -> free reroll used per option of the current offer
  rerolls: Record<string, number>; // owner -> extra rerolls left (p20)
  tier: Tier; // tier of the latest pick; enemy trainers use the same tier
  shortcuts?: number; // p21 uses left this stage
  leaps?: number; // p29 uses left this stage
  streak?: number; // p43 trainer wins in a row without a Pokemon fainting
  curse?: number; // e30: battles left under a trainer's lingering curse
}

export const augMode = (run: Run | null | undefined): boolean => !!run?.options.augments && !!run.aug;
const all = (run: Run) => Object.values(run.aug?.owned ?? {}).flat();

/** Tier of a concept: for one owner, or the best any player has. */
export function pTier(run: Run, id: string, owner?: string): number {
  if (!run.aug) return 0;
  const keys = owner === undefined ? all(run) : run.aug.owned[owner] ?? [];
  return toSet(keys)[id] ?? 0;
}
export const pVal = (run: Run, id: string, owner?: string) => {
  const t = pTier(run, id, owner);
  return t ? CONCEPT[id].v[t - 1] : 0;
};

// ---------------- picks ----------------
/** Later stages roll higher tiers. Stage 0 is the opening pick. */
export function rollTier(rng: Rng, stage: number): Tier {
  const s = Math.max(1, stage);
  const prism = Math.min(45, 2 + s * 4.5);
  const gold = Math.min(50, 20 + s * 4);
  return rng.weighted<Tier>([[1, Math.max(10, 100 - prism - gold)], [2, gold], [3, prism]]);
}

/** Augments a player may be offered: shared + player-only, gimmick on, not owned yet. Everything is unlocked. */
export function offerPool(opts: RunOptions, tier: Tier, owned: string[]): string[] {
  const have = new Set(owned.map(k => k.split(':')[0]));
  return CONCEPTS.filter(c => (c.scope === 'shared' || c.scope === 'player') && hasTier(c, tier) && !have.has(c.id) && (!c.needs || opts.gimmicks[c.needs])).map(c => `${c.id}:${tier}`);
}

/** Roll a new offer of 3 for an owner. */
export function makeOffer(rng: Rng, run: Run, owner: string): string[] {
  return rng.shuffle(offerPool(run.options, run.aug!.tier, run.aug!.owned[owner] ?? [])).slice(0, 3);
}

export function initAugments(run: Run, owners: string[]) {
  run.aug = { owned: Object.fromEntries(owners.map(o => [o, []])), offers: {}, rerolled: {}, rerolls: Object.fromEntries(owners.map(o => [o, 0])), tier: 1 };
}

/** Start a pick for every owner (run start and every stage up). */
export function startPicks(rng: Rng, run: Run) {
  const aug = run.aug!;
  aug.tier = rollTier(rng, run.stage);
  for (const o of Object.keys(aug.owned)) {
    aug.offers[o] = makeOffer(rng, run, o);
    (aug.rerolled ??= {})[o] = aug.offers[o].map(() => false);
  }
}

export const pendingPick = (run: Run, owner: string) => (run.aug?.offers[owner]?.length ? run.aug.offers[owner] : null);

/** Can option `slot` be rerolled? Each option has one free reroll; p20 adds extra ones for the run. */
export function canReroll(run: Run, owner: string, slot: number): boolean {
  const aug = run.aug;
  if (!aug?.offers[owner]?.[slot]) return false;
  return !aug.rerolled?.[owner]?.[slot] || (aug.rerolls[owner] ?? 0) > 0;
}
export function rerollSlot(rng: Rng, run: Run, owner: string, slot: number): boolean {
  const aug = run.aug!;
  if (!canReroll(run, owner, slot)) return false;
  const shown = new Set(aug.offers[owner]);
  const pool = offerPool(run.options, aug.tier, aug.owned[owner] ?? []).filter(k => !shown.has(k));
  if (!pool.length) return false;
  const used = (aug.rerolled ??= {})[owner] ??= aug.offers[owner].map(() => false);
  if (used[slot]) aug.rerolls[owner]--;
  else used[slot] = true;
  aug.offers[owner] = aug.offers[owner].map((k, i) => (i === slot ? rng.pick(pool) : k));
  return true;
}

/** Take one of the offered augments. Some take effect right away. */
export function chooseAugment(rng: Rng, run: Run, owner: string, key: string): boolean {
  const aug = run.aug!;
  if (!aug.offers[owner]?.includes(key)) return false;
  aug.owned[owner] = [...(aug.owned[owner] ?? []), key];
  aug.offers[owner] = [];
  const a = augment(key)!;
  if (a.concept.id === 'p20') aug.rerolls[owner] = (aug.rerolls[owner] ?? 0) + a.value;
  if (a.concept.id === 'p21') aug.shortcuts = Math.max(aug.shortcuts ?? 0, a.value);
  if (a.concept.id === 'p29') aug.leaps = Math.max(aug.leaps ?? 0, a.value);
  // p28 마스터의 손길 / p46 악마의 계약: something right away.
  if (a.concept.id === 'p28') add(run, 'masterball', 1);
  if (a.concept.id === 'p46') {
    add(run, 'masterball', 1);
    add(run, 'abilitypatch', 1);
    add(run, 'rarecandy', 5);
    run.money += 10000;
  }
  stageGifts(rng, run, [key]);
  return true;
}
export function skipPick(run: Run, owner: string) {
  if (run.aug) run.aug.offers[owner] = [];
}

// ---------------- stage effects ----------------
const add = (run: Run, k: string, n: number) => void (run.bag[k] = (run.bag[k] ?? 0) + n);

/** Gifts at the start of each stage (p12, p13, p22). */
export function stageGifts(rng: Rng, run: Run, keys = all(run)): string[] {
  const got: string[] = [];
  for (const k of keys) {
    const a = augment(k);
    if (!a) continue;
    if (a.concept.id === 'p12') { const ball = ['', 'pokeball', 'greatball', 'ultraball'][a.tier]; add(run, ball, a.value); got.push(ball); }
    if (a.concept.id === 'p13') { add(run, 'rarecandy', a.value); got.push('rarecandy'); }
    if (a.concept.id === 'p22') for (let i = 0; i < a.value; i++) { const tm = 'tm:' + rng.pick(TM_POOL); add(run, tm, 1); got.push(tm); }
  }
  return got;
}

/** Called by nextStage: interest, gifts, shortcut uses, the lottery, mutations. */
export function onStageUp(rng: Rng, run: Run) {
  if (!augMode(run)) return;
  const v = pVal(run, 'p25');
  if (v) run.money += Math.min(Math.floor(run.money * v), Math.round(v * 100000));
  stageGifts(rng, run);
  // p28 마스터의 손길: Gold on even stages, Prism on every stage.
  const t28 = pTier(run, 'p28');
  if (t28 === 3 || (t28 === 2 && run.stage % 2 === 0)) add(run, 'masterball', 1);
  run.aug!.shortcuts = pVal(run, 'p21') || undefined;
  run.aug!.leaps = pVal(run, 'p29') || undefined;
  lottery(rng, run);
  mutate(rng, run);
}

/** p44 복권: a ticket each stage (Prism pays for it). */
const JACKPOTS: string[][] = [['masterball'], ['abilitypatch'], ['rarecandy', 'rarecandy', 'rarecandy'], ['maxrevive', 'maxrevive'], ['abilitycapsule'], ['mint', 'mint'], ['fullrestore', 'fullrestore', 'fullrestore']];
export function lottery(rng: Rng, run: Run): string[] {
  const t = pTier(run, 'p44');
  if (!t) return [];
  if (t === 3) run.money = Math.max(0, run.money - 2000);
  if (!rng.chance(CONCEPT.p44.v[t - 1])) return [];
  const prize = rng.pick(JACKPOTS);
  for (const k of prize) add(run, k, 1);
  return prize;
}
/** p45 변이 증강 (Silver only): it turns into a random Gold or Prism augment the owner does not have. */
export function mutate(rng: Rng, run: Run) {
  const aug = run.aug!;
  for (const [owner, keys] of Object.entries(aug.owned)) {
    const i = keys.findIndex(k => k.startsWith('p45:'));
    if (i < 0) continue;
    const tier: Tier = rng.chance(CONCEPT.p45.v[0]) ? 3 : 2;
    const pool = offerPool(run.options, tier, keys).filter(k => !k.startsWith('p45:'));
    const next = pool.length ? rng.pick(pool) : null;
    aug.owned[owner] = next ? keys.map((k, j) => (j === i ? next : k)) : keys.filter((_, j) => j !== i);
    if (next) {
      const id = next.split(':')[0];
      if (id === 'p20') aug.rerolls[owner] = (aug.rerolls[owner] ?? 0) + augment(next)!.value;
      if (id === 'p21') aug.shortcuts = Math.max(aug.shortcuts ?? 0, augment(next)!.value);
      if (id === 'p29') aug.leaps = Math.max(aug.leaps ?? 0, augment(next)!.value);
      if (id === 'p28') add(run, 'masterball', 1);
      if (id === 'p46') { add(run, 'masterball', 1); add(run, 'abilitypatch', 1); add(run, 'rarecandy', 5); run.money += 10000; }
      stageGifts(rng, run, [next]);
    }
  }
}

// ---------------- economy and growth ----------------
export function moneyMult(run: Run, elite: boolean): number {
  if (!augMode(run)) return 1;
  let m = 1 + pVal(run, 'p01');
  if (pTier(run, 'p05') === 3) m *= 0.7;
  if (pTier(run, 'p07') === 3) m *= 0.75;
  const t16 = pTier(run, 'p16');
  if (elite && (t16 === 1 || t16 === 3)) m *= 1.5;
  const t30 = pTier(run, 'p30');
  if (elite && t30) m *= 1 + [0, 0.25, 0.5, 1][t30]!;
  if (pTier(run, 'p50') === 3) m *= 0.8;
  return m;
}
/** After a won trainer battle: the prize twists that depend on how it went (p26, p41, p42, p43). */
export function prizeTwists(run: Run, rng: Rng, o: { solo: boolean; fainted: boolean }): { mult: number; notes: string[] } {
  const notes: string[] = [];
  if (!augMode(run)) return { mult: 1, notes };
  let m = 1;
  const t26 = pTier(run, 'p26');
  if (t26) {
    const heads = rng.chance(0.5);
    const x = heads ? CONCEPT.p26.v[t26 - 1] : [0, 0.7, 0.7, 0.3][t26]!;
    m *= x;
    notes.push(`[증강: 도박사] ${heads ? '앞면' : '뒷면'}! 상금 ×${x}`);
  }
  const t41 = pTier(run, 'p41');
  if (t41 && o.solo) { m *= 1 + CONCEPT.p41.v[t41 - 1]; notes.push('[증강: 홀로서기] 한 마리로 이겨 상금이 늘었다!'); }
  const t42 = pTier(run, 'p42');
  if (t42 && !o.fainted) m *= 1 + CONCEPT.p42.v[t42 - 1];
  else if (t42 === 3) m *= 0.7;
  const aug = run.aug!;
  if (o.fainted) aug.streak = 0;
  else aug.streak = Math.min(10, (aug.streak ?? 0) + 1);
  const t43 = pTier(run, 'p43');
  if (t43 && aug.streak) { m *= 1 + CONCEPT.p43.v[t43 - 1] * aug.streak; notes.push(`[증강: 연승 행진] ${aug.streak}연승!`); }
  return { mult: m, notes };
}
export function shopMult(run: Run): number {
  if (!augMode(run)) return 1;
  return (1 - pVal(run, 'p02')) * (pTier(run, 'p01') === 3 ? 1.2 : 1) * (pTier(run, 'p32') === 3 ? 1.15 : 1);
}
/** Reroll price for the n-th reroll in one shop. */
export function shopRerollPrice(run: Run, n: number, base: (n: number) => number): number {
  const t = augMode(run) ? pTier(run, 'p03') : 0;
  const x = augMode(run) && pTier(run, 'p31') === 3 ? 3 : 1;
  if (t === 1) return Math.round((base(n) / 2) * x);
  if (t >= 2) return n < CONCEPT.p03.v[t - 1] ? 0 : base(n - CONCEPT.p03.v[t - 1]) * x;
  return base(n) * x;
}
/** Shop stock twists: p28 Prism (no balls), p32 암시장 (rare goods), p31 떨이 시장 (more on sale). */
const BLACK_MARKET = ['rarecandy', 'abilitycapsule', 'abilitypatch', 'mint', 'maxrevive', 'linkingcord'];
export function shopTwist(rng: Rng, run: Run, shop: { stock: string[]; sale?: string[] }) {
  if (!augMode(run)) return;
  if (pTier(run, 'p28') === 3) shop.stock = shop.stock.filter(k => itemDef(k).kind !== 'ball');
  const n32 = pVal(run, 'p32');
  if (n32) {
    const pool = [...BLACK_MARKET, ...(run.options.gimmicks.tera ? ['terashard'] : []), ...(run.options.gimmicks.mega ? rng.shuffle([...MEGA_STONES]).slice(0, 3) : [])].filter(k => !shop.stock.includes(k));
    shop.stock = [...shop.stock, ...rng.shuffle(pool).slice(0, n32)];
  }
  const t31 = pTier(run, 'p31');
  if (t31 === 3) shop.sale = [...shop.stock];
  else if (t31) {
    const on = new Set(shop.sale ?? []);
    const more = rng.shuffle(shop.stock.filter(k => !on.has(k))).slice(0, CONCEPT.p31.v[t31 - 1]);
    shop.sale = [...on, ...more];
  }
}
export function rewardBonus(run: Run, rng: Rng, elite: boolean): number {
  if (!augMode(run)) return 0;
  const t7 = pTier(run, 'p07');
  let n = t7 === 1 ? (rng.chance(0.3) ? 1 : 0) : t7 ? CONCEPT.p07.v[t7 - 1] : 0;
  const t16 = pTier(run, 'p16');
  if (elite && t16 >= 2) n += CONCEPT.p16.v[t16 - 1];
  return n;
}
/** p50 보물 사냥꾼: the chance of a reward pick after a wild win, and how many options it has. */
export function wildReward(run: Run): { chance: number; count: number } {
  const t = augMode(run) ? pTier(run, 'p50') : 0;
  return { chance: t ? CONCEPT.p50.v[t - 1] : 0.5, count: 2 + Math.max(0, t - 1) };
}
/** Exp multiplier for one Pokemon (p05, p06, p34, p41). `solo`: the only Pokemon that fought. */
export function expMult(run: Run, m: Mon, party: Mon[], solo = false): number {
  if (!augMode(run)) return 1;
  const o = ownerKey(m);
  let x = 1 + pVal(run, 'p05', o);
  const v6 = pVal(run, 'p06', o);
  if (v6) x *= party.find(p => ownerKey(p) === o && p.hp > 0) === m ? 1 + v6 : 0.75;
  // p34 약자 우대: the lowest level(s) of the owner's party.
  const t34 = pTier(run, 'p34', o);
  if (t34) {
    const low = party.filter(p => ownerKey(p) === o).sort((a, b) => a.level - b.level).slice(0, t34 === 3 ? 2 : 1);
    if (low.includes(m)) x *= CONCEPT.p34.v[t34 - 1];
  }
  const v41 = pVal(run, 'p41', o);
  if (v41 && solo) x *= 1 + v41 / 2;
  return x;
}
/** p35 포획 경험치: share of a defeated Pokemon's exp for a catch. */
export const catchExp = (run: Run) => (augMode(run) ? pVal(run, 'p35') : 0);

/** p27 즉전력: a caught Pokemon joins near the party's level. */
export function recruitLevel(run: Run, mon: Mon) {
  const t = augMode(run) ? pTier(run, 'p27', ownerKey(mon)) : 0;
  const party = run.party.filter(p => p !== mon);
  if (!t || !party.length) return;
  const avg = Math.round(party.reduce((a, p) => a + p.level, 0) / party.length);
  const to = Math.min(100, t === 1 ? avg - 5 : t === 2 ? avg : Math.max(...party.map(p => p.level)));
  if (to > mon.level) { setLevel(mon, to); mon.hp = maxHp(mon); }
  if (t === 3 && evTotal(mon.evs) < MAX_EV_TOTAL) { mon.evs = scaledEvs(mon.species, MAX_EV_TOTAL); mon.hp = maxHp(mon); }
}

/** p33 노력의 결실: effort values for those who fought, into their best base stats first. */
export function trainEvs(run: Run, mons: Mon[]) {
  for (const m of mons) {
    const v = augMode(run) ? pVal(run, 'p33', ownerKey(m)) : 0;
    if (!v || evTotal(m.evs) >= MAX_EV_TOTAL) continue;
    const full = maxHp(m) === m.hp;
    const base = species(m.species).baseStats as Record<string, number>;
    let left = Math.min(v, MAX_EV_TOTAL - evTotal(m.evs));
    for (const st of Object.keys(base).sort((a, b) => base[b]! - base[a]!)) {
      const k = st as keyof Mon['evs'];
      const add = Math.min(left, MAX_EV_STAT - m.evs[k]);
      if (add <= 0) continue;
      m.evs[k] += add;
      left -= add;
      if (!left) break;
    }
    if (full) m.hp = maxHp(m);
  }
}

/** p47 스카우트: one of the beaten trainer's Pokemon may join (null when it did not, or there is no room). */
export function scout(run: Run, rng: Rng, team: Mon[], room: boolean): Mon | null {
  if (!augMode(run) || !room || !team.length) return null;
  const owner = Object.keys(run.aug!.owned).find(o => pTier(run, 'p47', o));
  if (!owner) return null;
  if (!rng.chance(pVal(run, 'p47', owner))) return null;
  const m: Mon = { ...structuredClone(rng.pick(team)), uid: uid(), item: undefined, owner: owner === SOLO ? undefined : owner };
  m.hp = maxHp(m);
  m.status = undefined;
  for (const mv of m.moves) mv.pp = Dex.moves.get(mv.id).pp;
  return m;
}

/** p52 야전 의무병: fainted Pokemon get back up after a win. Returns how many. */
export function fieldMedic(run: Run, party: Mon[]): number {
  const t = augMode(run) ? pTier(run, 'p52') : 0;
  if (!t || run.options.faint === 'permadeath') return 0;
  const down = party.filter(isFainted);
  const pick = t === 3 ? down : down.slice(0, 1);
  for (const m of pick) m.hp = Math.max(1, Math.floor(maxHp(m) * CONCEPT.p52.v[t - 1]));
  return pick.length;
}

/** p51 모험담: money (and on Prism a held item) on entering an event node. */
export function eventFind(run: Run, rng: Rng): string | undefined {
  const t = augMode(run) ? pTier(run, 'p51') : 0;
  if (!t) return undefined;
  const won = run.stage * CONCEPT.p51.v[t - 1];
  run.money += won;
  let text = `[증강: 모험담] 길에서 ${won.toLocaleString()}원을 주웠다.`;
  if (t === 3) {
    const k = rng.pick(HELD);
    add(run, k, 1);
    text = `[증강: 모험담] 길에서 ${won.toLocaleString()}원과 ${eul(itemName(k))} 주웠다.`;
  }
  return text;
}

/** e30 원한의 저주: count down the curse a beaten trainer left, and take a new one. Returns a note. */
export function curseAfterBattle(run: Run, trainerAugs: string[] | undefined, won: boolean): string | undefined {
  if (!augMode(run)) return undefined;
  const aug = run.aug!;
  if (aug.curse) aug.curse = aug.curse - 1 || undefined;
  const k = trainerAugs?.find(x => x.startsWith('e30:'));
  if (!k || !won) return undefined;
  aug.curse = Math.max(aug.curse ?? 0, Number(k.split(':')[1]) === 3 ? 2 : 1);
  return `[증강: 원한의 저주] 트레이너의 원한이 남았다... 다음 ${aug.curse === 2 ? '두' : '한'} 번의 전투 동안 포켓몬이 처음 나올 때 저주를 받는다.`;
}
export const evoBonus = (run: Run, m: Mon) => (augMode(run) ? pVal(run, 'p14', ownerKey(m)) : 0);
export const healBonus = (run: Run) => (augMode(run) ? pVal(run, 'p10') : 0);
export const boxBonus = (run: Run) => (augMode(run) ? pVal(run, 'p15') : 0);
export const catchMult = (run: Run, owner?: string) => (augMode(run) ? 1 + pVal(run, 'p04', owner) : 1);
export const rareMult = (run: Run) => (augMode(run) ? pVal(run, 'p08') || 1 : 1);
export const shinyMult = (run: Run) => (augMode(run) ? pVal(run, 'p09') || 1 : 1);
export const eventLuck = (run: Run) => (augMode(run) ? pVal(run, 'p17') : 0);
export const tradeBonus = (run: Run) => (augMode(run) ? pVal(run, 'p18') : 0);
export const bossLevelCut = (run: Run) => (augMode(run) ? pVal(run, 'p23') : 0);
export const mapWeights = (run: Run) => {
  const v = augMode(run) ? pVal(run, 'p24') : 0;
  const t30 = augMode(run) ? pTier(run, 'p30') : 0;
  if (!v && !t30) return undefined;
  return { event: v || 1, shop: v || 1, elite: t30 ? CONCEPT.p30.v[t30 - 1] : 1, center: t30 === 3 ? 0.5 : 1 };
};

/** p19: a bonus held item after beating a trainer. */
export function bonusItem(run: Run, rng: Rng): string | null {
  const v = augMode(run) ? pVal(run, 'p19') : 0;
  if (!v || !rng.chance(v)) return null;
  const k = rng.pick(HELD);
  add(run, k, 1);
  return k;
}
/** p11: gifts when healing at a Pokemon Center. */
export function centerGifts(run: Run): string[] {
  const t = augMode(run) ? pTier(run, 'p11') : 0;
  if (!t) return [];
  const list = [[], ['potion', 'potion'], ['superpotion', 'superpotion', 'revive'], ['hyperpotion', 'hyperpotion', 'maxrevive']][t];
  for (const k of list) add(run, k, 1);
  return list;
}

// ---------------- enemy trainers ----------------
/** Shared augments that would only heal or are pointless for the AI are never given to enemies. */
const ENEMY_SKIP = new Set(['s33', 's39', 's40', 's45']);
export type EnemyKind = 'trainer' | 'elite' | 'npc' | 'gym' | 'e4' | 'champion' | 'final';

export function enemyAugCount(rng: Rng, kind: EnemyKind, stage: number): number {
  switch (kind) {
    case 'trainer': return rng.chance(Math.min(0.8, stage * 0.08)) ? 1 : 0;
    case 'elite': case 'npc': return 1;
    case 'gym': return 1 + Math.floor((stage - 1) / 3);
    case 'e4': return 3;
    case 'champion': return 4;
    case 'final': return 5;
  }
}
export function rollEnemyAugments(rng: Rng, opts: RunOptions, tier: Tier, count: number): string[] {
  const pool = CONCEPTS.filter(c => (c.scope === 'enemy' || c.scope === 'shared') && hasTier(c, tier) && !ENEMY_SKIP.has(c.id) && (!c.needs || opts.gimmicks[c.needs]));
  return rng.shuffle([...pool]).slice(0, count).map(c => `${c.id}:${tier}`);
}

/** Lower a trainer Pokemon's level (p23), keeping it at full health. */
export function lowerLevel(m: Mon, by: number) {
  if (!by) return;
  m.level = Math.max(2, m.level - by);
  m.hp = maxHp(m);
}

/** Battle config: one augment set per team member (a lingering e30 curse rides along as `e30c`). */
export function partySets(run: Run, party: Mon[]): (AugSet | undefined)[] | undefined {
  if (!augMode(run)) return undefined;
  const cursed = (run.aug!.curse ?? 0) > 0;
  return party.map(m => {
    const s = toSet(run.aug!.owned[ownerKey(m)] ?? []);
    if (cursed) s.e30c = 1;
    return s;
  });
}
export const enemySets = (keys: string[] | undefined, team: Mon[]) => (keys?.length ? team.map(() => toSet(keys)) : undefined);

/** p21: nodes on the next floor that are not connected but can be reached with a shortcut;
 * p29: nodes two floors up (not over or onto the mid-stage boss floor, not the boss). */
export function shortcutTargets(run: Run): string[] {
  if (!augMode(run) || run.pos === null) return [];
  const cur = run.map.nodes[run.pos];
  const out: string[] = [];
  if (run.aug!.shortcuts! > 0) out.push(...(run.map.rows[cur.row + 1] ?? []).filter(id => !cur.next.includes(id)));
  if (run.aug!.leaps! > 0 && cur.row + 1 !== MID_ROW && cur.row + 2 !== MID_ROW && cur.row + 2 < FLOORS - 1) out.push(...(run.map.rows[cur.row + 2] ?? []));
  return out;
}
/** Moving to a node: spend a shortcut or a leap when it was not a normal step. */
export function useShortcut(run: Run, nodeId: string) {
  if (!augMode(run) || run.pos === null || !shortcutTargets(run).includes(nodeId)) return;
  const row = run.map.nodes[nodeId]!.row - run.map.nodes[run.pos]!.row;
  if (row === 2) run.aug!.leaps!--;
  else run.aug!.shortcuts!--;
}
