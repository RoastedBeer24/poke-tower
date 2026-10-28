// Switching, mid-turn requests and multi-turn locks: real battles through the controller.
import { describe, expect, it } from 'vitest';
import type { FeedEvent } from '../src/game/battle/controller';
import { harness, mon, resumeFrom } from './switchHarness';

const mv = (slot: number, target?: number) => ({ kind: 'move' as const, slot, ...(target !== undefined ? { target } : {}) });
const count = (xs: string[], s: string) => xs.filter(x => x === s).length;

describe('multi-turn locks play on their own', () => {
  it('the charged turn of Fly is not asked, so no item can cancel it', () => {
    const h = harness({ p1: [mon('pidgeot', ['fly', 'tackle']), mon('snorlax', ['tackle'])], p2: [mon('snorlax', ['tackle']), mon('slowbro', ['tackle'])] });
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p2', 0, mv(0));
    expect(h.log()).toContain('|-prepare|p1a: m0|Fly');
    expect(h.msgs.p1).toContain('피죤투는 하늘 높이 날아올랐다!');
    // Pidgeot is in the air: nothing to choose (the games skip the menu); the foe is asked as usual.
    expect(h.req.p1).toBeNull();
    expect(h.req.p2?.slots).toEqual([0]);
    // A stale choice for that slot (an item) must not replace the attack.
    h.ctl.choose('p1', 0, { kind: 'item', key: 'potion', target: 0 });
    h.ctl.choose('p2', 0, mv(0));
    expect(h.log().some(l => l.startsWith('|move|p1a: m0|Fly|p2a: m0'))).toBe(true);
    expect(h.msgs.p1).not.toContain('상처약을 사용했다!');
    expect(h.req.p1?.slots).toEqual([0]); // free again
  });

  it('a Pokemon carried up by Sky Drop is not asked either', () => {
    const h = harness({ p1: [mon('pikachu', ['thunderbolt'], { ability: 'static' }), mon('snorlax', ['tackle'])], p2: [mon('braviary', ['skydrop']), mon('snorlax', ['tackle'])] });
    const asked: number[] = [];
    h.ctl.on((s, evs) => { if (s === 'p1') for (const e of evs) if (e.t === 'request' && e.req) asked.push(h.ctl.s.battle.turn); });
    h.ctl.choose('p2', 0, mv(0));
    h.ctl.choose('p1', 0, mv(0));
    expect(h.msgs.p1).toContain('상대 워글은 피카츄를 하늘 높이 데려갔다!');
    // Held in the air: nothing to choose on turn 2 (Braviary is locked too, so the whole turn plays), asked again on turn 3.
    expect(h.log().some(l => l.startsWith('|move|p2a: m0|Sky Drop|p1a: m0'))).toBe(true);
    expect(asked).toEqual([3]);
    expect(h.req.p1?.slots).toEqual([0]);
  });

  it('a recharge turn and an Outrage lock run without a request, then ask again', () => {
    const h = harness({ ai: { p2: 1 }, p1: [mon('dragonite', ['hyperbeam', 'outrage']), mon('snorlax', ['tackle'])], p2: [mon('blissey', ['softboiled'], { level: 100 }), mon('chansey', ['softboiled'])] });
    let asked = 0;
    h.ctl.on((s, evs) => { if (s === 'p1') for (const e of evs) if (e.t === 'request' && e.req) asked++; });
    h.ctl.choose('p1', 0, mv(0)); // Hyper Beam, then a recharge turn that plays by itself
    expect(h.log().some(l => l.startsWith('|cant|p1a: m0|recharge'))).toBe(true);
    expect(asked).toBe(1);
    asked = 0;
    h.ctl.choose('p1', 0, mv(1)); // Outrage: 2-3 turns, all from this one choice
    const outrages = h.log().filter(l => l.startsWith('|move|p1a: m0|Outrage')).length;
    expect(outrages).toBeGreaterThanOrEqual(2);
    expect(asked).toBe(1);
    expect(h.req.p1?.active?.[0].moves.length).toBe(2);
  });

  it('an AI trainer does not drink a potion on the charged turn of Fly', () => {
    // A faster foe knocks the flier under 30% just before it takes off: a potion on its airborne turn would cancel the dive.
    for (let seed = 1; seed <= 12; seed++) {
      const h = harness({ seed, ai: { p2: 2 }, aiPotions: { p2: 9 }, p1: [mon('jolteon', ['seismictoss'], { level: 40 })], p2: [mon('pidgeot', ['fly'], { hp: 70 })] });
      for (let t = 0; t < 6 && !h.ctl.done; t++) h.ctl.choose('p1', 0, mv(0));
      const log = h.log();
      log.forEach((l, i) => {
        if (!l.startsWith('|-prepare|p2a: m0|Fly')) return;
        const next = log.slice(i).find(x => x.startsWith('|turn|'));
        const after = log.slice(log.indexOf(next!) + 1).find(x => x.startsWith('|move|p2a'));
        if (after) expect(after.startsWith('|move|p2a: m0|Fly|p1a'), `seed ${seed}`).toBe(true);
      });
    }
  });
});

