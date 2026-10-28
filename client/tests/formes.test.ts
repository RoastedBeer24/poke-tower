import { describe, expect, it } from 'vitest';
import { BattleController, type FeedEvent, type ControllerSave } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { koType } from '../src/game/dex';
import { estimateDamage } from '../src/game/battle/calc';
import type { Mon } from '../src/game/types';
import { monKey } from '../src/ui/assets';

// Forme changes, transformations and type / ability changes: the feed must tell the arena, the info box and the
// damage preview what changed, in Korean, and a saved battle must come back the same.

type Set = { moves: string[]; ability?: string; item?: string; level?: number; teraType?: string; gmax?: boolean; hpPct?: number };
const mk = ([sp, o]: [string, Set]): Mon => {
  const m = createMon(sp, { level: o.level ?? 50, moves: o.moves, ability: o.ability, item: o.item });
  if (o.teraType) m.teraType = o.teraType;
  if (o.gmax) m.gmax = true;
  if (o.hpPct) m.hp = Math.max(1, Math.floor(m.hp * o.hpPct));
  return m;
};
type Act = number | `s${number}` | [number, string];
function battle(p1s: [string, Set][], p2s: [string, Set][], opts: Record<string, unknown> = {}) {
  const p1 = p1s.map(mk), p2 = p2s.map(mk);
  const ctl = new BattleController({ p1, p2, kind: 'trainer', gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true, ai: {}, seed: 7, ...opts } as never);
  const evs: FeedEvent[] = [];
  ctl.on((s, e) => { if (s === 'p1') evs.push(...e.filter(x => x.t !== 'request')); });
  const act = (a: Act) => typeof a === 'string' ? { kind: 'switch', to: +a.slice(1) } : Array.isArray(a) ? { kind: 'move', slot: a[0], gimmick: a[1] } : { kind: 'move', slot: a };
  const turn = (a: Act, b: Act) => {
    if (ctl.needs('p1')) ctl.choose('p1', 0, act(a) as never);
    if (ctl.needs('p2')) ctl.choose('p2', 0, act(b) as never);
  };
  const msgs = () => evs.filter(e => e.t === 'msg').map(e => (e as { text: string }).text);
  const log = () => ((ctl as unknown as { s: { battle: { log: string[] } } }).s.battle.log).join('\n');
  return { ctl, evs, turn, msgs, log, p1, p2 };
}
const of = <T extends FeedEvent['t']>(evs: FeedEvent[], t: T) => evs.filter(e => e.t === t) as Extract<FeedEvent, { t: T }>[];

describe('Transform / Imposter', () => {
  it('the transformed Pokemon takes the look and types of its target (forme event copies the target slot)', () => {
    const b = battle([['ditto', { moves: ['transform'], ability: 'imposter' }]], [['gyarados', { moves: ['splash'], ability: 'intimidate' }]]);
    b.ctl.start();
    const f = of(b.evs, 'forme').find(e => e.side === 'p1');
    expect(f).toMatchObject({ side: 'p1', slot: 0, copy: { side: 'p2', slot: 0 } });
    // The copied ability (Intimidate) is the Ditto's for now, not its own ability: a temporary one.
    expect(of(b.evs, 'ability').filter(e => e.side === 'p1').map(e => [e.ability, !!e.temp])).toEqual([['imposter', false], ['intimidate', true]]);
  });
});

