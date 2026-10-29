// 다음 목표: where the 아스달 story goes next, from the story flags and badges (meta.asdal). The town HUD shows `text`;
// tapping it opens the 아스달 지도 on `map` with `hint` as the label. Pure: no UI, no saving.
// Flag names come from ui/asdal.ts (afterStory, regionWorld) and the maps' when/unless (tools/region/maps/*.py).
import type { Meta } from './types';

export interface Goal {
  chapter: string;   // 「하늘 거울」, 아스달 리그...
  text: string;      // one short line for the HUD
  hint?: string;     // a little more: the way there
  map?: string;      // region map key to mark on the 아스달 지도
}

/** The story flags as ui/asdal.ts `flags()` sees them: saved flags, 'starter', 'badge:<id>' and the kings. */
export function storyFlags(meta: Meta): Set<string> {
  const a = meta.asdal ?? {};
  const f = new Set([...(a.flags ?? []), ...(a.starter ? ['starter'] : []), ...(a.badges ?? []).map(b => `badge:${b}`)]);
  if (f.has('registeel') && meta.caught.includes('registeel')) f.add('regi:registeel');
  if (KINGS.every(k => f.has(`regi:${k}`))) f.add('regi3');
  if (f.has('fame') && f.has('giwon')) f.add('ch5ready');
  return f;
}
const KINGS = ['regirock', 'regice', 'registeel'];

type Step = { done: (f: Set<string>) => boolean } & Goal;
const C1 = '1장 「하늘 거울」', C2 = '2장 「바다 건너」', C3 = '3장 「불과 얼음」', C4 = '4장 「탑의 문」', LEAGUE = '아스달 리그';
const has = (...fs: string[]) => (f: Set<string>) => fs.some(x => f.has(x));

