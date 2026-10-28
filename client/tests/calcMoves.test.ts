// The damage preview (calc.ts) against the simulator's real damage, for moves whose power, type or category depends on the
// battle: weight, speed, HP, items, status, boosts, weather, terrain, Tera, form, fallen allies, and moves with fixed damage.
import { describe, it, expect } from 'vitest';
import type { Battle } from '@pkmn/sim';
import { BattleSession } from '../src/game/battle/engine';
import { parseLog } from '../src/game/battle/text';
import { Dex } from '../src/game/dex';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { estimateDamage, effectiveness, type Side } from '../src/game/battle/calc';
import type { Mon } from '../src/game/types';

const G = { mega: false, z: false, dmax: false, tera: false };
interface Who { hits?: number; sp: string; item?: string; ability?: string; boosts?: Record<string, number>; status?: string; hp?: number; tera?: string; nature?: string; friendship?: number; level?: number }
interface Case { move: string; a: Who; d: Who; weather?: string; terrain?: string; team?: Who[]; fainted?: number; screens?: string[]; known?: boolean; label?: string }

function mon(w: Who, moves: string[], rng: Rng, level = 50): Mon {
  const m = createMon(w.sp, { level: w.level ?? level, rng, moves, nature: w.nature ?? 'hardy' });
  m.item = w.item;
  if (w.ability) m.ability = w.ability;
  if (w.status) m.status = w.status;
  if (w.friendship !== undefined) m.friendship = w.friendship;
  return m;
}

const side = (w: Who, m: Mon, extra: Partial<Side> = {}): Side => ({ mon: m, hpPct: w.hp ?? 1, boosts: w.boosts, status: w.status, tera: w.tera, ...extra });

/**
 * One use of the move in a real battle for many seeds (crits, misses and KOs left out), each next to the preview for the same
 * Pokemon and field (abilities and EVs are random per seed). Every real result must lie in the preview's range, and the range
 * must not be much wider than what really happens (unless `wide`: random power or hit counts).
 */
