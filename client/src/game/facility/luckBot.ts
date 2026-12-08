// 완전 운빨 대전 NPCs that play the tournament like a player: they draft the best 3 of 6 rentals, take the most useful
// reward for each Pokemon after every round (move / ability / item / EVs / a new Pokemon), take the best part of a beaten
// team, and pick augments by their measured win rate. So the one still standing in the final has a team that grew.
import type { Mon } from '../types';
import { Rng } from '../rng';
import { Dex, species, TYPES } from '../dex';
import { calcStats, maxPP } from '../mon';
import { luckTeam, luckSet, luckMoveOffer, luckAbilityOffer, luckItemOffer, randomEvs } from './sets';
import { AUG_WINRATE } from './augValue';
import type { FacilityLevel } from './rules';
import { upgradeOptions, applyUpgrade, UPGRADE_MISS } from './luckUpgrade';

// ---- How good a random set is (points; only comparisons matter) ----

/** Status moves worth having, by how much they usually do in a 3-on-3. */
const STATUS_VALUE: Record<string, number> = {
  swordsdance: 40, nastyplot: 40, dragondance: 45, calmmind: 35, quiverdance: 45, shellsmash: 45, bulkup: 30, victorydance: 40, tidyup: 35,
  coil: 28, shiftgear: 35, geomancy: 40, tailglow: 40, agility: 22, rockpolish: 22, autotomize: 20, bellydrum: 30, growth: 18, workup: 18,
  honeclaws: 18, curse: 18, cosmicpower: 18, irondefense: 14, amnesia: 14, acidarmor: 14, noretreat: 30, clangoroussoul: 35, filletaway: 35,
  recover: 30, roost: 30, softboiled: 30, slackoff: 30, moonlight: 25, morningsun: 25, synthesis: 25, shoreup: 30, milkdrink: 30,
  strengthsap: 35, wish: 18, rest: 10, junglehealing: 25, lifedew: 15,
  spore: 45, sleeppowder: 30, hypnosis: 15, darkvoid: 30, lovelykiss: 18, sing: 10, willowisp: 25, thunderwave: 25, toxic: 25, glare: 30,
  yawn: 18, stunspore: 20, poisonpowder: 8, confuseray: 10, swagger: 8,
  protect: 15, detect: 15, kingsshield: 20, spikyshield: 18, banefulbunker: 18, silktrap: 18, burningbulwark: 18, substitute: 18,
  stealthrock: 22, spikes: 18, toxicspikes: 14, stickyweb: 18, reflect: 14, lightscreen: 14, auroraveil: 14, tailwind: 20, trickroom: 6,
  taunt: 14, encore: 14, defog: 8, leechseed: 15, painsplit: 14, haze: 8, partingshot: 14, trick: 10, switcheroo: 10, destinybond: 12,
  sunnyday: 8, raindance: 8, sandstorm: 5, snowscape: 5, electricterrain: 6, grassyterrain: 6, psychicterrain: 6, mistyterrain: 6,
};
/** Abilities that change a battle a lot either way (others count as 0). */
const ABILITY_VALUE: Record<string, number> = {
  hugepower: 70, purepower: 70, speedboost: 35, adaptability: 30, protean: 28, libero: 28, intimidate: 20, regenerator: 18,
  multiscale: 20, shadowshield: 20, magicguard: 20, levitate: 14, technician: 14, sheerforce: 16, toughclaws: 16, tintedlens: 16,
  wonderguard: 25, drought: 12, drizzle: 12, sandstream: 8, snowwarning: 8, moxie: 22, beastboost: 22, unaware: 15, sturdy: 10,
  filter: 12, solidrock: 12, prismarmor: 12, thickfat: 10, guts: 12, magicbounce: 15, prankster: 14, serenegrace: 10, noguard: 10,
  skilllink: 10, contrary: 10, simple: 12, strongjaw: 12, ironfist: 10, megalauncher: 10, sharpness: 12, punkrock: 10, gorillatactics: 22,
  quarkdrive: 12, protosynthesis: 12, orichalcumpulse: 25, hadronengine: 25, intrepidsword: 25, dauntlessshield: 20, swordofruin: 20,
  beadsofruin: 20, tabletsofruin: 15, vesselofruin: 15, goodasgold: 18, purifyingsalt: 20, wellbakedbody: 10, eartheater: 10,
  stormdrain: 10, waterabsorb: 10, voltabsorb: 10, lightningrod: 10, flashfire: 10, sapsipper: 10, dryskin: 6, fluffy: 12, icescales: 14,
  furcoat: 22, marvelscale: 10, poisonheal: 10, triage: 10, unburden: 12, chlorophyll: 6, swiftswim: 6, sandrush: 4, slushrush: 4,
  truant: -60, slowstart: -50, defeatist: -25, klutz: -12, stall: -15, normalize: -12, lingeringaroma: 0, wanderingspirit: 0,
};
/** Held items by usefulness; drawback items count against. */
const ITEM_VALUE: Record<string, number> = {
  lifeorb: 20, choiceband: 16, choicespecs: 16, choicescarf: 16, leftovers: 15, focussash: 12, assaultvest: 10, expertbelt: 12,
  sitrusberry: 10, weaknesspolicy: 10, lumberry: 8, rockyhelmet: 8, boosterenergy: 6, blacksludge: 6, heavydutyboots: 4,
  shellbell: 6, scopelens: 5, widelens: 5, muscleband: 8, wiseglasses: 8, loadeddice: 6, clearamulet: 5, covertcloak: 4, airballoon: 6,
  ironball: -20, laggingtail: -15, fullincense: -15, stickybarb: -10, ringtarget: -6, flameorb: -14, toxicorb: -14,
};

