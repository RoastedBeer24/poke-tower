// "에셋 미리 받기": downloads sprites, cries, move animations and music ahead of time into the same
// caches the service worker serves from (see runtimeCaching in vite.config.ts), so later loads are
// instant and the game works offline. Already cached files are skipped, so it can be resumed.
import { ALL_SPECIES, Dex } from '../game/dex';
import { BIOME_POOLS } from '../game/biomes';
import { REGION_IDS } from '../game/regions';
import { monAtlas, monKey, PR } from './assets';
import { animFile } from './battleAnim';
import { AUDIO_BASE, battleTrack, biomeTrack } from './audio';

const ANIM = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta';

export type Category = 'sprites' | 'shiny' | 'anims' | 'cries' | 'music' | 'town';
export const CATEGORIES: { id: Category; label: string; note: string }[] = [
  { id: 'sprites', label: '포켓몬 스프라이트', note: '모든 포켓몬의 앞·뒷모습' },
  { id: 'anims', label: '기술 애니메이션', note: '연출 데이터와 이미지' },
  { id: 'cries', label: '울음소리', note: '' },
  { id: 'music', label: '배경음악', note: '용량이 커요' },
  { id: 'town', label: '마을 동반 포켓몬', note: '' },
  { id: 'shiny', label: '이로치 스프라이트', note: '' },
];

/** Which service-worker cache a URL belongs in (must match vite.config.ts). */
export function cacheFor(url: string): string {
  if (url.includes('/town/follow/')) return 'town-follow';
  if (url.includes('/battle-anims/')) return 'battle-anims';
  if (url.startsWith(AUDIO_BASE)) return 'game-audio-v2';
  return 'pokeapi-assets';
}

const atlasFiles = (bases: string[]) => bases.slice(0, 1).flatMap(b => [b + '.json', b + '.png']);

/** URLs for a category. Move animations need a second step (their image is named inside the json). */
export async function urlsFor(cat: Category): Promise<string[]> {
  const mons = ALL_SPECIES;
  switch (cat) {
    case 'sprites': return mons.flatMap(id => [...atlasFiles(monAtlas(id)), ...atlasFiles(monAtlas(id, { back: true }))]);
    case 'shiny': return mons.flatMap(id => [...atlasFiles(monAtlas(id, { shiny: true })), ...atlasFiles(monAtlas(id, { back: true, shiny: true }))]);
    case 'cries': return [...new Set(mons.map(id => `${AUDIO_BASE}/cry/${monKey(id)}.m4a`))];
    case 'anims': return [...new Set(Dex.moves.all().filter(m => !m.isNonstandard || m.isMax || m.isZ).map(m => `${ANIM}/battle-anims/${animFile(m.name)}.json`))];
    case 'music': {
      const t = new Set(['title', 'menu', 'town', 'mystery_encounter_gen_6_gts', 'battle_wild', 'battle_wild_strong', 'battle_trainer', 'battle_rival', 'battle_rival_3', 'battle_final', 'battle_legendary_kanto']);
      for (const b of Object.keys(BIOME_POOLS)) t.add(biomeTrack(b));
      for (const region of REGION_IDS) for (const kind of ['npc', 'boss']) for (const stage of [1, 9, 10]) t.add(battleTrack({ kind, region, stage }));
      return [...t].map(k => `${AUDIO_BASE}/bgm/${k}.mp3`);
    }
    case 'town': {
      const base = import.meta.env.BASE_URL + 'town/follow/';
      const index = await fetch(base + 'index.json').then(r => r.json() as Promise<Record<string, unknown>>, () => ({}));
      return Object.keys(index).map(k => `${location.origin}${base}${k}.png`);
    }
  }
}

export interface Progress { done: number; total: number; failed: number; bytes: number; skipped: number }

/** Download everything in the chosen categories (8 at a time); `stop()` ends it early. */
export function downloadAssets(cats: Category[], onProgress: (p: Progress) => void) {
  let stopped = false;
  const p: Progress = { done: 0, total: 0, failed: 0, bytes: 0, skipped: 0 };
  const run = (async () => {
    try { await navigator.storage?.persist?.(); } catch { /* not supported */ }
    const lists = await Promise.all(cats.map(urlsFor));
    const queue = [...new Set(lists.flat())];
    p.total = queue.length;
    onProgress({ ...p });
    const caches_ = new Map<string, Cache>();
    const cacheOf = async (name: string) => caches_.get(name) ?? (caches_.set(name, await caches.open(name)), caches_.get(name)!);
    const one = async (url: string) => {
      const cache = await cacheOf(cacheFor(url));
      if (await cache.match(url)) { p.skipped++; return; }
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) { p.failed++; return; }
      const blob = await res.clone().blob();
      p.bytes += blob.size;
      await cache.put(url, res);
      // A move animation names its image inside the json: fetch that too.
      if (url.includes('/battle-anims/')) {
        try {
          const d = await blob.text().then(t => JSON.parse(t)).then(j => (Array.isArray(j) ? j[0] : j) as { graphic?: string });
          if (d?.graphic) queue.push(`${PR}/battle_anims/${encodeURIComponent(d.graphic)}.png`), p.total++;
        } catch { /* not json */ }
      }
    };
    const worker = async () => {
      while (!stopped && queue.length) {
        const url = queue.shift()!;
        try { await one(url); } catch { p.failed++; }
        p.done++;
        if (p.done % 5 === 0 || !queue.length) onProgress({ ...p });
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    onProgress({ ...p });
    return p;
  })();
  return { done: run, stop: () => { stopped = true; } };
}
