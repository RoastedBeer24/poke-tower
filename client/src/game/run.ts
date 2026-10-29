import type { Mon, NodeType, RegionId, Run, RunOptions, Meta, RunRecord } from './types';
import { Rng, uid } from './rng';
import { generateMap } from './map';
import { REGION_IDS, REGIONS } from './regions';
import { ANCIENT_FLOORS, ancientBosses, isAncient, lastStage } from './ancient';
import { makeWild, makeTrainer, makeGymLeader, makeEliteFour, makeChampion, makeRegionNpc, makeFinalBoss, makeMidBoss, type TrainerData } from './trainers';
import { rollRewards, shopStock } from './items';
import { gainExp, healMon, expYield, isFainted, maxHp, type GrowthEvent } from './mon';
import { specMeta, baseForm, ALL_SPECIES, koSpecies } from './dex';
import { createMon, setShinyBase, addRibbon } from './mon';
import { pickEvent } from './events';
import { ascensionDef, ascensionBp, MAX_ASCENSION } from './meta';
import * as A from './augments/run';
import { markOrigin, runPlace, addKo, addClear } from './records';
import { applyTeamAugments } from './augments/team';
import { iga } from './battle/josa';

export const PARTY_MAX = 6;
export const BOX_MAX = 1;
export const boxMax = (run: Run) => BOX_MAX + A.boxBonus(run);

export function withRng<T>(run: Run, fn: (rng: Rng) => T): T {
  setShinyBase((run.options.shinyRate ?? 0.01) * A.shinyMult(run));
  const rng = new Rng(run.rng);
  const out = fn(rng);
  run.rng = rng.state;
  return out;
}

export const DEFAULT_OPTIONS: RunOptions = {
  ascension: 0,
  region: 'random',
  gimmicks: { mega: true, z: true, dmax: true, tera: true },
  faint: 'revive',
  exp: 'all',
};

export function newRun(options: RunOptions, starters: Mon | Mon[], mode: Run['mode'] = 'solo', seed?: number): Run {
  const rng = new Rng(seed);
  const region: RegionId = options.region === 'random' ? rng.pick(REGION_IDS) : options.region;
  const leaderOrder = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
  const run: Run = {
    id: uid(),
    mode,
    rng: rng.state,
    options,
    region,
    leaderOrder,
    stage: 1,
    map: generateMap(rng, 1, options.ascension),
    pos: null,
    visited: [],
    party: Array.isArray(starters) ? starters.slice(0, PARTY_MAX) : [starters],
    box: [],
    bag: { pokeball: 5, potion: 3 },
    money: 1000,
    status: 'active',
    stats: { battles: 0, caught: 0, trainers: 0, startedAt: Date.now() },
  };
  run.rng = rng.state;
  for (const m of run.party) markOrigin(m, '스타팅');
  return run;
}

export type BattleKind = 'wild' | 'trainer' | 'elite' | 'boss' | 'npc';

export interface BattleContent {
  kind: BattleKind;
  wild?: Mon;
  wild2?: Mon; // co-op double wild battles
  trainer?: TrainerData;
  queue?: TrainerData[]; // elite four: remaining opponents after this one
  doubles?: boolean;
}

export type NodeContent =
  | { type: 'battle'; battle: BattleContent }
  | { type: 'shop'; stock: string[]; sale?: string[]; rerolls?: number }
  | { type: 'center'; bonus?: Record<string, import('./center').CenterBonus> } // visit bonus taken, per player
  | { type: 'event'; event: string; intro?: string } // intro: text of the previous story step
  | { type: 'trade' };

export const floorOf = (run: Run) => (run.pos ? run.map.nodes[run.pos].row + 1 : 0);