const stat = (m: Mon) => calcStats(m);
/** The value of one move in this set (attacks by power × accuracy × STAB × how well its stat suits it). */
function moveValue(m: Mon, id: string, st = stat(m)): number {
  const mv = Dex.moves.get(id);
  if (!mv.exists) return 0;
  if (mv.category === 'Status') return STATUS_VALUE[mv.id] ?? 2;
  const sp = species(m.species);
  let bp = mv.basePower;
  if (!bp) bp = mv.damage ? 60 : mv.ohko ? 30 : 55; // fixed damage, weight-based, OHKO...
  if (typeof mv.multihit === 'number') bp *= mv.multihit;
  else if (Array.isArray(mv.multihit)) bp *= m.ability === 'skilllink' ? mv.multihit[1] : (mv.multihit[0] + mv.multihit[1]) / 2;
  const acc = mv.accuracy === true ? 1 : mv.accuracy / 100;
  const stab = sp.types.includes(mv.type) ? 1.5 : 1;
  const own = mv.category === 'Physical' ? st.atk : st.spa;
  const fit = own / Math.max(st.atk, st.spa, 1);
  let v = bp * acc * stab * (0.35 + 0.65 * fit);
  if (mv.flags['charge'] && mv.id !== 'solarbeam' && mv.id !== 'solarblade') v *= 0.55;
  if (mv.flags['recharge']) v *= 0.6;
  if (mv.selfdestruct) v *= 0.4;
  if (mv.priority > 0) v *= 1.15;
  return v / 2.2;
}
/** The value of a whole moveset: the two best attacks (more for different types), plus up to two useful status moves. */
function movesetValue(m: Mon, ids = m.moves.map(x => x.id), st = stat(m)): number {
  const atk = ids.filter(id => Dex.moves.get(id).category !== 'Status').map(id => ({ id, v: moveValue(m, id, st), t: Dex.moves.get(id).type })).sort((a, b) => b.v - a.v);
  const sts = ids.filter(id => Dex.moves.get(id).category === 'Status').map(id => moveValue(m, id, st)).sort((a, b) => b - a);
  let v = (atk[0]?.v ?? 0) * 1.2;
  const second = atk.find(a => a.t !== atk[0]?.t);
  v += (second?.v ?? (atk[1]?.v ?? 0) * 0.4) * 0.7;
  v += atk.slice(2).reduce((a, b) => a + b.v * 0.15, 0);
  v += (sts[0] ?? 0) + (sts[1] ?? 0) * 0.5;
  if (!atk.length) v -= 40; // nothing to hit with
  return v;
}
function abilityValue(m: Mon, ability = m.ability): number {
  const id = Dex.abilities.get(ability).id;
  if (id === 'hugepower' || id === 'purepower') return stat(m).atk >= stat(m).spa * 0.8 ? 70 : 5;
  return ABILITY_VALUE[id] ?? 0;
}
function itemValue(m: Mon, item = m.item ?? ''): number {
  const it = Dex.items.get(item), id = it.id;
  if (!id) return 0;
  if (it.itemUser?.some(u => u === species(m.species).name || u === species(m.species).baseSpecies)) return 30; // its Mega Stone, orb, mask...
  if ((id === 'flameorb' && ['guts', 'marvelscale', 'flareboost'].includes(m.ability)) || (id === 'toxicorb' && ['poisonheal', 'guts', 'toxicboost', 'marvelscale'].includes(m.ability))) return 15;
  if (id === 'blacksludge' && !species(m.species).types.includes('Poison')) return -10;
  if (id.startsWith('choice') || id === 'assaultvest') {
    const status = m.moves.filter(x => Dex.moves.get(x.id).category === 'Status').length;
    return (ITEM_VALUE[id] ?? 0) - status * 6;
  }
  return ITEM_VALUE[id] ?? 3;
}
/** Stats as one number: bulk, the better attacking stat, speed. */
function statsValue(m: Mon, st = stat(m)): number {
  const bulk = (st.hp * (st.def + st.spd)) / 2;
  return Math.sqrt(bulk) * 0.9 + Math.max(st.atk, st.spa) * 0.45 + st.spe * 0.3;
}
/** How strong this set is overall. */
export function setValue(m: Mon): number {
  const st = stat(m);
  return statsValue(m, st) + movesetValue(m, undefined, st) + abilityValue(m) + itemValue(m);
}

