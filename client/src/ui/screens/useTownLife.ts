// 광장의 하루 · 다우징 · 야생 출몰 (game/townLife.ts) as town spots: residents by the hour, the day's hidden items (flat,
// invisible; the follower senses them) and the wild Pokemon of this 20-minute window (talk = a 목격 도감 record).
import { useEffect, useRef, useState } from 'react';
import type { Spot, Talk } from './Town';
import { townFx } from './Town';
import { openTiles, type MapJson, RESIDENTS, residentsOn, slotNow, DOWSE_MAPS, dowseSpots, dowseTaken, takeDowse, lootText, wildNow, wildWindow, noteSighting, WILD_PLACES, type DowseMap, type WildPlace } from '../../game/townLife';
import { today } from '../../game/tp';
import { weatherAt } from '../../game/home';
import { EMO } from '../../game/followerTalk';
import { koSpecies } from '../../game/dex';
import { iga, eul } from '../../game/battle/josa';
import { updateSlot } from '../save';
import { sfx, playCry } from '../audio';
import { followerSprite, loadFollowers } from '../follow';
import { canCatch, wildDone } from '../../game/catch';
import type { Meta } from '../../game/types';

const url = (k: string) => import.meta.env.BASE_URL + (k.includes('/') ? 'region/' : 'town/') + k + '.json';
const cache = new Map<string, [number, number][]>();
const LIFE_MAPS: string[] = [...WILD_PLACES];