describe('Illusion', () => {
  it('breaking the illusion swaps the Pokemon in place: no send-out, no made-up HP', () => {
    const b = battle([['zoroark', { moves: ['nightdaze'] }], ['blissey', { moves: ['splash'] }]], [['garchomp', { moves: ['tackle'] }]]);
    b.ctl.start();
    b.turn(0, 0);
    const sw = of(b.evs, 'switch').filter(e => e.side === 'p1');
    expect(sw.map(e => [e.index, e.species])).toEqual([[1, 'blissey'], [0, 'zoroark']]);
    expect(sw[1]).toMatchObject({ replace: true });
    expect(sw[1].maxhp).not.toBe(100);
    expect(b.msgs().filter(m => m.startsWith('가랏!'))).toEqual(['가랏! 해피너스!']);
    expect(b.msgs()).toContain('조로아크의 일루전이 풀렸다!');
  });
  it('a foe trainer is not said to send out its Zoroark again when the illusion breaks', () => {
    // (Mud-Slap: too weak to knock it out, so only the one send-out happens.)
    const b = battle([['garchomp', { moves: ['mudslap'] }]], [['zoroarkhisui', { moves: ['splash'] }], ['blissey', { moves: ['splash'] }]],
      { trainers: { p2: { name: '마르두크', title: '두목', sprite: 'giovanni' } } });
    b.ctl.start();
    b.turn(0, 0);
    expect(b.log()).toContain('|replace|p2a: m0');
    expect(b.msgs().filter(m => m.includes('내보냈다'))).toEqual(['두목 마르두크는 해피너스를 내보냈다!']);
  });
  it('what a disguised Zoroark does counts for the Zoroark (experience, knockouts, damage), not for the Pokemon it copies', () => {
    const b = battle([['zoroark', { moves: ['darkpulse'], level: 80 }], ['blissey', { moves: ['splash'] }]], [['pidgey', { moves: ['splash'], level: 5 }]]);
    b.ctl.start();
    b.turn(0, 0);
    const o = b.ctl.outcome!;
    expect(o.winner).toBe('p1');
    expect(o.participants.filter(p => p.side === 'p1').map(p => p.index)).toEqual([0]);
    expect(o.kos).toEqual([{ side: 'p1', index: 0 }]);
    expect(o.dmg?.map(d => [d.side, d.index])).toEqual([['p1', 0]]);
  });
  it('a battle saved while the illusion holds comes back still disguised', () => {
    const b = battle([['garchomp', { moves: ['tackle'] }]], [['zoroark', { moves: ['nightdaze'] }], ['blissey', { moves: ['splash'] }]]);
    b.ctl.start();
    const save: ControllerSave = JSON.parse(JSON.stringify(b.ctl.snapshot()));
    const r = new BattleController({ ...b.ctl.cfg, resume: save } as never);
    const evs: FeedEvent[] = [];
    r.on((s, e) => { if (s === 'p1') evs.push(...e); });
    r.start();
    expect(of(evs, 'switch').filter(e => e.side === 'p2').map(e => [e.index, e.species])).toEqual([[1, 'blissey']]);
  });
});

describe('ability changes', () => {
  it('Trace: the traced ability belongs to the tracer; the target is never said to have Trace', () => {
    const b = battle([['porygon2', { moves: ['tackle'], ability: 'trace' }]], [['gyarados', { moves: ['splash'], ability: 'intimidate' }]]);
    b.ctl.start();
    const abs = of(b.evs, 'ability');
    expect(abs.filter(e => e.side === 'p2').map(e => e.ability)).not.toContain('trace');
    expect(abs.filter(e => e.side === 'p1').map(e => [e.ability, !!e.temp])).toEqual([['trace', false], ['intimidate', true], ['intimidate', true]]);
    expect(b.msgs()).toContain('폴리곤2는 상대 갸라도스의 위협을 트레이스했다!');
  });
  it('Skill Swap, Role Play and Entrainment tell who has which ability now', () => {
    const a = battle([['alakazam', { moves: ['skillswap'], ability: 'magicguard' }]], [['gyarados', { moves: ['splash'], ability: 'intimidate' }]]);
    a.ctl.start();
    a.turn(0, 0);
    const abs = of(a.evs, 'ability');
    expect(abs.some(e => e.side === 'p2' && e.ability === 'magicguard' && e.temp)).toBe(true);
    expect(abs.some(e => e.side === 'p1' && e.ability === 'intimidate' && e.temp)).toBe(true);
    expect(a.msgs()).toContain('후딘은 상대 갸라도스와 특성을 맞바꿨다!');
    const b = battle([['alakazam', { moves: ['roleplay'], ability: 'magicguard' }]], [['gyarados', { moves: ['splash'], ability: 'intimidate' }]]);
    b.ctl.start();
    b.turn(0, 0);
    expect(b.msgs()).toContain('후딘은 상대 갸라도스의 위협을 따라 했다!');
    const c = battle([['alakazam', { moves: ['splash'], ability: 'magicguard' }]], [['gyarados', { moves: ['entrainment'], ability: 'moxie' }]]);
    c.ctl.start();
    c.turn(0, 0);
    expect(c.msgs()).toContain('후딘의 특성이 자기과신이 되었다!');
    expect(of(c.evs, 'ability').filter(e => e.side === 'p1').map(e => [e.ability, !!e.temp])).toEqual([['magicguard', false], ['moxie', true]]);
  });
});

