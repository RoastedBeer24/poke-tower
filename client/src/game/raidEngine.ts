// Tera Raid battle, Scarlet/Violet style: four trainers (empty seats filled by bots) each fight the
// same boss at once. Every participant has their own 1-vs-1 simulator battle against a copy of the
// boss; the boss's HP is one shared pool that all four simulations draw from. On top of that come
// the raid rules: time limit, shields, cheers, the Tera Orb and coming back after fainting.
import type { Mon } from './types';
import { BattleSession, type SlotChoice } from './battle/engine';
import { chooseAI } from './battle/ai';
import { parseLog } from './battle/text';
import { Rng } from './rng';
import { koSpecies, Dex, species, TYPES } from './dex';
import { healMon, createMon, maxHp } from './mon';
import { eun, iga } from './battle/josa';
import type { RaidBoss } from './raid';
import { raidMon } from './raid';
import { ALL_SPECIES, isLegendary, evolveForLevel } from './dex';

export const RAID_SIZE = 4;
/** Boss HP compared to a normal Pokemon of its level (four attackers). */
const HP_MULT: Record<RaidBoss['stars'], number> = { 1: 3, 2: 4, 3: 6, 4: 8, 5: 12, 6: 22, 7: 26 };
const ROUNDS: Record<RaidBoss['stars'], number> = { 1: 10, 2: 10, 3: 11, 4: 12, 5: 13, 6: 13, 7: 15 };
const CHEERS = 3;
const ORB = 3; // attacks needed to charge the Tera Orb

export type Cheer = 'atk' | 'def' | 'heal';
export type RaidAction = { kind: 'move'; slot: number; tera?: boolean } | { kind: 'cheer'; cheer: Cheer };

export interface RaidMember {
  id: string;
  name: string;
  bot: boolean;
  mon: Mon;
}
export interface MemberView {
  id: string;
  name: string;
  bot: boolean;
  species: string;
  shiny: boolean;
  level: number;
  hp: number;
  maxhp: number;
  down: boolean; // fainted, back next round
  cheers: number;
  orb: number; // 0..ORB
  tera: boolean;
  teraType: string;
  moves: { id: string; pp: number; maxpp: number; disabled: boolean }[];
  chosen: boolean;
}
export interface RaidView {
  boss: { species: string; level: number; teraType: string; stars: RaidBoss['stars']; hp: number; maxhp: number; shield: number; shieldMax: number };
  members: MemberView[];
  round: number;
  maxRounds: number;
  phase: 'choose' | 'won' | 'lost';
  log: string[];
  version: number;
}

interface Seat extends RaidMember {
  sim: BattleSession;
  down: boolean;
  cheers: number;
  orb: number;
  tera: boolean;
  action?: RaidAction;
}

export class RaidEngine {
  boss: RaidBoss;
  private seats: Seat[] = [];
  private poolMax: number;
  private baseHp: number;
  private pool: number;
  private shield = 0;
  private shieldMax = 0;
  private shieldsRaised = 0;
  private round = 1;
  private maxRounds: number;
  private rng: Rng;
  private atkCheer = 0; // rounds left
  private defCheer = 0;
  private faintDebt = 0;
  log: string[] = [];
  phase: RaidView['phase'] = 'choose';
  version = 0;

  constructor(boss: RaidBoss, members: RaidMember[], seed = Date.now()) {
    this.boss = boss;
    this.rng = new Rng(seed);
    const base = maxHp(raidMon(boss));
    this.baseHp = base;
    this.poolMax = this.pool = base * HP_MULT[boss.stars];
    this.maxRounds = ROUNDS[boss.stars];
    for (const m of members.slice(0, RAID_SIZE)) this.seats.push({ ...m, sim: this.newSim(m.mon), down: false, cheers: CHEERS, orb: 0, tera: false });
    this.log = [`테라 레이드 배틀 시작! ${iga(koSpecies(boss.species))} 테라스탈 오라를 두르고 있다!`];
  }

  /** A fresh 1-vs-1 battle: this member's Pokemon against the (already terastallized) boss sharing the pool. */
  private newSim(mon: Mon): BattleSession {
    const me = structuredClone(mon);
    healMon(me);
    const sim = new BattleSession({ player: [me], enemy: [raidMon(this.boss)], gimmicks: { mega: false, z: false, dmax: false, tera: true }, enemyGimmicks: true, seed: this.rng.int(1, 2 ** 30), kind: 'wild' });
    const b = sim.side('p2').active[0]!;
    sim.battle.actions.terastallize(b);
    (b as unknown as { canTerastallize: string | null }).canTerastallize = null;
    b.baseMaxhp = b.maxhp = this.poolMax;
    b.hp = this.pool;
    sim.takeLog();
    return sim;
  }