// ---- Choosing like a player ----

type Change = { gain: number; apply: (team: Mon[]) => boolean | void; upgrade?: boolean };
/** The best single change to team[i] among this round's reward options (or none if nothing helps). */
function bestReward(rng: Rng, team: Mon[], i: number, level: FacilityLevel, canUpgrade = false, doubles = false): Change | null {
  const m = team[i]!, base = setValue(m);
  const opts: Change[] = [];
  // 랜덤 강화 (until it hits, once a tournament): worth its average result after the misses; the roll happens when taken.
  const ups = canUpgrade ? upgradeOptions(m) : [];
  if (ups.length) {
    const worth = (u: (typeof ups)[number]) => setValue({ ...applyUpgrade(m, u), species: u.form }) + (u.gmax ? 15 : 0) - base;
    const gain = (1 - UPGRADE_MISS) * ups.reduce((a, u) => a + worth(u), 0) / ups.length;
    opts.push({ gain, upgrade: true, apply: t => { if (rng.chance(UPGRADE_MISS)) return false; t[i] = applyUpgrade(t[i]!, rng.pick(ups)); return true; } });
  }
  // a move in place of the least useful one
  for (const id of luckMoveOffer(rng, m, doubles)) {
    let bestSlot = -1, bestV = -Infinity;
    m.moves.forEach((_x, s) => { const ids = m.moves.map(x => x.id); ids[s] = id; const v = movesetValue(m, ids); if (v > bestV) { bestV = v; bestSlot = s; } });
    const gain = bestV - movesetValue(m);
    if (bestSlot >= 0) opts.push({ gain, apply: t => { t[i]!.moves[bestSlot] = { id, pp: maxPP(id) }; } });
  }
  for (const a of luckAbilityOffer(rng, m, doubles)) opts.push({ gain: abilityValue(m, a) - abilityValue(m), apply: t => { t[i]!.ability = a; } });
  for (const it of luckItemOffer(rng, m, doubles)) {
    if (team.some((x, j) => j !== i && x.item === it)) continue; // no two of an item
    opts.push({ gain: itemValue(m, it) - itemValue(m), apply: t => { t[i]!.item = it; } });
  }
  for (const evs of [0, 1, 2].map(() => randomEvs(rng))) {
    const v = statsValue({ ...m, evs }) - statsValue(m);
    // (new HP effort values mean a new max HP: the Pokemon stays at full HP, never a little under it)
    opts.push({ gain: v, apply: t => { t[i]!.evs = evs; t[i]!.hp = calcStats(t[i]!).hp; } });
  }
  const base2 = (sp: string) => species(sp).baseSpecies;
  for (const n of [0, 1, 2].map(() => luckSet(rng, level, false, doubles))) {
    if (team.some((x, j) => j !== i && base2(x.species) === base2(n.species))) continue;
    opts.push({ gain: setValue(n) - base, apply: t => { t[i] = n; } });
  }
  const best = opts.sort((a, b) => b.gain - a.gain)[0];
  return best && best.gain > 0 ? best : null;
}
/** After a won round: the best thing to take from the beaten team (a Pokemon, or a move / ability / item for one of ours). */
function bestSwap(team: Mon[], beaten: Mon[]): Change | null {
  const opts: Change[] = [];
  const base2 = (sp: string) => species(sp).baseSpecies;
  team.forEach((m, i) => {
    const v = setValue(m);
    for (const b of beaten) {
      if (!team.some((x, j) => j !== i && base2(x.species) === base2(b.species))) opts.push({ gain: setValue(b) - v, apply: t => { t[i] = structuredClone(b); } });
      opts.push({ gain: abilityValue(m, b.ability) - abilityValue(m), apply: t => { t[i]!.ability = b.ability; } });
      if (b.item && !team.some((x, j) => j !== i && x.item === b.item)) opts.push({ gain: itemValue(m, b.item) - itemValue(m), apply: t => { t[i]!.item = b.item; } });
    }
  });
  const best = opts.sort((a, b) => b.gain - a.gain)[0];
  return best && best.gain > 0 ? best : null;
}