describe('Mummy', () => {
  it('a contact move on Mummy: the attacker\'s ability becomes Mummy, and it is said', () => {
    const b = battle([['garchomp', { moves: ['dragonclaw'], ability: 'roughskin', level: 30 }]], [['cofagrigus', { moves: ['splash'], ability: 'mummy' }]]);
    b.ctl.start();
    b.turn(0, 0);
    expect(b.msgs()).toContain('한카리아스의 특성이 미라가 되었다!');
    expect(of(b.evs, 'ability').find(e => e.side === 'p1')).toMatchObject({ ability: 'mummy', temp: true });
  });
});

describe('type changes', () => {
  it('Protean, Soak and Reflect Type send the new types; the end-of-turn type reveal stays quiet', () => {
    const b = battle([['greninja', { moves: ['icebeam', 'darkpulse'], ability: 'protean' }]], [['blissey', { moves: ['soak', 'reflecttype'] }]]);
    b.ctl.start();
    b.turn(0, 0);
    expect(of(b.evs, 'forme').filter(e => e.side === 'p1').map(e => e.types)).toEqual([['Ice'], ['Water']]);
    b.evs.length = 0;
    b.turn(1, 1);
    expect(of(b.evs, 'forme').find(e => e.side === 'p2')).toMatchObject({ copy: { side: 'p1', slot: 0 } });
    expect(b.msgs().filter(m => m.includes('타입이 되었다'))).toEqual(['상대 해피너스는 개굴닌자와 같은 타입이 되었다!']);
  });
  it('Arceus holding a plate fights in the matching forme (sprite and types), with no "type changed" line', () => {
    const b = battle([['arceus', { moves: ['judgment'], item: 'flameplate' }]], [['silvally', { moves: ['multiattack'], item: 'watermemory' }]]);
    b.ctl.start();
    expect(of(b.evs, 'switch').map(e => e.species).sort()).toEqual(['arceusfire', 'silvallywater']);
    expect(b.msgs().some(m => m.includes('타입이 되었다'))).toBe(false);
  });
});