  private bossOf(s: Seat) {
    return s.sim.side('p2').active[0]!;
  }
  private monOf(s: Seat) {
    return s.sim.side('p1').active[0];
  }

  choose(id: string, action: RaidAction) {
    const s = this.seats.find(x => x.id === id);
    if (!s || this.phase !== 'choose' || s.down) return false;
    if (action.kind === 'cheer' && s.cheers <= 0) return false;
    s.action = action;
    return true;
  }
  /** Seats that still need to pick this round (humans only; bots pick automatically). */
  waiting(): string[] {
    return this.seats.filter(s => !s.bot && !s.down && !s.action).map(s => s.id);
  }

  /** Bots (and humans who ran out of time) pick an action. */
  autoChoose(onlyBots = true) {
    for (const s of this.seats) {
      if (s.action || s.down || (onlyBots && !s.bot)) continue;
      const hurt = this.seats.filter(x => !x.down && this.hpFrac(x) < 0.4).length;
      if (s.cheers > 0 && hurt >= 2 && this.rng.chance(0.5)) s.action = { kind: 'cheer', cheer: 'heal' };
      else if (s.cheers > 0 && this.round === 1 && this.rng.chance(0.3)) s.action = { kind: 'cheer', cheer: this.rng.chance(0.6) ? 'atk' : 'def' };
      else {
        const c = chooseAI(s.sim, 'p1', this.rng, 3)[0];
        s.action = { kind: 'move', slot: c && c.kind === 'move' ? c.slot : 0, tera: s.orb >= ORB && !s.tera };
      }
    }
  }

  private hpFrac(s: Seat) {
    const p = this.monOf(s);
    return p && !p.fainted ? p.hp / p.maxhp : 0;
  }

