// Battle text for moves with special mechanics: moves that call or steal other moves, delayed effects, Bide and the like.
// Real battles; the player's messages (p1's view) must say what happened in natural Korean.
import { describe, it, expect } from 'vitest';
import { BattleController, type FeedEvent } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import type { Mon } from '../src/game/types';
import { Dex, koMoveDesc, koType, moveTip, moveType } from '../src/game/dex';

type Spec = [string, string[], Partial<Mon>?];
const mk = (s: Spec) => Object.assign(createMon(s[0], { level: 50, moves: s[1], nature: 'hardy' }), { item: undefined }, s[2] ?? {});

/** Both sides chosen by hand: [p1 move slot, p2 move slot] per turn. Returns p1's messages and animated moves. */
function battle(p1: Spec[], p2: Spec[], turns: [number, number][], seed = 7) {
  const ctl = new BattleController({ p1: p1.map(mk), p2: p2.map(mk), kind: 'trainer', gimmicks: {}, ai: {}, seed } as never);
  const msgs: string[] = [];
  const moves: string[] = [];
  ctl.on((s, e: FeedEvent[]) => {
    if (s !== 'p1') return;
    for (const x of e) {
      if (x.t === 'msg') msgs.push(x.text);
      if (x.t === 'move') moves.push(x.still ? `(still) ${x.move}` : x.move); // still: shown without its animation
    }
  });
  ctl.start();
  for (const [a, b] of turns) {
    if (ctl.done) break;
    ctl.choose('p1', 0, { kind: 'move', slot: a });
    ctl.choose('p2', 0, { kind: 'move', slot: b });
  }
  return { msgs, moves };
}

