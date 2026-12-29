// 시작 길잡이 (owner's pick 19, 2026-12): the first things to do in the tower plaza, one after another, each paying once.
// A step is done when the save shows it was done (no counters of its own); `meta.guide.got` = paid steps (saveSync 'set').
// The rewards are what the next step costs, so a new player (0 TP, ten free signings) can buy the first tools.
import { NEW_FARM } from './farm/flag';
import type { Meta } from './types';
import { addTp } from './tp';
import { addTickets } from './tickets';
import { hasTool } from './bazaar';
import { statOf, statSum } from './stats';
import { activeTrips } from './expedition';
import { SPOTS, type At } from './quickSpots';
import { HOME_NODE, placeOfMap } from './worldMap';
import { homeOf } from './home';

export interface GuideSave { got?: string[]; off?: boolean }
export interface GuideStep { id: string; icon: string; name: string; how: string; where: string; tp: number; /** where 「바로 가기」 takes you: a place of the map app, and a room / tile in it */ go: { to: string; room?: string; at?: At }; done: (m: Meta) => boolean }
const spot = (id: string): GuideStep['go'] => { const s = SPOTS.find(x => x.id === id)!; return { to: placeOfMap(s.map)?.key ?? 'mauville', room: s.map, at: s.at }; };
const FARM_STEPS: GuideStep[] = [
  { id: 'farmtools', icon: '🐾', name: '농장에 일꾼 배치하기', how: '마이 하우스의 「관리 모드」에서 박스 포켓몬을 일꾼으로 배치하세요. 타입과 특성, 기술에 따라 잘하는 일이 달라요.', where: '광장 남동쪽 아머까오 택시 → 마이 하우스', tp: 500, go: { to: HOME_NODE.key }, done: m => (m.farm?.crew.length ?? 0) > 0 },
  { id: 'plant', icon: '🌱', name: '라인에 심을 작물 정하기', how: '관리 모드의 「농사」에서 라인마다 심을 작물을 고르면, 일꾼이 창고의 씨앗으로 농사를 지어요.', where: '마이 하우스 → 관리 모드', tp: 500, go: { to: HOME_NODE.key }, done: m => Object.values(m.farm?.cfg.lines ?? {}).some(l => l?.some(x => x.c.length)) },
  { id: 'harvest', icon: '🥬', name: '첫 작물 거두기', how: '일꾼이 씨를 뿌리고, 물을 주고, 거두어 창고로 날라요. 게임을 꺼 둬도 일해요. 남는 작물은 펠리퍼가 아침, 점심, 저녁에 사 가요.', where: '마이 하우스', tp: 1000, go: { to: HOME_NODE.key }, done: m => (m.farm?.xp ?? 0) > 0 },
];
export const STEPS: GuideStep[] = [
  { id: 'scout', icon: '🤝', name: '첫 포켓몬 영입하기', how: '처음 10번은 공짜로 영입할 수 있어요. 마음에 드는 포켓몬을 골라 보세요.', where: '배틀타워 안 로비의 스카우트', tp: 3000, go: spot('scout'),
    done: m => statOf(m, 'scout') > 0 || [...(m.storage?.mons ?? []), ...(m.storage?.ranch ?? [])].some(x => x.trialDay === undefined) },
  { id: 'farmtools', icon: '🧺', name: '괭이와 물뿌리개 사기', how: '밭을 가는 데 괭이, 물을 주는 데 물뿌리개가 필요해요.', where: '광장 북동쪽 노점 거리의 도구 노점', tp: 500, go: spot('stall:tools'),
    done: m => hasTool(m, 'hoe') && hasTool(m, 'can') },
  { id: 'plant', icon: '🌱', name: '밭을 갈고 씨앗 심기', how: '괭이로 풀밭을 갈고, 씨앗을 들어 심은 뒤 물을 주세요. 첫 씨앗은 가방(Tab)에 들어 있어요.', where: '광장 남동쪽 아머까오 택시 → 마이 하우스', tp: 500, go: { to: HOME_NODE.key },
    done: m => (m.home?.xp ?? 0) > 0 || Object.values(m.home?.field ?? {}).some(p => !!p.c) },
  { id: 'harvest', icon: '🥬', name: '첫 작물 거두기', how: '다 자란 작물에 대고 A를 누르면 거둬요. 게임을 꺼 둬도 자라요. 거둔 작물은 펠리퍼 택배로 보내면 TP가 돼요.', where: '마이 하우스의 밭', tp: 1000, go: { to: HOME_NODE.key },
    done: m => (m.home?.xp ?? 0) > 0 },
  { id: 'photo', icon: '📷', name: '야생 포켓몬 사진 찍기', how: '돌아다니는 야생 포켓몬에게 말을 걸어 「사진 찍기」를 고르세요. 목격 도감에 남아요.', where: '광장과 바깥의 야외 어디서나', tp: 1000, go: { to: 'mauville' },
    done: m => Object.values(m.sightings ?? {}).some(e => e.n) },
  { id: 'catch', icon: '🎯', name: '야생 포켓몬 잡기', how: '몬스터볼을 사서 최종 진화한 야생 포켓몬에게 「포획하기」를 고르세요. 공을 누른 채 위로 튕겨 던져요.', where: '몬스터볼은 노점 거리의 도구 노점, 포켓몬은 동쪽 길의 초록 숲길', tp: 2000, go: spot('stall:tools'),
    done: m => Object.values(m.sightings ?? {}).some(e => e.c) },
  { id: 'vein', icon: '⛏️', name: '곡괭이로 광맥 캐기', how: '곡괭이를 사서 반짝이는 바위를 캐면 광석이 나와요.', where: '광장 남쪽 길 끝의 지하 발굴장', tp: 1000, go: { to: 'asdal/underground' },
    done: m => (m.works?.mine?.xp ?? 0) > 0 },
  { id: 'forge', icon: '🔨', name: '대장간에서 물건 만들기', how: '캔 광석을 두드려 물건을 만들고 의뢰를 받거나 팔아요.', where: '광장 남동쪽의 타워 대장간', tp: 1000, go: spot('smithy'),
    done: m => statOf(m, 'forge') > 0 },
  { id: 'fish', icon: '🎣', name: '물빛 해변에서 낚시하기', how: '낡은 낚싯대를 사서 물가를 보고 A를 누르세요.', where: '광장 서쪽 길의 물빛 해변, 낚시의 집', tp: 1000, go: spot('fishhouse'),
    done: m => Object.values(m.fishDex ?? {}).some(e => e.n) },
  { id: 'trip', icon: '🎒', name: '파견 원정 보내기', how: '박스 포켓몬 3마리를 원정 보내면 재료를 모아 와요.', where: 'X 메뉴 → 스마트로토무 → 파견 원정', tp: 500, go: { to: 'mauville' },
    done: m => statOf(m, 'trip') > 0 || activeTrips(m).length > 0 },
  { id: 'corner', icon: '🎰', name: '게임코너에서 한 판', how: '게임기 · 카드 · 룰렛 · 퍼즐 가운데 아무거나 한 판 해 보세요.', where: '광장의 게임코너', tp: 500, go: spot('corner'),
    done: m => statSum(m, 'play:') > 0 || (m.corner?.spins ?? 0) > 0 },
  { id: 'battle', icon: '⚔️', name: '배틀에 도전하기', how: '포켓몬 타워를 오르거나 배틀 시설에서 한 번 싸워 보세요.', where: '배틀타워 안 로비의 접수처', tp: 2000, go: spot('climb'),
    done: m => statOf(m, 'climbRuns') > 0 || Object.values(m.facilities ?? {}).some(r => (r.total ?? 0) > 0) || (m.pvp?.wins ?? 0) + (m.pvp?.losses ?? 0) > 0 },
];
if (NEW_FARM) for (const x of FARM_STEPS) STEPS[STEPS.findIndex(s => s.id === x.id)] = x;
/** Where 「바로 가기」 goes now: a step whose tool is still missing starts at the stall, else at the place itself. */
export function goOf(m: Meta, s: GuideStep): GuideStep['go'] {
  if (s.id === 'vein' && !hasTool(m, 'pickaxe')) return spot('stall:tools');
  if (s.id === 'catch' && Object.values(m.catchBalls ?? {}).some(n => (n ?? 0) > 0)) return { to: 'asdal/forest' };
  return s.go;
}
/** Extra for the whole list: scout tickets. */
export const FINISH_TICKETS = 2;