/** The main story in order: the first step not done yet is the goal. */
const MAIN: Step[] = [
  { chapter: C1, done: has('starter'), text: '시더 연구소에서 시더 박사 만나기', hint: '집을 나서면 여명마을의 연구소가 보인다.', map: 'asdal/lab' },
  { chapter: C1, done: has('rival1', 't:hanui1'), text: '연구소의 리라와 겨루기', hint: '시더 연구소 안에서 리라가 기다리고 있다.', map: 'asdal/lab' },
  { chapter: C1, done: has('badge:rock'), text: '청동시티 체육관의 세미라에게 도전하기', hint: '1번 도로를 따라 첨탑시티로, 서쪽 2번 도로를 지나면 청동시티다.', map: 'asdal/cheongdong' },
  { chapter: C1, done: has('anu', 'mirror1'), text: '하늘 거울을 훔친 기원단 쫓기', hint: '도둑들은 청동시티 북쪽 별빛숲으로 달아났다.', map: 'asdal/forest' },
  { chapter: C1, done: has('rival2', 't:hanui2'), text: '3번 도로에서 리라 만나기', hint: '별빛숲을 빠져나가면 3번 도로다.', map: 'asdal/route3' },
  { chapter: C1, done: has('badge:water'), text: '물보라시티 체육관의 우트나에게 도전하기', hint: '3번 도로를 따라가면 물보라시티다.', map: 'asdal/gomnaru' },
  { chapter: C1, done: has('ch1'), text: '물보라 부두의 시더 박사 만나기', hint: '시더 박사가 부두에서 바다를 보고 있다.', map: 'asdal/gomnaru' },
  { chapter: C2, done: has('surf'), text: '부두의 우트나에게 말 걸기', hint: '우트나가 부두에서 기다리고 있다.', map: 'asdal/gomnaru' },
  { chapter: C2, done: has('rival3', 't:hanui3'), text: '바다 건너 해송시티로 가기', hint: '파도타기로 동쪽 4번 수로를 건너면 해송시티다.', map: 'asdal/haesong' },
  { chapter: C2, done: has('badge:wind'), text: '해송시티 체육관의 에타나에게 도전하기', hint: '해송시티 체육관이다.', map: 'asdal/haesong' },
  { chapter: C2, done: has('hideout'), text: '기원단 아지트에 들어가기', hint: '해송시티 북동쪽 바다 동굴이 기원단의 아지트다.', map: 'asdal/hideout1' },
  { chapter: C2, done: has('badge:fist'), text: '천둥봉의 엔키두에게 도전하기', hint: '해송시티 서쪽 길, 5번 도로를 지나면 천둥봉이다.', map: 'asdal/musan' },
  { chapter: C2, done: has('ruins_open'), text: '옛 도읍 유적의 석상 수수께끼 풀기', hint: '천둥봉 동쪽의 폐허다. 석판에 순서가 적혀 있다.', map: 'asdal/ruins' },
  { chapter: C2, done: has('t:mago2', 'mago2'), text: '고분에 들어간 이슈타르 막기', hint: '옛 도읍 유적의 돌문 너머, 쇠의 왕의 고분이다.', map: 'asdal/tomb' },
  { chapter: C2, done: has('ch2'), text: '고분 깊은 곳의 쇠의 왕', hint: '하늘 거울의 나머지 반쪽이 고분 안쪽에 있다.', map: 'asdal/tomb' },
  { chapter: C3, done: has('badge:fire'), text: '잿빛마을 체육관의 사르곤에게 도전하기', hint: '옛 도읍 유적 남쪽 길, 6번 도로의 사막을 지나면 잿빛마을이다.', map: 'asdal/gamagol' },
  { chapter: C3, done: has('rival4', 't:hanui4'), text: '6번 도로 남동쪽 길의 리라 만나기', hint: '잿빛마을에서 6번 도로로 돌아가면 남동쪽 길에 리라가 있다.', map: 'asdal/route6' },
  { chapter: C3, done: has('badge:ice'), text: '등대시티 체육관의 아다파에게 도전하기', hint: '6번 도로 남동쪽 길 끝이 등대시티다.', map: 'asdal/michuhol' },
  { chapter: C3, done: has('ch3'), text: '등대항으로 가기', hint: '항구에 검은 배가 들어와 있다.', map: 'asdal/mc_harbor' },
  { chapter: C4, done: has('badge:psy'), text: '에리두시 체육관의 니사바에게 도전하기', hint: '해송시티 동쪽 바다, 8번 수로를 건너면 에리두시다.', map: 'asdal/eridu' },
  { chapter: C4, done: has('t:thoth'), text: '에리두 별 관측소의 토트 만나기', hint: '에리두시의 별 관측소다.', map: 'asdal/er_obs' },
  { chapter: C4, done: has('t:nergal'), text: '하늘기둥에 오르기', hint: '에리두 남쪽 9번 수로 끝에 하늘기둥이 솟아 있다.', map: 'asdal/sp_entrance' },
  { chapter: C4, done: has('sky'), text: '하늘기둥 꼭대기의 마르두크 막기', hint: '하늘기둥 맨 위층이다.', map: 'asdal/sp_top' },
  { chapter: C4, done: has('badge:garden'), text: '니네베 체육관의 아루루에게 도전하기', hint: '5번 도로 북쪽 끝 숲길을 지나면 니네베다.', map: 'asdal/nineveh' },
  { chapter: C4, done: has('t:sekhmet'), text: '니네베 서쪽 문의 세크메트 만나기', hint: '니네베 서쪽 문 앞이다.', map: 'asdal/nineveh' },
  { chapter: C4, done: has('t:anubis'), text: '아비도스 계곡의 아누비스 만나기', hint: '니네베 서쪽 문 너머가 아비도스 계곡이다.', map: 'asdal/abydos' },
  { chapter: C4, done: has('ujet'), text: '우제트의 성소에서 라 만나기', hint: '아비도스 계곡 아래 구멍이 성소로 이어진다.', map: 'asdal/ujet' },
  { chapter: C4, done: has('ch4'), text: '포켓몬 타워 꼭대기로 가기', hint: '첨탑시티 탑 로비의 엘리베이터가 꼭대기로 올라간다.', map: 'asdal/towertop' },
];
const ELITE: [string, string][] = [['gilgamesh', '길가메시'], ['artemisia', '아르테미시아'], ['darius', '다리우스'], ['khufu', '쿠푸']];

