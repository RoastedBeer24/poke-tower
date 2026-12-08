// 완전 운빨 대전: 랜덤 강화, 증강 교체, doubles 4v4, room rules, 운빨 업적.
import { describe, it, expect } from 'vitest';
import { BattleController, type FeedEvent } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { createMon } from '../src/game/mon';
import { species } from '../src/game/dex';
import { luckTeam } from '../src/game/facility/sets';
import { startFacility, winBattle, pickRentals, loseFacility, recordKey, teamSize, isDoubles } from '../src/game/facility/facility';
import { npcOpponent, namedTrainer, augSwapChoices, applyAugSwap, cleanRules, augSides } from '../src/game/facility/luck';
import { upgradeOptions, rollUpgrade, applyUpgrade } from '../src/game/facility/luckUpgrade';
import { retryUpgrade, type LuckReward } from '../src/game/facility/luck';
import { botTeam } from '../src/game/facility/luckBot';
import { botAugSwap } from '../src/game/facility/luckBot';
import { luckNote, winStats, LUCK_ACH } from '../src/game/facility/luckAch';
import { LuckHost } from '../src/ui/multi/luck';
import type { Meta, Mon } from '../src/game/types';

const G = { mega: true, z: true, dmax: true, tera: true };
function fight(p1: Mon[], p2: Mon[], doubles = false, seed = 7) {
  // A fixed seed: without one, a battle that ends before a Pokemon comes out made the forme checks fail now and then.
  const ctl = new BattleController({ p1, p2, kind: 'trainer', doubles, gimmicks: G, enemyGimmicks: true, ai: { p1: 3, p2: 3 }, seed } as never);
  const evs: FeedEvent[] = [];
  ctl.on((_s, e) => { evs.push(...e); });
  ctl.start();
  const b = (ctl as unknown as { s: { battle: { log: string[]; sides: { pokemon: { baseSpecies: { name: string } }[] }[] } } }).s.battle;
  return { done: ctl.done || evs.some(e => e.t === 'end'), evs, log: b.log.join('\n'), species: b.sides.map(sd => sd.pokemon.map(p => p.baseSpecies.name)) };
}