function check(c: Case, wide = false, seeds = 32) {
  const tag = c.label ?? `${c.move} ${c.a.sp}→${c.d.sp}`;
  const tol = 1.5 / 100;
  let n = 0, top = 0, bottom = Infinity;
  for (let seed = 1; seed <= seeds; seed++) {
    const rng = new Rng(seed);
    const atk = mon(c.a, [c.move], rng, 30); // a weaker attacker: the target should live through it
    const def = mon(c.d, ['splash'], rng);
    const team = (c.team ?? []).map(w => mon(w, ['splash'], rng));
    for (let i = 0; i < (c.fainted ?? 0); i++) team.push({ ...mon({ sp: 'magikarp' }, ['splash'], rng), hp: 0 });
    const s = new BattleSession({ player: [atk, ...team], enemy: [def], gimmicks: G, seed: seed * 7919, kind: 'trainer' });
    const b = s.battle as Battle;
    const pa = b.p1.active[0], pd = b.p2.active[0];
    if (c.a.hp !== undefined) pa.hp = Math.max(1, Math.round(pa.maxhp * c.a.hp));
    if (c.d.hp !== undefined) pd.hp = Math.max(1, Math.round(pd.maxhp * c.d.hp));
    for (const [k, v] of Object.entries(c.a.boosts ?? {})) (pa.boosts as Record<string, number>)[k] = v;
    for (const [k, v] of Object.entries(c.d.boosts ?? {})) (pd.boosts as Record<string, number>)[k] = v;
    if (c.a.tera) { pa.terastallized = c.a.tera; pa.teraType = c.a.tera; }
    if (c.a.hits) pa.timesAttacked = c.a.hits;
    if (c.d.tera) { pd.terastallized = c.d.tera; pd.teraType = c.d.tera; }
    if (c.weather) b.field.setWeather(c.weather, pa);
    if (c.terrain) b.field.setTerrain(c.terrain, pa);
    for (const sc of c.screens ?? []) b.p2.addSideCondition(sc.toLowerCase().replace(/ /g, ''), pd);
    // The preview from what the player sees: both Pokemon, the field (weather from the simulator, as on the battle screen).
    const tm = c.team || c.fainted ? b.p1.pokemon.map(p => ({ species: p.species.id, fainted: p.fainted, status: p.status || null })) : undefined;
    // Effects on the attacker as the battle screen sees them (from the log).
    const vols = new Set<string>();
    for (const ev of parseLog(b.log, (sd, i) => sd + i)) if (ev.t === 'vol' && ev.side === 'p1' && ev.index === 0) { if (ev.on) vols.add(ev.name); else vols.delete(ev.name); }
    const e = estimateDamage(c.move, side(c.a, atk, { hpPct: pa.hp / pa.maxhp, team: tm, vols: [...vols], timesHit: c.a.hits }),
      side(c.d, def, { hpPct: pd.hp / pd.maxhp, ability: c.known ? pd.ability : undefined, item: def.item ?? '', conds: c.screens }),
      { weather: b.field.weather || undefined, terrain: b.field.terrain || undefined });
    const before = pd.hp;
    const start = b.log.length;
    s.submit('p1', [{ kind: 'move', slot: 0 }]);
    s.submit('p2', [{ kind: 'move', slot: 0 }]);
    const log = b.log.slice(start);
    const i = log.findIndex(l => l.startsWith('|move|p1a'));
    const seg = log.slice(i + 1, log.findIndex((l, j) => j > i && /^\|(move|turn|upkeep)\b/.test(l)));
    if (seg.some(l => /^\|-(miss|fail)\|/.test(l) || (l.startsWith('|-crit|') && !Dex.moves.get(c.move).willCrit))) continue;
    if (seg.some(l => l.startsWith('|-immune|'))) { expect(e?.max ?? 0, tag + ' immune').toBe(0); n++; continue; }
    const hits = seg.filter(l => l.startsWith('|-damage|p2a') && !l.includes('[from]'));
    if (!hits.length || /\|0 fnt/.test(hits[hits.length - 1])) continue;
    const exact = hits.filter(l => +/\/(\d+)/.exec(l)![1] === pd.maxhp).pop()!;
    const share = (before - +/\|(\d+)\//.exec(exact)![1]) / pd.maxhp;
    expect(e, tag).not.toBeNull();
    expect(share, `${tag} (seed ${seed}) ${e!.min.toFixed(3)}~${e!.max.toFixed(3)}`).toBeGreaterThanOrEqual(e!.min - tol);
    expect(share, `${tag} (seed ${seed}) ${e!.min.toFixed(3)}~${e!.max.toFixed(3)}`).toBeLessThanOrEqual(e!.max + tol);
    top = Math.max(top, share / e!.max);
    bottom = Math.min(bottom, share / e!.min);
    n++;
  }
  expect(n, tag + ' samples').toBeGreaterThan(5);
  if (!wide && bottom < Infinity) {
    expect(top, tag + ' max too high').toBeGreaterThan(0.93);
    expect(bottom, tag + ' min too low').toBeLessThan(1.07);
  }
}

describe('damage preview vs the simulator', () => {
  it('power from weight and speed', () => {
    check({ move: 'lowkick', a: { sp: 'machamp' }, d: { sp: 'snorlax' } });
    check({ move: 'lowkick', a: { sp: 'machamp' }, d: { sp: 'blissey' } });
    check({ move: 'grassknot', a: { sp: 'roserade' }, d: { sp: 'hippowdon' } });
    check({ move: 'heavyslam', a: { sp: 'snorlax' }, d: { sp: 'chansey' } });
    check({ move: 'heatcrash', a: { sp: 'coalossal' }, d: { sp: 'blissey' } });
    check({ move: 'gyroball', a: { sp: 'ferrothorn' }, d: { sp: 'blissey' } });
    check({ move: 'gyroball', a: { sp: 'ferrothorn' }, d: { sp: 'blissey', boosts: { spe: 2 } } });
    check({ move: 'electroball', a: { sp: 'jolteon' }, d: { sp: 'snorlax' } });
    check({ move: 'electroball', a: { sp: 'jolteon', item: 'choicescarf' }, d: { sp: 'snorlax', status: 'par' } });
  });
  it('power from HP', () => {
    check({ move: 'eruption', a: { sp: 'typhlosion', hp: 0.5 }, d: { sp: 'blissey' } });
    check({ move: 'waterspout', a: { sp: 'kyogre', hp: 0.3 }, d: { sp: 'blissey' } });
    check({ move: 'dragonenergy', a: { sp: 'regidrago', hp: 0.7 }, d: { sp: 'blissey' } });
    check({ move: 'flail', a: { sp: 'magikarp', hp: 0.05 }, d: { sp: 'blissey' } });
    check({ move: 'reversal', a: { sp: 'lucario', hp: 0.25 }, d: { sp: 'blissey' } });
    check({ move: 'brine', a: { sp: 'pelipper' }, d: { sp: 'blissey', hp: 0.45 } });
    check({ move: 'crushgrip', a: { sp: 'regigigas' }, d: { sp: 'blissey', hp: 0.6 } });
  });
  it('power from items and status', () => {
    check({ move: 'knockoff', a: { sp: 'weavile' }, d: { sp: 'blissey', item: 'leftovers' } });
    check({ move: 'knockoff', a: { sp: 'weavile' }, d: { sp: 'blissey' } });
    check({ move: 'acrobatics', a: { sp: 'hawlucha' }, d: { sp: 'blissey' } });
    check({ move: 'acrobatics', a: { sp: 'hawlucha', item: 'leftovers' }, d: { sp: 'blissey' } });
    check({ move: 'facade', a: { sp: 'ursaring', status: 'brn' }, d: { sp: 'blissey' } });
    check({ move: 'facade', a: { sp: 'ursaring', status: 'par' }, d: { sp: 'blissey' } });
    check({ move: 'hex', a: { sp: 'gengar' }, d: { sp: 'blissey', status: 'brn' } });
    check({ move: 'venoshock', a: { sp: 'toxapex' }, d: { sp: 'blissey', status: 'tox' } });
    check({ move: 'fling', a: { sp: 'lopunny', item: 'ironball' }, d: { sp: 'blissey' } });
    check({ move: 'naturalgift', a: { sp: 'snorlax', item: 'sitrusberry' }, d: { sp: 'chansey' } });
  });
  it('power from boosts, friendship and fallen allies', () => {
    check({ move: 'storedpower', a: { sp: 'espeon', boosts: { spa: 2, spd: 1, spe: 1 } }, d: { sp: 'blissey' } });
    check({ move: 'powertrip', a: { sp: 'grimmsnarl', boosts: { def: 1, spd: 1 } }, d: { sp: 'blissey' } });
    check({ move: 'punishment', a: { sp: 'weavile' }, d: { sp: 'blissey', boosts: { def: 2, spa: 1 } } });
    check({ move: 'lastrespects', a: { sp: 'houndstone' }, d: { sp: 'chansey' }, fainted: 2 });
    check({ move: 'ragefist', a: { sp: 'annihilape', hits: 2 }, d: { sp: 'slowbro' } });
    check({ move: 'ragefist', a: { sp: 'annihilape' }, d: { sp: 'slowbro' } }, true); // hits taken unknown: up to 350 power
    check({ move: 'return', a: { sp: 'snorlax' }, d: { sp: 'blissey' } });
    check({ move: 'frustration', a: { sp: 'snorlax', friendship: 0 }, d: { sp: 'blissey' } });
    check({ move: 'beatup', a: { sp: 'weavile' }, d: { sp: 'blissey' }, team: [{ sp: 'tyranitar' }, { sp: 'machamp', status: 'brn' }] });
  });
  it('type and power from the field, form, item and Tera', () => {
    check({ move: 'weatherball', a: { sp: 'pelipper' }, d: { sp: 'blissey' }, weather: 'raindance' });
    check({ move: 'weatherball', a: { sp: 'ninetales' }, d: { sp: 'blissey' }, weather: 'sunnyday' });
    check({ move: 'weatherball', a: { sp: 'abomasnow' }, d: { sp: 'blissey' }, weather: 'snowscape' });
    check({ move: 'terrainpulse', a: { sp: 'indeedee' }, d: { sp: 'blissey' }, terrain: 'psychicterrain' });
    check({ move: 'terrainpulse', a: { sp: 'pikachu' }, d: { sp: 'blissey' }, terrain: 'electricterrain' });
    check({ move: 'terablast', a: { sp: 'dragonite', tera: 'Normal' }, d: { sp: 'blissey' } });
    check({ move: 'terablast', a: { sp: 'gardevoir', tera: 'Fire' }, d: { sp: 'ferrothorn' } });
    check({ move: 'terablast', a: { sp: 'gardevoir', tera: 'Stellar' }, d: { sp: 'blissey', tera: 'Water' } });
    check({ move: 'judgment', a: { sp: 'arceus', item: 'flameplate' }, d: { sp: 'ferrothorn' } });
    check({ move: 'multiattack', a: { sp: 'silvallywater', item: 'watermemory' }, d: { sp: 'coalossal' } });
    check({ move: 'technoblast', a: { sp: 'genesect', item: 'chilldrive' }, d: { sp: 'dragonite' }, known: true });
    check({ move: 'revelationdance', a: { sp: 'oricoriopompom' }, d: { sp: 'gyarados' } });
    check({ move: 'ragingbull', a: { sp: 'taurospaldeablaze' }, d: { sp: 'ferrothorn' } });
    check({ move: 'ivycudgel', a: { sp: 'ogerponwellspring', item: 'wellspringmask' }, d: { sp: 'coalossal' } });
    check({ move: 'hiddenpower', a: { sp: 'alakazam' }, d: { sp: 'gengar' } });
    check({ move: 'aurawheel', a: { sp: 'morpekohangry' }, d: { sp: 'gengar' } });
    check({ move: 'hypervoice', a: { sp: 'sylveon', ability: 'pixilate' }, d: { sp: 'dragonite' }, known: true });
  });
  it('category and stats: Photon Geyser, Shell Side Arm, Body Press, Foul Play, Psyshock', () => {
    check({ move: 'photongeyser', a: { sp: 'necrozma', boosts: { atk: 2 } }, d: { sp: 'blissey' } });
    check({ move: 'shellsidearm', a: { sp: 'slowbrogalar' }, d: { sp: 'blissey' } });
    check({ move: 'bodypress', a: { sp: 'corviknight', boosts: { def: 2 } }, d: { sp: 'blissey' } });
    check({ move: 'foulplay', a: { sp: 'sableye' }, d: { sp: 'machamp', boosts: { atk: 2 } } });
    check({ move: 'psyshock', a: { sp: 'alakazam' }, d: { sp: 'blissey', boosts: { def: -2, spd: 2 } } });
    check({ move: 'psystrike', a: { sp: 'mewtwo' }, d: { sp: 'blissey', boosts: { def: 1 } } });
  });
  it('random power and hit counts', () => {
    check({ move: 'present', a: { sp: 'delibird' }, d: { sp: 'blissey' } }, true);
    check({ move: 'magnitude', a: { sp: 'golem' }, d: { sp: 'blissey' } }, true);
    check({ move: 'bulletseed', a: { sp: 'breloom' }, d: { sp: 'blissey' } }, true);
    check({ move: 'bulletseed', a: { sp: 'cinccino', ability: 'skilllink' }, d: { sp: 'blissey' } });
    check({ move: 'tailslap', a: { sp: 'cinccino', item: 'loadeddice' }, d: { sp: 'blissey' } }, true);
    check({ move: 'tripleaxel', a: { sp: 'weavile', ability: 'skilllink' }, d: { sp: 'blissey' } });
    check({ move: 'tripleaxel', a: { sp: 'weavile' }, d: { sp: 'blissey' } }, true);
    check({ move: 'populationbomb', a: { sp: 'maushold', ability: 'technician', item: 'widelens' }, d: { sp: 'blissey' } }, true);
    check({ move: 'doublekick', a: { sp: 'hitmonlee' }, d: { sp: 'blissey' } });
    check({ move: 'surgingstrikes', a: { sp: 'urshifurapidstrike' }, d: { sp: 'blissey', boosts: { def: 2 } } });
    check({ move: 'struggle', a: { sp: 'snorlax' }, d: { sp: 'gengar' } });
  });
  it('fixed damage and type immunity', () => {
    check({ move: 'seismictoss', a: { sp: 'chansey' }, d: { sp: 'snorlax' } });
    check({ move: 'seismictoss', a: { sp: 'chansey' }, d: { sp: 'gengar' } });
    check({ move: 'nightshade', a: { sp: 'gengar' }, d: { sp: 'snorlax' } });
    check({ move: 'superfang', a: { sp: 'raticate' }, d: { sp: 'blissey', hp: 0.8 } });
    check({ move: 'superfang', a: { sp: 'raticate' }, d: { sp: 'gengar' } });
    check({ move: 'ruination', a: { sp: 'wochien' }, d: { sp: 'blissey', hp: 0.6 } });
    check({ move: 'endeavor', a: { sp: 'rattata', hp: 0.1 }, d: { sp: 'blissey' } });
    check({ move: 'finalgambit', a: { sp: 'jolteon' }, d: { sp: 'blissey' } });
    check({ move: 'thousandarrows', a: { sp: 'zygarde' }, d: { sp: 'skarmory' } });
    check({ move: 'freezedry', a: { sp: 'lapras' }, d: { sp: 'swampert' } });
    check({ move: 'flyingpress', a: { sp: 'hawlucha' }, d: { sp: 'chesnaught' } });
    check({ move: 'bodyslam', a: { sp: 'kangaskhan', ability: 'scrappy' }, d: { sp: 'gengar' } });
  });
  it('screens, terrain boosts and known abilities', () => {
    check({ move: 'thunderbolt', a: { sp: 'jolteon' }, d: { sp: 'blissey' }, terrain: 'electricterrain' });
    check({ move: 'earthquake', a: { sp: 'garchomp' }, d: { sp: 'blissey' }, terrain: 'grassyterrain' });
    check({ move: 'closecombat', a: { sp: 'machamp' }, d: { sp: 'blissey' }, screens: ['Reflect'] });
    check({ move: 'icebeam', a: { sp: 'lapras' }, d: { sp: 'snorlax', ability: 'thickfat' }, known: true });
    check({ move: 'earthquake', a: { sp: 'garchomp' }, d: { sp: 'bronzong', ability: 'levitate' }, known: true });
    check({ move: 'thousandarrows', a: { sp: 'zygarde' }, d: { sp: 'bronzong', ability: 'levitate' }, known: true });
    check({ move: 'crunch', a: { sp: 'tyranitar' }, d: { sp: 'abomasnow' }, weather: 'snowscape' });
  });
});

describe('effectiveness label', () => {
  const m = (sp: string, ability?: string) => { const x = createMon(sp, { level: 50, rng: new Rng(1), moves: ['splash'] }); if (ability) x.ability = ability; return x; };
  const eff = (move: string, a: string, d: string, o: { aAb?: string; dAb?: string; tera?: string; dTera?: string; weather?: string } = {}) =>
    effectiveness(move, { mon: m(a, o.aAb), hpPct: 1, tera: o.tera }, { mon: m(d), hpPct: 1, ability: o.dAb, tera: o.dTera }, { weather: o.weather });
  it('follows the move as used', () => {
    expect(eff('freezedry', 'lapras', 'vaporeon')).toBe(2);
    expect(eff('freezedry', 'lapras', 'gyarados')).toBe(4);
    expect(eff('freezedry', 'lapras', 'swampert')).toBe(4);
    expect(eff('flyingpress', 'hawlucha', 'breloom')).toBe(4);
    expect(eff('thousandarrows', 'zygarde', 'skarmory')).toBe(1); // a Flying target takes it neutrally, whatever its other type
    expect(eff('thousandarrows', 'zygarde', 'bronzong', { dAb: 'levitate' })).toBe(2);
    expect(eff('earthquake', 'garchomp', 'bronzong', { dAb: 'levitate' })).toBe(0);
    expect(eff('bodyslam', 'kangaskhan', 'gengar', { aAb: 'scrappy' })).toBe(1);
    expect(eff('closecombat', 'lucario', 'gengar', { aAb: 'mindseye' })).toBe(0.5);
    expect(eff('weatherball', 'pelipper', 'charizard', { weather: 'raindance' })).toBe(2);
    expect(eff('weatherball', 'pelipper', 'gengar')).toBe(0);
    expect(eff('terablast', 'gardevoir', 'ferrothorn', { tera: 'Fire' })).toBe(4);
    expect(eff('terablast', 'gardevoir', 'gengar', { tera: 'Stellar' })).toBe(1);
    expect(eff('terablast', 'gardevoir', 'gengar', { tera: 'Stellar', dTera: 'Fire' })).toBe(2);
    expect(eff('hypervoice', 'sylveon', 'dragonite', { aAb: 'pixilate' })).toBe(2);
    expect(eff('hiddenpower', 'alakazam', 'gengar')).toBe(2);
    expect(eff('struggle', 'snorlax', 'gengar')).toBe(1);
  });
});

describe('doubles', () => {
  it('a spread move hitting two foes does 3/4 damage, and Light Screen 2/3 there', () => {
    for (const screen of [false, true]) {
      let checked = 0;
      for (let seed = 1; seed <= 24; seed++) {
        const rng = new Rng(seed);
        const atk = mon({ sp: 'garchomp' }, ['earthquake'], rng, 30);
        const ally = mon({ sp: 'skarmory' }, ['splash'], rng);
        const def = mon({ sp: 'blissey' }, ['splash'], rng), def2 = mon({ sp: 'chansey' }, ['splash'], rng);
        const mv = screen ? 'hypervoice' : 'earthquake';
        atk.moves = [{ id: mv, pp: 10 }];
        const s = new BattleSession({ doubles: true, player: [atk, ally], enemy: [def, def2], gimmicks: G, seed: seed * 31, kind: 'trainer' });
        const b = s.battle as Battle;
        if (screen) b.p2.addSideCondition('lightscreen', b.p2.active[0]);
        const pd = b.p2.active[0];
        const before = pd.hp, start = b.log.length;
        s.submit('p1', [{ kind: 'move', slot: 0 }, { kind: 'move', slot: 0 }]);
        s.submit('p2', [{ kind: 'move', slot: 0 }, { kind: 'move', slot: 0 }]);
        const log = b.log.slice(start);
        if (log.some(l => /^\|-(crit|miss)\|p2a/.test(l)) || !pd.hp) continue;
        const e = estimateDamage(mv, { mon: atk, hpPct: 1 }, { mon: def, hpPct: 1, item: '', conds: screen ? ['Light Screen'] : [] }, { spread: true, doubles: true })!;
        const share = (before - pd.hp) / pd.maxhp;
        expect(share).toBeGreaterThanOrEqual(e.min - 0.015);
        expect(share).toBeLessThanOrEqual(e.max + 0.015);
        checked++;
      }
      expect(checked).toBeGreaterThan(5);
    }
  });
});
