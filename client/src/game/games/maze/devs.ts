// 시공의 미궁: what a room does by itself. 방 장치 = two kinds a zone, standing in some of its fight rooms: each lays its attack on the ground at its own pace, shown first like any other, and
// hurts whoever stands there, foes as much as heroes (engine.ts `stepDevs`, `devHit`). 도전 방 = a fight with a condition; meeting it makes the reward one step better (run.ts).
import type { ZoneId } from './rooms';

/** `solid` = how wide its foot is (nobody walks through it); without it the device is only what lies on the ground. */
export interface DevDef { ko: string; say: string; solid?: number }
export const DEVS: Record<string, DevDef> = {
  spore: { ko: '포자 버섯', say: '때때로 독 포자를 뿜는다.', solid: 8 },
  thorn: { ko: '가시덩굴', say: '둘레에 가시가 솟아 발을 묶는다.', solid: 8 },
  rockfall: { ko: '무너지는 천장', say: '돌무더기 근처로 바위가 떨어진다.' },
  crystal: { ko: '공명 수정', say: '울림이 고리가 되어 퍼져 나간다.', solid: 11 },
  vent: { ko: '불기둥 화로', say: '불기둥이 잠시 솟아오른다.', solid: 7 },
  lava: { ko: '용암 웅덩이', say: '밟고 있으면 계속 데인다.' },
  well: { ko: '중력의 비석', say: '모두를 끌어당긴 뒤 터진다.', solid: 10 },
  warp: { ko: '느린 시간의 장', say: '안에서는 누구나 느려진다.' },
  icicle: { ko: '고드름 천장', say: '고드름이 떨어져 몸을 얼린다.', solid: 9 },
  mist: { ko: '얼음 안개', say: '안개가 끼면 느려지고 조금씩 언다.' },
  rod: { ko: '피뢰침', say: '벼락이 떨어져 둘레를 마비시킨다.', solid: 7 },
  gust: { ko: '돌풍 장치', say: '한 줄로 바람을 내뿜어 밀어낸다.', solid: 9 },
  obelisk: { ko: '태양의 석비', say: '조금씩 방향을 바꿔 가며 빛줄기를 쏜다.', solid: 9 },
  quicksand: { ko: '유사 구덩이', say: '발이 빠져 느려지고 조금씩 다친다.' },
  wispfire: { ko: '도깨비불 화로', say: '근처에 푸른 불꽃이 피어올라 한동안 타오른다.', solid: 7 },
  grasp: { ko: '저주받은 석상', say: '가장 가까운 상대에게 그림자 손을 뻗어 발을 묶는다.', solid: 9 },
  geyser: { ko: '물기둥 조개', say: '물기둥이 솟아 멀리 밀쳐 낸다.', solid: 8 },
  current: { ko: '거센 물살', say: '물살이 한쪽으로 흘러 서 있으면 떠밀린다.' },
};
export const ZONE_DEVS: Record<ZoneId, [string, string]> = { wood: ['spore', 'thorn'], cave: ['rockfall', 'crystal'], fort: ['vent', 'lava'], rift: ['well', 'warp'], lake: ['icicle', 'mist'], tower: ['rod', 'gust'], dune: ['obelisk', 'quicksand'], grave: ['wispfire', 'grasp'], deep: ['geyser', 'current'] };

export type TrialKind = 'time' | 'clean' | 'hold';
export const TRIALS: Record<TrialKind, { ko: string; say: (n: number) => string; short: string; /** told at its door */ door: string }> = {
  time: { ko: '시간의 방', short: '시간', door: '도전: 정해진 시간 안에 모두 쓰러뜨리면 보상이 한 단계 좋아진다.', say: n => `${n}초 안에 모두 쓰러뜨리면 보상이 한 단계 좋아진다.` },
  clean: { ko: '무결의 방', short: '무결', door: '도전: 거의 다치지 않고 이기면 보상이 한 단계 좋아진다.', say: n => `받은 피해가 ${n}을 넘지 않으면 보상이 한 단계 좋아진다.` },
  hold: { ko: '버티기의 방', short: '버티기', door: '도전: 끝없이 몰려오는 적을 정해진 시간 동안 버티면 보상이 한 단계 좋아진다.', say: n => `끝없이 몰려오는 적을 ${n}초 동안 버티면 보상이 한 단계 좋아진다.` },
};