describe('trapped in wild battles', () => {
  it('Arena Trap stops running away; a Ghost type, Run Away or a Smoke Ball still escape', () => {
    const wild = () => [mon('diglett', ['scratch'], { ability: 'arenatrap' })];
    const h = harness({ kind: 'wild', p1: [mon('pikachu', ['tackle'], { ability: 'static' }), mon('snorlax', ['tackle'])], p2: wild() });
    expect(h.ctl.choose('p1', 0, { kind: 'flee' })).toBe('도망칠 수 없다!');
    expect(h.ctl.done).toBe(false);
    expect(h.msgs.p1.at(-1)).toBe('도망칠 수 없다!');
    expect(h.req.p1?.slots).toEqual([0]); // asked again
    for (const p1 of [[mon('gengar', ['lick'])], [mon('rattata', ['tackle'], { ability: 'runaway' })], [mon('pikachu', ['tackle'], { ability: 'static', item: 'smokeball' })]]) {
      const g = harness({ kind: 'wild', p1, p2: wild() });
      expect(g.ctl.choose('p1', 0, { kind: 'flee' })).toBeNull();
      expect(g.ctl.outcome?.fled).toBe(true);
    }
  });

  it('a roaming Pokemon held by Mean Look cannot bolt', () => {
    const h = harness({ kind: 'wild', wildFlees: 1, p1: [mon('umbreon', ['meanlook', 'tackle'])], p2: [mon('raikou', ['calmmind'], { level: 40 })] });
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p2', 0, mv(0));
    expect(h.ctl.done).toBe(false);
    expect(h.msgs.p1.some(m => m.includes('달아났다'))).toBe(false);
  });
});

describe('doubles', () => {
  it('Commander: the Tatsugiri inside Dondozo is not asked, and the turn runs', () => {
    const h = harness({ doubles: true, p1: [mon('dondozo', ['waterfall'], { ability: 'unaware' }), mon('tatsugiri', ['dracometeor'], { ability: 'commander' })], p2: [mon('snorlax', ['tackle']), mon('snorlax', ['tackle'])] });
    expect(h.log().some(l => l.includes('ability: Commander'))).toBe(true);
    expect(h.req.p1?.slots).toEqual([0]);
    h.ctl.choose('p2', 0, mv(0, 1));
    h.ctl.choose('p2', 1, mv(0, 1));
    expect(h.ctl.choose('p1', 0, mv(0, 1))).toBeNull();
    expect(h.log().some(l => l.startsWith('|move|p1a: m0|Waterfall'))).toBe(true);
    expect(h.msgs.p1).not.toContain('그 행동은 지금 할 수 없어!');
  });

  it('two slots cannot send in the same Pokemon; the first choice stays', () => {
    const h = harness({ doubles: true, p1: [mon('magikarp', ['splash'], { level: 5 }), mon('magikarp', ['splash'], { level: 5 }), mon('snorlax', ['tackle']), mon('lapras', ['tackle'])], p2: [mon('garchomp', ['earthquake']), mon('snorlax', ['tackle'])] });
    h.ctl.choose('p2', 0, mv(0));
    h.ctl.choose('p2', 1, mv(0, 1));
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p1', 1, mv(0));
    expect(h.req.p1?.forceSwitch).toEqual([true, true]);
    h.ctl.choose('p1', 0, { kind: 'switch', to: 2 });
    expect(h.req.p1?.slots).toEqual([1]);
    expect(h.req.p1?.team[2].chosen).toBe(true); // the party screen greys it out
    expect(h.ctl.choose('p1', 1, { kind: 'switch', to: 2 })).not.toBeNull();
    expect(h.msgs.p1.at(-1)).toBe('잠만보는 이미 내보내기로 했다!');
    expect(h.req.p1?.slots).toEqual([1]); // slot 0's pick is kept
    expect(h.ctl.choose('p1', 1, { kind: 'switch', to: 3 })).toBeNull();
    expect(h.sim('p1').active.map(p => p.species.id)).toEqual(['snorlax', 'lapras']);
  });

  it('a refused choice asks again for that slot only; the other slot keeps its choice', () => {
    const h = harness({ doubles: true, p1: [mon('alakazam', ['psychic', 'calmmind']), mon('snorlax', ['splash'])], p2: [mon('mew', ['imprison', 'psychic'], { level: 100 }), mon('snorlax', ['splash'], { level: 100 })] });
    const both = () => { h.ctl.choose('p2', 0, mv(0, 1)); h.ctl.choose('p2', 1, mv(0)); };
    both();
    h.ctl.choose('p1', 0, mv(1));
    h.ctl.choose('p1', 1, mv(0)); // turn 1: Imprison goes up
    both();
    h.ctl.choose('p1', 0, mv(0, 1)); // Psychic: Mew knows it too (the request could not tell)
    h.ctl.choose('p1', 1, mv(0));
    expect(h.msgs.p1.at(-1)).toBe('그 기술은 지금 쓸 수 없어!');
    expect(h.req.p1?.slots).toEqual([0]);
    expect(h.req.p1?.active?.[0].moves[0].disabled).toBe(true);
    h.ctl.choose('p1', 0, mv(1));
    expect(h.ctl.s.battle.turn).toBe(3);
  });

  it('Ally Switch: the view learns the two traded places, and who with', () => {
    const h = harness({ doubles: true, p1: [mon('alakazam', ['allyswitch', 'psychic']), mon('snorlax', ['tackle'])], p2: [mon('snorlax', ['tackle']), mon('snorlax', ['tackle'])] });
    h.ctl.choose('p2', 0, mv(0, 1));
    h.ctl.choose('p2', 1, mv(0, 1));
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p1', 1, mv(0, 1));
    const swap = h.evs.p1.find(e => e.t === 'swap') as Extract<FeedEvent, { t: 'swap' }> | undefined;
    expect(swap).toMatchObject({ side: 'p1', slot: 0, to: 1 });
    expect(h.msgs.p1).toContain('후딘은 잠만보와 자리를 바꿨다!');
    expect(h.msgs.p2).toContain('상대 후딘은 상대 잠만보와 자리를 바꿨다!');
  });
});