describe('forme changes', () => {
  it('Disguise: no raw simulator text when the disguise breaks', () => {
    const b = battle([['mimikyu', { moves: ['splash'] }]], [['garchomp', { moves: ['shadowclaw'] }]]);
    b.ctl.start();
    b.turn(0, 0);
    expect(b.msgs().some(m => /pokemon:|Mimikyu/.test(m))).toBe(false);
    expect(b.msgs()).toContain('따라큐의 탈이 벗겨졌다!');
  });
  it('Ice Face: the face coming back in snow is not told as taking a hit', () => {
    const b = battle([['eiscue', { moves: ['snowscape'] }]], [['garchomp', { moves: ['tackle'] }]]);
    b.ctl.start();
    b.turn(0, 0);
    expect(b.msgs().filter(m => m.includes('얼음 머리'))).toEqual(['빙큐보의 얼음 머리가 대신 맞았다!', '빙큐보의 얼음 머리가 다시 생겼다!']);
  });
  it('Zen Mode shows its ability strip', () => {
    const b = battle([['darmanitan', { moves: ['splash'], ability: 'zenmode', hpPct: 0.4 }]], [['garchomp', { moves: ['splash'] }]]);
    b.ctl.start();
    b.turn(0, 0);
    expect(of(b.evs, 'forme').map(e => e.species)).toContain('darmanitanzen');
    expect(b.msgs()).toContain('[불비달마의 달마모드]');
  });
  it('Primal Reversion has its line', () => {
    const b = battle([['charizard', { moves: ['flamethrower'] }]], [['groudon', { moves: ['splash'], item: 'redorb' }]]);
    b.ctl.start();
    expect(b.msgs()).toContain('상대 그란돈의 원시회귀! 원시의 모습을 되찾았다!');
  });
  it('Ultra Burst can be chosen and has its effect and line', () => {
    const b = battle([['necrozmaduskmane', { moves: ['sunsteelstrike'], item: 'ultranecroziumz' }]], [['blissey', { moves: ['splash'] }]]);
    b.ctl.start();
    const req = b.ctl.requestFor('p1');
    expect(req?.active?.[0].canUltraBurst).toBe(true);
    b.turn([0, 'ultra'], 0);
    expect(of(b.evs, 'gimmick').map(e => e.kind)).toEqual(['ultra']);
    expect(of(b.evs, 'forme').map(e => e.species)).toEqual(['necrozmaultra']);
    expect(b.msgs()).toContain('네크로즈마는 울트라버스트로 새로운 모습이 되었다!');
  });
  it('an AI Necrozma Ultra Bursts', () => {
    const b = battle([['blissey', { moves: ['splash'] }]], [['necrozmaduskmane', { moves: ['sunsteelstrike'], item: 'ultranecroziumz' }]], { ai: { p2: 3 } });
    b.ctl.start();
    b.turn(0, 0);
    expect(b.log()).toContain('|detailschange|p2a: m0|Necrozma-Ultra');
  });
  it('Ultra Burst follows the Z-Move rule: not offered where Z-Moves are off', () => {
    const b = battle([['necrozmaduskmane', { moves: ['sunsteelstrike'], item: 'ultranecroziumz' }]], [['blissey', { moves: ['splash'] }]], { gimmicks: { mega: true, z: false, dmax: false, tera: false } });
    b.ctl.start();
    expect(b.ctl.requestFor('p1')?.active?.[0].canUltraBurst).toBeFalsy();
  });
  it('Gigantamax: the Dynamax forme event says it is the Gigantamax form', () => {
    const b = battle([['charizard', { moves: ['flamethrower'], gmax: true }]], [['blissey', { moves: ['splash'] }]]);
    b.ctl.start();
    b.turn([0, 'dynamax'], 0);
    expect(of(b.evs, 'forme').find(e => e.dynamax)).toMatchObject({ gmax: true });
    expect(b.msgs()).toContain('리자몽은 거다이맥스했다!');
  });
});

describe('Commander', () => {
  it('Tatsugiri is said to go inside Dondozo, and is hidden there (also after a resume)', () => {
    const b = battle([['dondozo', { moves: ['wavecrash'] }], ['tatsugiri', { moves: ['dracometeor'], ability: 'commander' }]], [['blissey', { moves: ['splash'] }], ['chansey', { moves: ['splash'] }]], { doubles: true });
    b.ctl.start();
    expect(b.msgs()).toContain('싸리용은 어써러셔의 입속으로 들어갔다!');
    expect(of(b.evs, 'vol').find(e => e.name === 'Commander')).toMatchObject({ side: 'p1', index: 1, on: true });
    const r = new BattleController({ ...b.ctl.cfg, resume: JSON.parse(JSON.stringify(b.ctl.snapshot())) } as never);
    const evs: FeedEvent[] = [];
    r.on((s, e) => { if (s === 'p1') evs.push(...e); });
    r.start();
    expect(of(evs, 'vol').find(e => e.name === 'Commander')).toMatchObject({ side: 'p1', index: 1, on: true });
  });
});

describe('Terastallization', () => {
  it('Ogerpon\'s masks have their own sprites, with and without Tera', () => {
    expect(['ogerpon', 'ogerponwellspring', 'ogerponhearthflametera', 'ogerponcornerstone'].map(monKey)).toEqual(['1017-teal-mask', '1017-wellspring-mask', '1017-hearthflame-mask-tera', '1017-cornerstone-mask']);
  });
  it('Ogerpon and Terapagos Terastallize only into their own type, whatever the save says', () => {
    const b = battle([['ogerponwellspring', { moves: ['ivycudgel'], item: 'wellspringmask', teraType: 'Fire' }]], [['blissey', { moves: ['splash'] }]]);
    b.ctl.start();
    expect(b.ctl.requestFor('p1')?.active?.[0].canTerastallize).toBe('Water');
    expect(createMon('terapagos', { level: 50 }).teraType).toBe('Stellar');
  });
  it('Stellar has no stray space in its name', () => {
    expect(koType('Stellar')).toBe('스텔라');
    const b = battle([['terapagos', { moves: ['terastarstorm'] }]], [['blissey', { moves: ['splash'] }]]);
    b.ctl.start();
    b.turn([0, 'terastallize'], 0);
    expect(b.msgs()).toContain('테라파고스는 스텔라 타입으로 테라스탈했다!');
  });
});