  /** Resolve one round once everyone has chosen. */
  resolve() {
    if (this.phase !== 'choose') return;
    this.autoChoose(false);
    const msgs: string[] = [];
    // Cheers first, like in the games.
    for (const s of this.seats) {
      if (s.action?.kind !== 'cheer') continue;
      s.cheers--;
      const who = s.name;
      if (s.action.cheer === 'atk') {
        this.atkCheer = 2;
        msgs.push(`${who}: "다 같이 공격하자!" 모두의 공격과 특수공격이 올라갔다!`);
        for (const t of this.seats) if (!t.down) this.monOf(t)?.boostBy({ atk: 1, spa: 1 });
      } else if (s.action.cheer === 'def') {
        this.defCheer = 2;
        msgs.push(`${who}: "다 같이 버티자!" 모두의 방어와 특수방어가 올라갔다!`);
        for (const t of this.seats) if (!t.down) this.monOf(t)?.boostBy({ def: 1, spd: 1 });
      } else {
        msgs.push(`${who}: "다 같이 회복하자!" 모두의 체력이 회복되었다!`);
        for (const t of this.seats) {
          const p = this.monOf(t);
          if (p && !p.fainted) {
            p.sethp(Math.min(p.maxhp, p.hp + Math.ceil(p.maxhp / 2)));
            p.cureStatus(true);
          }
        }
      }
    }
    // Then every attacker's own battle advances one turn against the shared boss.
    for (const s of this.seats) {
      if (s.down || s.action?.kind !== 'move' || this.pool <= 0) continue;
      const boss = this.bossOf(s);
      boss.hp = this.pool;
      const before = this.pool;
      const req = s.sim.request('p1') as { active?: { moves: { disabled?: boolean; pp: number }[]; canTerastallize?: string }[] } | null;
      const act = req?.active?.[0];
      let slot = s.action.slot;
      if (!act?.moves[slot] || act.moves[slot].disabled || act.moves[slot].pp <= 0) slot = Math.max(0, act?.moves.findIndex(m => !m.disabled && m.pp > 0) ?? 0);
      const tera = !!s.action.tera && s.orb >= ORB && !s.tera && !!act?.canTerastallize;
      const mine: SlotChoice = { kind: 'move', slot, gimmick: tera ? 'terastallize' : undefined };
      if (s.sim.submit('p1', [mine])) s.sim.submit('p1', [{ kind: 'move', slot: 0 }]);
      // In the games the boss acts about as often as each single trainer, not against all four every
      // turn, so each trainer is only targeted half the time: otherwise its hit on them is undone.
      const targeted = this.rng.chance(0.5);
      const meP = this.monOf(s)!;
      const keep = { hp: meP.hp, status: meP.status };
      // The boss is already terastallized, so drop any gimmick the AI asks for.
      const bc = chooseAI(s.sim, 'p2', this.rng, 3).map(c => (c.kind === 'move' ? { ...c, gimmick: undefined } : c));
      if (s.sim.submit('p2', bc)) s.sim.submit('p2', [{ kind: 'move', slot: 0 }]);
      if (tera) {
        s.tera = true;
        s.orb = 0;
      }
      let untargetedKo = false;
      if (!targeted && meP.hp < keep.hp) {
        if (meP.fainted || s.sim.ended) untargetedKo = true;
        else {
          meP.hp = keep.hp;
          if (!keep.status) meP.cureStatus(true);
        }
      }
      const lines = s.sim.takeLog();
      const name = (sd: string) => (sd === 'p1' ? `${s.name}의 ${koSpecies(s.mon.species)}` : koSpecies(this.boss.species));
      for (const ev of parseLog(lines, sd => name(sd), 'p1')) {
        if (ev.t !== 'msg' || ev.text.startsWith('상대') || ev.text.endsWith('쓰러졌다!')) continue;
        // When the boss was not aiming at this trainer, only show what the trainer did.
        if (!targeted && !ev.text.includes(s.name)) continue;
        msgs.push(ev.text.replace(/^야생 /, ''));
      }
      // Damage this battle did to the boss goes to the shared pool (reduced while a shield is up).
      // One hit can take at most a normal Pokemon's worth of HP (stops Super Fang-style moves from
      // deleting half of the raid boss).
      let dealt = Math.min(this.baseHp, before - Math.max(0, boss.fainted ? 0 : boss.hp));
      if (dealt > 0) {
        s.orb = Math.min(ORB, s.orb + 1);
        if (this.shield > 0) {
          dealt = Math.round(dealt * 0.2);
          this.shield = Math.max(0, this.shield - (s.tera ? 3 : 1));
          if (this.shield === 0) {
            const burst = Math.round(this.poolMax * 0.08);
            dealt += burst;
            msgs.push('보스의 실드가 깨졌다! 큰 피해를 입었다!');
          }
        }
      }
      this.pool = Math.max(0, Math.min(this.poolMax, before - dealt));
      if (untargetedKo && !boss.fainted) {
        // The boss's hit did not count for this trainer: carry on with the HP they had.
        s.sim = this.newSim(s.mon);
        const p = this.monOf(s);
        if (p) p.hp = Math.min(p.maxhp, keep.hp);
      } else if (boss.fainted && this.pool > 0) {
        // This member's battle ended on a (capped) knockout: start it again, keeping their HP.
        const hp = this.monOf(s)?.hp ?? 0;
        s.sim = this.newSim(s.mon);
        const p = this.monOf(s);
        if (p && hp > 0) p.hp = Math.min(p.maxhp, hp);
      } else if (this.monOf(s)?.fainted || s.sim.ended) {
        s.down = true;
        // Every faint costs half a round of the time limit.
        this.faintDebt += 0.5;
        if (this.faintDebt >= 1) {
          this.faintDebt -= 1;
          this.maxRounds = Math.max(this.round, this.maxRounds - 1);
        }
        msgs.push(`${s.name}의 ${eun(koSpecies(s.mon.species))} 쓰러졌다! 남은 시간이 줄어든다...`);
      }
    }
    for (const s of this.seats) s.action = undefined;
    // Shields: at half HP on ★3+, and again at a quarter on ★6-7. Raising one wipes everyone's boosts.
    const thresholds = this.boss.stars >= 6 ? [0.5, 0.25] : this.boss.stars >= 3 ? [0.5] : [];
    const next = thresholds[this.shieldsRaised];
    if (next !== undefined && this.shield === 0 && this.pool > 0 && this.pool < this.poolMax * next) {
      this.shieldsRaised++;
      this.shield = this.shieldMax = this.boss.stars * 2;
      for (const s of this.seats) this.monOf(s)?.clearBoosts();
      msgs.push(`${iga(koSpecies(this.boss.species))} 실드를 펼쳤다! 모두의 능력 변화가 원래대로 돌아왔다!`);
    }
    // Boss actions between turns (as in the games): shake off its stat drops, and on ★5+ drain Tera Orbs.
    if (this.pool > 0 && this.round % 3 === 0) {
      const any = this.seats.some(s => Object.values(this.bossOf(s).boosts).some(v => v < 0));
      for (const s of this.seats) {
        const b = this.bossOf(s);
        for (const k of Object.keys(b.boosts) as (keyof typeof b.boosts)[]) if (b.boosts[k] < 0) b.boosts[k] = 0;
      }
      if (any) msgs.push(`${eun(koSpecies(this.boss.species))} 자신의 능력 저하를 원래대로 되돌렸다!`);
      if (this.boss.stars >= 5) {
        for (const s of this.seats) if (!s.tera) s.orb = Math.max(0, s.orb - 1);
        msgs.push(`${iga(koSpecies(this.boss.species))} 모두의 테라스탈 오브 에너지를 빼앗았다!`);
      }
      if (this.boss.stars >= 6) {
        for (const s of this.seats) this.monOf(s)?.clearBoosts();
        msgs.push(`${iga(koSpecies(this.boss.species))} 모두의 능력 변화를 없애 버렸다!`);
      }
    }
    if (this.atkCheer) this.atkCheer--;
    if (this.defCheer) this.defCheer--;
    if (this.pool <= 0) {
      this.phase = 'won';
      msgs.push(`${iga(koSpecies(this.boss.species))} 쓰러졌다! 레이드 성공!`);
    } else if (this.round >= this.maxRounds) {
      this.phase = 'lost';
      msgs.push('시간이 다 되었다... 레이드에 실패했다.');
    } else {
      this.round++;
      // Fainted members come back with full HP for the next round.
      for (const s of this.seats) {
        if (!s.down) continue;
        s.down = false;
        s.sim = this.newSim(s.mon);
        msgs.push(`${s.name}의 ${iga(koSpecies(s.mon.species))} 다시 싸움에 나섰다!`);
      }
    }
    this.log = msgs;
    this.version++;
  }

