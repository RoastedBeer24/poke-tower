// 전선: what a real move does as one of a Pokemon's four 기술. 기술1 = the basic attack (the move gives its type and its picture), 기술2 = goes off by itself when its gauge is full,
// 기술3 = a support one (auto or by hand), 기술4 = charged and used by hand. Everything follows from the move itself (power, hits, what it does besides), the place it stands in and the 세부 포지션.
import { Dex, koMove } from '../../dex';
import { plainMove as mmove } from '../maze/moves';
import type { Sub } from './subs';

export type Ail = 'par' | 'psn' | 'brn' | 'frz';
export const AIL_KO: Record<Ail, string> = { par: '마비', psn: '독', brn: '화상', frz: '얼음' };
/** What lasts while a 기술 is on (percent where it says so). */
export interface Up { atk?: number; def?: number; res?: number; aspd?: number; block?: number; range?: number; targets?: number; regen?: number; dr?: number; spec?: number; noBlock?: number; gain?: number; healMode?: number; taunt?: number; dodge?: number; thorns?: number; crit?: number; on?: number }
export interface Skill {
  slot: 1 | 2 | 3 | 4; move: string; type: string; /** time = 1 a second, atk = 1 an attack, hit = 1 each time it is hit */ charge: 'time' | 'atk' | 'hit'; sp: number; /** gauge it comes with */ init: number; /** seconds it lasts (0 = at once) */ dur: number;
  /** the next attack is this instead: `k` x the attack, `hits` times, on `n` more foes or on all it reaches */ strike?: { k: number; hits: number; all: boolean; n: number };
  /** at once, every foe in reach (`r` 0) or within `r` cells */ blast?: { k: number; r: number; /** at most this many foes (those it holds first); 0 or none = all */ n?: number; /** 'foe' = round the foremost foe it reaches, not round itself */ at?: 'foe' };
  heal?: { k: number; pct: number; who: 'self' | 'range'; n: number }; gain?: number; cleanse?: number;
  ail?: [Ail, number]; stun?: number; slow?: [number, number]; push?: number; pull?: number; down?: { atk?: number; def?: number; res?: number; t: number }; /** share of the damage dealt that comes back to itself (as a move drains it: `SELF_DRAIN` of that) */ drain?: number; /** a healer's: share of the damage dealt that mends the `n` worst hurt in reach */ give?: { k: number; n: number }; recoil?: number;
  up?: Up; /** the lasting part is for allies in reach too */ ally?: boolean; trap?: { k: number; uses: number; cost: number };
}
const HEAL_SELF = new Set(['recover', 'roost', 'slackoff', 'softboiled', 'milkdrink', 'moonlight', 'synthesis', 'morningsun', 'rest', 'shoreup', 'healorder', 'strengthsap', 'swallow', 'aquaring', 'ingrain']);
const HEAL_ALLY = new Set(['healpulse', 'lifedew', 'wish', 'aromatherapy', 'healbell', 'junglehealing', 'floralhealing', 'lunarblessing', 'refresh', 'safeguard', 'mist', 'healingwish', 'lunardance', 'purify']);
const CLEANSE = new Set(['aromatherapy', 'healbell', 'refresh', 'safeguard', 'junglehealing', 'lunarblessing', 'mist', 'purify', 'psychoshift']);
const GUARD = new Set(['protect', 'detect', 'endure', 'kingsshield', 'spikyshield', 'banefulbunker', 'obstruct', 'silktrap', 'burningbulwark', 'substitute', 'maxguard']);
const ALLY_UP: Record<string, Up> = {
  helpinghand: { atk: 25 }, howl: { atk: 20 }, coaching: { atk: 15, def: 15 }, tailwind: { aspd: 25 }, lightscreen: { res: 20 }, reflect: { def: 30 }, auroraveil: { def: 20, res: 15 }, quickguard: { dr: 0.25 }, wideguard: { dr: 0.3 }, decorate: { atk: 30 },
  aromaticmist: { res: 15 }, raindance: { aspd: 15 }, sunnyday: { atk: 15 }, sandstorm: { def: 20 }, snowscape: { res: 15 }, hail: { res: 15 }, mistyterrain: { res: 15, regen: 1 }, grassyterrain: { regen: 2.5 }, electricterrain: { aspd: 18 }, psychicterrain: { atk: 12, crit: 10 },
  luckychant: { crit: 15 }, dragoncheer: { crit: 20 }, matblock: { dr: 0.4 }, craftyshield: { res: 25 }, gearup: { atk: 20 }, magneticflux: { def: 20, res: 10 }, sing: {}, perishsong: {},
};
/** Status moves on oneself that raise no stat in the games: what they do here. */
const SELF_UP: Record<string, Up> = {
  focusenergy: { crit: 40 }, laserfocus: { crit: 60 }, lockon: { crit: 30, atk: 20 }, mindreader: { crit: 30, atk: 20 }, charge: { atk: 45, res: 10 }, stockpile: { def: 30, res: 15 }, minimize: { dodge: 0.3 }, doubleteam: { dodge: 0.25 }, magnetrise: { dodge: 0.2 },
  taunt: { taunt: 1, def: 20 }, powertrick: { atk: 40, def: -20 }, conversion: { atk: 20, res: 10 }, raindance: { atk: 15 }, sandstorm: { def: 15, res: 10 }, snowscape: { def: 25 }, hail: { def: 25 }, trickroom: { aspd: 25 }, gravity: { range: 1 }, foresight: { crit: 25 }, odorsleuth: { crit: 25 }, miracleeye: { crit: 25 },
  meditate: { atk: 22 }, sharpen: { atk: 22 }, defensecurl: { def: 25 }, harden: { def: 25 }, withdraw: { def: 25 }, amnesia: { res: 20 }, acupressure: { atk: 30 }, psychup: { atk: 22 }, imprison: { res: 20 }, safeguard: { res: 15 }, luckychant: { dr: 0.15 }, electricterrain: { atk: 15 }, grassyterrain: { regen: 2 }, psychicterrain: { atk: 15 },
};
const BIND = new Set(['meanlook', 'block', 'spiderweb', 'octolock', 'fairylock', 'nightmare', 'embargo', 'healblock', 'telekinesis', 'worryseed', 'gastroacid', 'soak', 'foresight2']);
const TRAPS = new Set(['spikes', 'toxicspikes', 'stealthrock', 'stickyweb']);
const KNOCK = new Set(['circlethrow', 'dragontail', 'whirlwind', 'roar', 'stormthrow', 'vitalthrow', 'seismictoss', 'skydrop', 'smackdown']);
const PULL = new Set(['vinewhip', 'powerwhip', 'bind', 'wrap', 'constrict', 'anchorshot', 'spiritshackle', 'thousandwaves', 'snaptrap', 'grassknot', 'tickle', 'stringshot', 'electroweb', 'infestation']);
const AIL_OF: Record<string, Ail> = { par: 'par', brn: 'brn', psn: 'psn', tox: 'psn', frz: 'frz' };
/** What a type builds up when it has to build something. */
export const typeAil = (t: string): Ail => (t === 'Fire' ? 'brn' : t === 'Electric' ? 'par' : t === 'Ice' ? 'frz' : 'psn');
/** How much of what a draining move takes in the games its user gets back here. */
export const SELF_DRAIN = 0.3;
const r1 = (n: number) => Math.round(n * 10) / 10;
const memo = new Map<string, Skill>();

