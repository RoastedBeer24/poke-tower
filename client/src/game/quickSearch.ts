// 빠른 검색 (owner's pick 21, 2026-12): Ctrl+K in town. Menus, places, games, Pokemon and items in one box: names, other words for
// them and 초성. The rules only (what matches, in what order, what was used lately); ui/components/QuickSearch.tsx fills the list.
import { matchAt, squash } from './games/pokepedia';

export type FindKind = '메뉴' | '장소' | '게임' | '시설' | '포켓몬' | '도구';
/** `also` = other words it answers to; `base` = shown before anything is typed. */
export interface FindEntry { id: string; kind: FindKind; icon: string; name: string; note?: string; also?: string }
const KIND_ORDER: FindKind[] = ['메뉴', '장소', '시설', '게임', '포켓몬', '도구'];

/** How well an entry answers the query: smaller is better, null = not at all. */
export function scoreOf(e: FindEntry, q: string): number | null {
  const n = squash(e.name), a = matchAt(n, q);
  if (a === 0) return n.length === q.length ? 0 : 1;
  const words = e.name.split(/[\s·]+/).map(squash);
  if (words.includes(q)) return 0.7;   // 「레이스」 = 포켓몬 레이스 before 레이스포스
  if (words.some(w => matchAt(w, q) === 0)) return 2;
  if (a > 0) return 3;
  if ((e.also ?? '').split(/[\s·,]+/).filter(Boolean).some(w => matchAt(squash(w), q) === 0)) return 4;
  // the note only for real words: a couple of 초성 would find something in every sentence
  return q.length >= 2 && /[가-힣a-z0-9]/.test(q) && matchAt(squash(e.note ?? ''), q) >= 0 ? 6 : null;
}
export function findEntries<T extends FindEntry>(list: T[], query: string, recent: string[] = [], limit = 40): T[] {
  const q = squash(query);
  if (!q) return [];
  const hits = list.flatMap(e => { const s = scoreOf(e, q); return s === null ? [] : [{ e, s: s - (recent.includes(e.id) ? 0.5 : 0) }]; });
  hits.sort((x, y) => x.s - y.s || KIND_ORDER.indexOf(x.e.kind) - KIND_ORDER.indexOf(y.e.kind) || x.e.name.length - y.e.name.length);
  return hits.slice(0, limit).map(h => h.e);
}

const KEY = 'pt:search', KEEP = 10;
export function recentFinds(): string[] {
  try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string').slice(0, KEEP) : []; } catch { return []; }
}
export function noteFind(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify([id, ...recentFinds().filter(x => x !== id)].slice(0, KEEP))); } catch { /* full or blocked: not remembered */ }
}