describe('랜덤 강화', () => {
  const opts = (id: string, item?: string) => upgradeOptions(createMon(id, { level: 50, rng: new Rng(1), item }));
  it('finds every stronger form: Mega, Primal, Gigantamax, Rotom, Bloodmoon, Crowned', () => {
    expect(opts('charizard').map(u => u.form).sort()).toEqual(['charizard', 'charizardmegax', 'charizardmegay']);
    expect(opts('charizard').find(u => u.gmax)).toBeTruthy();
    expect(opts('rotom').length).toBe(5);
    expect(opts('ursaluna').map(u => u.form)).toEqual(['ursalunabloodmoon']);
    expect(opts('kyogre')[0]).toMatchObject({ species: 'kyogre', form: 'kyogreprimal', item: 'blueorb' });
    expect(opts('zacian')[0]).toMatchObject({ species: 'zacian', item: 'rustedsword' });
    expect(opts('pidgey')).toEqual([]);
    // Already holding its stone: nothing left to gain from that form.
    expect(opts('gengar', 'gengarite').filter(u => u.form === 'gengarmega')).toEqual([]);
  });
  it('a miss is about a quarter; the ability never changes; the item becomes the one needed', () => {
    const m = createMon('charizard', { level: 50, rng: new Rng(2), item: 'leftovers', ability: 'hugepower' });
    let miss = 0;
    for (let i = 0; i < 400; i++) {
      const u = rollUpgrade(m, i);
      if (!u) { miss++; continue; }
      const after = applyUpgrade(m, u);
      expect(after.ability).toBe('hugepower');
      expect(after.upgraded).toBe(true);
      if (!u.gmax) expect(after.item).toMatch(/charizardite/);
      else expect(after.item).toBe('leftovers');
    }
    expect(miss / 400).toBeGreaterThan(0.17);
    expect(miss / 400).toBeLessThan(0.33);
  });
  it('a miss can be retried with a 행운 코인: a fresh roll each time; bots keep trying until one hits', () => {
    const m = createMon('charizard', { level: 50, rng: new Rng(2) });
    // find a reward whose first roll missed
    let seed = 0;
    while (rollUpgrade(m, seed)) seed++;
    let r: LuckReward = { kind: 'upgrade', i: 0, upgrade: null, tried: true };
    let hits = 0;
    for (let k = 0; k < 40; k++) { r = retryUpgrade(r, m, seed); expect(r.tried).toBe(false); expect(r.retries).toBe(k + 1); if (r.upgrade) hits++; }
    expect(hits).toBeGreaterThan(20);
    // Bots: over a long tournament a Pokemon that can upgrade nearly always ends upgraded (a miss is not the end).
    let up = 0;
    for (let i = 0; i < 30; i++) if (botTeam(new Rng(i), 5, 50).some(x => x.upgraded)) up++;
    expect(up).toBeGreaterThan(10);
  });
  it('upgraded Pokemon battle: Mega Evolution, Primal Reversion, Gigantamax, new formes', () => {
    const mk = (id: string, u: (us: ReturnType<typeof upgradeOptions>) => ReturnType<typeof upgradeOptions>[number]) => {
      const m = createMon(id, { level: 50, rng: new Rng(3) });
      return applyUpgrade(m, u(upgradeOptions(m)));
    };
    const team = [
      mk('charizard', us => us.find(u => u.form === 'charizardmegay')!),
      mk('kyogre', us => us[0]!),
      mk('rotom', us => us.find(u => u.form === 'rotomwash')!),
    ];
    const foe = [mk('venusaur', us => us.find(u => u.gmax)!), mk('ursaluna', us => us[0]!), mk('giratina', us => us[0]!)];
    expect(team[2]!.species).toBe('rotomwash');
    expect(foe[2]!.species).toBe('giratinaorigin');
    const r = fight(team, foe);
    expect(r.done).toBe(true);
    expect(r.log).toMatch(/Kyogre-Primal/);
    expect(r.species[0]).toContain('Rotom-Wash');
    expect(r.species[1]).toContain('Giratina-Origin');
    expect(r.species[1]).toContain('Ursaluna-Bloodmoon');
  });
  it('bots try it too, at most once a tournament', () => {
    let up = 0;
    for (let s = 0; s < 40; s++) {
      const op = npcOpponent(s, 4, namedTrainer(s, 4), 50);
      const n = op.team.filter(m => m.upgraded).length;
      expect(n).toBeLessThanOrEqual(1);
      up += n;
    }
    expect(up).toBeGreaterThan(0);
    // Room rule off: never.
    for (let s = 0; s < 20; s++) expect(npcOpponent(s, 4, namedTrainer(s, 4), 50, 0, { upgrade: false }).team.some(m => m.upgraded)).toBe(false);
  });
});

describe('증강 교체', () => {
  it('only for one of the same tier that you do not have yet', () => {
    expect(augSwapChoices('s19:2', ['s20:2', 's21:1', 's19:2', 'e03:2'], ['s19:2', 'e03:3'])).toEqual(['s20:2']);
    expect(applyAugSwap(['a:1', 'b:2'], 'b:2', 'c:2')).toEqual(['a:1', 'c:2']);
  });
  it('bots swap for a better one of the same tier', () => {
    const team = luckTeam(new Rng(5), 3, 50);
    const next = botAugSwap(['s19:1', 'e10:3'], ['e10:1', 'e11:3', 'p48:2'], team);
    if (next) {
      expect(next.length).toBe(2);
      expect(next.map(k => k.split(':')[1]).sort()).toEqual(['1', '3']);
    }
  });
  it('solo: the beaten trainer\'s augments come with the swap offer', () => {
    const st = startFacility('luck', 50, [], 0, 8);
    pickRentals(st, [0, 1, 2]);
    st.augs = [st.augOffer![0]!];
    const foeAugs = st.opponent.augs;
    winBattle(st, { tp: 0 } as Meta);
    expect(st.swapAugs).toEqual(foeAugs);
  });
});

describe('더블 4대4', () => {
  it('solo doubles: 8 rentals, 4 a side, its own record', () => {
    const st = startFacility('luck', 50, [], 0, 11, 'black', true);
    expect(isDoubles(st)).toBe(true);
    expect(teamSize(st)).toBe(4);
    expect(st.rentalOffer!.length).toBe(8);
    pickRentals(st, [0, 1, 2, 3]);
    expect(st.opponent.team.length).toBe(4);
    const meta = { tp: 0 } as Meta;
    winBattle(st, meta);
    expect(meta.facilities![recordKey('luck', 50, true)]!.best).toBe(1);
    expect(meta.facilities![recordKey('luck', 50)]).toBeUndefined();
    loseFacility(st, meta);
    expect(meta.facilities![recordKey('luck', 50, true)]!.best).toBe(1);
    // Singles are unchanged.
    const s1 = startFacility('luck', 50, [], 0, 11);
    expect(s1.rentalOffer!.length).toBe(6);
    expect(isDoubles(s1)).toBe(false);
  });
  it('4 against 4 in doubles battles to the end', () => {
    const rng = new Rng(13);
    for (let i = 0; i < 12; i++) {
      const a = luckTeam(rng, 4, 50), b = npcOpponent(i, i % 5, namedTrainer(i, 0), 50, 0, { doubles: true }).team;
      expect(b.length).toBe(4);
      expect(fight(a, b, true).done).toBe(true);
    }
  });
});