  view(): RaidView {
    return {
      boss: { species: this.boss.species, level: this.boss.level, teraType: this.boss.teraType, stars: this.boss.stars, hp: this.pool, maxhp: this.poolMax, shield: this.shield, shieldMax: this.shieldMax },
      members: this.seats.map(s => {
        const p = this.monOf(s);
        const req = s.sim.request('p1') as { active?: { moves: { id: string; pp: number; maxpp: number; disabled?: boolean }[] }[] } | null;
        return {
          id: s.id, name: s.name, bot: s.bot, species: s.mon.species, shiny: s.mon.shiny, level: s.mon.level,
          hp: p && !p.fainted ? p.hp : 0, maxhp: p?.maxhp ?? 1, down: s.down, cheers: s.cheers, orb: s.orb, tera: s.tera, teraType: s.mon.teraType,
          moves: (req?.active?.[0]?.moves ?? s.mon.moves.map(m => ({ id: m.id, pp: m.pp, maxpp: m.pp }))).map(m => ({ id: Dex.moves.get(m.id).id, pp: m.pp, maxpp: m.maxpp, disabled: !!(m as { disabled?: boolean }).disabled })),
          chosen: !!s.action,
        };
      }),
      round: this.round,
      maxRounds: this.maxRounds,
      phase: this.phase,
      log: this.log,
      version: this.version,
    };
  }
}

/** A helper Pokemon for a bot seat: around the boss's level, strong against its Tera type. */
export function botMon(boss: RaidBoss, rng: Rng): Mon {
  const level = boss.level;
  const pool = ALL_SPECIES.filter(id => {
    const s = species(id);
    if (s.prevo || s.forme || isLegendary(id) || s.isNonstandard) return false;
    return s.types.some(t => Dex.getEffectiveness(t, [boss.teraType]) > 0 && Dex.getImmunity(t, [boss.teraType]));
  });
  const sp = evolveForLevel(rng.pick(pool.length ? pool : ALL_SPECIES), level, a => rng.pick(a));
  const m = createMon(sp, { level, rng });
  m.teraType = rng.pick(species(sp).types.length ? species(sp).types : TYPES);
  return m;
}

export const BOT_NAMES = ['트레이너 하늘', '트레이너 바다', '트레이너 노을', '트레이너 숲', '트레이너 별', '트레이너 산'];