const WILD_WHERE: Record<WildPlace, string> = {
  mauville: '광장에 놀러 왔다', 'asdal/beach': '해변에 놀러 왔다', 'asdal/underground': '발굴장에 나타났다',
  'asdal/forest': '풀숲에서 튀어나왔다', 'asdal/desert': '모래 속에서 모습을 드러냈다', 'asdal/volcano': '화산재 사이에서 나타났다',
};
export type CatchTarget = { id: string; sp: string; shiny: boolean; place: WildPlace; w: number };
export function useTownLife(say: (t: Talk) => void, openCatch: (c: CatchTarget) => void = () => undefined) {
  const [tiles, setTiles] = useState<Record<string, [number, number][]>>(() => Object.fromEntries([...cache]));
  useEffect(() => {
    for (const k of LIFE_MAPS) if (!cache.has(k)) void fetch(url(k)).then(r => r.json()).then((m: MapJson) => { cache.set(k, openTiles(m)); setTiles(Object.fromEntries([...cache])); }, () => undefined);
  }, []);
  const [sprites, setSprites] = useState(false);
  useEffect(() => { void loadFollowers().then(() => setSprites(true), () => undefined); }, []);
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick(n => n + 1), 60_000); return () => clearInterval(t); }, []);
  const wildRef = useRef<{ map: string; sp: string; x: number; y: number }[]>([]);
  const hiddenRef = useRef<{ map: string; x: number; y: number; id: string }[]>([]);
  const sense = useRef((at: { map: string; x: number; y: number }): number | null => {
    let best = Infinity;
    for (const h of hiddenRef.current) if (h.map === at.map) best = Math.min(best, Math.abs(h.x - at.x) + Math.abs(h.y - at.y));
    return best <= 2 ? EMO.surprise : best <= 6 ? EMO.curious : null;
  }).current;
  /** The spots, built inside the town's world (blocked = fixed people / signs per map, the same on every device). */
  const build = (meta: Meta, blocked: (map: string) => Set<string>): Record<string, Spot[]> => {
  const day = today(), now = Date.now(), wxDay = weatherAt(), wet = wxDay === 'rain' || wxDay === 'snow';
  const wx = wxDay === 'rain' ? 'rain' : wxDay === 'snow' ? 'snow' : 'clear';
  const slot = slotNow();
  const spots: Record<string, Spot[]> = {};
  const add = (map: string, s: Spot) => { (spots[map] ??= []).push(s); };

  // Residents (광장의 하루)
  for (const map of new Set(RESIDENTS.flatMap(r => Object.values(r.at).map(s => s!.map)))) {
    for (const st of residentsOn(map, slot, wet)) add(map, { id: st.r.id, kind: 'npc', x: st.x, y: st.y, gfx: st.r.gfx, face: st.face, wander: st.wander, talk: (): Talk => ({ name: st.r.name, text: st.line, gfx: st.r.gfx }) });
  }

  // Hidden items (다우징): from the map's open tiles minus fixed people / signs, the same on every device.
  const hidden: { map: string; x: number; y: number; id: string }[] = [];
  for (const map of DOWSE_MAPS) {
    const t = tiles[map];
    if (!t) continue;
    const no = blocked(map);
    for (const d of dowseSpots(day, map as DowseMap, t.filter(([x, y]) => !no.has(`${x},${y}`)))) {
      if (dowseTaken(meta, d.id)) continue;
      hidden.push({ map, ...d });
      add(map, { id: `dowse:${d.id}`, kind: 'npc', x: d.x, y: d.y, gfx: 'none', flat: true, hint: 'none', talk: (): Talk => {
        let loot: ReturnType<typeof takeDowse> = null;
        updateSlot(s => { loot = takeDowse(s.meta, d.id); });
        if (!loot) return { name: '', text: '이미 누군가 파 간 자리 같다.' };
        sfx('buy');
        townFx(map, d.x, d.y, 'dig_find');
        return { name: '', text: `발밑의 흙이 살짝 부풀어 있다… 파 보니 무언가 묻혀 있었다!\n\n${eul(lootText(loot))} 찾았다!` };
      } });
    }
  }
  hiddenRef.current = hidden;

  // Wild Pokemon (야생 출몰)
  const w = wildWindow(now);
  wildRef.current = [];
  for (const place of WILD_PLACES) {
    const t = tiles[place];
    if (!t) continue;
    const no = blocked(place);
    for (const m of wildNow(place, now, wx, t.filter(([x, y]) => !no.has(`${x},${y}`)))) {
      if (!followerSprite(m.sp) || wildDone(meta, m.id, w)) continue;
      wildRef.current.push({ map: place, sp: m.sp, x: m.x, y: m.y });
      const name = koSpecies(m.sp);
      const where = WILD_WHERE[place];
      add(place, { id: m.id, kind: 'mon', x: m.x, y: m.y, species: m.sp, shiny: m.shiny, wander: m.legend ? 1 : 3, talk: (): Talk => {
        playCry(m.sp);
        const look = m.shiny ? '\n\n몸 빛깔이 보통과 다르다… 반짝반짝 빛나고 있다!' : '';
        const text = m.legend
          ? `전설의 포켓몬 ${iga(name)} 모습을 드러냈다!\n\n가만히 이쪽을 바라보고 있다. 곧 사라져 버릴 것 같다…${look}`
          : `야생 ${iga(name)} ${where}!${look}\n\n가만히 바라보고 있으니 이쪽을 신기한 듯 쳐다본다.`;
        return { name: '', text, choices: [
          { label: '사진 찍기', run: () => {
            let r = { first: false, counted: false, firstShiny: false };
            updateSlot(s => { r = noteSighting(s.meta, m.sp, w, undefined, m.shiny); });
            sfx(r.first || r.firstShiny ? 'confirm' : 'select');
            townFx(place, m.x, m.y, m.shiny || m.legend ? 'shiny' : 'sign');
            const extra = r.firstShiny ? ' 빛나는 모습(이로치)도 함께 기록했다!' : '';
            say({ name: '', text: r.first ? `찰칵! ${name}의 모습을 목격 도감에 처음으로 기록했다!${extra}` : r.counted ? `찰칵! ${name}의 사진을 한 장 더 찍었다.${extra}` : `${name}의 사진은 방금 찍었다. 잠시 뒤 다른 포켓몬이 올지도 모른다.` });
          } },
          ...(canCatch(m.sp) ? [{ label: '포획하기', run: () => openCatch({ id: m.id, sp: m.sp, shiny: m.shiny, place, w }) }] : []),
          { label: '그냥 둔다', run: () => undefined },
        ] };
      } });
    }
  }
  return spots;
  };
  return { build, sense, hidden: () => hiddenRef.current, wild: () => wildRef.current, key: `${tick}:${Object.keys(tiles).length}:${sprites}` };
}