/** The 기술 a move is in a slot for a 세부 포지션. Every move gives something; a status move nobody has a rule for steels its user. */
export function skillOf(move: string, slot: 1 | 2 | 3 | 4, sub: Sub): Skill {
  const key = `${move}|${slot}|${sub.id}`, had = memo.get(key); if (had) return had;
  const m = Dex.moves.get(move), id = m.id, big = slot === 4, P = big ? 1.6 : 1, small = ['melee_0', 'melee_1', 'melee_2', 'melee_3', 'reaper', 'lord'].includes(sub.range);
  const s: Skill = { slot, move: id, type: m.type, charge: 'time', sp: 0, init: 0, dur: 0 };
  if (slot === 1) { memo.set(key, s); return s; }
  const sec = m.secondary ?? m.secondaries?.[0], chance = (sec?.chance ?? 100) / 100;
  if (m.category === 'Status') {
    s.sp = big ? 28 : slot === 3 ? 18 : 14; s.init = 0.5; const mine = m.target === 'self' || m.target === 'allySide' || m.target === 'allies' || m.target === 'adjacentAllyOrSelf' || m.target === 'adjacentAlly';
    const b = (mine ? m.boosts ?? (m.self?.boosts as typeof m.boosts) : undefined) as Record<string, number> | undefined, fb = (!mine ? m.boosts : undefined) as Record<string, number> | undefined, st = m.status ? AIL_OF[m.status] : undefined;
    if (TRAPS.has(id)) { s.trap = { k: id === 'stealthrock' ? 2.6 : id === 'spikes' ? 2 : 1.2, uses: 3, cost: 2 }; s.sp = 10; s.init = 1; if (id === 'toxicspikes') s.ail = ['psn', 600]; if (id === 'stickyweb') s.slow = [0.6, 3]; }
    else if (HEAL_SELF.has(id)) { s.heal = { k: 0, pct: 0.35 * P, who: 'self', n: 1 }; if (id === 'rest') { s.heal.pct = 0.7; s.cleanse = 2000; s.sp += 8; } if (id === 'aquaring' || id === 'ingrain') { s.heal.pct = 0.1; s.up = { regen: 3 * P }; s.dur = 12; } }
    else if (HEAL_ALLY.has(id)) { s.heal = { k: 1.6 * P, pct: 0, who: 'range', n: id === 'wish' || id === 'healpulse' || id === 'floralhealing' ? 1 : 3 }; if (s.heal.n === 1) s.heal.k *= 1.7; if (CLEANSE.has(id)) s.cleanse = 700 * P; if (id === 'safeguard' || id === 'mist') { s.heal.k = 0.6; s.up = { dr: 0.15 }; s.ally = true; s.dur = 10; } }
    else if (GUARD.has(id)) { s.up = { dr: id === 'endure' ? 0.9 : 0.75, ...(id === 'spikyshield' || id === 'banefulbunker' || id === 'burningbulwark' ? { thorns: 0.6 } : {}) }; s.dur = big ? 7 : 4.5; s.charge = sub.block[2] > 1 ? 'hit' : 'time'; if (s.charge === 'hit') s.sp = big ? 14 : 8; if (id === 'banefulbunker') s.ail = ['psn', 300]; }
    else if (ALLY_UP[id] || id === 'followme' || id === 'ragepowder') {
      if (id === 'followme' || id === 'ragepowder') { s.up = { taunt: 1, dr: 0.3 }; s.dur = 8 * P; }
      else if (id === 'sing' || id === 'perishsong') { s.stun = id === 'sing' ? 2.4 : 1.2; s.blast = { k: id === 'sing' ? 0 : 1.2, r: 0 }; }
      else { const u = ALLY_UP[id]!; s.up = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, k === 'dr' ? v : Math.round(v * P)])); s.ally = true; s.dur = big ? 16 : 12; }
    }
    else if (id === 'bellydrum') { s.up = { atk: 110 }; s.recoil = 0.3; s.dur = big ? 16 : 12; }
    else if (b && Object.values(b).some(v => v > 0)) {
      const a = Math.max(b.atk ?? 0, b.spa ?? 0), u: Up = {}; if (a > 0) u.atk = Math.round(a * 22 * P); if ((b.def ?? 0) > 0) u.def = Math.round(b.def! * 25 * P); if ((b.spd ?? 0) > 0) u.res = Math.round(b.spd! * 10 * P); if ((b.spe ?? 0) > 0) u.aspd = Math.round(b.spe! * 14 * P);
      if ((b.evasion ?? 0) > 0) u.dodge = Math.min(0.5, 0.2 * b.evasion! * P); if ((b.accuracy ?? 0) > 0) u.crit = Math.round(12 * b.accuracy! * P); s.up = u; s.dur = big ? 16 : 12; if (m.target !== 'self') s.ally = true;
      if (id === 'bellydrum') { s.up = { atk: 110 }; s.recoil = 0.3; } if (id === 'shellsmash') s.up = { atk: 55, aspd: 30, def: -20 };
    }
    else if (st || m.volatileStatus === 'confusion' || m.status === 'slp' || m.volatileStatus === 'yawn' || m.volatileStatus === 'attract' || fb || id === 'leechseed' || id === 'taunt' || id === 'torment' || id === 'encore' || id === 'disable' || id === 'curse' || id === 'spite') {
      s.blast = { k: 0, r: small ? 1.6 : 0 };
      if (st) s.ail = [st, Math.round(700 * P)]; else if (m.status === 'slp' || m.volatileStatus === 'yawn') s.stun = 2.4 * P; else if (m.volatileStatus === 'confusion' || m.volatileStatus === 'attract') s.stun = 1.5 * P;
      if (fb) { const d: NonNullable<Skill['down']> = { t: big ? 10 : 7 }; if ((fb.atk ?? 0) < 0 || (fb.spa ?? 0) < 0) d.atk = Math.round(-Math.min(fb.atk ?? 0, fb.spa ?? 0) * 14 * P); if ((fb.def ?? 0) < 0) d.def = Math.round(-fb.def! * 16 * P); if ((fb.spd ?? 0) < 0) d.res = Math.round(-fb.spd! * 10 * P); if ((fb.spe ?? 0) < 0) s.slow = [Math.min(0.75, -fb.spe! * 0.3), big ? 6 : 4]; if ((fb.evasion ?? 0) < 0 || (fb.accuracy ?? 0) < 0) d.def = Math.round(12 * P); if (d.atk || d.def || d.res) s.down = d; }
      if (id === 'leechseed') { s.ail = ['psn', 500]; s.heal = { k: 0, pct: 0.15, who: 'self', n: 1 }; } if (id === 'taunt' || id === 'torment' || id === 'encore' || id === 'disable' || id === 'spite') s.down = { atk: Math.round(22 * P), t: 7 };
      if (id === 'curse') { s.blast.k = 1.5; s.recoil = 0.12; s.down = { def: 20, t: 8 }; } if (KNOCK.has(id)) { s.push = 2; s.blast.k = 0.5; }
    }
    else if (KNOCK.has(id)) { s.blast = { k: 0.5, r: small ? 1.6 : 0 }; s.push = 2; }
    else if (BIND.has(id)) { s.blast = { k: 0, r: small ? 1.6 : 0 }; s.slow = [0.7, big ? 5 : 3.5]; }
    else if (SELF_UP[id]) { const u = SELF_UP[id]!; s.up = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, k === 'dr' || k === 'dodge' || k === 'taunt' || k === 'range' ? v : Math.round(v * P)])); s.dur = big ? 16 : 12; if (/terrain|raindance|sandstorm|snowscape|hail|trickroom|gravity|luckychant/.test(id)) s.ally = true; }
    else { s.up = { def: Math.round(30 * P), res: Math.round(10 * P) }; s.dur = 10; }
  } else {
    const mh = Array.isArray(m.multihit) ? 3 : typeof m.multihit === 'number' ? Math.min(3, m.multihit) : 1, bp1 = m.basePower || 70, bp = Math.min(150, bp1 * (Array.isArray(m.multihit) ? 3 : typeof m.multihit === 'number' ? m.multihit : 1));
    const wide = m.target === 'allAdjacentFoes' || m.target === 'allAdjacent' || m.target === 'all', f = m.flags as Record<string, number>, st = sec?.status ? AIL_OF[sec.status] : undefined, sb = sec?.boosts as Record<string, number> | undefined, mb = m.boosts as Record<string, number> | undefined;
    const selfUp = (m.self?.boosts ?? sec?.self?.boosts) as Record<string, number> | undefined, price = selfUp && Object.values(selfUp).some(v => v < 0) || f.recharge ? 1.12 : 1, crit = (m.critRatio ?? 1) > 1 || m.willCrit ? 1.12 : 1;
    if (st) s.ail = [st, Math.round((250 + chance * 500) * P)]; if (sec?.volatileStatus === 'flinch') s.stun = r1(0.5 + chance * 0.8); if (sec?.volatileStatus === 'confusion') s.stun = r1(0.6 + chance * 0.9);
    const drop = sb ?? mb; if (drop) { if ((drop.spe ?? 0) < 0) s.slow = [0.5, 2.5 * P]; const d: NonNullable<Skill['down']> = { t: 5 * P }; if ((drop.def ?? 0) < 0) d.def = 20; if ((drop.spd ?? 0) < 0) d.res = 15; if ((drop.atk ?? 0) < 0 || (drop.spa ?? 0) < 0) d.atk = 20; if (d.def || d.res || d.atk) s.down = d; }
    if (m.drain) s.drain = m.drain[0]! / m.drain[1]!; if (m.recoil) s.recoil = 0.05; if (KNOCK.has(id) || m.forceSwitch) s.push = 2; if (PULL.has(id) && sub.k.pull) s.pull = 2;
    if (slot === 2 || slot === 3) {
      const k = (1.25 + bp / 100 + (slot === 3 ? 0.4 : 0)) * price * crit; s.strike = { k: r1(mh > 1 ? (k / mh) * 1.12 : wide ? k * 0.8 : k), hits: mh, all: wide, n: slot === 3 && !wide ? 1 : 0 };
      if (slot === 2) { s.charge = 'atk'; s.sp = Math.max(2, Math.min(6, Math.round(1.5 + bp / 28) - ((m.priority ?? 0) > 0 ? 1 : 0))); } else { s.sp = 14; s.init = 0.5; }
      if (selfUp && price === 1) { const u: Up = {}; if (selfUp.atk || selfUp.spa) u.atk = 15; if (selfUp.spe) u.aspd = 15; if (selfUp.def || selfUp.spd) u.def = 20; s.up = u; s.dur = 6; }
    } else {
      s.sp = Math.round(18 + bp / 10); s.init = 0.5;
      /* the move itself, at once: a blow lands on those it holds and reaches (three at most unless the move is a wide one), a move that is thrown or falls lands on the foremost foe and those beside it, a beam, a breath or a wave on all it reaches */
      const way = mmove(id)?.way;
      if (f.contact && small) s.blast = { k: r1((2.5 + bp / 40) * price * crit), r: 0, n: wide ? 0 : 3 };
      else if (!small && !wide && (way === 'bolt' || way === 'fall' || way === 'arc' || way === 'dash')) s.blast = { k: r1((2.4 + bp / 40) * price * crit), r: 1.25, at: 'foe' };
      else s.blast = { k: r1((2 + bp / 45) * price * crit), r: small ? 1.6 : 0 };
    }
  }
  // what the 세부 포지션 makes of it
  const k = sub.k;
  if (k.bearer && slot === 3) { s.up = { ...s.up, noBlock: 1, gain: k.bearer }; s.dur = Math.max(s.dur, 10); s.ally = s.ally || !!s.up.atk; }
  if (k.push && slot === 2) s.push = Math.max(s.push ?? 0, k.push); if (k.pull && slot === 2) s.pull = Math.max(s.pull ?? 0, k.pull);
  if (k.phalanx) { if (s.strike) { s.up = { ...s.up, on: 1, atk: Math.round((s.strike.k - 1) * 40) }; delete s.strike; s.dur = 9; s.charge = 'time'; s.sp = 16; s.init = 0.5; } else if (s.blast && s.blast.k > 0) { s.up = { ...s.up, on: 1, atk: Math.round(s.blast.k * 22), aspd: 25 }; delete s.blast; s.dur = 15; } else if (s.dur > 0) s.up = { ...s.up, on: 1 }; }
  if (k.skillHeal && s.dur > 0) { s.up = { ...s.up, healMode: 1, dr: Math.max(s.up?.dr ?? 0, 0.2) }; s.ally = true; }
  if (k.skillSpec && s.dur > 0) s.up = { ...s.up, spec: 1 };
  if (k.skillAlly && s.heal && s.heal.who === 'self') { s.heal = { k: 1.8 * P, pct: 0, who: 'range', n: 2 }; }
  if (k.trap && slot === 3 && !s.trap) { s.trap = { k: 1.8, uses: 3, cost: 2 }; s.sp = 10; s.init = 1; delete s.blast; delete s.strike; delete s.up; s.dur = 0; }
  if (sub.dmg === 'heal' && s.strike) { // a healer never swings by itself, so its attacking 기술 strikes at once, as the move it is, and mends as well: a draining one hands on what it drained, any other one comes with a mending
    const n = Math.max(1, k.targets ?? 1); s.blast = { k: r1(s.strike.k * s.strike.hits), r: 0, ...(s.strike.all ? {} : { n: 1 + s.strike.n }) };
    if (!s.drain) s.heal = { k: s.strike.k, pct: 0, who: 'range', n: n + (s.strike.all ? 2 : s.strike.n) }; delete s.strike; s.charge = 'atk'; }
  if (s.drain && (sub.dmg === 'heal' || k.leech)) { s.give = { k: sub.dmg === 'heal' ? s.drain + 0.25 : s.drain / 2, n: Math.max(1, k.targets ?? 1) }; delete s.drain; } // what a healer drains goes to the others (one that leeches already gives half as much again)
  if (sub.dmg === 'none' && s.strike) { s.blast = { k: s.strike.k * 0.8, r: 0 }; delete s.strike; s.charge = 'time'; s.sp = 12; }
  memo.set(key, s); return s;
}

