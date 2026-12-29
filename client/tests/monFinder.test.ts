// 포켓몬 찾기 (game/monFinder.ts)
import { describe, expect, it } from 'vitest';
import { ORIGINAL_SPECIES, koSpecies } from '../src/game/dex';
import { AHEAD_DAYS, POOL_MAP, evoHow, findMons, nextOpen, whenText, whereIs } from '../src/game/monFinder';
import { FISH, spOf } from '../src/game/games/fishing';
import { WILD, slotOf, wildPool, wildWx } from '../src/game/townLife';
import { nodeOf } from '../src/game/worldMap';

const NOON = new Date(2031, 5, 3, 12).getTime();
describe('포켓몬 찾기', () => {
  it('finds by Korean name, 초성 and English', () => {
    expect(findMons('피카츄')[0]).toBe('pikachu');
    expect(findMons('ㅍㅋㅊ')).toContain('pikachu');
    expect(findMons('gengar')[0]).toBe('gengar');
    expect(findMons('')).toEqual([]);
  });
  it('every original Pokemon can be met somewhere', () => {
    const none = ORIGINAL_SPECIES.filter(sp => { const w = whereIs(sp, NOON); return !w.wild.length && !w.fish.length && !w.scout && !w.from && !w.roam; });
    expect(none.map(koSpecies)).toEqual([]);
  }, 60000);
  it('the next chance agrees with what the wild draws from', () => {
    for (const w of WILD.filter((_, i) => i % 23 === 0)) for (const p of w.where) {
      const t = nextOpen(w, p, NOON);
      if (t === null) continue;
      const d = new Date(t);
      expect(wildPool(p, slotOf(d.getHours()), wildWx(p, t), d.getMonth() + 1), `${w.sp} ${p}`).toContain(w);
    }
  });
  it('words for the time and the evolution', () => {
    expect(whenText(NOON, NOON)).toBe('지금 올 수 있어요');
    expect(whenText(NOON + 3 * 3600e3, NOON)).toBe('약 3시간 뒤부터');
    expect(whenText(NOON + 20 * 3600e3, NOON)).toBe('내일 8시쯤부터');
    expect(whenText(null)).toContain(String(AHEAD_DAYS));
    expect(evoHow('charmander', 'charmeleon')).toBe('레벨 16');
    expect(evoHow('onix', 'steelix')).toMatch(/지니고 통신교환/);
    expect(evoHow('growlithe', 'arcanine')).toMatch(/사용/);
  });
  it('fishing spots lead to real places', () => {
    for (const f of FISH) { const w = whereIs(spOf(f), NOON); expect(w.fish.length).toBeGreaterThan(0); }
    for (const m of Object.values(POOL_MAP)) if (m !== 'asdal/home_farm') expect(nodeOf(m)).toBeTruthy();
    expect(whereIs('raikou', NOON).roam!.length).toBeGreaterThan(3);
    expect(whereIs('raticate', NOON).thief).toBe(true);
  });
});