/** Generate (or restore) what is behind a node. */
export function enterNode(run: Run, nodeId: string): NodeContent {
  if (run.pending?.nodeId === nodeId && run.pending.data) return run.pending.data as NodeContent;
  const node = run.map.nodes[nodeId];
  A.useShortcut(run, nodeId);
  run.pos = nodeId;
  run.visited.push(nodeId);
  const floor = node.row + 1;
  const content = withRng(run, (rng): NodeContent => {
    switch (node.type as NodeType) {
      case 'battle':
        if (node.trainer) {
          // 10% of trainer battles are double battles (when two Pokemon can fight).
          const dbl = run.mode === 'solo' && run.party.filter(m => !isFainted(m)).length >= 2 && rng.chance(0.1);
          return { type: 'battle', battle: { kind: 'trainer', doubles: dbl || undefined, trainer: makeTrainer(rng, node.biome, run.stage, floor, run.options, run.region, false, dbl) } };
        }
        return { type: 'battle', battle: { kind: 'wild', wild: makeWild(rng, node.biome, run.stage, floor, run.options, run.region, A.rareMult(run)) } };
      case 'elite':
        if (node.mid) return { type: 'battle', battle: { kind: 'npc', trainer: makeMidBoss(rng, run.region, run.stage, floor, run.options) } };
        if (rng.chance(0.3)) return { type: 'battle', battle: { kind: 'npc', trainer: makeRegionNpc(rng, run.region, run.stage, floor, run.options) } };
        return { type: 'battle', battle: { kind: 'elite', trainer: makeTrainer(rng, node.biome, run.stage, floor, run.options, run.region, true) } };
      case 'boss':
        if (isAncient(run.stage)) {
          const [first, ...rest] = ancientBosses(rng, run.stage, run.options);
          return { type: 'battle', battle: { kind: 'boss', trainer: first!, queue: rest } };
        }
        if (run.stage === 9) {
          const four = [0, 1, 2, 3].map(i => makeEliteFour(rng, run.region, i, run.options));
          return { type: 'battle', battle: { kind: 'boss', trainer: four[0], queue: four.slice(1) } };
        }
        if (run.stage === 10) {
          const champ = makeChampion(rng, run.region, run.options);
          const final = ascensionDef(run.options.ascension).finalBoss ? [makeFinalBoss(rng, run.region, run.options)] : [];
          return { type: 'battle', battle: { kind: 'boss', trainer: champ, queue: final } };
        }
        return { type: 'battle', battle: { kind: 'boss', trainer: makeGymLeader(rng, run.region, run.leaderOrder[run.stage - 1], run.stage, run.options) } };
      case 'shop':
      {
        // Sometimes the shop runs a sale: two items at half price.
        const stock = shopStock(rng, run.stage, run.options);
        const shop = { stock, sale: rng.chance(0.25) ? rng.shuffle([...stock]).slice(0, 2) : undefined };
        A.shopTwist(rng, run, shop);
        return { type: 'shop', ...shop, rerolls: 0 };
      }
      case 'center':
        return { type: 'center' };
      case 'trade':
        return { type: 'trade' };
      case 'event':
        return { type: 'event', event: pickEvent(rng, run), intro: A.eventFind(run, rng) };
    }
  });
  if (content.type === 'battle') withRng(run, rng => augmentBattle(run, rng, content.battle));
  run.pending = { nodeId, kind: node.type, data: content };
  return content;
}

/** Augment Climb: give enemy trainers augments of the current tier, and apply p23 to bosses. */
export function augmentBattle(run: Run, rng: Rng, b: BattleContent) {
  if (!A.augMode(run)) return;
  const list = [b.trainer, ...(b.queue ?? [])].filter(Boolean) as TrainerData[];
  list.forEach((t, i) => {
    if (t.augments) return;
    const kind: A.EnemyKind = b.kind === 'boss' ? (run.stage === 9 ? 'e4' : run.stage === 10 ? (i === 0 ? 'champion' : 'final') : 'gym') : b.kind === 'elite' ? 'elite' : b.kind === 'npc' ? 'npc' : 'trainer';
    t.augments = A.rollEnemyAugments(rng, run.options, run.aug!.tier, A.enemyAugCount(rng, kind, run.stage));
    if (b.kind === 'boss') for (const m of t.team) A.lowerLevel(m, A.bossLevelCut(run));
    applyTeamAugments(rng, t, run.options, run.party);
  });
}

