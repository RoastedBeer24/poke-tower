// 오늘 할 일: what the daily systems still offer today, each read from the day state it already keeps
// (berries meta.asdal.berryDay, ore spots oreDay, 지하대동굴 walls dig.day, the smithy's orders, the ranch's gifts,
// the garden, tonight's stars, the quiz, the follower...). Pure: nothing here changes the save.
import type { Meta } from './types';
import type { RegionIndex } from '../ui/asdal';
import { sparkling } from './dig';
import { levelOf, ordersFor } from './forge';
import { garden, stageOf } from './garden';
import { atRanch, ranch } from './ranch';
import { caravanTown } from './caravan';
import { outbreak, station } from './radio';
import { readTonight, tonight } from './stars';
import { trailFor, today as utcDay } from './trail';
import { storyFlags } from './asdalGoal';
import { koSpecies } from './dex';

export interface Todo {
  id: string;
  icon: string;
  label: string;
  note?: string;
  /** true = done today, false = still to do, undefined = just news (where the caravan is...). */
  done?: boolean;
  /** Counts toward the menu badge while not done (the things worth a nudge, not every berry tree). */
  nudge?: boolean;
  map?: string;
}

const QUIZ_PER_DAY = 10;   // ui/components/Quiz.tsx
const WALK_PER_DAY = 5;    // TownLobby: plaza walks, friendship +1 each
const isNight = (d: Date) => d.getHours() >= 19 || d.getHours() < 6;

