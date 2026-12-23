// 포케피디아 (game/games/pokepedia.ts): the candidate pool, the defensive chart with its ability caveat, evolution / Pokedex
// hints, scoring and grades, pay, name search (초성 too), daily determinism.
import { describe, expect, it } from 'vitest';
import {
  BALL_NAME, CELLS, chartCells, dailyAnswer, dexHint, evoAfter, evoBefore, exactGuess, genOf, giveUp, guess, HINT_COUNT, newPedia,
  openHint, PEDIA_POOL, pediaGrade, pediaPay, pediaScore, poolOf, POKEPEDIA_HOWTO, QUIZ_FORMS, searchNames, typeMult,
} from '../src/game/games/pokepedia';
import { REGION_FORM_IDS } from '../src/game/battle/custom';
import { species, TYPES } from '../src/game/dex';

describe('pokepedia pool', () => {
  it('base forms 1-1025 plus regional forms; no Megas, battle-only, cosmetic or 포모나 forms', () => {
    expect(new Set(PEDIA_POOL).size).toBe(PEDIA_POOL.length);
    expect(PEDIA_POOL.length).toBeGreaterThan(1090);
    expect(PEDIA_POOL.length).toBeLessThan(1130);
    for (const id of ['rattataalola', 'meowthgalar', 'growlithehisui', 'taurospaldeaaqua', 'wooperpaldea', 'ursalunabloodmoon', 'rotomwash', 'landorustherian']) expect(PEDIA_POOL).toContain(id);
    for (const id of ['charizardmegax', 'kyogreprimal', 'darmanitangalarzen', 'pikachualola', 'vivillonfancy', 'alcremierubycream', 'arceusfire', 'meowsticf', 'basculinbluestriped', ...REGION_FORM_IDS]) expect(PEDIA_POOL).not.toContain(id);
    for (const id of QUIZ_FORMS) { const s = species(id); expect(s.exists).toBe(true); expect(s.battleOnly).toBeFalsy(); expect(s.isMega).toBeFalsy(); }
  });
  it('generations: regional forms count as their base, Bloodmoon as Gen 9; a filter keeps only those', () => {
    expect(genOf('rattataalola')).toBe(1);
    expect(genOf('ursalunabloodmoon')).toBe(9);
    expect(genOf('sprigatito')).toBe(9);
    const g1 = poolOf([1]);
    expect(g1.length).toBeGreaterThan(151);
    expect(g1.every(id => genOf(id) === 1)).toBe(true);
    expect(poolOf([])).toBe(PEDIA_POOL);
  });
});

describe('pokepedia chart', () => {
  it('plain matchups: dual types multiply, immunities are 0', () => {
    expect(typeMult('Grass', ['Water', 'Ground'])).toBe(4);
    expect(typeMult('Electric', ['Water', 'Ground'])).toBe(0);
    expect(typeMult('Bug', ['Fire', 'Flying'])).toBe(0.25);
  });
  it('one ability-free cell = solid; abilities that change it = faint cells', () => {
    // Zebstrika: Lightning Rod / Motor Drive / Sap Sipper → Electric x0.5 or x0, Grass x1 or x0 (the site's own example)
    expect(chartCells('zebstrika', 'Electric')).toEqual({ cells: [0.5, 0], varies: true });
    expect(chartCells('zebstrika', 'Grass')).toEqual({ cells: [1, 0], varies: true });
    expect(chartCells('zebstrika', 'Ground')).toEqual({ cells: [2], varies: false });
    // a single ability: always the same cell (Rotom: only Levitate)
    expect(chartCells('rotom', 'Ground')).toEqual({ cells: [0], varies: false });
    // Dry Skin's x1.25 has no cell: only the plain cell, faint (Toxicroak: Anticipation / Dry Skin / Poison Touch)
    expect(chartCells('toxicroak', 'Fire')).toEqual({ cells: [1], varies: false });
    expect(chartCells('toxicroak', 'Water')).toEqual({ cells: [1, 0], varies: true });
    // Wonder Guard: everything not super effective is 0
    expect(chartCells('shedinja', 'Fire')).toEqual({ cells: [2], varies: false });
    expect(chartCells('shedinja', 'Water')).toEqual({ cells: [0], varies: false });
    // Thick Fat (Snorlax: Immunity / Thick Fat / Gluttony): fire x1 or x0.5
    expect(chartCells('snorlax', 'Fire')).toEqual({ cells: [1, 0.5], varies: true });
  });
  it('every candidate puts every type in a chart cell', () => {
    for (const id of PEDIA_POOL) for (const t of TYPES) for (const c of chartCells(id, t).cells) expect(CELLS as readonly number[]).toContain(c);
  });
  it('this game\'s own abilities are left out (the originals are used)', () => {
    // Flygon's hidden ability is 모래정령 here; the original Levitate decides the chart
    expect(chartCells('flygon', 'Ground')).toEqual({ cells: [0], varies: false });
  });
});