describe('Revival Blessing', () => {
  it('an AI trainer brings a fainted Pokemon back instead of wasting the move', () => {
    for (const bench of [false, true]) {
      const p2 = [mon('pawmot', ['revivalblessing']), mon('magikarp', ['splash'], { hp: 0 }), ...(bench ? [mon('ditto', ['transform'])] : [])];
      const h = harness({ ai: { p2: 2 }, p1: [mon('snorlax', ['splash'])], p2 });
      h.ctl.choose('p1', 0, mv(0));
      expect(h.sim('p2').pokemon.find(p => p.species.id === 'magikarp')?.fainted, `bench ${bench}`).toBe(false);
      expect(h.msgs.p1).toContain('상대 잉어킹은 기운을 되찾았다!');
    }
  });

  it("a Battle House partner's Revival Blessing picks its own fainted Pokemon (the player is not left waiting)", () => {
    const own = (m: ReturnType<typeof mon>, owner: string) => ({ ...m, owner });
    const p1 = [own(mon('snorlax', ['splash']), 'me'), own(mon('pawmot', ['revivalblessing']), 'npc'), own(mon('lapras', ['splash']), 'me'), own(mon('magikarp', ['splash'], { hp: 0 }), 'npc')];
    const h = harness({ doubles: true, allyAi: { owner: 'npc', skill: 3 }, ai: { p2: 1 }, p1, p2: [mon('snorlax', ['splash']), mon('snorlax', ['splash'])] });
    expect(h.req.p1?.slots).toEqual([0]); // the partner already chose
    h.ctl.choose('p1', 0, mv(0));
    expect(h.sim('p1').pokemon.find(p => p.species.id === 'magikarp')?.fainted).toBe(false);
    expect(h.msgs.p1).not.toContain('지금은 교체할 수 없어!');
    expect(h.req.p1).toMatchObject({ slots: [0] }); // next turn: only the player's slot
  });

  it("a partner's move the simulator refuses (Imprison) is picked again instead of stalling", () => {
    const own = (m: ReturnType<typeof mon>, owner: string) => ({ ...m, owner });
    const p1 = [own(mon('snorlax', ['splash']), 'me'), own(mon('alakazam', ['psychic', 'calmmind']), 'npc')];
    const h = harness({ doubles: true, allyAi: { owner: 'npc', skill: 3 }, p1, p2: [mon('mew', ['imprison', 'psychic'], { level: 100 }), mon('snorlax', ['splash'], { level: 100 })] });
    for (let t = 0; t < 3 && !h.ctl.done; t++) {
      h.ctl.choose('p2', 0, mv(0));
      h.ctl.choose('p2', 1, mv(0));
      expect(h.req.p1?.slots, `turn ${t}`).toEqual([0]);
      h.ctl.choose('p1', 0, mv(0));
    }
    expect(h.log().some(l => l.startsWith('|-start|p2a: m0|move: Imprison'))).toBe(true);
    expect(h.ctl.s.battle.turn).toBe(4); // every turn ran on the player's one choice
  });

  it('the revived Pokemon heals on the bench, not on the field', () => {
    const h = harness({ p1: [mon('pawmot', ['revivalblessing']), mon('magikarp', ['splash'], { hp: 0 })], p2: [mon('snorlax', ['splash'])] });
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p2', 0, mv(0));
    expect(h.req.p1?.revive).toBe(true);
    const save = h.ctl.snapshot(); // a reload while choosing comes back to the same question
    const r = resumeFrom(h, save);
    expect(r.req.p1).toMatchObject({ revive: true, slots: [0] });
    r.evs.p1.length = 0;
    r.ctl.choose('p1', 0, { kind: 'switch', to: 1 });
    const hp = r.evs.p1.filter(e => e.t === 'hp') as Extract<FeedEvent, { t: 'hp' }>[];
    expect(hp.find(e => e.index === 1)?.slot).toBe(-1);
    expect(r.msgs.p1).toContain('잉어킹은 기운을 되찾았다!');
  });
});

