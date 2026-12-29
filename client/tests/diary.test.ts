import { describe, it, expect } from 'vitest';
import type { Meta, Mon, SaveSlot } from '../src/game/types';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { deposit, storageOf, viewOrder, boxSearchMatch, searchWords, evolveStored, type ViewSort } from '../src/game/storage';
import { noteBattle, diaryLines } from '../src/game/growth';
import { noteDiary, mergeDiary, tidyDiary, DIARY_CAP, dayLabel, dayOf } from '../src/game/diary';
import { setCrew } from '../src/game/farm/farm';
import { mergeSaves } from '../src/game/saveSync';
import { today } from '../src/game/tp';

const meta = () => ({ tp: 100000 } as unknown as Meta);
const mk = (sp: string, level = 50, seed = 1) => createMon(sp, { level, rng: new Rng(seed) });

describe('박스 정렬', () => {
  const rows = () => {
    const a = mk('garchomp', 50, 1), b = mk('pikachu', 70, 2), c = mk('bulbasaur', 30, 3);
    a.ribbons = ['x']; b.ribbons = ['x', 'y', 'z'];
    a.rec = { battles: 5, at: 3 }; b.rec = { battles: 1, at: 1 }; c.rec = { battles: 9, at: 2 };
    return [a, b, c].map((m, i) => ({ m, i }));
  };
  const names = (s: ViewSort, desc?: boolean) => viewOrder(rows(), s, desc).map(r => r.m.species);
  it('sorts by each key in its usual direction, and flips', () => {
    expect(names('bst')).toEqual(['garchomp', 'pikachu', 'bulbasaur']); // 600, 320, 318
    expect(names('bst', false)).toEqual(['bulbasaur', 'pikachu', 'garchomp']);
  });
  it('level / ribbons / uses / dex / type / box / new', () => {
    expect(names('level')).toEqual(['pikachu', 'garchomp', 'bulbasaur']);
    expect(names('level', false)).toEqual(['bulbasaur', 'garchomp', 'pikachu']);
    expect(names('ribbons')).toEqual(['pikachu', 'garchomp', 'bulbasaur']);
    expect(names('uses')).toEqual(['bulbasaur', 'garchomp', 'pikachu']);
    expect(names('dex')).toEqual(['bulbasaur', 'pikachu', 'garchomp']);
    expect(names('dex', true)).toEqual(['garchomp', 'pikachu', 'bulbasaur']);
    expect(names('type')).toEqual(['pikachu', 'bulbasaur', 'garchomp']); // the games' type order: Electric, Grass, Dragon
    expect(names('box')).toEqual(['garchomp', 'pikachu', 'bulbasaur']);
    expect(names('new')).toEqual(['garchomp', 'bulbasaur', 'pikachu']);
  });
  it('favourites stay first', () => {
    const r = rows();
    r[2].m.fav = true;
    expect(viewOrder(r, 'level').map(x => x.m.species)[0]).toBe('bulbasaur');
  });
});

describe('박스 검색', () => {
  const g = () => { const m = mk('garchomp'); m.moves = [{ id: 'earthquake', pp: 10, maxPp: 10 } as Mon['moves'][number]]; m.ability = 'roughskin'; return m; };
  it('matches Korean and English names, moves and abilities', () => {
    for (const q of ['한카리아스', 'garchomp', 'Garchomp', '지진', 'earthquake', '까칠한피부', '드래곤 지진']) expect(boxSearchMatch(g(), searchWords(q)), q).toBe(true);
    for (const q of ['피카츄', '화염방사', '한카리아스 화염방사']) expect(boxSearchMatch(g(), searchWords(q)), q).toBe(false);
  });
});

