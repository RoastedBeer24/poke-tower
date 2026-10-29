// Max Moves and Z-Moves of moves that change type (Revelation Dance, Weather Ball, plates, -ate abilities...), their power in
// the preview against what the simulator really deals, and NPC teams starting at full HP.
import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { estimateDamage, gimmickPower, moveTypeOf } from '../src/game/battle/calc';
import { createMon, calcStats } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { Dex } from '../src/game/dex';
import type { Mon } from '../src/game/types';
import { npcOpponent, namedTrainer } from '../src/game/facility/luck';
import { facilityBattle } from '../src/game/facility/battle';
import type { FacilityState } from '../src/game/facility/facility';

const NO_EVS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const mon = (sp: string, moves: string[], extra: Partial<Mon> = {}, seed = 1) => {
  const m = createMon(sp, { level: 50, rng: new Rng(seed), moves, nature: 'hardy', evs: { ...NO_EVS } });
  m.item = undefined;
  return Object.assign(m, extra);
};
const session = (p: Mon, e: Mon, seed = 5) =>
  new BattleSession({ player: [p], enemy: [e], gimmicks: { mega: false, z: true, dmax: true, tera: false }, seed, kind: 'trainer' });
type Req = { active: { maxMoves?: { maxMoves: { move: string }[] }; canZMove?: ({ move: string } | null)[] }[] };
const req = (s: BattleSession) => s.battle.p1.activeRequest as unknown as Req;
const used = (s: BattleSession) => s.battle.log.filter(l => l.startsWith('|move|p1a')).map(l => l.split('|')[3]);
const wall = () => { const m = createMon('blissey', { level: 100, rng: new Rng(2), moves: ['splash'] }); m.item = undefined; m.ability = 'naturalcure'; return m; };

it('the Max Move offered is the one the move really becomes (its own type change, -ate abilities)', () => {
  const cases: [Mon, string][] = [
    [mon('lunala', ['revelationdance']), 'maxmindstorm'], // the user's first type
    [mon('ninetales', ['weatherball'], { ability: 'drought' }), 'maxflare'], // in sun
    [mon('arceus', ['judgment'], { ability: 'multitype', item: 'flameplate' }), 'maxflare'],
    [mon('silvally', ['multiattack'], { ability: 'rkssystem', item: 'watermemory' }), 'maxgeyser'],
    [mon('genesect', ['technoblast'], { item: 'dousedrive' }), 'maxgeyser'],
    [mon('taurospaldeablaze', ['ragingbull']), 'maxflare'],
    [mon('ogerponwellspring', ['ivycudgel'], { item: 'wellspringmask' }), 'maxgeyser'],
    [mon('sylveon', ['hypervoice'], { ability: 'pixilate' }), 'maxstarfall'],
    [mon('sylveon', ['hiddenpower'], { ability: 'cutecharm' }), 'maxdarkness'], // perfect IVs: Dark
    [mon('lucario', ['aurasphere'], { ability: 'normalize' }), 'maxstrike'],
  ];
  for (const [m, expected] of cases) {
    const s = session(m, wall());
    expect(req(s).active[0].maxMoves?.maxMoves[0].move, m.species).toBe(expected);
    s.submit('p1', [{ kind: 'move', slot: 0, gimmick: 'dynamax' }]);
    s.submit('p2', [{ kind: 'move', slot: 0 }]);
    // The simulator uses the same one, and offers it again while Dynamaxed.
    expect(used(s)[0], m.species).toBe(Dex.moves.get(expected).name);
    expect(req(s).active[0].maxMoves?.maxMoves[0].move).toBe(expected);
  }
});

it('a plain Max Move and Z-Moves of other moves stay as the simulator names them; asking draws no random roll', () => {
  const s = session(mon('lunala', ['shadowball', 'moongeistbeam', 'calmmind']), wall());
  expect(req(s).active[0].maxMoves?.maxMoves.map(x => x.move)).toEqual(['maxphantasm', 'maxphantasm', 'maxguard']);
  const seed = (s.battle as unknown as { prng: { getSeed(): string } }).prng.getSeed();
  for (let i = 0; i < 3; i++) s.battle.p1.active[0].getDynamaxRequest(true);
  expect((s.battle as unknown as { prng: { getSeed(): string } }).prng.getSeed()).toBe(seed);
  // Z-Moves keep the base type (Revelation Dance with Normalium Z is Breakneck Blitz, as in Gen 7)...
  const z = session(mon('oricoriopompom', ['revelationdance'], { item: 'normaliumz' }), wall());
  expect(req(z).active[0].canZMove?.[0]?.move).toBe('Breakneck Blitz');
  // ...but Z-Weather Ball takes the weather's type when used directly: the menu says so too.
  const w = session(mon('ninetales', ['weatherball'], { ability: 'drought', item: 'normaliumz' }), wall());
  expect(req(w).active[0].canZMove?.[0]?.move).toBe('Inferno Overdrive');
  w.submit('p1', [{ kind: 'move', slot: 0, gimmick: 'zmove' }]);
  w.submit('p2', [{ kind: 'move', slot: 0 }]);
  expect(used(w)[0]).toBe('Inferno Overdrive');
});

