// 고스트 배틀: the shape check of a ghost team a player uploads (pure, so tests can run it without the Worker).
// The full rules (legal sets, legend limits...) are checked again by whoever receives the team (client
// game/validMon.ts cleanTeam + game/ghost.ts ghostProblem); here only what keeps the table sane.

export const GHOST_MAX = 6;
export const GHOST_MAX_BYTES = 24_000;
/** Results one challenger may report a day (more are answered but not counted), and per ghost. */
export const GHOST_RESULTS_PER_DAY = 40;
export const GHOST_RESULTS_PER_GHOST = 3;

const ID = /^[a-z0-9]{1,40}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** The team as JSON to store, or the reason it is refused. */
export function checkGhostTeam(raw: unknown): { team: string; size: number } | { error: string } {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > GHOST_MAX) return { error: '포켓몬은 1~6마리여야 해요.' };
  const species = new Set<string>();
  for (const m of raw) {
    if (!isObj(m)) return { error: '팀 정보가 올바르지 않아요.' };
    if (typeof m.species !== 'string' || !ID.test(m.species)) return { error: '포켓몬 정보가 올바르지 않아요.' };
    if (typeof m.uid !== 'string' || !m.uid || m.uid.length > 40) return { error: '포켓몬 정보가 올바르지 않아요.' };
    if (!Array.isArray(m.moves) || m.moves.length < 1 || m.moves.length > 4) return { error: '기술 정보가 올바르지 않아요.' };
    if (!m.moves.every(x => isObj(x) && typeof x.id === 'string' && ID.test(x.id))) return { error: '기술 정보가 올바르지 않아요.' };
    if (typeof m.level !== 'number' || m.level < 1 || m.level > 100) return { error: '레벨이 올바르지 않아요.' };
    if (species.has(m.species)) return { error: '같은 포켓몬은 한 마리만 등록할 수 있어요.' };
    species.add(m.species);
  }
  const team = JSON.stringify(raw);
  if (team.length > GHOST_MAX_BYTES) return { error: '팀 정보가 너무 커요.' };
  return { team, size: raw.length };
}

/** A ghost's win rate with a prior (new ghosts sit at one half). */
export const ghostRate = (wins: number, losses: number) => (wins + 1) / (wins + losses + 2);
