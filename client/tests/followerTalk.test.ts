import { describe, it, expect } from 'vitest';
import { petLine, petTalk, placeKind, findChance, findPool, foundText, seeded, EMOTIONS, TALK_GAIN_MAX, type PetCtx, type PetSave } from '../src/game/followerTalk';
import { itemName } from '../src/game/asdalBag';

const base: PetCtx = { name: '리자몽', types: ['fire', 'flying'], friendship: 120, hp: 1, map: 'asdal/route1', place: 'route', outdoor: true, weather: null, phase: 'day', season: 'spring' };
/** Every line it can say in a context (many seeds). */
const lines = (c: PetCtx, n = 600) => new Set(Array.from({ length: n }, (_, i) => petLine(c, seeded(i + 1)).text));

describe('follower talk: places', () => {
  it('reads the kind of place from the map', () => {
    expect(placeKind('asdal/cd_center', { name: '청동시티 포켓몬센터' })).toBe('center');
    expect(placeKind('center')).toBe('center');
    expect(placeKind('asdal/gym_rock', { name: '청동시티 체육관' })).toBe('gym');
    expect(placeKind('asdal/lg_champ', { name: '챔피언의 방' })).toBe('league');
    expect(placeKind('asdal/icecave', { name: '얼음의 왕의 동굴' })).toBe('cave');
    expect(placeKind('asdal/tomb', { name: '쇠의 왕의 고분' })).toBe('ruins');
    expect(placeKind('asdal/forest', { name: '별빛숲', outdoor: true })).toBe('forest');
    expect(placeKind('asdal/route6', { name: '6번 도로', outdoor: true })).toBe('desert');
    expect(placeKind('asdal/gomnaru', { name: '물보라시티', outdoor: true, sea: true })).toBe('shore');
    expect(placeKind('asdal/cheongdong', { name: '청동시티', outdoor: true })).toBe('town');
    expect(placeKind('asdal/route1', { name: '1번 도로', outdoor: true })).toBe('route');
    expect(placeKind('asdal/route4', { name: '4번 수로', outdoor: true, sea: true }, true)).toBe('sea');
    expect(placeKind('asdal/cd_house', { name: '석공의 집' })).toBe('indoor');
    expect(placeKind('mauville')).toBe('town');
    expect(placeKind('towerlobby')).toBe('tower');
  });
});

describe('follower talk: lines by context', () => {
  it('status comes first, with the poison balloon for poison', () => {
    for (let i = 1; i < 50; i++) {
      const l = petLine({ ...base, status: 'tox' }, seeded(i));
      expect(l.emotion).toBe('poisoned');
      expect(l.text).toContain('독');
    }
    expect(petLine({ ...base, status: 'par' }, seeded(3)).text).toMatch(/저려|마비/);
  });

  it('a worn-out Pokemon mostly says it is tired', () => {
    const sad = Array.from({ length: 200 }, (_, i) => petLine({ ...base, hp: 0.1 }, seeded(i + 7))).filter(l => l.emotion === 'sad').length;
    expect(sad).toBeGreaterThan(120);
  });

  it('type lines fit the weather: fire dislikes rain, water loves it', () => {
    const fireRain = lines({ ...base, weather: 'rain' });
    expect([...fireRain].some(t => t.includes('비가 싫은지'))).toBe(true);
    const waterRain = lines({ ...base, name: '거북왕', types: ['water'], weather: 'rain' });
    expect([...waterRain].some(t => t.includes('비를 맞으며 즐거워'))).toBe(true);
    expect([...waterRain].some(t => t.includes('비가 싫은지'))).toBe(false);
    // No rain, no rain lines.
    expect([...lines(base)].some(t => t.includes('비'))).toBe(false);
  });

  it('ghosts liven up at night, and night lines only come at night', () => {
    const night = lines({ ...base, name: '팬텀', types: ['ghost', 'poison'], phase: 'night' });
    expect([...night].some(t => t.includes('밤이 되자'))).toBe(true);
    expect([...lines({ ...base, name: '팬텀', types: ['ghost', 'poison'] })].some(t => t.includes('밤'))).toBe(false);
  });

  it('places and story places have their own lines', () => {
    const cave = lines({ ...base, map: 'asdal/slab', place: 'cave', outdoor: false });
    expect([...cave].some(t => t.includes('동굴'))).toBe(true);
    const forest = lines({ ...base, map: 'asdal/forest', place: 'forest' });
    expect([...forest].some(t => t.includes('별 제단'))).toBe(true);
    expect([...lines(base)].some(t => t.includes('별 제단'))).toBe(false);
  });

  it('friendship sets the tone', () => {
    const fond = Array.from({ length: 300 }, (_, i) => petLine({ ...base, types: [], friendship: 255, map: 'x', place: 'indoor', outdoor: false }, seeded(i + 1)));
    expect(fond.some(l => l.emotion === 'love')).toBe(true);
    const shy = lines({ ...base, types: [], friendship: 10, map: 'x', place: 'indoor', outdoor: false });
    expect([...shy].some(t => t.includes('낯을 가리는'))).toBe(true);
    expect([...shy].some(t => t.includes('믿음'))).toBe(false);
  });

  it('picks the right particles for the name', () => {
    const withB = lines({ ...base, name: '리자몽' }), noB = lines({ ...base, name: '피카츄', types: ['electric'] });
    for (const t of withB) { expect(t).not.toMatch(/리자몽[가는를와] /); expect(t).not.toContain('undefined'); }
    for (const t of noB) { expect(t).not.toMatch(/피카츄[이은을과] /); expect(t).not.toContain('undefined'); }
    expect(foundText('피카츄', '오랭열매', '레드')).toContain('피카츄가 무언가를');
    expect(foundText('피카츄', '오랭열매', '레드')).toContain('오랭열매를 받았다');
  });

  it('is repeatable with the same seed, and every emotion is a known balloon', () => {
    const c = { ...base, weather: 'snow' as const, season: 'winter' as const };
    expect(petLine(c, seeded(42))).toEqual(petLine(c, seeded(42)));
    for (let i = 0; i < 100; i++) expect(EMOTIONS).toContain(petLine(c, seeded(i)).emotion);
  });
});

