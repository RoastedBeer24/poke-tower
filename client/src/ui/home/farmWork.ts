// 농장 포켓몬이 일하는 모습 (owner's pick H1, 2026-12): every few seconds one farm Pokemon that isn't busy walks over to its
// job (game/farmPets.ts JOBS: by its types) and does it, with a pixelfx effect of its type (minifx `farm_*`). A show only: the
// work itself (watering, picking, weeds...) is counted by game/home.ts petsWater / tick. Drawn on your own farm and on a
// friend's (from what the visitor sees).
import { useEffect, useRef } from 'react';
import { spotBusy, spotPos, spotReact, spotSend, townFx, townFxReady } from '../screens/Town';
import type { MiniFx } from '../miniFx';
import type { JobType } from '../../game/farmPets';
import { species } from '../../game/dex';
import { TOYS, type PetState, type PlacedToy } from '../../game/farmLife';

export interface Worker {
  id: string; species: string; /** asleep now: it does nothing */ asleep?: boolean;
  /** what it is up to (game/farmLife.ts stateOf) */
  state?: PetState;
  /** a wish not granted yet: it looks at you now and then */
  wish?: boolean;
  /** spots of its best friend / the older one of its family / its rival, when they live here too */
  buddy?: string; parent?: string; rival?: string;
}
type Tile = { x: number; y: number };
/** What is on the farm to work on (tiles, unpadded). */
export interface FarmScene {
  map: string;
  /** growing crops, thirsty ones, ripe ones, dear ones, tilled soil, weeds */
  crops: Tile[]; dry: Tile[]; ripe: Tile[]; rare: Tile[]; soil: Tile[]; weeds: Tile[];
  /** building fronts */
  house: Tile; shed?: Tile; smithy?: Tile; casks: Tile[]; hives: Tile[]; post: Tile;
  /** open ground anywhere */
  ground: () => Tile | null;
  night: boolean; wet: boolean;
  /** 놀이 가구 on the farm (the tile to play on) */
  toys?: PlacedToy[];
}
export interface Act { at: Tile; near: boolean; fx?: MiniFx; /** the effect on the worker itself, not on the tile it works */ self?: boolean; emotion: number; motion: 'hop' | 'spin'; run?: boolean; times?: number }
export const TYPE_FX: Record<JobType, MiniFx> = {
  Water: 'farm_water', Grass: 'farm_leaf', Fire: 'farm_fire', Electric: 'farm_spark', Ice: 'farm_frost', Fighting: 'farm_punch', Poison: 'farm_poison', Ground: 'farm_soil', Flying: 'farm_feather',
  Psychic: 'farm_psy', Bug: 'farm_pollen', Rock: 'dig_rock', Ghost: 'farm_wisp', Dragon: 'farm_aura', Dark: 'dig_pick', Steel: 'farm_clang', Fairy: 'farm_fairy', Normal: 'dig_pick',
};
const TOY_FX: Record<string, MiniFx> = { decor_g_pool: 'farm_water', decor_g_sand: 'farm_soil', decor_g_log: 'farm_leaf', decor_tire: 'farm_punch', decor_g_ball: 'farm_fairy', decor_g_slide: 'farm_feather', decor_jump_mat: 'farm_spark' };
const NEUTRAL = 1, LOVE = 6;
const HAPPY = 0, ANGRY = 4, SURPRISE = 7, CURIOUS = 8, MUSIC = 9;
/** What a Pokemon of type `t` would do now, or null (nothing of its kind to do). Pure but for `r`. */
export function actOf(t: JobType, s: FarmScene, r: () => number = Math.random): Act | null {
  const any = (l: Tile[]) => (l.length ? l[Math.floor(r() * l.length)]! : null);
  const on = (at: Tile | null | undefined, fx: MiniFx, more: Partial<Act> = {}): Act | null => (at ? { at, near: true, fx, emotion: HAPPY, motion: 'hop', ...more } : null);
  switch (t) {
    case 'Water': return s.wet ? on(s.ground(), TYPE_FX[t], { near: false, self: true, emotion: MUSIC, motion: 'spin' }) : on(any(s.dry) ?? any(s.crops), TYPE_FX[t], { times: 2 });
    case 'Grass': return on(any(s.crops), TYPE_FX[t], { motion: 'spin' });
    case 'Fire': return on(s.house, TYPE_FX[t], { near: false, self: true, times: 2 });
    case 'Electric': return on(s.smithy, TYPE_FX[t], { near: false, self: true, times: 2 });
    case 'Ice': return on(any(s.casks), TYPE_FX[t]);
    case 'Fighting': return on(any(s.weeds), TYPE_FX[t], { emotion: ANGRY, times: 2 });
    case 'Poison': return on(s.shed ?? s.house, TYPE_FX[t], { near: false, self: true });
    case 'Ground': return on(any(s.soil), TYPE_FX[t], { times: 2 });
    case 'Flying': return on(s.post, TYPE_FX[t], { self: true, emotion: MUSIC, run: true });
    case 'Psychic': return on(any(s.ripe) ?? any(s.crops), TYPE_FX[t], { motion: 'spin' });
    case 'Bug': return on(any(s.hives) ?? any(s.crops), TYPE_FX[t]);
    case 'Rock': return on(s.ground(), TYPE_FX[t], { near: false, self: true, times: 3 });
    case 'Ghost': return s.night ? on(any(s.crops), TYPE_FX[t], { emotion: CURIOUS, motion: 'spin' }) : null;
    case 'Dragon': return on(any(s.rare), TYPE_FX[t]);
    case 'Dark': return s.night ? on(any(s.soil) ?? s.ground(), TYPE_FX[t], { near: false, self: true, emotion: SURPRISE, run: true }) : null;
    case 'Steel': return on(s.smithy ?? s.shed ?? s.house, TYPE_FX[t], { near: false, self: true, times: 3 });
    case 'Fairy': return on(any(s.crops), TYPE_FX[t], { emotion: MUSIC, motion: 'spin' });
    case 'Normal': return on(s.ground(), TYPE_FX[t], { near: false, self: true, emotion: CURIOUS });
    default: return null;
  }
}
/** Send workers to their jobs while `active` (on the farm, nothing special going on). */
export function useFarmWork(active: boolean, workers: Worker[], scene: () => FarmScene | null) {
  const now = useRef({ workers, scene });
  now.current = { workers, scene };
  const kinds = [...new Set(workers.map(w => w.species))].sort().join();
  useEffect(() => { if (active && kinds) townFxReady([...new Set<MiniFx>(['farm_heart', 'farm_punch', ...Object.values(TOY_FX), ...kinds.split(',').flatMap(sp => species(sp).types.map(t => TYPE_FX[t as JobType]))])]); }, [active, kinds]);
  useEffect(() => {
    if (!active) return;
    let stop = false, last = '';
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (f: () => void, ms: number) => { timers.push(setTimeout(() => { if (!stop) f(); }, ms)); if (timers.length > 60) timers.splice(0, 30); };
    const go = () => {
      const { workers: ws, scene: sc } = now.current;
      later(go, 3500 + Math.random() * 3500);
      if (document.hidden || document.querySelector('.overlay')) return;
      const free = ws.filter(w => !w.asleep && !spotBusy(w.id) && spotPos(w.id) && (ws.length < 2 || w.id !== last));
      const w = free[Math.floor(Math.random() * free.length)], s = w ? sc() : null;
      if (!w || !s) return;
      const chance = Math.random(), awake = (id?: string) => ws.find(o => o.id === id && !o.asleep && !spotBusy(o.id));
      // Breakfast, the evening together, sheltering from rain: they stay where they are.
      if (w.state === 'meal' || w.state === 'gather' || w.state === 'shelter') {
        last = w.id;
        const p = spotPos(w.id);
        if (w.wish && chance < 0.3) { spotReact(w.id, CURIOUS, 'hop'); return; }
        spotReact(w.id, w.state === 'shelter' ? NEUTRAL : w.state === 'meal' ? HAPPY : chance < 0.5 ? MUSIC : HAPPY, w.state === 'gather' && chance < 0.5 ? 'spin' : 'hop');
        if (p && w.state === 'gather' && species(w.species).types.includes('Fire')) townFx(s.map, p.x, p.y, TYPE_FX.Fire, 0, 0.44, { back: true });
        return;
      }
      if (w.wish && chance < 0.2) { last = w.id; spotReact(w.id, CURIOUS, 'hop'); return; }
      /** Walk over to another one; both show `e`. */
      const visit = (o: Worker, e: number, fx: MiniFx) => {
        const p = spotPos(o.id);
        if (!p) return;
        last = w.id;
        spotSend(w.id, { to: p, near: true, hold: 2600, then: ok => {
          if (!ok || stop) return;
          const q = spotPos(o.id);
          if (!q) return;
          spotReact(w.id, e, 'hop'); later(() => spotReact(o.id, e, 'hop'), 350); later(() => townFx(s.map, q.x, q.y, fx, 0, 0.44), 200);
        } });
      };
      const rival = awake(w.rival), parent = awake(w.parent), buddy = awake(w.buddy);
      if (rival && chance < 0.35) { visit(rival, ANGRY, 'farm_punch'); return; }
      if (parent && chance < 0.45) { visit(parent, LOVE, 'farm_heart'); return; }
      if (buddy && chance < 0.3) { visit(buddy, LOVE, 'farm_heart'); return; }
      // Play furniture: two at a time when another one fits.
      const toys = (s.toys ?? []).filter(t => TOYS[t.id]?.fits(w.species));
      if (toys.length && Math.random() < (w.state === 'play' ? 0.6 : 0.35)) {
        const t = toys[Math.floor(Math.random() * toys.length)]!, more = free.filter(o => o.id !== w.id && (o.state === 'work' || o.state === 'play') && TOYS[t.id]!.fits(o.species));
        const two = more.length ? [w, more[Math.floor(Math.random() * more.length)]!] : [w];
        last = w.id;
        two.forEach((o, k) => spotSend(o.id, { to: { x: t.x, y: t.y }, near: true, run: true, hold: 3600, then: ok => {
          if (!ok || stop) return;
          for (let n = 0; n < 3; n++) later(() => { spotReact(o.id, n % 2 ? HAPPY : MUSIC, n % 2 ? 'spin' : 'hop'); if (!k) townFx(s.map, t.x, t.y, TOY_FX[t.id] ?? 'farm_fairy', 0, 0.44); }, n * 1100 + k * 350);
        } }));
        return;
      }
      const types = [...species(w.species).types] as JobType[];
      if (types.length > 1 && Math.random() < 0.5) types.reverse();
      const glad = w.state === 'play' ? types.find(t => t === (s.wet ? 'Water' : 'Ice')) : undefined, g = glad ? s.ground() : null;   // rain for Water types, snow for Ice ones
      const act = glad && g ? { at: g, near: false, fx: TYPE_FX[glad], self: true, emotion: MUSIC, motion: 'spin' as const, times: 2 } : types.map(t => actOf(t, s)).find(Boolean);
      if (!act) return;
      last = w.id;
      spotSend(w.id, { to: act.at, near: act.near, run: act.run, hold: 2600, then: ok => {
        if (!ok || stop) return;
        const p = spotPos(w.id);
        const fxAt = act.self && p ? p : act.at;
        spotReact(w.id, act.emotion, act.motion);
        for (let k = 0; k < (act.times ?? 1); k++) later(() => { if (act.fx) townFx(s.map, fxAt.x, fxAt.y, act.fx, 0, 0.44, act.self ? { back: true } : {}); }, 150 + k * 620);
      } });
    };
    later(go, 1500);
    return () => { stop = true; for (const t of timers) clearTimeout(t); };
  }, [active]);
}
