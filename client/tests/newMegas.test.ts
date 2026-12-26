// The owner's six Megas for little-used Pokemon (docs/mega-ideas.md) and the move 드래곤팽.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { parseLog } from '../src/game/battle/text';
import { statusUseless } from '../src/game/battle/ai';
import { Dex, koAbility, koItem, koMove, levelMoves, tmMoves } from '../src/game/dex';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

const G = { mega: true, z: false, dmax: false, tera: false };
const mon = (sp: string, moves: string[], o: { ability?: string; item?: string; level?: number } = {}) =>
  ({ ...createMon(sp, { level: o.level ?? 50, moves, ability: o.ability ?? Dex.species.get(sp).abilities[0], rng: new Rng(1), shinyChance: 0 }), item: o.item ?? '' });
const fight = (player: ReturnType<typeof mon>[], enemy: ReturnType<typeof mon>[], doubles = false) => new BattleSession({ player, enemy, gimmicks: G, seed: 5, kind: 'trainer', doubles, enemyGimmicks: true });
const texts = (s: BattleSession) => parseLog(s.battle.log, (side, i) => (side === 'p1' ? `나${i}` : `적${i}`)).flatMap(e => (e.t === 'msg' ? [e.text] : [])).join('\n');
const NEW = [['parasect', 'parasectite', 'parasitism', ['Grass', 'Ghost']], ['tropius', 'tropiusite', 'hornofplenty', ['Grass', 'Fairy']], ['whiscash', 'whiscashite', 'strongjaw', ['Water', 'Dragon']],
  ['bronzong', 'bronzongite', 'selflessness', ['Steel', 'Ghost']], ['torkoal', 'torkoalite', 'steamengine', ['Fire']], ['palossand', 'palossandite', 'sandhardening', ['Ghost', 'Ground']]] as const;

