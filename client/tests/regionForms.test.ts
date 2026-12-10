// The 포모나 regional forms (game/battle/regionForms.ts): data, learnset, the night-only stone evolution, pools and a reload fuzz.
import { describe, it, expect } from 'vitest';
import { Dex, species, koSpecies, evolutions, evoConditionMet, evoConditionText, levelMoves, tmMoves, ALL_SPECIES } from '../src/game/dex';
import { afterBattle, newRun } from '../src/game/run';
import { REGION_FORMS } from '../src/game/battle/custom';
import { createMon, setLevel, evolve } from '../src/game/mon';
import { chooseAI } from '../src/game/battle/ai';
import { isRare } from '../src/game/passives';
import { specials } from '../src/game/scout';
import { Rng } from '../src/game/rng';
import { cleanMon } from '../src/game/validMon';
import { isNight } from '../src/game/daylight';
import { check, clone, seeds, ALL_ON } from './fuzzHarness';
import { BattleSession } from '../src/game/battle/engine';
import { koMove, koMoveDesc } from '../src/game/dex';
import { BattleController, type ControllerConfig } from '../src/game/battle/controller';

const mon = (sp: string, moves: string[], item?: string) => createMon(sp, { level: 50, moves, item, rng: new Rng(1), shinyChance: 0 });