/** Today's list. `raids`: hard (★6-7) raids on the board and how many are still unbeaten (computed by the caller). */
export function dailyTodo(meta: Meta, index: RegionIndex | null, opts: { now?: Date; raids?: { left: number; total: number } } = {}): Todo[] {
  const now = opts.now ?? new Date();
  const ms = now.getTime();
  const f = storyFlags(meta);
  const a = meta.asdal ?? {};
  const day = Math.floor((ms - now.getTimezoneOffset() * 60_000) / 86_400_000), dayStr = now.toDateString();   // asdalBag today()
  const out: Todo[] = [];
  const visited = (key: string) => f.has(`visit:${key}`);
  const mapName = (key: string) => index?.[key]?.name ?? '';
  const npcsWhere = (pick: (n: RegionIndex[string]['npcs'][number]) => boolean, mapOk: (key: string) => boolean) =>
    Object.entries(index ?? {}).flatMap(([key, m]) => (mapOk(key) ? m.npcs.filter(n => pick(n) && (!n.when || f.has(n.when))).map(n => ({ key, n })) : []));

  if (a.starter) {
    // Berry trees on the maps you have been to: a few berries each, once a day.
    const trees = npcsWhere(n => !!n.berry, visited);
    if (trees.length) {
      const picked = trees.filter(t => a.berryDay?.[t.n.id] === day).length;
      out.push({ id: 'berry', icon: '🍒', label: '열매 따기', note: `가 본 곳의 나무 ${picked}/${trees.length}`, done: picked >= trees.length });
    }
    // Ore spots (곡괭이), once a day each.
    if (f.has('pickaxe')) {
      const spots = npcsWhere(n => !!n.ore, k => visited(k) || !index?.[k]?.outdoor);
      if (spots.length) {
        const mined = spots.filter(s => a.oreDay?.[s.n.id] === day).length;
        out.push({ id: 'ore', icon: '⛏', label: '광석 캐기', note: `광석 바위 ${mined}/${spots.length}`, done: mined >= spots.length });
      }
      // The smithy's orders: three to deliver and two repair jobs, new every day.
      const fo = a.forge;
      const total = ordersFor(day, levelOf(fo?.xp ?? 0)).length;
      const done = fo?.orders?.day === day ? fo.orders.done.length : 0;
      out.push({ id: 'forge', icon: '🔨', label: '대장간 의뢰', note: `${done}/${total}건`, done: done >= total, map: 'asdal/smithy' });
    }
    // 지하대동굴: today's sparkling walls.
    if (f.has('kit')) {
      const walls = (index?.['asdal/underground']?.npcs ?? []).filter(n => n.dig).map(n => n.id);
      const lit = [...sparkling(walls, day)];
      if (lit.length) {
        const dug = lit.filter(id => a.dig?.day?.[id] === day).length;
        out.push({ id: 'dig', icon: '💎', label: '반짝이는 벽 파기', note: `지하대동굴 ${dug}/${lit.length}`, done: dug >= lit.length, nudge: true, map: 'asdal/underground' });
      }
    }
    // 공중정원 텃밭: plots ready to pick or dry for this stage.
    const plots = Object.values(garden(meta));
    if (plots.length || f.has('pail')) {
      const ripe = plots.filter(p => stageOf(p, ms) >= 4).length;
      const dry = plots.filter(p => { const s = stageOf(p, ms); return s < 4 && !(p.watered & (1 << s)); }).length;
      const empty = Math.max(0, 6 - plots.length);
      const notes = [ripe && `수확 ${ripe}칸`, dry && (f.has('pail') ? `물 줄 칸 ${dry}` : `마른 칸 ${dry}`), empty && `빈 칸 ${empty}`].filter(Boolean);
      out.push({ id: 'garden', icon: '🌱', label: '공중정원 텃밭', note: notes.join(' · ') || '잘 자라는 중', done: plots.length ? !ripe && !(dry && f.has('pail')) : undefined, nudge: plots.length > 0, map: 'asdal/nineveh' });
    }
    // 포켓몬 목장: each Pokemon there may have found something today.
    const mons = atRanch(meta);
    if (mons.length) {
      const gday = Math.floor(ms / 86_400_000), gift = ranch(meta).gift ?? {};
      const seen = mons.filter(m => gift[m.uid] === gday).length;
      out.push({ id: 'ranch', icon: '🐾', label: '목장 포켓몬 보러 가기', note: `${seen}/${mons.length}마리`, done: seen >= mons.length, nudge: true, map: 'asdal/route2' });
    }
    // 발자국 추적: today's rare one, once a day.
    if (f.has('ch1')) {
      const tday = utcDay(ms), met = f.has(`trail:${tday}`);
      const t = met ? null : trailFor(tday, [...f], k => index?.[k]?.grass);
      if (met || t) out.push({ id: 'trail', icon: '🐾', label: '발자국 추적', note: t ? `${mapName(t.map)}에 발자국이 나 있다` : '오늘의 포켓몬을 만났다', done: met, nudge: true, map: t?.map });
    }
    // 별의 신전: tonight's constellation (only at night; off 6번 도로).
    if (visited('asdal/route6')) {
      const read = readTonight(meta, now);
      out.push({ id: 'stars', icon: '✨', label: '별자리 잇기', note: read ? `「${tonight(now).name}」 완료` : isNight(now) ? `오늘 밤은 「${tonight(now).name}」 · 별의 신전 꼭대기` : '밤(19시~6시)에 별의 신전 꼭대기에서', done: read, nudge: isNight(now) && !read, map: 'asdal/st_4f' });
    }
    // Quiz at the lab: 100원 a right answer, ten a day.
    const quiz = meta.quiz?.day === dayStr ? meta.quiz.bp : 0;
    out.push({ id: 'quiz', icon: '❓', label: '연구소 퀴즈', note: `오늘 ${quiz}/${QUIZ_PER_DAY}문제`, done: quiz >= QUIZ_PER_DAY, map: 'asdal/lab' });
  }
  // The follower: talk once a day, walk the plaza (friendship).
  if (meta.storage?.mons.length) {
    out.push({ id: 'pet', icon: '💬', label: '함께 걷는 포켓몬과 이야기하기', done: meta.petDay === dayStr });
    const walked = meta.walk?.day === dayStr ? meta.walk.gained : 0;
    out.push({ id: 'walk', icon: '👣', label: '송학시티 광장 산책', note: `${walked}/${WALK_PER_DAY}`, done: walked >= WALK_PER_DAY });
  }
  if (opts.raids && opts.raids.total) out.push({ id: 'raid', icon: '★', label: '고난이도 레이드', note: `남은 레이드 ${opts.raids.left}/${opts.raids.total}`, done: opts.raids.left === 0 });
  // News of the day.
  if (f.has('badge:rock')) { const c = caravanTown(now); out.push({ id: 'caravan', icon: '🐫', label: '사막 대상단', note: `오늘은 ${c.name}에 머문다`, map: c.key }); }
  if (a.starter && index) {
    const o = outbreak(index, now);
    if (o) out.push({ id: 'outbreak', icon: '📻', label: '대량발생', note: station(meta) === 'prof' ? `${mapName(o.map)}에 ${koSpecies(o.species)} 무리` : '라디오의 박사 방송에서 알려 준다', map: station(meta) === 'prof' ? o.map : undefined });
  }
  return out;
}

/** How many things on the board are worth a badge. */
export const todoBadge = (list: Todo[]) => list.filter(t => t.nudge && t.done === false).length;