export function resolveNode(run: Run) {
  run.pending = undefined;
}

export interface BattleOutcome {
  won: boolean;
  caught?: Mon;
  fled?: boolean;
  defeated: { species: string; level: number }[]; // enemies knocked out
  participants: string[]; // mon uids that battled
  kos?: string[]; // mon uid credited for each knockout
  dmg?: { uid: string; pct: number; hp?: number }[];
  bigHit?: { uid: string; species: string; move: string; pct: number; foe: string };
}

export interface AfterBattle {
  growth: GrowthEvent[];
  money: number;
  rewards: string[];
  gameOver: boolean;
  stageClear: boolean;
  bonus?: string; // p19 extra held item (already in the bag)
  eliteBonus?: number; // part of `money` paid as the elite bonus
  augNotes?: string[]; // what augments did after the battle (gambles, streaks, curses...), for toasts
  recruit?: Mon; // p47: a beaten trainer's Pokemon that joined (already in the party or box)
}

/** Apply exp, money, faint rules and rewards after a battle. Mon HP/PP already synced by the battle screen. */
export function afterBattle(run: Run, content: BattleContent, outcome: BattleOutcome, partyMons: Mon[] = run.party): AfterBattle {
  run.stats.battles++;
  for (const d of outcome.dmg ?? []) {
    (run.stats.dmg ??= {})[d.uid] = (run.stats.dmg[d.uid] ?? 0) + d.pct;
    (run.stats.dmgHp ??= {})[d.uid] = (run.stats.dmgHp[d.uid] ?? 0) + (d.hp ?? 0);
  }
  if (outcome.bigHit && outcome.bigHit.pct > (run.stats.bigHit?.pct ?? 0)) run.stats.bigHit = { ...outcome.bigHit, stage: run.stage };
  for (const uid of outcome.kos ?? []) {
    (run.stats.kos ??= {})[uid] = (run.stats.kos[uid] ?? 0) + 1;
    const m = partyMons.find(x => x.uid === uid);
    if (m) addKo(m);
  }
  // Friendship: fighting together builds it, fainting hurts it a little.
  for (const m of partyMons) {
    if (outcome.participants.includes(m.uid)) m.friendship = Math.min(255, (m.friendship ?? 70) + (content.kind === 'boss' ? 5 : 2));
    if (isFainted(m)) m.friendship = Math.max(0, (m.friendship ?? 70) - 3);
  }
  const growth: GrowthEvent[] = [];
  const trainer = content.kind !== 'wild';
  const augNotes: string[] = [];
  const solo = outcome.participants.length === 1;
  // p35 포획 경험치: a catch counts as a defeated Pokemon (a share of it).
  const caughtExp = outcome.caught ? A.catchExp(run) : 0;
  const beaten = [...outcome.defeated.map(d => ({ ...d, share: 1 })), ...(caughtExp ? [{ species: outcome.caught!.species, level: outcome.caught!.level, share: caughtExp }] : [])];
  for (const d of beaten) {
    const amount = expYield(specMeta(d.species).baseExp, d.level, trainer) * d.share;
    const recipients = partyMons.filter(m => !isFainted(m) && (run.options.exp === 'all' || outcome.participants.includes(m.uid)));
    for (const m of recipients) growth.push(...gainExp(m, Math.floor((run.options.exp === 'all' && !outcome.participants.includes(m.uid) ? Math.floor(amount * 0.5) : amount) * A.expMult(run, m, partyMons, solo && outcome.participants[0] === m.uid)), A.evoBonus(run, m)));
  }
  if (run.options.faint === 'permadeath') run.party = run.party.filter(m => !isFainted(m));
  // Patch the party up a little after every battle (difficulty-dependent).
  const heal = ascensionDef(run.options.ascension).healAfterBattle + A.healBonus(run);
  if (heal > 0 && (outcome.won || outcome.fled)) {
    for (const m of partyMons) if (!isFainted(m)) m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m) * heal));
  }
  const alive = run.party.some(m => !isFainted(m));
  let money = 0;
  let rewards: string[] = [];
  let stageClear = false;
  let bonus: string | undefined;
  let eliteBonus = 0;
  const fainted = partyMons.some(m => outcome.participants.includes(m.uid) && isFainted(m));
  let recruit: Mon | undefined;
  if (outcome.won && trainer && content.trainer) {
    const tw = withRng(run, rng => A.prizeTwists(run, rng, { solo, fainted }));
    augNotes.push(...tw.notes);
    money = Math.round(content.trainer.money * A.moneyMult(run, content.kind !== 'trainer') * tw.mult);
    // Elite trainers and villains: a 50% prize bonus on top.
    if (content.kind === 'elite' || content.kind === 'npc') {
      eliteBonus = Math.round(money * 0.5);
      money += eliteBonus;
    }
    run.money += money;
    run.stats.trainers++;
    rewards = withRng(run, rng => rollRewards(rng, run.stage, run.options, ascensionDef(run.options.ascension).rewardChoices + A.rewardBonus(run, rng, content.kind !== 'trainer'), content.kind !== 'trainer', run.party.map(m => m.species)));
    bonus = withRng(run, rng => A.bonusItem(run, rng)) ?? undefined;
    A.trainEvs(run, partyMons.filter(m => outcome.participants.includes(m.uid)));
    // p47 스카우트
    const room = run.mode !== 'coop' && (run.party.length < PARTY_MAX || run.box.length < boxMax(run));
    const joined = withRng(run, rng => A.scout(run, rng, content.trainer!.team, room && run.options.faint !== 'permadeath'));
    if (joined) {
      markOrigin(joined, `스카우트 (${runPlace(run)})`);
      if (run.party.length < PARTY_MAX) run.party.push(joined); else run.box.push(joined);
      recruit = joined;
      augNotes.push(`[증강: 스카우트] ${content.trainer.name}의 ${iga(koSpecies(joined.species))} 동료가 되었다!`);
    }
  } else if (outcome.won && !outcome.fled && !outcome.caught) {
    const wr = A.wildReward(run);
    rewards = withRng(run, rng => (rng.chance(wr.chance) ? rollRewards(rng, run.stage, run.options, wr.count, false, run.party.map(m => m.species)) : []));
  }
  // e30: a curse a trainer leaves behind; p52 야전 의무병.
  const cursed = A.curseAfterBattle(run, content.trainer?.augments, outcome.won);
  if (cursed) augNotes.push(cursed);
  if (outcome.won) {
    const n = A.fieldMedic(run, partyMons);
    if (n) augNotes.push(`[증강: 야전 의무병] 쓰러진 포켓몬 ${n}마리가 다시 일어났다!`);
  }
  if (outcome.won && content.kind === 'boss' && !content.queue?.length) stageClear = true;
  const gameOver = !alive || (!outcome.won && !outcome.fled);
  if (gameOver) {
    run.status = 'lost';
    run.stats.lostTo = content.trainer ? `${content.trainer.title} ${content.trainer.name}` : content.wild ? `야생 ${koSpecies(content.wild.species)}` : undefined;
  }
  return { growth, money, rewards, gameOver, stageClear, bonus, eliteBonus, augNotes: augNotes.length ? augNotes : undefined, recruit };
}