/** Lowest and highest damage the simulator deals with move slot 0 (no crits) over many seeds. */
function simRange(p: () => Mon, e: () => Mon, gimmick?: 'dynamax' | 'zmove') {
  const out: number[] = [];
  for (let seed = 1; seed < 80; seed++) {
    const s = session(p(), e(), seed);
    const foe = s.battle.p2.active[0];
    const hp = foe.hp;
    s.submit('p1', [{ kind: 'move', slot: 0, gimmick }]);
    s.submit('p2', [{ kind: 'move', slot: 0 }]);
    if (s.battle.log.some(l => l.startsWith('|-crit'))) continue;
    out.push(hp - foe.hp);
  }
  return { min: Math.min(...out), max: Math.max(...out), maxhp: s0maxhp(e()) };
}
const s0maxhp = (m: Mon) => calcStats(m).hp;

it('Max Knuckle from Arm Thrust is one hit of 70 power, in the simulator and in the preview (the games\' table)', () => {
  expect(gimmickPower('armthrust', 'dynamax')).toBe(70);
  const atk = () => mon('urshifu', ['armthrust'], { ability: 'unseenfist', evs: { ...NO_EVS, atk: 252 }, nature: 'adamant' });
  const def = () => mon('snorlax', ['splash'], { ability: 'immunity' });
  const sim = simRange(atk, def, 'dynamax');
  const est = estimateDamage('maxknuckle', { mon: atk(), hpPct: 1 }, { mon: def(), hpPct: 1 }, { bp: 70, gimmick: true, baseMove: 'armthrust' })!;
  expect(Math.round(est.min * sim.maxhp)).toBe(sim.min);
  expect(Math.round(est.max * sim.maxhp)).toBe(sim.max);
});

it('a Max Move from a special move is special in the preview, like in the simulator', () => {
  const atk = () => mon('lunala', ['revelationdance'], { ability: 'shadowshield', evs: { ...NO_EVS, spa: 252 }, nature: 'modest' });
  const def = () => mon('snorlax', ['splash'], { ability: 'immunity' });
  const a = atk();
  expect(moveTypeOf('revelationdance', { mon: a, hpPct: 1 }).type).toBe('Psychic');
  const sim = simRange(atk, def, 'dynamax');
  const bp = gimmickPower('revelationdance', 'dynamax', 'maxmindstorm')!;
  expect(bp).toBe(130);
  const est = estimateDamage('maxmindstorm', { mon: a, hpPct: 1 }, { mon: def(), hpPct: 1 }, { bp, gimmick: true, baseMove: 'revelationdance' })!;
  expect(Math.round(est.min * sim.maxhp)).toBe(sim.min);
  expect(Math.round(est.max * sim.maxhp)).toBe(sim.max);
});

it('Z-Moves and G-Max moves with a power of their own show it', () => {
  expect(gimmickPower('volttackle', 'zmove', 'Catastropika')).toBe(210);
  expect(gimmickPower('volttackle', 'zmove', 'Breakneck Blitz')).toBe(Dex.moves.get('volttackle').zMove?.basePower);
  expect(gimmickPower('woodhammer', 'dynamax', 'gmaxdrumsolo')).toBe(160);
  expect(gimmickPower('woodhammer', 'dynamax', 'maxovergrowth')).toBe(140);
});

it('완전 운빨 대전 NPCs (and every facility foe) start a battle at full HP', () => {
  for (let seed = 1; seed < 20; seed++) for (let round = 0; round < 5; round++) {
    const o = npcOpponent(seed, round, namedTrainer(seed, round), 50);
    for (const m of o.team) expect(m.hp, `${seed}/${round} ${m.species}`).toBe(calcStats(m).hp);
  }
  // A team stored short of its max HP (older saves) is healed when the battle is built.
  const foe = mon('slaking', ['tackle']);
  foe.hp = calcStats(foe).hp - 7;
  const st = { id: 'tower', team: [mon('excadrill', ['earthquake'])], opponent: { name: 'x', title: 'y', sprite: 'z', team: [foe], skill: 3 } } as unknown as FacilityState;
  const { p2 } = facilityBattle(st);
  expect(p2[0].hp).toBe(calcStats(foe).hp);
});