/** An augment's worth to this team: its measured win-rate change, type mastery scaled by how many of the type it has. */
export function augWorth(key: string, team: Mon[]): number {
  const [id, t] = key.split(':') as [string, string];
  const tier = Math.max(1, Math.min(3, Number(t) || 1));
  const base = AUG_WINRATE[id]?.[tier - 1] ?? [3, 8, 14][tier - 1]!;
  const n = Number(id.slice(1));
  if (id.startsWith('s') && n >= 1 && n <= 18) {
    const type = TYPES[n - 1];
    const share = team.filter(m => species(m.species).types.includes(type ?? '')).length / Math.max(1, team.length);
    return base * (share * 2);
  }
  return base;
}

/** A tournament NPC's team after `rounds` rounds: drafted and grown like a player's. */
export function botTeam(rng: Rng, rounds: number, level: FacilityLevel, size = 3, upgrade = true, doubles = false): Mon[] {
  // Draft: the best `size` of twice as many rentals, a little noise so bots differ.
  const team = luckTeam(rng, size * 2, level, false, [], doubles).map(m => ({ m, v: setValue(m) * (0.9 + rng.next() * 0.2) })).sort((a, b) => b.v - a.v).slice(0, size).map(x => x.m);
  let upgraded = !upgrade;
  for (let r = 0; r < rounds; r++) {
    // Take the best part of the team it beat, then one reward per Pokemon (랜덤 강화 among them, once).
    bestSwap(team, luckTeam(rng, size, level, false, [], doubles))?.apply(team);
    for (let i = 0; i < team.length; i++) {
      const c = bestReward(rng, team, i, level, !upgraded, doubles);
      // A miss leaves the upgrade for a later round, like a player's.
      if (c?.apply(team) && c.upgrade) upgraded = true;
    }
  }
  // It meets you rested, like a player's team after each win (rules.ts healAll).
  for (const m of team) { m.hp = calcStats(m).hp; m.status = undefined; for (const mv of m.moves) mv.pp = maxPP(mv.id); }
  return team;
}
/** 증강 교체 (once a tournament): one of its augments for a better one of the same tier from a beaten team, if any. */
export function botAugSwap(mine: string[], theirs: string[], team: Mon[]): string[] | null {
  let best: { i: number; k: string; gain: number } | null = null;
  for (const [i, a] of mine.entries()) for (const k of augSwapChoices(a, theirs, mine)) {
    const gain = augWorth(k, team) - augWorth(a, team);
    if (gain > 1 && (!best || gain > best.gain)) best = { i, k, gain };
  }
  if (!best) return null;
  const out = [...mine];
  out[best.i] = best.k;
  return out;
}
/** The foe's augments that one of mine may be swapped for: the same tier, and not one I already have. */
export function augSwapChoices(mine: string, theirs: string[], owned: string[]): string[] {
  const tier = mine.split(':')[1];
  const have = new Set(owned.map(k => k.split(':')[0]));
  return theirs.filter(k => k.split(':')[1] === tier && !have.has(k.split(':')[0]!));
}
/** The augment a bot takes from an offer. */
export function botAugment(offer: string[], team: Mon[], rng: Rng): string {
  return offer.map(k => ({ k, v: augWorth(k, team) + rng.next() })).sort((a, b) => b.v - a.v)[0]!.k;
}
