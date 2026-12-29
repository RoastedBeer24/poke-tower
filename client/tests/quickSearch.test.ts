import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findEntries, scoreOf, type FindEntry } from '../src/game/quickSearch';
import { SPOTS, gameSpot } from '../src/game/quickSpots';
import { GAMES, type GameId } from '../src/game/games/common';
import { taxiBlock, taxiFare, rideTaxi } from '../src/game/taxi';
import { HOME_NODE, WORLD, nodeOf, placeOfMap } from '../src/game/worldMap';
import { todayRows } from '../src/game/today';
import { emptyMeta } from '../src/ui/save';
import type { Meta } from '../src/game/types';

const E = (id: string, name: string, also?: string, note?: string): FindEntry => ({ id, kind: '메뉴', icon: '', name, also, note });
describe('빠른 검색', () => {
  const list = [E('a', '타워 대장간', '제작 단조'), E('b', '사설 대장간'), E('c', '작업 현황', '원정 가공기 제련로'), E('d', '포켓몬 퀴즈'), E('e', '대장', undefined, '무엇이든')];
  it('finds by name, by 초성, by other words; the exact name first', () => {
    expect(findEntries(list, '대장')[0]!.id).toBe('e');
    expect(findEntries(list, 'ㄷㅈㄱ').map(e => e.id).sort()).toEqual(['a', 'b']);
    expect(findEntries(list, '제련로').map(e => e.id)).toEqual(['c']);
    expect(findEntries(list, '없는말')).toEqual([]);
    expect(findEntries(list, '  ')).toEqual([]);
  });
  it('what was used lately goes first among equals', () => { expect(findEntries(list, '대장간', ['b'])[0]!.id).toBe('b'); });
  it('초성 never searches the notes', () => { expect(scoreOf(E('x', '가방', undefined, '도구 작물'), 'ㄷㄱ')).toBeNull(); });

  const mapOf = (k: string) => { for (const p of [`public/town/${k}.json`, `public/region/${k}.json`]) try { return JSON.parse(readFileSync(p, 'utf8')); } catch { /* the other folder */ } throw new Error(k); };
  it('every counter and game stands you on walkable ground, in a place the taxi knows', () => {
    const all = [...SPOTS.map(s => ({ id: s.id, map: s.map, at: s.at })), ...(Object.keys(GAMES) as GameId[]).map(g => ({ id: g, ...gameSpot(g) }))];
    for (const s of all) {
      const m = mapOf(s.map);
      if (s.at) expect(m.walk[s.at.y]?.[s.at.x], `${s.id} ${s.at.x},${s.at.y}`).toBe('1');
      const place = placeOfMap(s.map)?.key ?? 'mauville';
      expect(nodeOf(place), s.id).toBeTruthy();
    }
  });
});
describe('마이 하우스 택시', () => {
  const meta = (tp: number) => ({ tp } as Meta);
  it('home is free from anywhere above water, even with no TP', () => {
    for (const n of WORLD) {
      const why = taxiBlock(meta(0), n.key, HOME_NODE.key, false);
      if (['asdal/seafloor', 'asdal/trench'].includes(n.key)) expect(why).toBeTruthy(); else { expect(why).toBeNull(); expect(taxiFare(n.key, HOME_NODE.key)).toBe(0); }
    }
    const m = meta(0); expect(rideTaxi(m, 'asdal/volcano', HOME_NODE.key, false)).toBe(true); expect(m.tp).toBe(0);
  });
  it('from home every place costs what it does from the plaza, the plaza nothing', () => {
    expect(taxiFare('asdal/home_farm', 'mauville')).toBe(0);
    for (const n of WORLD) if (n.key !== 'mauville') for (const h of ['asdal/home_farm', 'asdal/home_in']) expect(taxiFare(h, n.key)).toBe(taxiFare('mauville', n.key));
  });
});
describe('오늘 화면', () => {
  it('works on a brand-new save and leaves it untouched', () => {
    const m = emptyMeta(), was = JSON.stringify(m), rows = todayRows(m);
    expect(JSON.stringify(m)).toBe(was);
    expect(new Set(rows.map(r => r.id)).size).toBe(rows.length);
    expect(rows.find(r => r.id === 'dowse')!.n).toBeGreaterThan(20);
    for (const r of rows) if (r.go && 'place' in r.go) expect(nodeOf(r.go.place), r.id).toBeTruthy();
  });
});