describe('포모나 regional forms', () => {
  it('Musharna-Pomona: Ghost/Fire, the planned stats and abilities, Korean name', () => {
    const s = species('musharnapomona');
    expect(s.exists).toBe(true);
    expect(s.types).toEqual(['Ghost', 'Fire']);
    expect(s.baseStats).toEqual({ hp: 96, atk: 44, def: 55, spa: 117, spd: 106, spe: 69 });
    expect(s.abilities).toMatchObject({ 0: 'Cursed Body', 1: 'Oblivious', H: 'Levitate' });
    expect(s.baseSpecies).toBe('Musharna');
    expect(koSpecies('musharnapomona')).toContain('포모나');
    expect(Object.keys(REGION_FORMS)).toContain('musharnapomona');
  });
  it('learns 공포가스 and fire / ghost moves, not the psychic ones', () => {
    const lv = levelMoves('musharnapomona').map(([, m]) => m), tm = tmMoves('musharnapomona');
    const all = new Set([...lv, ...tm]);
    for (const m of ['terrorgas', 'hex', 'willowisp', 'mysticalfire', 'flamethrower', 'shadowball']) expect(all.has(m), m).toBe(true);
    for (const m of ['psybeam', 'psychicterrain', 'expandingforce', 'moonblast']) expect(all.has(m), m).toBe(false);
    for (const m of all) expect(Dex.moves.get(m).exists, m).toBe(true);
  });
  it('Munna becomes it with a Moon Stone, at night only', () => {
    const evos = evolutions('munna');
    expect(evos.find(e => e.to === 'musharna')).toMatchObject({ by: 'item', item: 'moonstone' });
    expect(evos.find(e => e.to === 'musharnapomona')).toMatchObject({ by: 'item', item: 'moonstone', night: true });
    expect(isNight(new Date(2026, 0, 1, 23, 0))).toBe(true);
    expect(isNight(new Date(2026, 0, 1, 13, 0))).toBe(false);
  });
  it('Starmie-Pomona: Dark/Psychic shuriken with 기습수리검, from a Staryu that fainted 10 times + a Water Stone', () => {
    const s = species('starmiepomona');
    expect(s.types).toEqual(['Dark', 'Psychic']);
    expect(s.baseStats).toEqual({ hp: 60, atk: 100, def: 85, spa: 65, spd: 85, spe: 125 });
    expect(s.abilities).toMatchObject({ 0: 'Mimicry', 1: 'Color Change', H: 'Protean' });
    expect(koSpecies('starmiepomona')).toContain('포모나');
    const lv = levelMoves('starmiepomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('starmiepomona')]);
    expect(lv).toContain('throwshuriken');
    for (const m of ['knockoff', 'nightslash', 'psychocut', 'uturn', 'psychic', 'rapidspin']) expect(all.has(m), m).toBe(true);
    for (const m of ['hydropump', 'surf', 'scald', 'icebeam', 'thunderbolt']) expect(all.has(m), m).toBe(false);
    const e = evolutions('staryu').find(x => x.to === 'starmiepomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'waterstone', faints: 10 });
    expect(evoConditionMet(e, { faints: 9 }, true)).toBe(false);
    expect(evoConditionMet(e, { faints: 10 }, false)).toBe(true);
    expect(evoConditionText(e)).toBe('10번 이상 기절한 뒤');
    expect(evoConditionMet(evolutions('staryu').find(x => x.to === 'starmie')!, {}, false)).toBe(true);
  });
  it('Noctowl-Pomona: Grass/Fairy druid with 포레스트랩, from Hoothoot with a Leaf Stone', () => {
    const s = species('noctowlpomona');
    expect(s.types).toEqual(['Grass', 'Fairy']);
    expect(s.baseStats).toEqual({ hp: 120, atk: 105, def: 60, spa: 31, spd: 95, spe: 41 });
    expect(s.abilities).toMatchObject({ 0: 'Keen Eye', 1: 'Harvest', H: 'Grassy Surge' });
    const lv = levelMoves('noctowlpomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('noctowlpomona')]);
    expect(lv).toContain('forestrap');
    for (const m of ['hornleech', 'woodhammer', 'playrough', 'leechseed', 'hypnosis', 'roost']) expect(all.has(m), m).toBe(true);
    for (const m of ['airslash', 'hurricane', 'bravebird', 'psychic', 'extrasensory']) expect(all.has(m), m).toBe(false);
    const e = evolutions('hoothoot').find(x => x.to === 'noctowlpomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'leafstone' });
    expect(evoConditionMet(e, {}, false)).toBe(true);
    expect(evolutions('hoothoot').find(x => x.to === 'noctowl')).toMatchObject({ by: 'level', level: 20 });
  });
  it('Mightyena-Pomona: Psychic/Ice, from Poochyena with a Dawn Stone at night', () => {
    const s = species('mightyenapomona');
    expect(s.types).toEqual(['Psychic', 'Ice']);
    expect(s.baseStats).toEqual({ hp: 60, atk: 105, def: 60, spa: 30, spd: 60, spe: 105 });
    expect(s.abilities).toMatchObject({ 0: 'Magic Mirror', 1: 'Sheer Force', H: 'Tangled Feet' });
    const lv = levelMoves('mightyenapomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('mightyenapomona')]);
    for (const m of ['icefang', 'psychicfangs', 'iciclecrash', 'crunch', 'suckerpunch']) expect(all.has(m), m).toBe(true);
    expect(all.has('firefang')).toBe(false);
    const e = evolutions('poochyena').find(x => x.to === 'mightyenapomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'dawnstone', night: true });
    expect(evoConditionText(e)).toBe('밤에');
  });
  it('Toxicroak-Pomona: Poison, from Croagunk with a Dawn Stone, 고열맹독 at Lv.1', () => {
    const s = species('toxicroakpomona');
    expect(s.types).toEqual(['Poison']);
    expect(s.baseStats).toEqual({ hp: 83, atk: 66, def: 65, spa: 126, spd: 85, spe: 65 });
    expect(s.abilities).toMatchObject({ 0: 'Toxic Chain', 1: 'Corrosion', H: 'Adaptability' });
    const lv = levelMoves('toxicroakpomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('toxicroakpomona')]);
    expect(lv).toContain('hottoxic');
    for (const m of ['sludgebomb', 'sludgewave', 'nastyplot', 'venoshock', 'focusblast', 'suckerpunch']) expect(all.has(m), m).toBe(true);
    for (const m of ['drainpunch', 'closecombat', 'lowkick', 'vacuumwave', 'bulkup']) expect(all.has(m), m).toBe(false);
    const e = evolutions('croagunk').find(x => x.to === 'toxicroakpomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'dawnstone' });
    expect(evoConditionMet(e, {}, true)).toBe(true);
    expect(evolutions('croagunk').find(x => x.to === 'toxicroak')).toMatchObject({ by: 'level', level: 37 });
  });
  it('Dragalge-Pomona: Dragon/Fire, from Skrelp with a Fire Stone, 고열맹독 only for the form', () => {
    const s = species('dragalgepomona');
    expect(s.types).toEqual(['Dragon', 'Fire']);
    expect(s.baseStats).toEqual({ hp: 65, atk: 75, def: 70, spa: 107, spd: 123, spe: 54 });
    expect(s.abilities).toMatchObject({ 0: 'Flame Body', H: 'Adaptability' });
    const lv = levelMoves('dragalgepomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('dragalgepomona')]);
    expect(lv).toContain('hottoxic');
    for (const m of ['dragonpulse', 'dracometeor', 'flamethrower', 'scald', 'focusblast']) expect(all.has(m), m).toBe(true);
    for (const m of ['sludgebomb', 'toxic', 'poisontail', 'toxicspikes']) expect(all.has(m), m).toBe(false);
    const base = new Set([...levelMoves('dragalge').map(([, m]) => m), ...tmMoves('dragalge')]);
    expect(base.has('hottoxic')).toBe(false);
    expect(base.has('sludgebomb')).toBe(true);
    const e = evolutions('skrelp').find(x => x.to === 'dragalgepomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'firestone' });
    expect(evolutions('skrelp').find(x => x.to === 'dragalge')).toMatchObject({ by: 'level', level: 48 });
  });
  it('Tsareena-Pomona: Grass/Fairy, from Steenee by friendship 220 knowing a Fairy move; 퀸즈힐 on evolving', () => {
    const s = species('tsareenapomona');
    expect(s.types).toEqual(['Grass', 'Fairy']);
    expect(s.baseStats).toEqual({ hp: 72, atk: 120, def: 98, spa: 50, spd: 98, spe: 72 });
    expect(s.abilities).toMatchObject({ 0: 'Queenly Majesty', 1: 'Pixilate', H: 'Queenly Radiance' });
    const e = evolutions('steenee').find(x => x.to === 'tsareenapomona')!;
    expect(e).toMatchObject({ by: 'friendship', friendship: 220, moveType: 'Fairy' });
    expect(evoConditionText(e)).toBe('친밀도 220 이상 페어리타입 기술을 알 때');
    const steenee = (friendship: number, moves: string[]) => { const m = createMon('steenee', { level: 30, moves, rng: new Rng(2), shinyChance: 0 }); m.friendship = friendship; return m; };
    const options = (m: ReturnType<typeof steenee>) => setLevel(m, 31).flatMap(ev => ev.kind === 'evolve' ? ev.options : []);
    expect(options(steenee(230, ['playrough', 'stomp']))).toContain('tsareenapomona');
    expect(options(steenee(200, ['playrough', 'stomp']))).not.toContain('tsareenapomona');
    expect(options(steenee(230, ['stomp', 'razorleaf']))).not.toContain('tsareenapomona');
    const m = steenee(230, ['playrough']);
    const learnt = evolve(m, 'tsareenapomona').flatMap(ev => ev.kind === 'learn' ? [ev.move] : []);
    expect(learnt).toEqual(expect.arrayContaining(['queensheels', 'tropkick']));
    expect(levelMoves('tsareena').map(([, x]) => x)).not.toContain('queensheels');
    expect(tmMoves('tsareena')).not.toContain('queensheels');
    expect(koMove('queensheels')).toBe('퀸즈힐');
    expect(Dex.moves.get('queensheels')).toMatchObject({ type: 'Fairy', category: 'Physical', basePower: 70, accuracy: 100, willCrit: true, flags: { contact: 1 } });
  });
  it('여왕의광채: no foe can choose it beside a partner; spread moves and the item rule', () => {
    const G = { mega: false, z: false, dmax: false, tera: false };
    const q = (ability = 'Queenly Radiance', item = 'sitrusberry') => createMon('tsareenapomona', { level: 50, ability, item, moves: ['splash'], rng: new Rng(1), shinyChance: 0 });
    const foe = (sp: string, moves: string[], ability?: string) => createMon(sp, { level: 50, moves, ability, rng: new Rng(1), shinyChance: 0 });
    const make = (p1: ReturnType<typeof foe>[], p2: ReturnType<typeof foe>[]) => new BattleSession({ player: p1, enemy: p2, gimmicks: G, seed: 5, kind: 'trainer', doubles: true } as never);
    // Foe slot 1 holds it: a single-target move can't choose it, even with Stalwart; its partner (slot 2) can be chosen.
    let b = make([foe('snorlax', ['tackle']), foe('duraludon', ['tackle'], 'Stalwart')], [q(), foe('blissey', ['splash'])]);
    expect(b.battle.choose('p1', 'move 1 1, move 1 2')).toBe(false);
    expect(b.battle.choose('p1', 'move 1 2, move 1 1')).toBe(false);
    expect(b.battle.choose('p1', 'move 1 2, move 1 2')).toBe(true);
    // Without its ability (another slot ability) it can be chosen.
    b = make([foe('snorlax', ['tackle']), foe('pikachu', ['splash'])], [q('Queenly Majesty'), foe('blissey', ['splash'])]);
    expect(b.battle.choose('p1', 'move 1 1, move 1')).toBe(true);
    // Spread moves still hit it.
    b = make([foe('garchomp', ['earthquake']), foe('pikachu', ['magnetrise'])], [q(), foe('blissey', ['splash'])]);
    b.battle.makeChoices('move 1, move 1', 'move 1, move 1');
    expect(b.battle.p2.active[0].hp).toBeLessThan(b.battle.p2.active[0].maxhp);
    // Knock Off can't take its item: it is chosen on its partner, so the partner loses its own; its own berry is still eaten.
    b = make([foe('weavile', ['knockoff']), foe('pikachu', ['splash'])], [q(), foe('blissey', ['splash'])]);
    const me = b.battle.p2.active[0];
    b.battle.p1.active[0].moveSlots[0] = { ...b.battle.p1.active[0].moveSlots[0] };
    (b.battle as never as { actions: { useMove: (m: string, p: unknown, o: { target: unknown }) => void } }).actions.useMove('knockoff', b.battle.p1.active[0], { target: me });
    expect(me.item).toBe('sitrusberry');
    expect(b.battle.log.join('\n')).toMatch(/-activate\|p2a: [^|]*\|ability: Queenly Radiance/);
    me.hp = Math.floor(me.maxhp / 3);
    b.battle.makeChoices('move 1 2, move 1', 'move 1, move 1');
    expect(me.item).toBe('');
    // With its partner gone, it can be chosen again.
    b = make([foe('snorlax', ['tackle']), foe('pikachu', ['splash'])], [q(), foe('blissey', ['splash'])]);
    b.battle.p2.active[1].faint(); b.battle.faintMessages();
    expect(b.battle.choose('p1', 'move 1 1, move 1')).toBe(true);
  });
  it('여왕의광채: the AI never aims a single-target move at it beside a partner', () => {
    const G = { mega: false, z: false, dmax: false, tera: false };
    for (let seed = 1; seed <= 12; seed++) {
      const p1 = [createMon('tsareenapomona', { level: 50, ability: 'Queenly Radiance', moves: ['queensheels'], rng: new Rng(seed), shinyChance: 0 }), createMon('snorlax', { level: 50, moves: ['bodyslam'], rng: new Rng(seed), shinyChance: 0 })];
      const p2 = [createMon('charizard', { level: 50, moves: ['flamethrower', 'airslash'], rng: new Rng(seed), shinyChance: 0 }), createMon('gengar', { level: 50, moves: ['sludgebomb', 'shadowball'], rng: new Rng(seed), shinyChance: 0 })];
      const b = new BattleSession({ player: p1, enemy: p2, gimmicks: G, seed, kind: 'trainer', doubles: true } as never);
      for (const a of chooseAI(b, 'p2', new Rng(seed), 3)) if (a.kind === 'move') expect(a.target).toBe(2);
    }
  });
  it('Swanna-Pomona: Water/Fairy, from Ducklett by friendship 220 knowing a Fairy move; 매지컬멜로디 on evolving', () => {
    const s = species('swannapomona');
    expect(s.types).toEqual(['Water', 'Fairy']);
    expect(s.baseStats).toEqual({ hp: 115, atk: 37, def: 63, spa: 102, spd: 103, spe: 68 });
    expect(s.abilities).toMatchObject({ 0: 'Misty Surge', H: 'Fairy Aura' });
    expect(s.abilities[1]).toBeUndefined();
    const e = evolutions('ducklett').find(x => x.to === 'swannapomona')!;
    expect(e).toMatchObject({ by: 'friendship', friendship: 220, moveType: 'Fairy' });
    const duck = (friendship: number, moves: string[]) => { const m = createMon('ducklett', { level: 30, moves, rng: new Rng(3), shinyChance: 0 }); m.friendship = friendship; return m; };
    expect(setLevel(duck(230, ['disarmingvoice']), 31).flatMap(ev => ev.kind === 'evolve' ? ev.options : [])).toContain('swannapomona');
    expect(setLevel(duck(230, ['watergun']), 31).flatMap(ev => ev.kind === 'evolve' ? ev.options : [])).not.toContain('swannapomona');
    const m = duck(230, ['disarmingvoice']);
    expect(evolve(m, 'swannapomona').flatMap(ev => ev.kind === 'learn' ? [ev.move] : [])).toContain('magicalmelody');
    const all = new Set([...levelMoves('swannapomona').map(([, x]) => x), ...tmMoves('swannapomona')]);
    for (const x of ['moonblast', 'scald', 'surf', 'roost', 'defog', 'magicalmelody']) expect(all.has(x), x).toBe(true);
    for (const x of ['hurricane', 'bravebird', 'airslash', 'fly', 'tailwind']) expect(all.has(x), x).toBe(false);
  });
  it('여왕의광채: the request names the foes a slot cannot choose (remote target pickers read it)', () => {
    const mk = (sp: string, moves: string[], ability?: string) => createMon(sp, { level: 50, moves, ability, rng: new Rng(1), shinyChance: 0 });
    const ctl = new BattleController({ p1: [mk('snorlax', ['tackle']), mk('pikachu', ['thunderbolt'])], p2: [mk('tsareenapomona', ['splash'], 'Queenly Radiance'), mk('blissey', ['splash'])],
      kind: 'trainer', doubles: true, seed: 3, gimmicks: { mega: false, z: false, dmax: false, tera: false }, ai: { p2: 2 } } as ControllerConfig);
    ctl.start();
    expect(ctl.requestFor('p1')?.noTarget).toEqual([[0], [0]]);
    expect(ctl.requestFor('p2')?.noTarget).toBeUndefined();
  });
  it('Dustox-Pomona: Poison/Ice, from Cascoon with an Ice Stone, 빙설의춤 at Lv.1', () => {
    const s = species('dustoxpomona');
    expect(s.types).toEqual(['Poison', 'Ice']);
    expect(s.baseStats).toEqual({ hp: 70, atk: 95, def: 55, spa: 95, spd: 90, spe: 70 });
    expect(s.abilities).toMatchObject({ 0: 'Ice Body', 1: 'Shield Dust', H: 'Ice Scales' });
    const e = evolutions('cascoon').find(x => x.to === 'dustoxpomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'icestone' });
    expect(evolutions('cascoon').find(x => x.to === 'dustox')).toMatchObject({ by: 'level', level: 10 });
    const lv = levelMoves('dustoxpomona').map(([, x]) => x), all = new Set([...lv, ...tmMoves('dustoxpomona')]);
    expect(lv).toContain('icedance');
    for (const x of ['icebeam', 'quiverdance', 'bugbuzz', 'sludgebomb', 'toxic']) expect(all.has(x), x).toBe(true);
    for (const x of ['sunnyday', 'solarbeam']) expect(all.has(x), x).toBe(false);
  });
  it('Lucario-Pomona: Ground/Ghost, a rare class, Riolu traded holding a Reaper Cloth, 결전대비 on evolving', () => {
    const s = species('lucariopomona');
    expect(s.types).toEqual(['Ground', 'Ghost']);
    expect(s.baseStats).toEqual({ hp: 70, atk: 85, def: 85, spa: 85, spd: 85, spe: 70 });
    expect(s.abilities).toMatchObject({ 0: 'Wandering Spirit', 1: 'Mummy', H: 'Guard Dog' });
    expect(isRare('lucariopomona')).toBe(true);
    expect(isRare('lucario')).toBe(false);
    expect(specials()).toContain('lucariopomona');
    expect(evolutions('riolu').find(x => x.to === 'lucariopomona')).toMatchObject({ by: 'trade', item: 'reapercloth' });
    expect(evolutions('riolu').find(x => x.to === 'lucario')).toMatchObject({ by: 'friendship' });
    const m = mon('riolu', ['quickattack']);
    const learnt = evolve(m, 'lucariopomona').flatMap(ev => ev.kind === 'learn' ? [ev.move] : []);
    expect(learnt).toContain('finalstand');
    expect(learnt).not.toContain('aurasphere');
    const all = new Set([...levelMoves('lucariopomona').map(([, x]) => x), ...tmMoves('lucariopomona')]);
    for (const x of ['finalstand', 'shadowbone', 'earthquake', 'shadowball', 'closecombat', 'extremespeed']) expect(all.has(x), x).toBe(true);
    for (const x of ['aurasphere', 'meteormash', 'flashcannon', 'metalclaw']) expect(all.has(x), x).toBe(false);
    for (const id of ['lucario', 'riolu', 'marowakalola']) expect(tmMoves(id), id).not.toContain('finalstand');
    expect(levelMoves('lucario').map(([, x]) => x)).not.toContain('finalstand');
  });
  it('결전대비: first turn out only, priority -1, a quarter of max HP for +2 Atk / Def / SpA / SpD, once a battle', () => {
    expect(koMove('finalstand')).toBe('결전대비');
    expect(Dex.moves.get('finalstand')).toMatchObject({ type: 'Ground', category: 'Status', pp: 1, priority: -1 });
    const G = { mega: false, z: false, dmax: false, tera: false };
    const go = (setup?: (b: BattleSession) => void) => {
      const user = createMon('lucariopomona', { level: 50, moves: ['finalstand', 'splash'], rng: new Rng(1), shinyChance: 0 });
      const foe = createMon('snorlax', { level: 50, moves: ['splash'], rng: new Rng(1), shinyChance: 0 });
      const b = new BattleSession({ player: [user], enemy: [foe], gimmicks: G, seed: 3, kind: 'trainer' });
      setup?.(b);
      return b;
    };
    const b = go(), p = b.battle.p1.active[0];
    b.battle.makeChoices('move 1', 'move 1');
    expect(p.boosts).toMatchObject({ atk: 2, def: 2, spa: 2, spd: 2, spe: 0 });
    expect(p.hp).toBe(p.maxhp - Math.floor(p.maxhp / 4));
    // Goes after the foe's Splash (priority -1).
    const log = b.battle.log.join('\n');
    expect(log.indexOf('|move|p2a')).toBeLessThan(log.indexOf('|move|p1a'));
    // Not on a later turn.
    const b2 = go(), p2 = b2.battle.p1.active[0];
    b2.battle.makeChoices('move 2', 'move 1');
    b2.battle.makeChoices('move 1', 'move 1');
    expect(p2.boosts.atk).toBe(0);
    // Not at a quarter of its HP or less.
    const b3 = go(x => { const q = x.battle.p1.active[0]; q.sethp(Math.floor(q.maxhp / 4)); });
    b3.battle.makeChoices('move 1', 'move 1');
    expect(b3.battle.p1.active[0].boosts.atk).toBe(0);
    // The AI only picks it when it can work.
    const ai = go(x => { x.battle.p1.active[0].activeMoveActions = 1; });
    for (let seed = 1; seed <= 10; seed++) expect(chooseAI(ai, 'p1', new Rng(seed), 3)[0]).not.toMatchObject({ kind: 'move', slot: 0 });
    const fresh = go();
    expect([1, 2, 3, 4, 5].some(seed => { const a = chooseAI(fresh, 'p1', new Rng(seed), 3)[0]; return a?.kind === 'move' && a.slot === 0; })).toBe(true);
  });
  it('Aurorus-Pomona: Ice/Water, Amaura + Water Stone, 큐어레인 at Lv.1, no rock attacks', () => {
    const s = species('auroruspomona');
    expect(s.types).toEqual(['Ice', 'Water']);
    expect(s.baseStats).toEqual({ hp: 123, atk: 57, def: 87, spa: 99, spd: 117, spe: 38 });
    expect(s.abilities).toMatchObject({ 0: 'Refrigerate', H: 'Drizzle' });
    expect(isRare('auroruspomona')).toBe(false);
    expect(evolutions('amaura').find(x => x.to === 'auroruspomona')).toMatchObject({ by: 'item', item: 'waterstone' });
    expect(evolutions('amaura').find(x => x.to === 'aurorus')).toMatchObject({ by: 'level', level: 39 });
    const lv = levelMoves('auroruspomona').map(([, x]) => x), all = new Set([...lv, ...tmMoves('auroruspomona')]);
    expect(lv).toContain('curerain');
    for (const x of ['freezedry', 'icebeam', 'surf', 'scald']) expect(all.has(x), x).toBe(true);
    for (const x of ['rockslide', 'stoneedge', 'meteorbeam', 'stealthrock']) expect(all.has(x), x).toBe(false);
  });
  it('서리광격: x2 and no self-hit while confused, a random foe in doubles only then, 20% Defense -1', () => {
    expect(koMove('frostfrenzy')).toBe('서리광격');
    expect(koMoveDesc('frostfrenzy')).toMatch(/혼란/);
    expect(Dex.moves.get('frostfrenzy')).toMatchObject({ basePower: 75, accuracy: 100, type: 'Ice', category: 'Physical', secondary: { chance: 20, boosts: { def: -1 } } });
    expect(levelMoves('mightyenapomona').map(([, m]) => m)).toContain('frostfrenzy');
    for (const id of ['weavile', 'beartic', 'crabrawler', 'darmanitangalar', 'glastrier']) expect(tmMoves(id), id).toContain('frostfrenzy');
    expect(tmMoves('crabominable')).not.toContain('frostfrenzy');
    const G = { mega: false, z: false, dmax: false, tera: false };
    const one = (confused: boolean, seed: number) => {
      const user = createMon('mightyenapomona', { level: 50, ability: 'Magic Mirror', moves: ['frostfrenzy'], rng: new Rng(1), shinyChance: 0 });
      const foe = createMon('snorlax', { level: 50, moves: ['splash'], rng: new Rng(1), shinyChance: 0 });
      const b = new BattleSession({ player: [user], enemy: [foe], gimmicks: G, seed, kind: 'trainer' });
      if (confused) { b.battle.p1.active[0].addVolatile('confusion'); b.battle.p1.active[0].volatiles.confusion.time = 5; }
      b.battle.makeChoices('move 1', 'move 1');
      const log = b.battle.log.join('\n');
      return { dmg: b.battle.p2.active[0].maxhp - b.battle.p2.active[0].hp, selfHit: /-damage\|p1a[^\n]*\[from\] confusion/.test(log) };
    };
    for (let seed = 1; seed <= 25; seed++) expect(one(true, seed).selfHit, `seed ${seed}`).toBe(false);
    expect(one(true, 4).dmg).toBeGreaterThan(one(false, 4).dmg * 1.6);
    // Doubles: aimed at the foe in slot 2; unconfused it always goes there, confused it sometimes hits slot 1.
    const doubles = (confused: boolean, seed: number) => {
      const mk = (sp: string, moves: string[]) => createMon(sp, { level: 50, moves, rng: new Rng(1), shinyChance: 0 });
      const b = new BattleSession({ player: [mk('mightyenapomona', ['frostfrenzy']), mk('pikachu', ['splash'])], enemy: [mk('snorlax', ['splash']), mk('blissey', ['splash'])], gimmicks: G, seed, kind: 'trainer', doubles: true } as never);
      if (confused) { b.battle.p1.active[0].addVolatile('confusion'); b.battle.p1.active[0].volatiles.confusion.time = 5; }
      b.battle.makeChoices('move 1 2, move 1', 'move 1, move 1');
      return b.battle.p2.active[0].hp < b.battle.p2.active[0].maxhp ? 1 : 2;
    };
    const plain = new Set<number>(), mad = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) { plain.add(doubles(false, seed)); mad.add(doubles(true, seed)); }
    expect([...plain]).toEqual([2]);
    expect(mad.size).toBe(2);
  });
  it('a climb counts faints of Pokemon that fought and went down', () => {
    const a = mon('staryu', ['tackle']), b = mon('pikachu', ['tackle']), c = mon('eevee', ['tackle']);
    a.hp = 0; c.hp = 0; // c was down before the battle and did not take part
    const run = newRun({ ascension: 0, region: 'kanto', gimmicks: { mega: false, z: false, dmax: false, tera: false }, faint: 'revive', exp: 'all' }, [a, b, c]);
    afterBattle(run, { kind: 'wild', wild: mon('rattata', ['tackle']) } as never, { won: true, participants: [a.uid, b.uid], defeated: [] } as never);
    expect(run.party.find(m => m.uid === a.uid)?.faints).toBe(1);
    expect(run.party.find(m => m.uid === b.uid)?.faints).toBeUndefined();
    expect(run.party.find(m => m.uid === c.uid)?.faints).toBeUndefined();
  });
  it('is drawn like any species and passes the team check', () => {
    expect(ALL_SPECIES).toContain('musharnapomona');
    expect(ALL_SPECIES).toContain('starmiepomona');
    expect(ALL_SPECIES).toContain('noctowlpomona');
    expect(ALL_SPECIES).toContain('mightyenapomona');
    expect(ALL_SPECIES).toContain('toxicroakpomona');
    expect(ALL_SPECIES).toContain('dragalgepomona');
    expect(ALL_SPECIES).toContain('tsareenapomona');
    expect(ALL_SPECIES).toContain('swannapomona');
    expect(ALL_SPECIES).toContain('dustoxpomona');
    expect(ALL_SPECIES).toContain('lucariopomona');
    expect(ALL_SPECIES).toContain('auroruspomona');
    const m = mon('musharnapomona', ['terrorgas', 'hex', 'mysticalfire', 'calmmind']);
    expect(cleanMon(clone(m))?.species).toBe('musharnapomona');
  });
  it('battle fuzz: saves, resumes and plays out the same', () => {
    const team = [
      mon('musharnapomona', ['terrorgas', 'hex', 'mysticalfire', 'willowisp'], 'leftovers'),
      mon('musharnapomona', ['shadowball', 'flamethrower', 'nastyplot', 'destinybond'], 'lifeorb'),
      mon('starmiepomona', ['throwshuriken', 'knockoff', 'psychocut', 'uturn'], 'lifeorb'),
      mon('noctowlpomona', ['forestrap', 'hornleech', 'playrough', 'spikyshield'], 'sitrusberry'),
      mon('mightyenapomona', ['frostfrenzy', 'psychicfangs', 'swagger', 'confuseray'], 'choiceband'),
      mon('toxicroakpomona', ['hottoxic', 'sludgebomb', 'nastyplot', 'toxicspikes'], 'blacksludge'),
      mon('dragalgepomona', ['hottoxic', 'dragonpulse', 'flamethrower', 'willowisp'], 'choicespecs'),
      { ...mon('tsareenapomona', ['queensheels', 'tropkick', 'highjumpkick', 'uturn'], 'sitrusberry'), ability: 'queenlyradiance' },
      mon('swannapomona', ['magicalmelody', 'moonblast', 'scald', 'roost'], 'leftovers'),
      mon('dustoxpomona', ['icedance', 'sludgebomb', 'quiverdance', 'auroraveil'], 'icyrock'),
      mon('lucariopomona', ['finalstand', 'shadowbone', 'earthquake', 'closecombat'], 'leftovers'),
      mon('auroruspomona', ['curerain', 'freezedry', 'hypervoice', 'raindance'], 'damprock'),
      mon('tyranitar', ['crunch', 'stoneedge', 'dragondance', 'earthquake'], 'choicescarf'),
    ];
    const problems: string[] = [];
    for (let r = 0; r < seeds(2, 6); r++) for (const doubles of [false, true]) {
      const n = doubles ? 4 : 3;
      const p1 = [...team.slice(r % team.length), ...team].slice(0, n), p2 = [...team.slice((r + 2) % team.length), ...team].slice(0, n);
      const seed = 8100 + r * 7 + (doubles ? 1 : 0);
      const make = (): ControllerConfig => ({ p1: clone(p1), p2: clone(p2), kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 3 } });
      check(`pomona ${doubles ? 'doubles' : 'singles'} ${r}`, { make }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 300_000);
});
