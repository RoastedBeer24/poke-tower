// 마이 하우스: the shape check of the view a player uploads for visitors (pure, so tests can run it without the Worker).
// The client makes it (client/src/game/farm/friend.ts farmView) and cleans what it receives again (cleanFarmView); here only
// what keeps the table sane and a visitor's tab safe: known house level and zones, bounded lists, short ids.

export const HOME_MAX_BYTES = 90_000;
const HOME_LEVELS = 4, HOME_PETS = 6, HOME_PLACED = 300;
const GFX = /^[a-z0-9_]{1,40}$/, ID = /^[a-z0-9]{1,40}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

const ZONES = ['z0', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'green', 'mush'];
const FARM_MAPS = ['asdal/home_farm', 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f'], BUILD = /^[a-z]{2,10}$/, CELL = /^(?:|[1-4]:[a-z]{0,16}:[0-2])$/;
const farmMon = (m: unknown): Record<string, unknown> | null => (isObj(m) && typeof m.sp === 'string' && ID.test(m.sp) && typeof m.shiny === 'boolean' && typeof m.name === 'string' && typeof m.ab === 'string' && m.ab.length <= 30 && /^[a-z0-9]*$/.test(m.ab) ? { sp: m.sp, shiny: m.shiny, name: m.name.slice(0, 20), ab: m.ab } : null);
/** The view as JSON to store (only the known fields), or the reason it is refused. */
export function checkHomeView(v: unknown): { view: string } | { error: string } {
  const bad = { error: '집 정보가 올바르지 않아요.' };
  if (!isObj(v) || v.v !== 2) return bad;
  if (!int(v.level, 0, HOME_LEVELS - 1) || !int(v.xp, 0, 1e8) || !int(v.zones, 1, 8) || !isObj(v.build) || !isObj(v.cells) || !isObj(v.lines)) return bad;
  if (!Array.isArray(v.placed) || v.placed.length > HOME_PLACED || !Array.isArray(v.pond) || v.pond.length > HOME_PETS || !Array.isArray(v.crew) || v.crew.length > 16 || !Array.isArray(v.barn) || v.barn.length > 8) return bad;
  const placed = [], pond = [], build: Record<string, unknown> = {}, cells: Record<string, unknown> = {}, lines: Record<string, unknown> = {};
  for (const p of v.placed) { if (!isObj(p) || typeof p.id !== 'string' || !GFX.test(p.id) || typeof p.map !== 'string' || !FARM_MAPS.includes(p.map) || !int(p.x, 0, 99) || !int(p.y, 0, 99)) return bad; placed.push({ id: p.id, map: p.map, x: p.x, y: p.y, ...(p.f === 1 ? { f: 1 } : {}) }); }
  for (const p of v.pond) { if (!isObj(p) || typeof p.species !== 'string' || !ID.test(p.species) || typeof p.shiny !== 'boolean') return bad; pond.push({ species: p.species, shiny: p.shiny }); }
  for (const [k, p] of Object.entries(v.build)) { if (!BUILD.test(k) || !Array.isArray(p) || p.length !== 3 || !int(p[0], 1, 9) || !int(p[1], 0, 99) || !int(p[2], 0, 99)) return bad; build[k] = p; }
  if (Object.keys(build).length > 20) return bad;
  for (const [k, l] of Object.entries(v.cells)) { if (!ZONES.includes(k) || !Array.isArray(l) || l.length > 24 || !l.every(c => typeof c === 'string' && CELL.test(c))) return bad; cells[k] = l; }
  for (const [k, l] of Object.entries(v.lines)) {
    if (!ZONES.includes(k) || !Array.isArray(l) || l.length > 4) return bad; const o = [];
    for (const q of l) { if (!isObj(q) || !Array.isArray(q.c) || q.c.length > 8 || !q.c.every(c => typeof c === 'string' && ID.test(c)) || typeof q.m !== 'string' || !ID.test(q.m) || typeof q.f !== 'string' || !ID.test(q.f)) return bad; o.push({ c: q.c, m: q.m, f: q.f }); }
    lines[k] = o;
  }
  const crew = v.crew.map(farmMon), barn = v.barn.map(farmMon); if (crew.includes(null) || barn.includes(null)) return bad;
  const view = JSON.stringify({ v: 2, level: v.level, xp: v.xp, zones: v.zones, placed, pond, build, cells, lines, crew, barn });
  return view.length > HOME_MAX_BYTES ? { error: '집 정보가 너무 커요.' } : { view };
}
/** 일손 보내기: the Pokemon lent, as the friend's farm needs to know it. */
export function checkHand(x: unknown): string | null {
  const m = farmMon(x); if (!m) return null; const mv = (x as { mv?: unknown }).mv;
  return Array.isArray(mv) && mv.length <= 4 && mv.every(q => typeof q === 'string' && ID.test(q)) ? JSON.stringify({ ...m, mv }) : null;
}
export const HANDS_A_DAY = 3;