const got = (m: Meta) => new Set(m.guide?.got ?? []);
export type StepState = 'got' | 'ready' | 'todo';
export const stepState = (m: Meta, s: GuideStep): StepState => (got(m).has(s.id) ? 'got' : s.done(m) ? 'ready' : 'todo');
export const guideReady = (m: Meta) => STEPS.filter(s => stepState(m, s) === 'ready');
/** Only time is missing: planted, growing for an hour or more (the next step can be done meanwhile). */
export const guideWaits = (m: Meta, s: GuideStep) => s.id === 'harvest' && (NEW_FARM ? !!m.farm?.crew.length && Object.values(m.farm.cells).some(l => l?.some(c => c.c)) : !!m.home && Object.values(homeOf(m).field ?? {}).some(p => !!p.c));
/** The step to do next (null = all done). */
export const guideNext = (m: Meta) => { const todo = STEPS.filter(s => stepState(m, s) === 'todo'); return todo.find(s => !guideWaits(m, s)) ?? todo[0] ?? null; };
export const guideOver = (m: Meta) => STEPS.every(s => got(m).has(s.id));

/** Pay every finished step not paid yet. */
export function claimGuide(m: Meta): { tp: number; names: string[]; tickets: number } {
  const list = guideReady(m);
  if (!list.length) return { tp: 0, names: [], tickets: 0 };
  const tp = list.reduce((a, s) => a + s.tp, 0);
  const g = (m.guide ??= {});
  g.got = [...new Set([...(g.got ?? []), ...list.map(s => s.id)])];
  addTp(m, tp, 'gift');
  const tickets = guideOver(m) ? FINISH_TICKETS : 0;
  if (tickets) addTickets(m, tickets, '시작 길잡이');
  return { tp, names: list.map(s => s.name), tickets };
}
