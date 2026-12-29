// 숙련 배지: one for each minigame, for doing the very thing it is about within one game (of a match or in practice). `on` counts it as the game tells it (core.ts stepMini, so every device counts alike), or `of` reads it off the
// state when it is over. In a game of one against three each part has its own number of the same badge.
import type { Base, Ev } from './core';

export interface Badge { name: string; /** what is asked, one line */ text: string; need: number; on?: (e: Ev, s: never, kn: number[]) => void; /** instead of the count: 1 = done */ of?: (s: never, me: number, place: number) => boolean }
type Any = Base & Record<string, never> & { one: number; g: Base['g'] };
const n = (v: unknown) => v as number, up = (kn: number[], k: number, by = 1) => { if (k in kn) kn[k]! += by; };
/** counts the event `what` for the seat it names (or the one at `at`), when `ok` */
const count = (what: string, ok: (e: Ev) => boolean = () => true, at = 2) => (e: Ev, _s: never, kn: number[]) => { if (e[1] === what && ok(e)) up(kn, n(e[at])); };
const B = (name: string, text: string, need: number, how: Pick<Badge, 'on' | 'of'>): Badge => ({ name, text, need, ...how });
export const BADGES: Record<string, Badge> = {
  ice: B('빙판의 투사', '힘을 거의 끝까지 모은 돌진으로 상대를 맞히기', 1, { on: count('hit', e => n(e[5]) >= 0.75, 6) }),
  stones: B('내리찍기 명수', '내리찍기로 징검돌을 3번 눌러 가라앉히기', 3, { on: count('stomp') }),
  volt: B('마지막 순간', '빠르게 깜박이는 찌리리공을 4번 떠넘기기', 4, { on: count('pass', e => n(e[6]) >= 0.8, 5) }),
  berry: B('연속 골인', '열매 7개를 한 번에 이어 담기', 1, { on: (e, s, kn) => { if (e[1] === 'in' && (s as Any & { ch: number[] }).ch[n(e[2])]! >= 7) up(kn, n(e[2])); } }),
  paint: B('큰 그림', '한 번에 30칸 넘게 둘러싸 칠하기', 1, { on: count('fill', e => n(e[5]) >= 30) }),
  raft: B('물길 읽기', '바위 옆을 아슬아슬하게 8번 스치기', 8, { on: count('graze') }),
  bolt: B('가득 찬 정전기', '정전기를 세 칸 모두 모아 1번 터뜨리기', 1, { on: count('burst', e => n(e[5]) >= 3) }),
  snowball: B('구르는 눈사태', '커다란 눈덩이로 상대를 3번 들이받기', 3, { on: count('ram', e => n(e[5]) >= 14, 6) }),
  rings: B('구름 속 보물', '5점짜리 작은 고리를 맨 먼저 3번 통과하기', 3, { on: count('ring', e => n(e[5]) >= 5 && n(e[6]) === 1) }),
  ruins: B('백발백중 발굴', '헛손질 없이 이어서 보물 6개 파내기', 6, { on: (e, _s, kn) => { const k = n(e[2]); if (kn[k]! >= 6) return; if (e[1] === 'found') up(kn, k); if (e[1] === 'none') kn[k] = 0; } }),
  bridge: B('흔들림 없는 걸음', '세 판 동안 한 번만 떨어지고 끝내기', 1, { of: (s, k) => { const q = s as Any & { falls: number[] }; return q.falls[k]! <= 1 && q.g[k]!.pt > 0; } }),
  odd: B('매의 눈', '다른 하나를 2.5초 안에 찾아내기', 1, { of: (s, k) => { const v = (s as Any & { best: number[] }).best[k]!; return v > 0 && v <= 2.5; } }),
  fort: B('눈싸움 대장', '상대를 6번 얼리기', 6, { on: count('ice', () => true, 5) }),
  ball: B('철벽 수비', '버티기로 공이나 상대를 2번 막아 내기', 2, { on: count('block') }),
  log: B('발맞춰 하나 둘', '통나무를 떨어뜨리지 않고 이어서 4개 나르기', 4, { on: (e, s, kn) => { const tm = (s as Any).tm; if (e[1] === 'in' || e[1] === 'drop') tm.forEach((t, k) => { if (t !== n(e[2]) || kn[k]! >= 4) return; kn[k] = e[1] === 'in' ? kn[k]! + 1 : 0; }); } }),
  cook: B('갓 만든 요리', '주문이 들어온 지 얼마 안 된 요리를 4번 내기', 4, { on: count('serve', e => n(e[4]) === 1) }),
  halfmap: B('척척 호흡', '강에 빠지지 않고 깃발을 이어서 3번 꽂기', 3, { on: (e, s, kn) => { const tm = (s as Any).tm, side = tm[n(e[2])]; if (e[1] === 'splash') tm.forEach((t, k) => { if (t === side && kn[k]! < 3) kn[k] = 0; }); if (e[1] === 'flag') tm.forEach((t, k) => { if (t === side) kn[k]!++; }); } }),
  giant: B('거인과 도전자', '혼자일 때는 4번 쓰러뜨리기, 셋일 때는 쓰러지지 않고 이기기', 4, { on: (e, s, kn) => { const q = s as Any; if (e[1] === 'ko') { up(kn, q.one); up(kn, n(e[2]), -99); } if (e[1] === 'shrink') q.g.forEach((_, k) => { if (k !== q.one && kn[k]! >= 0) kn[k] = 4; }); } }),
  beacon: B('밤의 숨바꼭질', '혼자일 때는 5번 찾아내기, 셋일 때는 들키지 않고 이어서 2번 나르기', 10, { on: (e, s, kn) => { const q = s as Any; if (e[1] === 'found') { up(kn, q.one, 2); if (kn[n(e[2])]! < 10) kn[n(e[2])] = 0; } if (e[1] === 'load') up(kn, n(e[6]), 5); } }),
  cart: B('광산의 끝판왕', '혼자일 때는 5번 떨어뜨리기, 셋일 때는 들보와 바위를 이어서 10번 피하기', 30, { on: (e, s, kn) => { const q = s as Any; if (e[1] === 'off') { up(kn, q.one, 6); if (kn[n(e[2])]! < 30) kn[n(e[2])] = 0; } if (e[1] === 'dodge') up(kn, n(e[2]), 3); } }),
  angler: B('진짜와 가짜', '혼자일 때는 4번 낚아 올리기, 셋일 때는 가짜 열매를 2번 들춰내기', 4, { on: (e, s, kn) => { if (e[1] === 'caught') up(kn, (s as Any).one); if (e[1] === 'bared') up(kn, n(e[2]), 2); } }),
  flash: B('번개 같은 손', '꽃이 금빛으로 변하고 0.3초 안에 먼저 베기', 1, { on: (e, s, kn) => { if (e[1] === 'cut') { const w = 1 - n(e[2]); if ((s as Any & { took: number[] }).took[w]! <= 18) up(kn, w); } } }),
  count: B('허를 찌르기', '5를 혼자 내서 열매 5개를 가져가기', 1, { on: (e, s, kn) => { if (e[1] === 'take') { const q = s as Any & { sel: number[]; hist: [number, number][] }, last = q.hist.at(-1); if (last && last[n(e[2])] === 5) up(kn, n(e[2])); } } }),
  tower: B('아슬아슬 장인', '금방이라도 무너질 탑에 돌을 얹고 버티기', 1, { on: count('lay', e => n(e[5]) <= 1) }),
  rope: B('함께 건너요', '매달린 친구를 2번 끌어올리기', 2, { of: (s, k) => (s as Any & { helps: number[] }).helps[k]! >= 2 }),
  boss: B('되받아치기 명수', '굴러오는 바위를 3번 되받아치기', 3, { on: count('swat') }),
};
/** has seat `me` earned it in this game? */
export const earned = (id: string, s: Base, me: number, place: number): boolean => { const b = BADGES[id]; return !!b && me >= 0 && (b.of ? b.of(s as never, me, place) : (s.kn?.[me] ?? 0) >= b.need); };