describe('the owner\'s Megas for little-used Pokemon', () => {
  it('evolve with their stones: +100, HP kept, the owner\'s types and abilities, Korean names', () => {
    for (const [id, stone, ability, types] of NEW) {
      const base = Dex.species.get(id), mega = Dex.species.get(`${id}mega`);
      expect(mega.bst, id).toBe(base.bst + 100);
      expect(mega.baseStats.hp, id).toBe(base.baseStats.hp);
      expect(mega.types).toEqual(types);
      expect(koItem(stone)).toMatch(/나이트$/);
      expect(koAbility(ability)).toMatch(/^[가-힣]+$/);
      const s = fight([mon(id, ['protect'], { item: stone })], [mon('snorlax', ['splash'])]);
      s.battle.makeChoices('move 1 mega', 'move 1');
      expect(s.battle.p1.active[0]!.species.id).toBe(mega.id);
      expect(s.battle.p1.active[0]!.ability).toBe(ability);
    }
  });

  it('기생: whoever knocks it out with a move loses 1/8 a turn until it switches out; Magic Guard loses nothing', () => {
    const run = (ability?: string) => {
      const s = fight([mon('parasect', ['splash'], { item: 'parasectite', level: 20 }), mon('blissey', ['splash'])], [mon('charizard', ['flamethrower', 'splash'], { ability, level: 100 }), mon('snorlax', ['splash'])]);
      s.battle.makeChoices('move 1 mega', 'move 1');
      s.battle.makeChoices('switch 2', '');
      return s;
    };
    const s = run();
    const c = s.battle.p2.active[0]!;
    expect(c.volatiles['parasitism']).toBeTruthy();
    const hp = c.hp;
    s.battle.makeChoices('move 1', 'move 2');
    expect(hp - c.hp).toBe(Math.floor(c.maxhp / 8));
    s.battle.makeChoices('move 1', 'switch 2');
    s.battle.makeChoices('move 1', 'switch 2');
    expect(s.battle.p2.active[0]!.species.id).toBe('charizard');
    expect(s.battle.p2.active[0]!.volatiles['parasitism']).toBeUndefined();
    expect(texts(s)).toContain('적0의 몸에 버섯이 기생했다!');
    expect(texts(s)).toContain('몸에 기생한 버섯이 적0의 체력을 빼앗는다!');
    const m = run('magicguard'), full = m.battle.p2.active[0]!;
    m.battle.makeChoices('move 1', 'move 2');
    expect(full.hp).toBe(full.maxhp);
  });

  it('풍요의뿔: 1/16 a turn, 1/8 on Grassy Terrain (whose own 1/16 comes on top)', () => {
    const s = fight([mon('tropius', ['splash', 'grassyterrain'], { item: 'tropiusite' })], [mon('snorlax', ['splash'])]);
    const t = s.battle.p1.active[0]!;
    t.sethp(1);
    s.battle.makeChoices('move 1 mega', 'move 1');
    expect(t.hp).toBe(1 + Math.floor(t.maxhp / 16));
    t.sethp(1);
    s.battle.makeChoices('move 2', 'move 1');
    expect(t.hp).toBe(1 + Math.floor(t.maxhp / 8) + Math.floor(t.maxhp / 16));
  });

  it('무아: clears everyone\'s stat changes on entry and lets nobody\'s stats change, partners included', () => {
    const s = fight([mon('bronzong', ['splash', 'irondefense'], { item: 'bronzongite' }), mon('snorlax', ['swordsdance'])], [mon('garchomp', ['swordsdance', 'closecombat']), mon('gyarados', ['dragondance', 'splash'], { ability: 'moxie' })], true);
    s.battle.makeChoices('move 1, move 1', 'move 1, move 1');
    const [b, ally] = s.battle.p1.active, [foe, foe2] = s.battle.p2.active;
    expect([ally!.boosts.atk, foe!.boosts.atk]).toEqual([2, 2]);
    s.battle.makeChoices('move 1 mega, move 1', 'move 1, move 2');
    for (const p of [b, ally, foe, foe2]) expect(Object.values(p!.boosts).every(n => n === 0)).toBe(true);
    s.battle.makeChoices('move 2, move 1', 'move 2 2, move 1');
    for (const p of [b, ally, foe, foe2]) if (p) expect(Object.values(p.boosts).every(n => n === 0)).toBe(true); // Close Combat's own drops too
    expect(texts(s)).toContain('[나0의 무아]\n나0의 능력은 변하지 않는다!');
    expect(texts(s)).toMatch(/적1의 능력은 변하지 않는다!/);
    expect(statusUseless(s, foe!, Dex.moves.get('swordsdance'), b!)).toBe(true);
    expect(statusUseless(s, foe!, Dex.moves.get('willowisp'), ally!)).toBe(false);
    s.battle.p1.active[0]!.faint(); s.battle.faintMessages();
    expect(s.battle.boost({ atk: 1 }, foe!, foe!)).toBeTruthy(); // gone with it
  });

  it('무아 stops 타임리콜 from bringing old stat changes back', () => {
    const s = fight([mon('celebi', ['timerecall', 'calmmind'])], [mon('bronzong', ['splash'], { item: 'bronzongite' })]);
    s.battle.makeChoices('move 2', 'move 1');
    s.battle.makeChoices('move 2', 'move 1 mega');
    s.battle.makeChoices('move 1', 'move 1');
    expect(Object.values(s.battle.p1.active[0]!.boosts).every(n => n === 0)).toBe(true);
  });

  it('모래굳히기: 1/8 back a turn in a sandstorm only', () => {
    const s = fight([mon('palossand', ['splash', 'sandstorm'], { item: 'palossandite' })], [mon('snorlax', ['splash'])]);
    const p = s.battle.p1.active[0]!;
    p.sethp(1);
    s.battle.makeChoices('move 1 mega', 'move 1');
    expect(p.hp).toBe(1);
    s.battle.makeChoices('move 2', 'move 1');
    expect(p.hp).toBe(1 + Math.floor(p.maxhp / 8));
  });

  it('드래곤팽: Dragon physical 85 / 100 / 10, a biting contact move; its learners; the held item 용의이빨 is untouched', () => {
    const m = Dex.moves.get('dragonchomp');
    expect(m).toMatchObject({ exists: true, type: 'Dragon', category: 'Physical', basePower: 85, accuracy: 100, pp: 10 });
    expect([m.flags.bite, m.flags.contact]).toEqual([1, 1]);
    expect(koMove('dragonchomp')).toBe('드래곤팽');
    expect(koItem('dragonfang')).toBe('용의이빨');
    const lv = (id: string) => levelMoves(id).map(([, x]) => x);
    for (const id of ['whiscash', 'salamence', 'haxorus', 'hydreigon', 'tyrantrum', 'baxcalibur']) expect(lv(id), id).toContain('dragonchomp');
    for (const id of ['garchomp', 'gyarados', 'feraligatr', 'aerodactyl', 'rayquaza']) expect(tmMoves(id), id).toContain('dragonchomp');
    expect(lv('whiscash')).toEqual(expect.arrayContaining(['bite', 'jawlock']));
    expect(tmMoves('tropius')).toEqual(expect.arrayContaining(['drainingkiss', 'dazzlinggleam']));
    expect(tmMoves('parasect')).toContain('shadowclaw');
  });
});