describe('special move messages', () => {
  it('Snatch says whose move it took', () => {
    const { msgs } = battle([['jolteon', ['snatch']]], [['slowbro', ['swordsdance']]], [[0, 0]]);
    expect(msgs).toContain('쥬피썬더는 상대 야도란의 기술을 가로챘다!');
  });
  it('Magic Bounce and Magic Coat bounce the move back instead of using it', () => {
    const mb = battle([['slowbro', ['toxic']]], [['espeon', ['splash'], { ability: 'magicbounce' }]], [[0, 0]]);
    expect(mb.msgs).toEqual(expect.arrayContaining(['[상대 에브이의 매직미러]', '상대 에브이는 맹독을 되받아쳤다!']));
    expect(mb.msgs).not.toContain('상대 에브이의 맹독!');
    const mc = battle([['slowbro', ['toxic']]], [['jolteon', ['magiccoat']]], [[0, 0]]);
    expect(mc.msgs).toContain('상대 쥬피썬더는 맹독을 되받아쳤다!');
  });
  it('Wish names whose wish came true', () => {
    const { msgs } = battle([['blissey', ['wish', 'splash'], { hp: 100 }]], [['blissey', ['splash']]], [[0, 0], [1, 0]]);
    expect(msgs).toContain('해피너스의 희망사항이 이루어졌다!');
  });
  it('a Ghost\'s Curse says it cut its own HP', () => {
    const { msgs } = battle([['gengar', ['curse']]], [['blissey', ['splash']]], [[0, 0]]);
    expect(msgs).toContain('팬텀은 자신의 체력을 깎아서 상대 해피너스에게 저주를 걸었다!');
  });
  it('Grudge empties the PP of the move that knocked it out', () => {
    const { msgs } = battle([['gengar', ['grudge'], { hp: 10 }]], [['garchomp', ['shadowclaw']], ['garchomp', ['earthquake']]], [[0, 0]]);
    expect(msgs).toContain('상대 한카리아스의 섀도클로는 원념으로 PP가 0이 되었다!');
  });
  it('Bide: storing, holding and letting go are all said', () => {
    const { msgs } = battle([['blissey', ['bide']]], [['machamp', ['flamethrower']]], [[0, 0], [0, 0], [0, 0]]);
    expect(msgs).toEqual(expect.arrayContaining(['해피너스는 참기 시작했다!', '해피너스는 공격을 참고 있다!', '해피너스는 참았던 힘을 풀어놓았다!']));
  });
  it('Bide lets go with its animation on the one that hit it', () => {
    const ctl = new BattleController({ p1: [mk(['blissey', ['bide']])], p2: [mk(['machamp', ['flamethrower']])], kind: 'trainer', gimmicks: {}, ai: {}, seed: 7 } as never);
    const evs: FeedEvent[] = [];
    ctl.on((s, e) => { if (s === 'p1') evs.push(...e); });
    ctl.start();
    for (let t = 0; t < 3; t++) { ctl.choose('p1', 0, { kind: 'move', slot: 0 }); ctl.choose('p2', 0, { kind: 'move', slot: 0 }); }
    const at = evs.findIndex(e => e.t === 'msg' && e.text === '해피너스는 참았던 힘을 풀어놓았다!');
    expect(at).toBeGreaterThan(0);
    const anim = evs.slice(at).find(e => e.t === 'move' || e.t === 'hp');
    expect(anim).toMatchObject({ t: 'move', side: 'p1', move: 'bide', target: { side: 'p2', slot: 0 } });
    expect((anim as { still?: boolean }).still).toBeFalsy();
  });
  it('Copycat with no move used before it fails out loud', () => {
    const { msgs, moves } = battle([['jolteon', ['copycat']]], [['slowbro', ['tackle']]], [[0, 0]]);
    expect(msgs.slice(msgs.indexOf('쥬피썬더의 흉내쟁이!'), msgs.indexOf('쥬피썬더의 흉내쟁이!') + 2)).toEqual(['쥬피썬더의 흉내쟁이!', '하지만 실패했다!']);
    expect(moves[0]).toBe('(still) copycat'); // no animation for a move that failed
    // After a move it copies it as before.
    expect(battle([['slowbro', ['copycat']]], [['jolteon', ['tackle']]], [[0, 0]]).msgs).toContain('야도란의 몸통박치기!');
  });
  it('Magnitude says how strong it was; Fling says what was thrown', () => {
    expect(battle([['golem', ['magnitude']]], [['blissey', ['splash']]], [[0, 0]]).msgs.some(m => /^매그니튜드 \d+!$/.test(m))).toBe(true);
    expect(battle([['lopunny', ['fling'], { item: 'flameorb', ability: 'limber' }]], [['blissey', ['splash']]], [[0, 0]]).msgs).toContain('이어롭은 화염구슬을 내던졌다!');
  });
  it('Spectral Thief says it stole the boosts, and they leave the target', () => {
    const ctl = new BattleController({ p1: [mk(['marshadow', ['spectralthief', 'bulkup']])], p2: [mk(['slowbro', ['swordsdance', 'splash']])], kind: 'trainer', gimmicks: {}, ai: {}, seed: 5 } as never);
    const evs: FeedEvent[] = [];
    ctl.on((s, e) => { if (s === 'p1') evs.push(...e); });
    ctl.start();
    ctl.choose('p1', 0, { kind: 'move', slot: 1 }); ctl.choose('p2', 0, { kind: 'move', slot: 0 });
    ctl.choose('p1', 0, { kind: 'move', slot: 0 }); ctl.choose('p2', 0, { kind: 'move', slot: 1 });
    expect(evs.filter(e => e.t === 'msg').map(e => (e as { text: string }).text)).toContain('마샤도는 상대 야도란의 능력 변화를 빼앗았다!');
    expect(evs).toContainEqual(expect.objectContaining({ t: 'boost', side: 'p2', index: 0, stat: 'positive', clear: true }));
    // Its |move| line is [still]: the animation comes with the -anim line after the theft.
    expect(evs.filter(e => e.t === 'move' && !(e as { still?: boolean }).still).map(e => (e as { move: string }).move)).toContain('spectralthief');
  });
  it('a two-turn move done in one turn (Power Herb, Solar Beam in sun) still plays its animation', () => {
    const { moves } = battle([['venusaur', ['solarbeam'], { item: 'powerherb' }]], [['blissey', ['splash']]], [[0, 0]]);
    expect(moves).toContain('solarbeam');
  });
  it('a called move is named and animated as itself', () => {
    const { msgs, moves } = battle([['persian', ['assist']], ['snorlax', ['bodyslam']]], [['blissey', ['splash']]], [[0, 0]]);
    expect(msgs).toEqual(expect.arrayContaining(['페르시온의 조수!', '페르시온의 누르기!']));
    expect(moves.slice(0, 2)).toEqual(['assist', 'bodyslam']);
  });
});

describe('move descriptions', () => {
  it('no move a Pokemon can use here is described as unusable (Scarlet/Violet\'s text for moves it dropped)', () => {
    const bad = Dex.moves.all().filter(m => /사용할 수 없는/.test(koMoveDesc(m.id))).map(m => m.id);
    expect(bad).toEqual([]);
    expect(koMoveDesc('hiddenpower')).toContain('타입');
    expect(koMoveDesc('assist')).toContain('같은 편');
  });
  it('Hidden Power shows the type it has here (Dark: every Pokemon has perfect IVs), not Normal', () => {
    expect(moveType('hiddenpower')).toBe('Dark');
    expect(moveTip('hiddenpower').split('\n')[0]).toContain(`(${koType('Dark')} · 특수`);
    expect(moveType('hiddenpowerfire')).toBe('Fire');
    expect(moveType('tackle')).toBe('Normal');
  });
});