/** Where to go next in the 아스달 story, or null when there is nothing left to chase. */
export function nextGoal(meta: Meta): Goal | null {
  const f = storyFlags(meta);
  const step = MAIN.find(s => !s.done(f));
  if (step) { const { done: _, ...g } = step; return g; }
  // 아스달 리그: 사천왕 in order (each room's back door opens once its master is beaten), the champion, the 전당.
  const beaten = ELITE.filter(([id]) => f.has(`t:${id}`)).length;
  const next = ELITE.find(([id]) => !f.has(`t:${id}`));
  if (next) return beaten
    ? { chapter: LEAGUE, text: `사천왕 ${next[1]}에게 도전하기 (${beaten}/4)`, hint: '아스달 리그 본관 안쪽, 다음 사천왕의 방이다.', map: 'asdal/ur' }
    : { chapter: LEAGUE, text: '우르의 아스달 리그에 도전하기', hint: '9번 수로 동쪽 끝이 우르다. 챔피언로드를 지나면 리그 본관이 있다.', map: 'asdal/ur' };
  if (!f.has('champion') && !f.has('t:nimrod')) return { chapter: LEAGUE, text: '챔피언 니므롯에게 도전하기', hint: '사천왕의 방을 모두 지나면 챔피언의 방이다.', map: 'asdal/ur' };
  if (!f.has('fame')) return { chapter: LEAGUE, text: '리그 전당에 이름 새기기', hint: '챔피언의 방 안쪽이 전당이다.', map: 'asdal/ur' };
  // 기원단의 남은 자들 (after 4장).
  const REM = '기원단의 남은 자들';
  if (!f.has('nabu')) return { chapter: REM, text: '에리두 서기관의 집 찾아가기', hint: '시더 박사가 에리두의 늙은 서기관 이야기를 했다.', map: 'asdal/eridu' };
  if (!f.has('giwon')) return { chapter: REM, text: '해송 기원단 아지트로 다시 가기', hint: '에레시키갈이 남은 사람들을 해송의 옛 아지트로 모았다.', map: 'asdal/hideout1' };
  // 5장 「문 너머」.
  const C5 = '5장 「문 너머」';
  if (!f.has('ch5_gate')) return { chapter: C5, text: '포켓몬 타워 꼭대기의 문 앞으로 가기', hint: '문 안쪽에서 누군가 두드린다고 한다. 첨탑시티 탑 로비의 엘리베이터로 올라가자.', map: 'asdal/towertop' };
  if (!f.has('ch5_marduk')) return { chapter: C5, text: '서쪽 바다의 불빛 찾아가기', hint: '문 너머 「처음의 바다」. 섬 서쪽 바다를 파도타기로 건너면 불빛이 보인다.', map: 'asdal/bd_village' };
  if (!f.has('ch5')) return { chapter: C5, text: '섬 동굴 가장 깊은 곳으로 가기', hint: '「처음의 바다」 섬 한가운데 동굴을 끝까지 내려가면 바다의 심장이다.', map: 'asdal/bd_bottom' };
  // The three kings (optional), then the giant they woke.
  const kings = KINGS.filter(k => f.has(`regi:${k}`)).length;
  if (kings < KINGS.length) return { chapter: '세 왕', text: `잠든 세 왕 찾기 (${kings}/3)`, hint: '바위의 왕은 6번 도로의 무덤, 얼음의 왕은 7번 수로의 동굴, 쇠의 왕은 옛 도읍의 고분에 잠들어 있다.', map: !f.has('regi:regirock') ? 'asdal/rockruins' : !f.has('regi:regice') ? 'asdal/icecave' : 'asdal/tomb' };
  if (!f.has('regi:regigigas')) return { chapter: '세 왕', text: '고분 깊은 곳에서 깨어난 거인', hint: '세 왕의 기운이 모이자 쇠의 왕의 고분이 울린다.', map: 'asdal/tomb' };
  return null;
}