describe('pivots, drags and their text', () => {
  it('a U-turn switch saved mid-turn resumes into the same request, and the turn finishes', () => {
    const h = harness({ p1: [mon('jolteon', ['uturn']), mon('snorlax', ['tackle'])], p2: [mon('slowbro', ['tackle']), mon('lapras', ['tackle'])] });
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p2', 0, mv(0));
    expect(h.req.p1).toMatchObject({ forceSwitch: [true], slots: [0] });
    const r = resumeFrom(h, h.ctl.snapshot());
    expect(r.req.p1).toMatchObject({ forceSwitch: [true], slots: [0] });
    r.ctl.choose('p1', 0, { kind: 'switch', to: 1 });
    expect(r.log().some(l => l.startsWith('|move|p2a: m0|Tackle|p1a: m1'))).toBe(true); // the slower foe still moves
    expect(r.req.p1?.slots).toEqual([0]);
  });

  it('a dragged-in Pokemon is not "sent out", and Red Card / Eject Button say what happened', () => {
    const trainers = { p2: { name: '민수', title: '반바지 꼬마', sprite: 'youngster' } };
    const h = harness({ trainers, p1: [mon('golisopod', ['tackle']), mon('slowbro', ['tackle'])], p2: [mon('gyarados', ['tackle'], { item: 'ejectbutton' }), mon('blissey', ['tackle'], { item: 'redcard' })] });
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p2', 0, mv(0));
    expect(h.msgs.p1).toContain('상대 갸라도스는 탈출버튼으로 교체된다!');
    h.ctl.choose('p2', 0, { kind: 'switch', to: 1 });
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p2', 0, mv(0));
    expect(h.msgs.p1).toContain('상대 해피너스는 갑주무사에게 레드카드를 내밀었다!');
    expect(h.msgs.p1).toContain('야도란은 끌려나왔다!');
    expect(h.msgs.p1).not.toContain('가랏! 야도란!');
    // Whirlwind on the trainer's side: no "내보냈다".
    const w = harness({ trainers, p1: [mon('pidgeot', ['whirlwind'])], p2: [mon('snorlax', ['splash']), mon('lapras', ['splash'])] });
    w.ctl.choose('p1', 0, mv(0));
    w.ctl.choose('p2', 0, mv(0));
    expect(w.msgs.p1).toContain('상대 라프라스는 끌려나왔다!');
    expect(w.msgs.p1.some(m => m.includes('라프라스를 내보냈다'))).toBe(false);
  });

  it('Chilly Reception warns of its joke and still switches out', () => {
    const h = harness({ p1: [mon('slowking', ['chillyreception']), mon('snorlax', ['tackle'])], p2: [mon('slowbro', ['tackle'])] });
    h.ctl.choose('p1', 0, mv(0));
    h.ctl.choose('p2', 0, mv(0));
    expect(h.msgs.p1).toContain('야도킹은 썰렁한 개그를 하려 한다!');
    expect(h.req.p1).toMatchObject({ forceSwitch: [true], slots: [0] });
  });

  it('Perish Song counts each step once, and a smart AI leaves before the count hits 0', () => {
    const h = harness({ ai: { p2: 3 }, p1: [mon('gengar', ['perishsong', 'protect'])], p2: [mon('blissey', ['softboiled', 'seismictoss'], { level: 60 }), mon('lapras', ['surf'])] });
    for (let t = 0; t < 4 && !h.ctl.done; t++) if (h.req.p1 && !h.req.p1.forceSwitch) h.ctl.choose('p1', 0, mv(t === 0 ? 0 : 1));
    expect(count(h.msgs.p1, '상대 해피너스의 멸망 카운트가 3이 되었다!')).toBe(1);
    expect(h.sim('p2').pokemon.find(p => p.species.id === 'blissey')?.fainted).toBe(false);
  });
});
