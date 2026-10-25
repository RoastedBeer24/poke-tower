// "Download for offline play": put the images a run needs into the same cache the service worker
// reads (CacheFirst), so the game works without a connection. Saves already go to the device first.
import type { Meta } from '../game/types';
import { monAtlas, itemSrcs, arena, trainerAtlas } from './assets';
import { BIOMES } from '../game/biomes';
import { REGIONS, REGION_IDS } from '../game/regions';
import { HELD, STONES } from '../game/items';
import { storageOf } from '../game/storage';
import { loadSlots } from './save';

const CACHE = 'pokeapi-assets'; // runtime cache name in vite.config.ts

export function offlineUrls(meta: Meta): string[] {
  const urls = new Set<string>();
  const species = new Set([...meta.starters, ...storageOf(meta).mons.map(m => m.species)]);
  for (const sp of species) {
    for (const back of [false, true]) {
      const base = monAtlas(sp, { back })[0];
      urls.add(base + '.json');
      urls.add(base + '.png');
    }
  }
  for (const k of ['pokeball', 'greatball', 'ultraball', 'masterball', 'potion', 'superpotion', 'hyperpotion', 'maxpotion', 'fullrestore', 'revive', 'maxrevive', 'fullheal', 'ether', 'elixir', 'rarecandy', ...HELD, ...STONES]) {
    const src = itemSrcs(k)[0];
    if (src) urls.add(src);
  }
  for (const b of Object.keys(BIOMES)) for (const u of Object.values(arena(b))) urls.add(u);
  for (const r of REGION_IDS) {
    const reg = REGIONS[r];
    for (const d of [...reg.leaders, ...reg.elite4, reg.champion]) {
      urls.add(trainerAtlas(d.sprite) + '.json');
      urls.add(trainerAtlas(d.sprite) + '.png');
    }
  }
  return [...urls];
}

/** Download everything; reports progress. Already cached files are skipped. */
export async function downloadOffline(meta: Meta, onProgress: (done: number, total: number) => void): Promise<number> {
  if (!('caches' in window)) throw new Error('이 브라우저는 오프라인 저장을 지원하지 않아요.');
  const cache = await caches.open(CACHE);
  const urls = offlineUrls(meta);
  let done = 0;
  let saved = 0;
  const queue = [...urls];
  const worker = async () => {
    while (queue.length) {
      const url = queue.shift()!;
      try {
        if (!(await cache.match(url))) {
          const res = await fetch(url, { mode: 'cors' });
          if (res.ok) {
            await cache.put(url, res);
            saved++;
          }
        }
      } catch {
        /* skip files that fail */
      }
      onProgress(++done, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return saved;
}

/** When the connection comes back, push saves made offline. */
export function watchConnection(onChange: (online: boolean) => void) {
  const up = () => { onChange(true); void loadSlots(); };
  const down = () => onChange(false);
  window.addEventListener('online', up);
  window.addEventListener('offline', down);
  return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
}