describe('follower talk: friendship and found items', () => {
  it('friendship grows at most TALK_GAIN_MAX a day, then again the next day', () => {
    let save: PetSave | undefined;
    let gained = 0;
    for (let i = 0; i < 10; i++) { const r = petTalk(save, 100, 'u1', 100, false); save = r.save; gained += r.gain; }
    expect(gained).toBe(TALK_GAIN_MAX);
    const next = petTalk(save, 101, 'u1', 100, false);
    expect(next.gain).toBe(1);
    expect(petTalk(undefined, 5, 'u1', 255, false).gain).toBe(0);   // already maxed
  });

  it('finds nothing outside 아스달, at most one item a day, and only bag items', () => {
    let any = 0;
    for (let u = 0; u < 300; u++) {
      let save: PetSave | undefined;
      let found = 0;
      for (let i = 0; i < 10; i++) {
        const r = petTalk(save, 200, `uid${u}`, 255, true);
        save = r.save;
        if (r.item) { found++; expect(itemName(r.item)).not.toBe(r.item); }
      }
      expect(found).toBeLessThanOrEqual(1);
      any += found;
      expect(petTalk(undefined, 200, `uid${u}`, 255, false).item).toBeNull();
    }
    expect(any).toBeGreaterThan(0);
  });

  it('is deterministic by Pokemon and day, and fonder Pokemon find more', () => {
    expect(petTalk(undefined, 300, 'abc', 200, true)).toEqual(petTalk(undefined, 300, 'abc', 200, true));
    const count = (fr: number) => { let n = 0; for (let d = 0; d < 2000; d++) if (petTalk(undefined, d, 'same', fr, true).item) n++; return n; };
    const low = count(0), high = count(255);
    expect(high).toBeGreaterThan(low);
    expect(low / 2000).toBeLessThan(0.08);
    expect(high / 2000).toBeLessThan(0.22);
    expect(findChance(0)).toBeCloseTo(0.04);
    expect(findPool(70).some(([id]) => id === 'lumberry')).toBe(false);
    expect(findPool(255).some(([id]) => id === 'lumberry')).toBe(true);
  });

  it('a find the day before does not block today', () => {
    const save: PetSave = { day: 9, talks: 3, found: 9 };
    const r = petTalk(save, 10, 'x', 100, true);
    expect(r.save.talks).toBe(1);
    expect(r.gain).toBe(1);
  });
});
