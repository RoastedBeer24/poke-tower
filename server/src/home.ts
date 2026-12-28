// 마이 하우스: the shape check of the view a player uploads for visitors (pure, so tests can run it without the Worker).
// The client makes it (game/home.ts homeView) and cleans what it receives again (cleanView); here only what keeps the
// table sane and a visitor's tab safe: a known house level, at most HOME_PLOTS plots, short sprite names, a bounded furniture
// list on the home maps, at most six pets.

export const HOME_MAX_BYTES = 90_000;
export const HOME_PLOTS = 1200, HOME_PLOTS_MIN = 0, HOME_LANDS = 4, HOME_LEVELS = 4, HOME_PETS = 6, HOME_PLACED = 300, HOME_STORES = 4;
export const HOME_MAPS = ['asdal/home', 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_base', 'asdal/home_hut', 'asdal/home_green'];
const STATES = ['locked', 'untilled', 'empty', 'thirsty', 'growing', 'ripe', 'sprinkler'];
const VISIT = ['look', 'water', 'harvest'];
const GFX = /^[a-z0-9_]{1,40}$/, ID = /^[a-z0-9]{1,40}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

const LOT_IDS = ['hut', 'green', 'shed', 'smithy', 'hive0', 'hive1', 'hive2', 'cask0', 'cask1', 'cask2', 'mill', 'barn', 'mush'];
/** The view as JSON to store (only the known fields), or the reason it is refused. */
export function checkHomeView(v: unknown): { view: string } | { error: string } {
  const bad = { error: '집 정보가 올바르지 않아요.' };
  if (!isObj(v)) return bad;
  if (!int(v.level, 0, HOME_LEVELS - 1) || !int(v.plots, HOME_PLOTS_MIN, HOME_PLOTS)) return bad;
  if (v.land !== undefined && !int(v.land, 0, HOME_LANDS - 1)) return bad;
  if (v.green !== undefined && typeof v.green !== 'boolean') return bad;
  if (v.store !== undefined && !int(v.store, 0, HOME_STORES - 1)) return bad;
  if (v.smithy !== undefined && !int(v.smithy, 0, 3)) return bad;
  if (v.hives !== undefined && !int(v.hives, 0, 3)) return bad;
  if (v.casks !== undefined && !int(v.casks, 0, 3)) return bad;
  if (v.mill !== undefined && v.mill !== 1) return bad;
  if (v.barn !== undefined && !int(v.barn, 0, 2)) return bad;
  if (v.mush !== undefined && !int(v.mush, 0, 2)) return bad;
  const lots: Record<string, [number, number]> = {};
  if (v.lots !== undefined) {
    if (!isObj(v.lots)) return bad;
    for (const [k, p] of Object.entries(v.lots)) {
      if (!LOT_IDS.includes(k) || !Array.isArray(p) || p.length !== 2 || !int(p[0], 0, 99) || !int(p[1], 0, 99)) return bad;
      lots[k] = [p[0] as number, p[1] as number];
    }
  }
  if (typeof v.visit !== 'string' || !VISIT.includes(v.visit)) return bad;
  if (!Array.isArray(v.field) || v.field.length > HOME_PLOTS) return bad;
  const field = [];
  for (const f of v.field) {
    if (!isObj(f) || typeof f.s !== 'string' || !STATES.includes(f.s) || typeof f.gfx !== 'string' || !GFX.test(f.gfx)) return bad;
    if (f.c !== undefined && (typeof f.c !== 'string' || !ID.test(f.c))) return bad;
    // `i` = the plot's tile id (2026-12 coordinate farm: y * 48 + x, the greenhouse 4000 + y * 16 + x); old views have none
    if (f.i !== undefined && !int(f.i, 0, 8191)) return bad;
    field.push({ ...(f.i !== undefined ? { i: f.i } : {}), ...(f.c !== undefined ? { c: f.c } : {}), s: f.s, gfx: f.gfx });
  }
  if (!Array.isArray(v.placed) || v.placed.length > HOME_PLACED) return bad;
  const placed = [];
  for (const p of v.placed) {
    if (!isObj(p) || typeof p.id !== 'string' || !GFX.test(p.id) || typeof p.map !== 'string' || !HOME_MAPS.includes(p.map)) return bad;
    if (!int(p.x, 0, 99) || !int(p.y, 0, 99)) return bad;
    placed.push({ id: p.id, map: p.map, x: p.x, y: p.y });
  }
  if (!Array.isArray(v.pets) || v.pets.length > HOME_PETS) return bad;
  const pets = [];
  for (const p of v.pets) {
    if (!isObj(p) || typeof p.species !== 'string' || !ID.test(p.species) || typeof p.shiny !== 'boolean') return bad;
    if (typeof p.name !== 'string') return bad;
    pets.push({ species: p.species, shiny: p.shiny, name: p.name.slice(0, 20) });
  }
  // 수족관 연못 (optional; old clients send none)
  const pond = [];
  if (v.pond !== undefined) {
    if (!Array.isArray(v.pond) || v.pond.length > HOME_PETS) return bad;
    for (const p of v.pond) {
      if (!isObj(p) || typeof p.species !== 'string' || !ID.test(p.species) || typeof p.shiny !== 'boolean') return bad;
      pond.push({ species: p.species, shiny: p.shiny });
    }
  }
  // inside the farm's buildings (optional; pages before 2026-12-28 send none): the barn's Pokemon and trough, the mushroom logs, their keepers, the humidity, the mill grinding
  const pals = (l: unknown, max: number): Record<string, unknown>[] | null => {
    if (!Array.isArray(l) || l.length > max) return null;
    const out: Record<string, unknown>[] = [];
    for (const p of l) {
      if (!isObj(p) || typeof p.species !== 'string' || !ID.test(p.species) || typeof p.shiny !== 'boolean' || typeof p.name !== 'string') return null;
      if (p.g !== undefined && (typeof p.g !== 'string' || !ID.test(p.g))) return null;
      out.push({ species: p.species, shiny: p.shiny, name: p.name.slice(0, 20), ...(p.g ? { g: p.g } : {}) });
    }
    return out;
  };
  const inside: Record<string, unknown> = {};
  if (v.barnIn !== undefined) { const l = pals(v.barnIn, 8); if (!l) return bad; inside.barnIn = l; }
  if (v.keep !== undefined) { const l = pals(v.keep, 2); if (!l) return bad; inside.keep = l; }
  if (v.logs !== undefined) { if (!Array.isArray(v.logs) || v.logs.length > 8 || !v.logs.every(x => typeof x === 'string' && GFX.test(x))) return bad; inside.logs = v.logs; }
  if (v.feed !== undefined) { if (!int(v.feed, 0, 2)) return bad; inside.feed = v.feed; }
  if (v.hum !== undefined) { if (!int(v.hum, 0, 100)) return bad; inside.hum = v.hum; }
  if (v.grind !== undefined) inside.grind = 1;
  const view = JSON.stringify({ level: v.level, plots: v.plots, land: v.land ?? 0, visit: v.visit, field, placed, pets, green: v.green === true, store: v.store ?? 0, smithy: v.smithy ?? 0, hives: v.hives ?? 0, casks: v.casks ?? 0, ...(v.mill ? { mill: 1 } : {}), barn: v.barn ?? 0, mush: v.mush ?? 0, lots, pond, ...inside });
  if (view.length > HOME_MAX_BYTES) return { error: '집 정보가 너무 커요.' };
  return { view };
}
