// Tera Raid battle, Scarlet/Violet style and in real time: four trainers (empty seats filled by bots)
// fight the same boss at once, each on their own clock. Every action is an instant 1-vs-1 turn
// against a copy of the boss (which answers that trainer); the boss's HP is one shared pool.
// On top of that: 10-minute limit, faint penalties, shields, cheers, the Tera Orb and boss actions.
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
const HP_MULT: Record<RaidBoss['stars'], number> = { 1: 3, 2: 4, 3: 6, 4: 8, 5: 14, 6: 32, 7: 48 };
/** Time limit like the games (10 minutes), shorter for easy raids so they stay snappy. */
export const RAID_MS: Record<RaidBoss['stars'], number> = { 1: 300_000, 2: 360_000, 3: 480_000, 4: 600_000, 5: 600_000, 6: 600_000, 7: 600_000 };
const CHEERS = 3;
const ORB = 3; // actions needed to charge the Tera Orb
const FAINT_PENALTY = 0.08; // share of the whole time limit lost when a Pokemon faints
const REVIVE_MS = 5000;
const BOSS_ACTION_MS = 45_000;
/** How long a trainer is busy after acting (their turn plays out). */
const actionMs = (lines: number) => Math.min(6000, 1400 + lines * 650);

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
  down: boolean; // fainted, coming back shortly
  busyUntil: number; // their turn is still playing out
  cheers: number;
  orb: number; // 0..ORB
  tera: boolean;
  teraType: string;
  moves: { id: string; pp: number; maxpp: number; disabled: boolean }[];
}
export interface LogLine {
  id: number;
  seat: string | null; // null = boss / everyone
  text: string;
}
export interface RaidView {
  boss: { species: string; level: number; teraType: string; stars: RaidBoss['stars']; hp: number; maxhp: number; shield: number; shieldMax: number };
  members: MemberView[];
  startedAt: number;
  endsAt: number;
  phase: 'fight' | 'won' | 'lost';
  max?: boolean;
  log: LogLine[];
  version: number;
}

interface Seat extends RaidMember {
  sim: BattleSession;
  downUntil: number; // 0 = up
  busyUntil: number;
  nextBotAt: number;
  cheers: number;
  orb: number;
  tera: boolean;
}

/** Real-time raid: every trainer acts on their own clock; each action is an instant 1-vs-1 turn. */
export class RaidEngine {
  boss: RaidBoss;
  private seats: Seat[] = [];
  private poolMax: number;
  private baseHp: number;
  private pool: number;
  private shield = 0;
  private shieldMax = 0;
  private shieldsRaised = 0;
  private rng: Rng;
  private lastBossAction: number;
  private logId = 0;
  startedAt: number;
  endsAt: number;
  log: LogLine[] = [];
  phase: RaidView['phase'] = 'fight';
  version = 0;

  /** Dynamax rules (피라미드 탐사, game/pyramid.ts): the boss is Dynamaxed, a full gauge lets you Dynamax instead of Terastallize. */
  max: boolean;

  constructor(boss: RaidBoss, members: RaidMember[], now = Date.now(), seed = now, opts: { max?: boolean; ms?: number } = {}) {
    this.boss = boss;
    this.max = !!opts.max;
    this.rng = new Rng(seed);
    const base = maxHp(raidMon(boss));
    this.baseHp = base;
    this.poolMax = this.pool = base * HP_MULT[boss.stars];
    this.startedAt = now;
    this.endsAt = now + (opts.ms ?? RAID_MS[boss.stars]);
    this.lastBossAction = now;
    for (const m of members.slice(0, RAID_SIZE)) {
      this.seats.push({ ...m, sim: this.newSim(m.mon), downUntil: 0, busyUntil: now + 1500, nextBotAt: now + 2000 + this.rng.int(0, 2500), cheers: CHEERS, orb: 0, tera: false });
    }
    this.say(null, this.max ? `${iga(koSpecies(boss.species))} 다이맥스의 힘으로 거대해졌다!` : `테라 레이드 배틀 시작! ${iga(koSpecies(boss.species))} 테라스탈 오라를 두르고 있다!`);
  }

  private say(seat: string | null, text: string) {
    this.log.push({ id: ++this.logId, seat, text });
    if (this.log.length > 40) this.log.shift();
  }