describe('방 규칙', () => {
  it('only sane values get through', () => {
    expect(cleanRules({ doubles: true, augTier: 3, golden: 0.1, coins: 2, turnSec: 60, flip: false, upgrade: false, augSwap: false })).toEqual({ doubles: true, augTier: 3, golden: 0.1, coins: 2, turnSec: 60, flip: false, upgrade: false, augSwap: false });
    expect(cleanRules({ doubles: 'yes', augTier: 9, golden: 1, coins: 99, turnSec: 5 })).toEqual({});
  });
  it('a fixed augment tier holds for NPCs too', () => {
    for (let s = 0; s < 10; s++) {
      const op = npcOpponent(s, 4, namedTrainer(s, 4), 50, 0, { augTier: 3 });
      expect(op.augs.every(k => k.endsWith(':3'))).toBe(true);
      expect(op.augs.length).toBe(5);
    }
  });
  it('host: rules from the host only, in the lobby; doubles draft = 8 per player, 4 picks', () => {
    const room = { me: 'a', on: () => () => undefined, send: () => undefined } as never;
    const h = new LuckHost(room, 'A');
    h.handle('b', { t: 'lk-hello', name: 'B' });
    h.handle('b', { t: 'lk-rules', rules: { doubles: true } });
    expect(h.state.rules?.doubles).toBeUndefined();
    h.handle('a', { t: 'lk-rules', rules: { doubles: true, golden: 0.1 } });
    h.handle('a', { t: 'lk-draft', on: true });
    h.handle('a', { t: 'lk-start' });
    expect(h.state.pool!.length).toBe(16);
    for (let lap = 0; lap < 4; lap++) for (const u of [...h.state.order!]) {
      const taken = new Set(Object.values(h.state.picks!).flat());
      h.handle(u, { t: 'lk-pick', i: h.state.pool!.findIndex((_, i) => !taken.has(i)) });
    }
    h.stop();
    expect(h.state.picks!.a!.length).toBe(4);
    expect(h.state.phase).toBe('play');
  });
});

describe('운빨 업적', () => {
  it('counts and pays BP once', () => {
    const meta = { tp: 0 } as Meta;
    const team = luckTeam(new Rng(1), 3, 50);
    expect(luckNote(meta, winStats(team, [], false)).map(a => a.id)).toEqual([]);
    const got = luckNote(meta, winStats(team, ['a:3', 'b:3', 'c:3'], true, { doubles: true }));
    expect(got.map(a => a.id).sort()).toEqual(['double', 'prism', 'title1']);
    const bp = meta.tp;
    expect(bp).toBe(got.reduce((a, b) => a + b.bp, 0));
    expect(luckNote(meta, {})).toEqual([]);
    expect(meta.tp).toBe(bp);
    expect(meta.luckAch!.stats.wins).toBe(2);
    for (let i = 0; i < 2; i++) luckNote(meta, { upgradeMisses: 1 });
    expect(meta.luckAch!.got).not.toContain('miss3');
    expect(luckNote(meta, { upgradeMisses: 1 }).map(a => a.id)).toEqual(['miss3']);
    expect(new Set(LUCK_ACH.map(a => a.id)).size).toBe(LUCK_ACH.length);
  });
});

// keep imports used
void augSides; void species;

describe('완전 운빨 테라스탈 타입', () => {
  it('is any of the 18 types, not mostly the Pokemon\'s own', () => {
    const rng = new Rng(77);
    let own = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const m = luckTeam(rng, 1, 50)[0]!;
      seen.add(m.teraType!);
      if ((species(m.species).types as string[]).includes(m.teraType!)) own++;
    }
    expect(seen.size).toBe(18);
    expect(own / 400).toBeLessThan(0.25);   // ~1.5/18 by chance; it was ~80%
  });
});