const pc = (n: number) => `${Math.round(n)}%`;
/** A 기술 in words. */
export function skillText(s: Skill, sub: Sub): string {
  const out: string[] = [], rd: string[] = [];
  if (s.slot === 1) return `${sub.dmg === 'heal' ? '회복' : sub.dmg === 'spec' ? '특수 공격' : sub.dmg === 'none' ? '공격하지 않음' : '물리 공격'} (${sub.int}초마다)`;
  if (s.ail) rd.push(`${AIL_KO[s.ail[0]]} 수치 +${s.ail[1]}`); if (s.stun) rd.push(`${r1(s.stun)}초 멈춤`); if (s.slow) rd.push(`${r1(s.slow[1])}초 동안 ${pc(s.slow[0] * 100)} 느려짐`); if (s.push) rd.push('밀어냄'); if (s.pull) rd.push('끌어옴');
  if (s.down) rd.push(`${r1(s.down.t)}초 동안 ${[s.down.atk ? `공격 -${pc(s.down.atk)}` : '', s.down.def ? `방어 -${pc(s.down.def)}` : '', s.down.res ? `특수방어 -${s.down.res}` : ''].filter(Boolean).join(' · ')}`);
  if (s.strike) out.push(`다음 공격이 공격력의 ${pc(s.strike.k * 100)}${s.strike.hits > 1 ? ` × ${s.strike.hits}번` : ''}${s.strike.all ? ', 범위 안의 모든 적에게' : s.strike.n ? `, 적 ${s.strike.n + 1}마리에게` : ''}`);
  if (s.blast) { const who = s.blast.at === 'foe' ? '가장 앞선 적과 그 둘레의 적에게' : s.blast.n === 1 ? '가장 앞선 적 하나에게' : s.blast.n ? `막고 있는 적부터 범위 안의 적 ${s.blast.n}마리에게` : `${s.blast.r ? '둘레' : '범위 안'}의 모든 적에게`; out.push(s.blast.k > 0 ? `${who} 공격력의 ${pc(s.blast.k * 100)}` : who); }
  if (s.trap) out.push(`범위 안의 길 위에 덫을 놓음 (공격력의 ${pc(s.trap.k * 100)}, ${s.trap.uses}번, 배치 코스트 ${s.trap.cost})`);
  if (rd.length && (s.strike || s.blast || s.trap)) out[out.length - 1] += ` (${rd.join(', ')})`;
  if (s.heal) out.push(s.heal.who === 'self' ? `자신의 HP ${pc(s.heal.pct * 100)} 회복` : `범위 안의 아군 ${s.heal.n > 1 ? `${s.heal.n}마리를` : '하나를'} 공격력의 ${pc(s.heal.k * 100)}만큼 회복`);
  if (s.cleanse) out.push('쌓인 상태 이상 수치를 덜어 줌'); if (s.gain) out.push(`배치 코스트 +${s.gain}`);
  if (s.up) { const u = s.up, l = [u.on ? '공격을 시작함' : '', u.atk ? `공격 ${u.atk > 0 ? '+' : ''}${pc(u.atk)}` : '', u.def ? `방어 ${u.def > 0 ? '+' : ''}${pc(u.def)}` : '', u.res ? `특수방어 +${u.res}` : '', u.aspd ? `공격 속도 +${pc(u.aspd)}` : '', u.targets ? `한 번에 ${u.targets + 1}마리` : '', u.range ? '범위 +1칸' : '', u.regen ? `초당 HP ${u.regen}% 회복` : '', u.dr ? `받는 피해 -${pc(u.dr * 100)}` : '', u.dodge ? `${pc(u.dodge * 100)} 회피` : '', u.crit ? `급소 +${pc(u.crit)}` : '', u.thorns ? '때린 적에게 되돌려 줌' : '', u.taunt ? '멀리서 쏘는 적이 자신을 먼저 노림' : '', u.spec ? '평타가 특수 공격이 됨' : '', u.healMode ? '평타 대신 아군을 회복' : '', u.noBlock ? '막지 않음' : '', u.gain ? `배치 코스트 +${u.gain}` : ''].filter(Boolean);
    if (l.length) out.push(`${r1(s.dur)}초 동안 ${s.ally ? '자신과 범위 안의 아군이 ' : ''}${l.join(', ')}`); }
  if (s.give) out.push(`준 피해의 ${pc(s.give.k * 100)}만큼 범위 안의 아군 ${s.give.n > 1 ? `${s.give.n}마리를` : '하나를'} ${sub.k.leech ? '더 ' : ''}회복`);
  if (s.drain) out.push(`준 피해의 ${pc(s.drain * SELF_DRAIN * 100)}만큼 자신을 회복`); if (s.recoil && !s.blast) out.push(`자신의 HP ${pc(s.recoil * 100)}를 씀`);
  if (!out.length && rd.length) out.push(rd.join(', '));
  const how = s.charge === 'atk' ? `공격 ${s.sp}번마다` : s.charge === 'hit' ? `${s.sp}번 맞을 때마다` : `${s.sp}초마다`;
  return `${out.join('. ')}. (${how}${s.slot === 2 ? ' 저절로' : s.slot === 4 ? ', 직접 사용' : ''})`;
}
export const skillName = (s: Skill) => koMove(s.move);