/**
 * What a battle pays, for the victory summary shown before the battle screen hands over: afterBattle run on a copy
 * of the run (the real one is paid right after, with the same rolls). exp: the most one Pokemon that fought gets.
 * `fainted`: uids down at the end, when the copy's party HP is not synced yet (a co-op guest's view of the run).
 */
export function battlePay(run: Run, content: BattleContent, outcome: BattleOutcome, fainted: string[] = []): { exp: number; money: number } {
  const copy = structuredClone(run);
  for (const m of copy.party) if (fainted.includes(m.uid)) m.hp = 0;
  const before = new Map(copy.party.map(m => [m.uid, m.exp]));
  const res = afterBattle(copy, structuredClone(content), outcome);
  const gained = copy.party.filter(m => outcome.participants.includes(m.uid) && before.has(m.uid)).map(m => m.exp - before.get(m.uid)!);
  return { exp: Math.max(0, ...gained), money: res.money };
}

/** The steps after a battle that was paid (growth, a catch to place, the reward pick), kept in `run.pending.after`. */
export interface AfterSteps {
  battle: BattleContent;
  res: AfterBattle;
  outcome: BattleOutcome;
  step: 'growth' | 'catch' | 'rewards';
}

export function addCaught(run: Run, mon: Mon): 'party' | 'box' | 'full' {
  // Already placed (the catch step shown again after a reload): never twice.
  if (run.party.some(m => m.uid === mon.uid)) return 'party';
  if (run.box.some(m => m.uid === mon.uid)) return 'box';
  run.stats.caught++;
  A.recruitLevel(run, mon);
  markOrigin(mon, runPlace(run));
  if (run.party.length < PARTY_MAX) {
    run.party.push(mon);
    return 'party';
  }
  if (run.box.length < boxMax(run)) {
    run.box.push(mon);
    return 'box';
  }
  return 'full';
}