describe('pokepedia hints', () => {
  it('evolution methods', () => {
    expect(evoBefore('bulbasaur')).toBeNull();
    expect(evoAfter('bulbasaur')).toBe('레벨업');
    expect(evoAfter('venusaur')).toBeNull();
    expect(evoBefore('raichu')).toBe('도구');
    expect(evoBefore('alakazam')).toBe('통신교환');
    expect(evoBefore('crobat')).toBe('친밀도');
    expect(evoBefore('weavile')).toBe('도구 / 레벨업');
    expect(evoBefore('ambipom')).toBe('기술 / 레벨업');
    expect(evoAfter('eevee')).toBe('분기');
    expect(evoAfter('pikachu')).toBe('도구'); // Raichu and Alolan Raichu: both by stone
    expect(evoBefore('zebstrika')).toBe('레벨업');
    expect(evoAfter('zebstrika')).toBeNull();
  });
  it('Pokedex values', () => {
    expect(dexHint('pikachu', 20)).toBe('0.4 m');
    expect(dexHint('pikachu', 21)).toBe('6.0 kg');
    expect(dexHint('pikachu', 22)).toBe('190');
    expect(dexHint('pikachu', 23)).toBe('노랑');
    expect(dexHint('pikachu', 25)).toBe('수컷 50%');
    expect(dexHint('pikachu', 26)).toBe('보통-빠름');
    expect(dexHint('magikarp', 26)).toBe('느림');
    expect(dexHint('magnemite', 25)).toBe('무성');
    expect(dexHint('bulbasaur', 25)).toBe('수컷 87.5%');
    expect(dexHint('chansey', 25)).toBe('100% 암컷');
    expect(dexHint('articuno', 22)).toBe('3');
    expect(dexHint('bulbasaur', 24)).toBe('괴수 · 식물');
  });
});

describe('pokepedia play', () => {
  it('score = hints opened (once each) + guesses; a right guess ends it', () => {
    let s = newPedia('free', 100, [], () => 0.5);
    s = { ...s, answer: 'zebstrika' };
    s = openHint(s, 19); s = openHint(s, 3); s = openHint(s, 3); s = openHint(s, 8); s = openHint(s, 24); s = openHint(s, 18);
    expect(pediaScore(s)).toBe(5);
    s = guess(s, 'zapdos'); s = guess(s, 'zapdos');
    expect(s.wrong).toEqual(['zapdos', 'zapdos']);
    expect(pediaScore(s)).toBe(7);
    s = guess(s, 'zebstrika');
    expect(s.done).toBe('solved');
    expect(pediaScore(s)).toBe(8);
    expect(openHint(s, 0)).toBe(s);
    expect(guess(s, 'pikachu')).toBe(s);
    expect(openHint(s, HINT_COUNT)).toBe(s);
  });
  it('grades: 7 / 11 / 15 / 20 belong to the better ball', () => {
    expect(pediaGrade(1)).toBe('masterball');
    expect(pediaGrade(7)).toBe('masterball');
    expect(pediaGrade(8)).toBe('beastball');
    expect(pediaGrade(11)).toBe('beastball');
    expect(pediaGrade(15)).toBe('ultraball');
    expect(pediaGrade(20)).toBe('greatball');
    expect(pediaGrade(21)).toBe('pokeball');
    expect(BALL_NAME.beastball).toBe('울트라볼');
  });
  it('pay: by grade, the daily x1.5, nothing for giving up', () => {
    const base = { ...newPedia('free', 1), answer: 'pikachu', opened: [1, 2, 3], guesses: 1, done: 'solved' as const };
    expect(pediaPay(base)).toBe(900);
    expect(pediaPay({ ...base, mode: 'daily' })).toBe(1350);
    expect(pediaPay({ ...base, opened: Array.from({ length: 25 }, (_, i) => i) })).toBe(200);
    expect(pediaPay(giveUp({ ...base, done: undefined }))).toBe(0);
    for (const g of [1, 9, 13, 18, 30]) { const p = pediaPay({ ...base, opened: [], guesses: g }); expect(p).toBeGreaterThanOrEqual(200); expect(p).toBeLessThanOrEqual(3000); }
  });
  it('daily: the same answer for the day, from the pool; days differ', () => {
    expect(dailyAnswer(20000)).toBe(dailyAnswer(20000));
    expect(newPedia('daily', 20000).answer).toBe(dailyAnswer(20000));
    const days = new Set(Array.from({ length: 30 }, (_, i) => dailyAnswer(20000 + i)));
    expect(days.size).toBeGreaterThan(25);
    for (const a of days) expect(PEDIA_POOL).toContain(a);
  });
  it('자유 with generations draws only from them', () => {
    for (let i = 0; i < 50; i++) expect([3, 5]).toContain(genOf(newPedia('free', 1, [5, 3]).answer));
  });
});

describe('pokepedia search', () => {
  it('Korean prefix first, then contained; 초성; English; at most 12', () => {
    const r = searchNames('피카');
    expect(r[0]).toBe('pikachu');
    expect(searchNames('ㅍㅋㅊ')).toContain('pikachu');
    expect(searchNames('ㅍㅋㅊ')[0]).toBe('pikachu');
    expect(searchNames('pika')[0]).toBe('pikachu');
    expect(searchNames('츄').length).toBeLessThanOrEqual(12);
    expect(searchNames('츄')).toContain('pikachu');
    expect(searchNames('꼬렛')).toEqual(expect.arrayContaining(['rattata', 'rattataalola']));
    expect(searchNames('')).toEqual([]);
    expect(searchNames('피카', poolOf([1]))).not.toContain('pikipek');
  });
  it('Enter: an exact name or the only prefix match', () => {
    expect(exactGuess('피카츄')).toBe('pikachu');
    expect(exactGuess('Pikachu')).toBe('pikachu');
    expect(exactGuess('제브라')).toBe('zebstrika');
    expect(exactGuess('피')).toBeNull();
    expect(exactGuess('없는이름')).toBeNull();
  });
  it('the explanation has text', () => {
    expect(POKEPEDIA_HOWTO.length).toBeGreaterThan(2);
    expect(POKEPEDIA_HOWTO.every(s => s.lines.length > 0)).toBe(true);
  });
});