  /** A fresh 1-vs-1 battle: this member's Pokemon against the (already terastallized) boss sharing the pool. */
  private newSim(mon: Mon): BattleSession {
    const me = structuredClone(mon);
    healMon(me);
    const sim = new BattleSession({ player: [me], enemy: [raidMon(this.boss)], gimmicks: { mega: false, z: false, dmax: this.max, tera: !this.max }, enemyGimmicks: true, seed: this.rng.int(1, 2 ** 30), kind: 'wild' });
    const b = sim.side('p2').active[0]!;
    if (this.max) {
      b.addVolatile('dynamax');   // its moves become Max Moves
      sim.side('p2').dynamaxUsed = true;
    } else {
      sim.battle.actions.terastallize(b);
      (b as unknown as { canTerastallize: string | null }).canTerastallize = null;
    }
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
  private hpFrac(s: Seat) {
    const p = this.monOf(s);
    return p && !p.fainted ? p.hp / p.maxhp : 0;
  }

  /** Can this trainer act right now? */
  ready(id: string, now = Date.now()) {
    const s = this.seats.find(x => x.id === id);
    return !!s && this.phase === 'fight' && !s.downUntil && now >= s.busyUntil;
  }

  /** A trainer acts: resolves immediately. */
  act(id: string, action: RaidAction, now = Date.now()): boolean {
    const s = this.seats.find(x => x.id === id);
    if (!s || !this.ready(id, now)) return false;
    if (action.kind === 'cheer') {
      if (s.cheers <= 0) return false;
      this.cheer(s, action.cheer);
      s.orb = Math.min(ORB, s.orb + 1);
      s.busyUntil = now + actionMs(1);
    } else {
      const lines = this.attack(s, action, now);
      s.busyUntil = now + actionMs(lines);
    }
    this.afterAction(now);
    this.version++;
    return true;
  }

  private cheer(s: Seat, c: Cheer) {
    s.cheers--;
    if (c === 'atk') {
      this.say(s.id, `${s.name}: "다 같이 공격하자!" 모두의 공격과 특수공격이 올라갔다!`);
      for (const t of this.seats) if (!t.downUntil) this.monOf(t)?.boostBy({ atk: 1, spa: 1 });
    } else if (c === 'def') {
      this.say(s.id, `${s.name}: "다 같이 버티자!" 모두의 방어와 특수방어가 올라갔다!`);
      for (const t of this.seats) if (!t.downUntil) this.monOf(t)?.boostBy({ def: 1, spd: 1 });
    } else {
      this.say(s.id, `${s.name}: "다 같이 회복하자!" 모두의 체력이 회복되었다!`);
      for (const t of this.seats) {
        const p = this.monOf(t);
        if (p && !p.fainted) {
          p.sethp(Math.min(p.maxhp, p.hp + Math.ceil(p.maxhp / 2)));
          p.cureStatus(true);
        }
      }
    }
  }

  /** One full turn of this trainer's own battle against the boss. Returns how many lines were shown. */
  private attack(s: Seat, action: Extract<RaidAction, { kind: 'move' }>, now: number): number {
    const boss = this.bossOf(s);
    boss.hp = this.pool;
    const before = this.pool;
    const req = s.sim.request('p1') as { active?: { moves: { disabled?: boolean; pp: number }[]; canTerastallize?: string; canDynamax?: boolean }[] } | null;
    const act = req?.active?.[0];
    let slot = action.slot;
    if (!act?.moves[slot] || act.moves[slot].disabled || act.moves[slot].pp <= 0) slot = Math.max(0, act?.moves.findIndex(m => !m.disabled && m.pp > 0) ?? 0);
    const tera = !!action.tera && s.orb >= ORB && !s.tera && (this.max ? !!act?.canDynamax : !!act?.canTerastallize);
    const mine: SlotChoice = { kind: 'move', slot, gimmick: tera ? (this.max ? 'dynamax' : 'terastallize') : undefined };
    const turn = s.sim.battle.turn;
    if (s.sim.submit('p1', [mine])) s.sim.submit('p1', [{ kind: 'move', slot: 0 }]);
    // The boss answers this trainer's move (it is already terastallized, so no gimmicks).
    const bc = chooseAI(s.sim, 'p2', this.rng, 3).map(c => (c.kind === 'move' ? { ...c, gimmick: undefined } : c));
    if (s.sim.submit('p2', bc)) s.sim.submit('p2', [{ kind: 'move', slot: 0 }]);
    // Both refused (a move Taunt, Encore or Imprison forbids...): the simulator picks, so this seat's turn never hangs.
    if (s.sim.battle.turn === turn) for (const sd of ['p1', 'p2'] as const) if (!s.sim.ended && s.sim.request(sd) && !s.sim.side(sd).isChoiceDone()) s.sim.autoChoose(sd);
    if (tera) {
      s.tera = true;
      s.orb = 0;
    }
    let shown = 0;
    const name = (sd: string) => (sd === 'p1' ? `${s.name}의 ${koSpecies(s.mon.species)}` : koSpecies(this.boss.species));
    for (const ev of parseLog(s.sim.takeLog(), sd => name(sd), 'p1')) {
      if (ev.t !== 'msg' || ev.text.startsWith('상대') || ev.text.endsWith('쓰러졌다!')) continue;
      this.say(s.id, ev.text.replace(/^야생 /, ''));
      shown++;
    }
    // Damage goes to the shared pool; one hit takes at most a normal Pokemon's worth (no Super Fang tricks),
    // and only a fifth while a shield is up.
    let dealt = Math.min(this.baseHp, before - Math.max(0, boss.fainted ? 0 : boss.hp));
    if (dealt > 0) {
      s.orb = Math.min(ORB, s.orb + 1);
      if (this.shield > 0) {
        dealt = Math.round(dealt * 0.2);
        this.shield = Math.max(0, this.shield - (s.tera ? 3 : 1));
        if (this.shield === 0) {
          dealt += Math.round(this.poolMax * 0.08);
          this.say(null, '보스의 실드가 깨졌다! 큰 피해를 입었다!');
        }
      }
    }
    this.pool = Math.max(0, Math.min(this.poolMax, before - dealt));
    if (boss.fainted && this.pool > 0) {
      // This member's battle ended on a capped knockout: keep going with their HP.
      const hp = this.monOf(s)?.hp ?? 0;
      s.sim = this.newSim(s.mon);
      const p = this.monOf(s);
      if (p && hp > 0) p.hp = Math.min(p.maxhp, hp);
    } else if (this.monOf(s)?.fainted || s.sim.ended) {
      s.downUntil = now + REVIVE_MS;
      const lost = Math.round((this.endsAt - this.startedAt) * FAINT_PENALTY);
      this.endsAt -= lost;
      this.say(s.id, `${s.name}의 ${eun(koSpecies(s.mon.species))} 쓰러졌다! 남은 시간이 ${Math.round(lost / 1000)}초 줄었다...`);
    }
    return shown;
  }

  /** Shields, win check. */
  private afterAction(now: number) {
    const thresholds = this.boss.stars >= 6 ? [0.5, 0.25] : this.boss.stars >= 3 ? [0.5] : [];
    const next = thresholds[this.shieldsRaised];
    // Like the games, a shield also comes up once enough time has passed even if HP is still high.
    const timeShield = this.boss.stars >= 5 && this.shieldsRaised === 0 && now - this.startedAt > (this.endsAt - this.startedAt) * 0.45;
    if (next !== undefined && this.shield === 0 && this.pool > 0 && (this.pool < this.poolMax * next || timeShield)) {
      this.shieldsRaised++;
      this.shield = this.shieldMax = this.boss.stars * 2;
      for (const s of this.seats) this.monOf(s)?.clearBoosts();
      this.say(null, `${iga(koSpecies(this.boss.species))} 실드를 펼쳤다! 모두의 능력 변화가 원래대로 돌아왔다!`);
    }
    if (this.pool <= 0 && this.phase === 'fight') {
      this.phase = 'won';
      this.say(null, `${iga(koSpecies(this.boss.species))} 쓰러졌다! 레이드 성공!`);
    }
  }

  /** A trainer who left: a bot plays their seat from now on. */
  autopilot(id: string, now = Date.now()) {
    const s = this.seats.find(s => s.id === id);
    if (!s || s.bot) return;
    s.bot = true;
    s.nextBotAt = now + 1000;
    this.version++;
  }

  /** A trainer whose seat a bot took (they dropped out) plays it again. */
  release(id: string) {
    const s = this.seats.find(s => s.id === id);
    if (!s || !s.bot) return;
    s.bot = false;
    this.version++;
  }

  /** Clock: bots act, fainted Pokemon return, boss actions, time limit. Call a few times per second. */
  tick(now = Date.now()) {
    if (this.phase !== 'fight') return;
    let changed = false;
    if (now >= this.endsAt) {
      this.phase = 'lost';
      this.say(null, '시간이 다 되었다... 레이드에 실패했다.');
      this.version++;
      return;
    }
    for (const s of this.seats) {
      if (s.downUntil && now >= s.downUntil) {
        s.downUntil = 0;
        s.sim = this.newSim(s.mon);
        s.busyUntil = now + 800;
        this.say(s.id, `${s.name}의 ${iga(koSpecies(s.mon.species))} 다시 싸움에 나섰다!`);
        changed = true;
      }
    }
    if (now - this.lastBossAction >= BOSS_ACTION_MS) {
      this.lastBossAction = now;
      this.bossAction();
      changed = true;
    }
    for (const s of this.seats) {
      if (!s.bot || now < s.nextBotAt || !this.ready(s.id, now)) continue;
      s.nextBotAt = now + 2500 + this.rng.int(0, 3500);
      this.act(s.id, this.botChoice(s), now);
      if (this.phase !== 'fight') return;
    }
    if (changed) this.version++;
  }

  /** Between-turn boss actions as in the games. */
  private bossAction() {
    const any = this.seats.some(s => Object.values(this.bossOf(s).boosts).some(v => v < 0));
    for (const s of this.seats) {
      const b = this.bossOf(s);
      for (const k of Object.keys(b.boosts) as (keyof typeof b.boosts)[]) if (b.boosts[k] < 0) b.boosts[k] = 0;
    }
    if (any) this.say(null, `${eun(koSpecies(this.boss.species))} 자신의 능력 저하를 원래대로 되돌렸다!`);
    if (this.boss.stars >= 5) {
      for (const s of this.seats) if (!s.tera) s.orb = Math.max(0, s.orb - 1);
      this.say(null, `${iga(koSpecies(this.boss.species))} 모두의 ${this.max ? '다이맥스 에너지' : '테라스탈 오브 에너지'}를 빼앗았다!`);
    }
    if (this.boss.stars >= 6) {
      for (const s of this.seats) this.monOf(s)?.clearBoosts();
      this.say(null, `${iga(koSpecies(this.boss.species))} 모두의 능력 변화를 없애 버렸다!`);
    }
  }

  private botChoice(s: Seat): RaidAction {
    const hurt = this.seats.filter(x => !x.downUntil && this.hpFrac(x) < 0.4).length;
    if (s.cheers > 0 && hurt >= 2 && this.rng.chance(0.5)) return { kind: 'cheer', cheer: 'heal' };
    if (s.cheers > 0 && Date.now() - this.startedAt < 15_000 && this.rng.chance(0.25)) return { kind: 'cheer', cheer: this.rng.chance(0.6) ? 'atk' : 'def' };
    const c = chooseAI(s.sim, 'p1', this.rng, 3)[0];
    return { kind: 'move', slot: c && c.kind === 'move' ? c.slot : 0, tera: s.orb >= ORB && !s.tera };
  }

  view(): RaidView {
    return {
      boss: { species: this.boss.species, level: this.boss.level, teraType: this.boss.teraType, stars: this.boss.stars, hp: this.pool, maxhp: this.poolMax, shield: this.shield, shieldMax: this.shieldMax },
      members: this.seats.map(s => {
        const p = this.monOf(s);
        const req = s.sim.request('p1') as { active?: { moves: { id: string; pp: number; maxpp: number; disabled?: boolean }[] }[] } | null;
        return {
          id: s.id, name: s.name, bot: s.bot, species: s.mon.species, shiny: s.mon.shiny, level: s.mon.level,
          hp: p && !p.fainted ? p.hp : 0, maxhp: p?.maxhp ?? 1, down: !!s.downUntil, busyUntil: s.busyUntil, cheers: s.cheers, orb: s.orb, tera: s.tera, teraType: s.mon.teraType,
          moves: (req?.active?.[0]?.moves ?? s.mon.moves.map(m => ({ id: m.id, pp: m.pp, maxpp: m.pp }))).map(m => ({ id: Dex.moves.get(m.id).id, pp: m.pp, maxpp: m.maxpp, disabled: !!(m as { disabled?: boolean }).disabled })),
        };
      }),
      startedAt: this.startedAt,
      endsAt: this.endsAt,
      phase: this.phase,
      max: this.max,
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