export function nextStage(run: Run): boolean {
  // Everyone in the party keeps a memento of the boss they beat together.
  const region = REGIONS[run.region];
  const memento = isAncient(run.stage) ? `${ANCIENT_FLOORS[run.stage]!.name} 돌파` : run.stage <= 8 ? `${region.leaders[run.leaderOrder[run.stage - 1]].name}의 배지` : run.stage === 9 ? `${region.name} 사천왕 돌파` : `${region.name} 챔피언 리본`;
  for (const m of [...run.party, ...run.box]) addRibbon(m, memento);
  if (run.stage >= lastStage(run)) {
    run.status = 'won';
    for (const m of [...run.party, ...run.box]) addClear(m);
    return false;
  }
  run.stage++;
  withRng(run, rng => {
    run.map = generateMap(rng, run.stage, run.options.ascension, A.mapWeights(run));
    A.onStageUp(rng, run);
  });
  run.pos = null;
  run.visited = [];
  run.pending = undefined;
  const share = ascensionDef(run.options.ascension).stageHeal;
  for (const m of [...run.party, ...run.box]) {
    if (run.options.faint !== 'revive' && m.hp <= 0) continue;
    if (share >= 1) healMon(m);
    else {
      // Higher ascension: status and PP recover, but HP only partly.
      const hp = Math.max(m.hp, Math.ceil(maxHp(m) * share));
      healMon(m);
      m.hp = hp;
    }
  }
  return true;
}

export function healParty(run: Run) {
  for (const m of run.party) healMon(m);
  for (const m of run.box) healMon(m);
}

export function miracleTrade(run: Run, monUid: string): Mon | null {
  const idx = run.party.findIndex(m => m.uid === monUid);
  if (idx < 0) return null;
  const old = run.party[idx];
  const bonus = A.tradeBonus(run);
  const got = withRng(run, rng => createMon(rng.pick(ALL_SPECIES), { level: Math.min(100, old.level + bonus), rng, shinyChance: bonus ? 1 / 32 : 1 / 64 }));
  markOrigin(got, `미라클교환 (${runPlace(run)})`);
  run.party[idx] = got;
  return got;
}