describe('resume', () => {
  const resume = (ctl: BattleController) => {
    const r = new BattleController({ ...ctl.cfg, resume: JSON.parse(JSON.stringify(ctl.snapshot())) } as never);
    const evs: FeedEvent[] = [];
    r.on((s, e) => { if (s === 'p1') evs.push(...e); });
    r.start();
    return { r, evs };
  };
  it('a Terastallized Pokemon comes back Terastallized without playing the Tera effect again', () => {
    const b = battle([['garchomp', { moves: ['splash'], teraType: 'Steel' }]], [['blissey', { moves: ['splash'] }]]);
    b.ctl.start();
    b.turn([0, 'terastallize'], 0);
    const { evs } = resume(b.ctl);
    expect(of(evs, 'gimmick')).toEqual([]);
    expect(evs.some(e => e.t === 'msg' && e.text.includes('테라스탈했다'))).toBe(false);
    expect(of(evs, 'forme').find(e => e.side === 'p1')).toMatchObject({ tera: 'Steel' });
  });
  it('changed types (Soak) come back after a resume', () => {
    const b = battle([['garchomp', { moves: ['splash'] }]], [['blissey', { moves: ['soak'] }]]);
    b.ctl.start();
    b.turn(0, 0);
    const { evs } = resume(b.ctl);
    expect(of(evs, 'forme').find(e => e.side === 'p1')).toMatchObject({ types: ['Water'] });
  });
  it('a transformed Pokemon comes back looking like its target, with its target\'s types', () => {
    const b = battle([['ditto', { moves: ['transform'], ability: 'imposter' }]], [['gyarados', { moves: ['splash'], ability: 'intimidate' }]]);
    b.ctl.start();
    const { r, evs } = resume(b.ctl);
    expect(of(evs, 'switch').find(e => e.side === 'p1')).toMatchObject({ species: 'gyarados' });
    expect((r.s.battle.p1.active[0] as unknown as { transformed: boolean }).transformed).toBe(true);
  });
});

describe('damage preview', () => {
  it('uses the forme on the field (Mega) and the current types (Soak, Stellar keeps the old ones)', () => {
    const zard = createMon('charizard', { level: 50, moves: ['flamethrower'], nature: 'hardy' });
    // Rock Slide on Charizard: x4 as Fire/Flying, x1 as Mega Charizard X (Fire/Dragon).
    const rock = createMon('tyranitar', { level: 50, moves: ['rockslide'], nature: 'hardy' });
    const asBase = estimateDamage('rockslide', { mon: rock, hpPct: 1 }, { mon: zard, hpPct: 1 })!;
    const asMega = estimateDamage('rockslide', { mon: rock, hpPct: 1 }, { mon: zard, hpPct: 1, species: 'charizardmegax' })!;
    expect(asMega.max).toBeLessThan(asBase.max / 2);
    // Energy Ball: x1/4 on Fire/Flying, x2 once soaked into Water.
    const venu = createMon('venusaur', { level: 50, moves: ['energyball'], nature: 'hardy' });
    const soaked = estimateDamage('energyball', { mon: venu, hpPct: 1 }, { mon: zard, hpPct: 1, types: ['Water'] })!;
    const plain = estimateDamage('energyball', { mon: venu, hpPct: 1 }, { mon: zard, hpPct: 1 })!;
    expect(soaked.max).toBeCloseTo(plain.max * 8, 5);
    const stellar = estimateDamage('rockslide', { mon: rock, hpPct: 1 }, { mon: zard, hpPct: 1, tera: 'Stellar' })!;
    expect(stellar.max).toBeCloseTo(asBase.max, 5);
  });
});