describe('포켓몬 일기', () => {
  it('notes joining, first win, streaks, ribbons, the house and evolution', () => {
    const mt = meta();
    deposit(mt, [Object.assign(mk('gible', 60), { rec: { from: '스카우트' } })]);
    const m = storageOf(mt).mons[0];
    expect(m.diary?.[0]).toMatchObject({ k: 'met', v: '스카우트' });
    const team = [structuredClone(m)];
    for (let i = 1; i <= 7; i++) noteBattle(mt, 'tower', team, true, i);
    noteBattle(mt, 'tower', team, false, 0);
    noteBattle(mt, 'tower', team, true, 1);
    const kinds = m.diary!.map(e => e.k);
    expect(kinds.filter(k => k === 'win1').length).toBe(1);
    // One streak entry a day per mode: the best.
    expect(m.diary!.filter(e => e.k === 'streak').map(e => e.v)).toEqual(['tower:7']);
    expect(m.diary!.some(e => e.k === 'ribbon' && e.v === '7연승 리본')).toBe(true);
    setCrew(mt, [m.uid]);
    setCrew(mt, [m.uid]);
    expect(m.diary!.filter(e => e.k === 'home').length).toBe(1);
    expect(evolveStored(mt, m, 'gabite')).toBe(true);
    expect(m.diary!.at(-1)).toMatchObject({ k: 'evo', v: 'gible>gabite' });
    const text = diaryLines(m).map(l => l[1]);
    expect(text[0]).toBe('스카우트로 영입되어 박스에 왔다.');
    expect(text).toContain('배틀타워에서 첫 승리를 거뒀다!');
    expect(text).toContain('배틀타워에서 7연승을 함께했다.');
    expect(text).toContain('7연승 리본을 받았다.');
    expect(text).toContain('딥상어동에서 한바이트로 진화했다!');
    expect(text).toContain('마이 하우스로 이사해 함께 살기 시작했다.');
  });
  it('trials keep no diary until signed', () => {
    const mt = meta();
    deposit(mt, [Object.assign(mk('gible'), { trialDay: today() })]);
    expect(storageOf(mt).mons[0].diary).toBeUndefined();
  });
  it('older Pokemon show the day they joined', () => {
    const m = mk('gible');
    const at = new Date(2026, 11, 14, 12).getTime();
    m.rec = { at, from: '스카우트' };
    expect(diaryLines(m, dayOf(at))).toEqual([['12월 14일', '스카우트로 영입되어 박스에 왔다.']]);
    expect(dayLabel(dayOf(at), dayOf(at) + 400)).toBe('2026년 12월 14일');
  });
  it('is capped, keeping the day it joined', () => {
    const m = mk('gible');
    noteDiary(m, 'met', '스카우트', 1);
    for (let i = 0; i < DIARY_CAP + 20; i++) noteDiary(m, 'ribbon', `r${i}`, 2 + i);
    expect(m.diary!.length).toBe(DIARY_CAP);
    expect(m.diary![0].k).toBe('met');
    expect(m.diary!.at(-1)!.v).toBe(`r${DIARY_CAP + 19}`);
    expect(m.diary![1].v).toBe('r21');
  });
  it('merges two devices by union, sorted by day', () => {
    const a = [{ d: 1, k: 'met' as const }, { d: 3, k: 'ribbon' as const, v: 'A' }, { d: 5, k: 'streak' as const, v: 'tower:5' }];
    const b = [{ d: 1, k: 'met' as const }, { d: 2, k: 'win1' as const, v: 'tower' }, { d: 5, k: 'streak' as const, v: 'tower:8' }];
    expect(mergeDiary(a, b)).toEqual([{ d: 1, k: 'met' }, { d: 2, k: 'win1', v: 'tower' }, { d: 3, k: 'ribbon', v: 'A' }, { d: 5, k: 'streak', v: 'tower:8' }]);
    expect(tidyDiary([...a, ...a])).toEqual(a);
  });
  it('saveSync merges a box Pokemon whose diary changed on both devices', () => {
    const mon = mk('gible');
    noteDiary(mon, 'met', '스카우트', 1);
    const slot = (diary: Mon['diary'], at: number) => ({ slot: 0, updatedAt: at, meta: { tp: 0, storage: { mons: [{ ...structuredClone(mon), diary }] } } } as unknown as SaveSlot);
    const base = slot(mon.diary, 1);
    const local = slot([...mon.diary!, { d: 2, k: 'ribbon', v: 'A' }], 2);
    const remote = slot([...mon.diary!, { d: 3, k: 'home' }], 3);
    const r = mergeSaves(base, local, remote);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.storage!.mons[0].diary!.map(e => e.k)).toEqual(['met', 'ribbon', 'home']);
  });
});
