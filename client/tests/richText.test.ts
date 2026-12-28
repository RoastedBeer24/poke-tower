import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { richLines, richPlain, richTokens, type RichGame } from '../src/ui/richText';
import { RELICS } from '../src/game/games/defense/relics';
import { BOONS, RARES } from '../src/game/games/maze/boons';

const kinds = (t: string, g: RichGame = 'td') => richTokens(t, g).filter(x => x.k).map(x => `${x.k}:${x.t}`);
const whole = (t: string, g: RichGame = 'td') => richTokens(t, g).map(x => x.t).join('');

describe('effect text emphasis', () => {
  it('marks numbers that mean something, not every digit', () => {
    expect(kinds('모든 아군의 방어 +6%, HP +4%')).toEqual(['n:+6%', 'n:+4%']);
    expect(kinds('적이 0.4초 멈춤', 'ab')).toEqual(['n:0.4초']);
    expect(kinds('시속 240km로 내달려 먼저 치고 빠지는 말.')).toEqual([]);
    expect(kinds('피해 {v}% 늘어남', 'ab')).toContain('n:{v}%');
  });
  it('colours a type only where it is named as a type', () => {
    expect(kinds('불꽃 타입 포켓몬의 공격 +14%')[0]).toBe('ty:불꽃');
    expect(richTokens('불꽃 타입', 'td')[0]!.type).toBe('Fire');
    expect(kinds('물리 공격이 강해진다').some(k => k.startsWith('ty'))).toBe(false);
    expect(kinds('풀타입 기술의 피해 +40%', 'mz')[0]).toBe('ty:풀');
  });
  it('explains a game word once a text, and once a window with a shared set', () => {
    const t = richTokens('배치 코스트 -2. 배치 코스트가 15% 빨리 참', 'td').filter(x => x.k === 'k');
    expect(t.length).toBe(1); expect(t[0]!.tip).toMatch(/^배치 코스트: /);
    const known = new Set<string>(); richTokens('승급에 드는 몬스터볼 -1', 'td', known);
    expect(richTokens('승급 2에서 진화', 'td', known).some(x => x.k === 'k')).toBe(false);
  });
  it('a price is red to the end of its sentence', () => {
    const t = richTokens('코인 +15, 대신 적의 HP +8%. 그 뒤는 그대로', 'td');
    expect(t.find(x => x.t.includes('대신'))!.k).toBe('bad');
    expect(t.find(x => x.t === '+8%')!.bad).toBe(true);
    expect(t.find(x => x.t === '+15')!.bad).toBeFalsy();
    expect(t[t.length - 1]!.k).toBe('');
  });
  it('marks by hand work and are never shown', () => {
    expect(kinds('{k:특별한 말}과 {bad:잃는 것}')).toEqual(['k:특별한 말', 'bad:잃는 것']);
    expect(richPlain('{k:특별한 말}과 {n:3}')).toBe('특별한 말과 3');
  });
  it('never loses or adds a letter, in every text of the three games', () => {
    const all: [string, RichGame][] = [];
    for (const r of Object.values(RELICS)) all.push([r.text, 'td']);
    for (const b of Object.values(BOONS)) all.push([b.desc(1), 'mz']);
    for (const r of Object.values(RARES)) all.push([r.desc, 'mz']);
    expect(all.length).toBeGreaterThan(200);
    for (const [t, g] of all) { expect(whole(t, g)).toBe(richPlain(t)); expect(richLines(t).join(' ').replace(/\s+/g, ' ')).toBe(t.replace(/\s+/g, ' ').trim()); }
  });
  it('every icon the screens name is drawn', () => {
    const src = ['games/Defense.tsx', 'games/DefenseField.tsx', 'games/AutoBattle.tsx', 'auto/parts.tsx', 'front/parts.tsx', 'maze/parts.tsx'].map(f => readFileSync(`src/ui/components/${f}`, 'utf8')).join('\n') + readFileSync('src/ui/screens/Maze.tsx', 'utf8');
    const ids = new Set([...src.matchAll(/GIcon id="([a-z_0-9]+)"/g)].map(m => m[1]!));
    for (const p of ['vanguard', 'guard', 'defender', 'sniper', 'caster', 'medic', 'supporter', 'specialist']) ids.add('pos_' + p);
    expect(ids.size).toBeGreaterThan(12);
    for (const id of ids) expect(existsSync(`public/gameicons/${id}.png`), id).toBe(true);
  });
});