/** Meta rewards when a run ends. */
export function runEndRewards(run: Run, meta: Meta): number {
  const stagesCleared = run.status === 'won' ? lastStage(run) : run.stage - 1;
  const bp = Math.round((stagesCleared * 10 + (run.status === 'won' ? 50 : 0)) * ascensionBp(run.options.ascension));
  meta.bp += bp;
  meta.bestStage = Math.max(meta.bestStage, run.status === 'won' ? lastStage(run) + 1 : run.stage);
  if (run.status === 'won') {
    meta.clears++;
    // Clearing an ascension level unlocks the next one (only for solo runs at the highest unlocked level).
    if (run.mode === 'solo') meta.ascensionCleared = Math.min(MAX_ASCENSION, Math.max(meta.ascensionCleared ?? -1, run.options.ascension));
  }
  return bp;
}

/** Record species as seen / caught; caught base forms become starters. Returns newly unlocked starters. */
export function registerDex(meta: Meta, speciesId: string, caught: boolean, shiny = false): string[] {
  const base = baseForm(speciesId);
  const id = speciesId;
  if (caught && shiny && !(meta.shinyDex ?? []).includes(id)) meta.shinyDex = [...(meta.shinyDex ?? []), id];
  if (!meta.seen.includes(id)) meta.seen.push(id);
  const unlocked: string[] = [];
  if (caught) {
    if (!meta.caught.includes(id)) meta.caught.push(id);
    if (!meta.starters.includes(base)) {
      meta.starters.push(base);
      unlocked.push(base);
    }
  }
  return unlocked;
}

export const DEX_MILESTONE = 10; // every 10 caught species -> reward
export const DEX_REWARD_BP = 15;
export function claimDexRewards(meta: Meta): number {
  const earned = Math.floor(meta.caught.length / DEX_MILESTONE);
  const n = earned - meta.dexRewards;
  if (n <= 0) return 0;
  meta.dexRewards = earned;
  meta.bp += n * DEX_REWARD_BP;
  return n * DEX_REWARD_BP;
}

export const partyAlive = (run: Run) => run.party.filter(m => !isFainted(m));
export { maxHp };

/** Summarise a finished run for the history screen and keep the newest 50. */
export function recordRun(run: Run, meta: Meta, bp: number): RunRecord {
  const node = run.pos ? run.map.nodes[run.pos] : undefined;
  const mons = [...run.party, ...run.box];
  const rec: RunRecord = {
    id: run.id,
    endedAt: Date.now(),
    mode: run.mode,
    region: run.region,
    ascension: run.options.ascension,
    stage: run.stage,
    floor: run.status === 'won' ? 20 : node ? node.row + 1 : 0,
    won: run.status === 'won',
    minutes: Math.max(1, Math.round((Date.now() - run.stats.startedAt) / 60000)),
    battles: run.stats.battles,
    trainers: run.stats.trainers,
    caught: run.stats.caught,
    bp,
    lostTo: run.status === 'won' ? undefined : run.stats.lostTo,
    party: mons.map(m => ({ species: m.species, level: m.level, shiny: m.shiny, nickname: m.nickname, kos: run.stats.kos?.[m.uid] ?? 0 })),
  };
  meta.history = [rec, ...(meta.history ?? []).filter(r => r.id !== rec.id)].slice(0, 50);
  return rec;
}

/** Shop reroll: new stock for an increasing price (500, 1000, 1500...). */
export const rerollPrice = (n: number) => 500 * (n + 1);
export function rerollShop(run: Run, content: Extract<NodeContent, { type: 'shop' }>): boolean {
  const price = A.shopRerollPrice(run, content.rerolls ?? 0, rerollPrice);
  if (run.money < price) return false;
  run.money -= price;
  content.rerolls = (content.rerolls ?? 0) + 1;
  withRng(run, rng => {
    content.stock = shopStock(rng, run.stage, run.options);
    content.sale = rng.chance(0.25) ? rng.shuffle([...content.stock]).slice(0, 2) : undefined;
    A.shopTwist(rng, run, content);
  });
  return true;
}
