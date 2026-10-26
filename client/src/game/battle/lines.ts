// What trainers say when a battle starts and when they lose. Named trainers (gym leaders, Elite Four,
// champions) speak to their signature type and rank; facility bosses have their own lines; everyone else
// talks like their trainer class.
import { REGIONS } from '../regions';

export interface Lines { intro: string; lose: string }

const TYPE: Record<string, { intro: string[]; lose: string[] }> = {
  Normal: { intro: ['평범해 보여도 얕보면 큰코다칠걸!', '기본이 탄탄한 게 제일 강한 법이지.'], lose: ['기본기만으로는 부족했나…', '평범함의 한계를 넘다니, 대단해.'] },
  Fire: { intro: ['내 불꽃은 쉽게 꺼지지 않아!', '뜨겁게 불타오르는 승부를 하자!'], lose: ['불꽃이… 사그라들었어.', '네 열정이 내 불꽃보다 뜨거웠구나!'] },
  Water: { intro: ['물의 흐름처럼 너를 휩쓸어 주지!', '바다처럼 깊은 내 실력을 보여 줄게.'], lose: ['파도가 잦아들었네…', '흐름을 읽은 건 너였구나.'] },
  Electric: { intro: ['짜릿한 승부, 각오는 됐겠지?', '번개처럼 빠르게 끝내 주마!'], lose: ['완전히 방전돼 버렸어!', '네 쪽이 더 짜릿했다!'] },
  Grass: { intro: ['자연의 힘을 얕보지 마.', '천천히 뿌리내린 강함을 보여 줄게.'], lose: ['꽃이 지는 것도 자연의 이치겠지.', '네 성장이 정말 눈부셔.'] },
  Ice: { intro: ['얼어붙을 준비는 됐어?', '차갑고 냉정하게 싸워 주지.'], lose: ['얼음이 녹아 버렸군…', '네 뜨거운 마음에 졌다.'] },
  Fighting: { intro: ['단련한 주먹으로 정면 승부다!', '땀과 노력은 배신하지 않아!'], lose: ['우오오… 내 수행이 부족했다!', '좋은 승부였다! 더 단련해야겠군.'] },
  Poison: { intro: ['독은 서서히 퍼지는 법이지.', '내 독에 걸려들지 않게 조심해.'], lose: ['독이… 듣지 않았다고?', '해독제라도 가지고 온 거야?'] },
  Ground: { intro: ['대지를 뒤흔드는 힘을 보여 주마!', '단단한 땅처럼 흔들리지 않아.'], lose: ['발밑이 무너졌군…', '대지도 네 편이었나 보군.'] },
  Flying: { intro: ['하늘 높이 날아오르자!', '바람을 타는 우리를 잡을 수 있을까?'], lose: ['날개가 꺾였어…', '네가 더 높이 날았구나.'] },
  Psychic: { intro: ['네 다음 수는 이미 보이고 있어.', '정신을 집중해… 승부는 이미 정해졌어.'], lose: ['미래가… 바뀌었어.', '내 예지를 넘어서다니.'] },
  Bug: { intro: ['작다고 얕보면 후회할걸!', '벌레포켓몬의 끈기를 보여 주지!'], lose: ['더 강한 벌레를 찾아야겠어!', '네 쪽이 한 수 위였어.'] },
  Rock: { intro: ['바위처럼 단단한 의지로 맞서 주마!', '쉽게 부서지지 않는다고.'], lose: ['바위가 부서지다니…', '단단함만으로는 부족했군.'] },
  Ghost: { intro: ['후후… 어둠 속으로 끌어들여 줄게.', '보이지 않는 것이 더 무서운 법이야.'], lose: ['어둠이 걷혀 버렸네…', '너에겐 홀리지 않는구나.'] },
  Dragon: { intro: ['드래곤의 위엄 앞에 설 수 있겠어?', '최강의 타입이 뭔지 알려 주지.'], lose: ['드래곤마저 넘다니…!', '진짜 드래곤 조련사의 자질이 있구나.'] },
  Dark: { intro: ['룰 같은 건 신경 안 써.', '어둠 속에서 싸우는 법을 알려 주지.'], lose: ['쳇… 이번엔 내가 졌다.', '제법인데? 기억해 두지.'] },
  Steel: { intro: ['강철처럼 굳건한 방어를 뚫을 수 있을까?', '단련된 강철은 녹슬지 않아.'], lose: ['강철에 금이 갔군…', '너의 공격이 더 단단했다.'] },
  Fairy: { intro: ['귀엽다고 봐주진 않을 거야!', '요정의 힘, 제대로 보여 줄게.'], lose: ['마법이 풀려 버렸네…', '반짝반짝한 승부였어!'] },
};
const RANK: Record<string, { intro: string[]; lose: string[] }> = {
  '체육관 관장': { intro: ['내 체육관에 온 걸 환영해! 배지를 원한다면 실력으로 증명해!'], lose: ['훌륭해! 이 배지를 받을 자격이 충분해.'] },
  '사천왕': { intro: ['사천왕의 이름에 걸고, 여기서 끝내 주지.'], lose: ['사천왕을 넘다니… 앞으로 나아가라.'] },
  '챔피언': { intro: ['챔피언으로서 전력으로 상대하겠어!'], lose: ['오늘부터 네가 새로운 강자다. 축하해!'] },
};
const CLASS: [RegExp, string[], string[]][] = [
  [/엘리트/, ['엘리트의 실력, 맛보여 주지!', '여기까지 온 걸 보니 꽤 하는군.'], ['엘리트인 내가 지다니…', '실력 차이를 인정할게.']],
  [/베테랑/, ['경험이 다른 법이지. 덤벼 보거라.'], ['허허, 젊은이에게 배우는구먼.']],
  [/드래곤/, ['드래곤과 함께한 세월을 보여 주마.'], ['드래곤도 너를 인정하는구나.']],
  [/사이킥/, ['네 생각은 다 읽혀.'], ['…예상 밖이었어.']],
  [/격투가|도전자/, ['간다! 정면 승부!'], ['크윽… 수행이 부족했다!']],
  [/레인저/, ['자연을 지키는 레인저의 힘이다!'], ['너라면 자연도 맡길 수 있겠어.']],
  [/신사|마담|부자/, ['우아하게 승부해 볼까요?'], ['어머, 품격 있는 승부였어요.']],
  [/과학자/, ['데이터는 이미 분석 끝났다.'], ['계산이 틀렸다고…?']],
  [/등산가/, ['산 사나이의 근성을 보여 주지!'], ['정상은 아직 멀었군!']],
  [/미니스커트|짧은치마/, ['귀엽다고 봐주지 않을 거야!'], ['너무해~ 졌잖아!']],
  [/오컬트/, ['후후후… 저주받을 준비는 됐어?'], ['저주가… 통하지 않아…']],
  [/브리더/, ['정성껏 키운 우리 아이들을 보여 줄게요.'], ['당신의 포켓몬도 정말 잘 자랐네요.']],
  [/파일럿/, ['이륙 준비 완료! 간다!'], ['비상 착륙이다…!']],
];
const SPECIAL: Record<string, Lines> = {
  '팔머': { intro: '여기까지 온 걸 보니 진짜 실력자로군! 전력으로 상대해 주지!', lose: '하하하! 훌륭하다! 너야말로 진정한 강자다!' },
  '다츠라': { intro: '대여 포켓몬의 힘을 끌어내는 건 지식이야. 내 분석을 넘어 봐!', lose: '내 데이터에 없던 결과로군… 흥미롭다.' },
  '다리아': { intro: '운도 실력이야! 이번 룰렛은 내가 같이 돌릴게!', lose: '꺄아! 오늘의 행운의 여신은 네 편이었네!' },
  '에블린': { intro: '배틀하우스에 어서 오세요. 오늘은 제가 상대해 드리죠.', lose: '훌륭한 콤비네이션이었어요.' },
  '다나': { intro: '에헤헤, 열심히 할게요! 잘 부탁드려요!', lose: '우와~ 정말 강하시네요!' },
  '모르간': { intro: '…승부라면 빠지지 않아요.', lose: '…인정할게요.' },
  '니타': { intro: '흥, 우리 자매를 이길 수 있을 것 같아?', lose: '흥! 이번 한 번만이야!' },
};

const REMATCH: Record<string, Lines> = {
  '팔머': { intro: '또 왔군! 지난번엔 졌지만, 이번엔 내 최강의 팀이다. 각오해라!', lose: '하하하! 몇 번을 싸워도 즐겁구나! 또 오너라!' },
  '다츠라': { intro: '네 전투 데이터는 전부 분석했다. 이번엔 계산 착오 없이 간다.', lose: '…또 데이터를 다시 짜야겠군. 너는 늘 예상 밖이야.' },
  '다리아': { intro: '또 만났네! 오늘은 행운의 여신을 꼭 붙잡아 왔어!', lose: '으앙~ 행운의 여신은 역시 네 편인가 봐!' },
  '에블린': { intro: '다시 뵙네요. 이번에는 진심으로 상대해 드리죠.', lose: '진심을 다해도 닿지 않네요. 훌륭해요.' },
  '다나': { intro: '또 오셨네요! 이번엔 저도 지지 않을 거예요!', lose: '에헤헤… 또 졌네요. 그래도 즐거웠어요!' },
  '모르간': { intro: '…이번엔 안 져요.', lose: '…다음엔, 꼭.' },
  '니타': { intro: '흥, 또 왔어? 이번엔 진짜 실력을 보여 주지!', lose: '말도 안 돼! …다음엔 두고 봐!' },
};
const NAMED = new Map(Object.values(REGIONS).flatMap(r => [...r.leaders, ...r.elite4, r.champion, ...r.npcs].map(b => [b.name, b] as const)));
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = (list: string[], key: string) => list[hash(key) % list.length];

/** Lines for a trainer, from their name and title (titles may carry a round, e.g. "8강 · 관동 체육관 관장"). */
export function trainerLines(name: string, title: string): Lines | null {
  if (/재대결/.test(title)) for (const n of name.split(' & ')) if (REMATCH[n]) return REMATCH[n];
  if (SPECIAL[name]) return SPECIAL[name];
  const b = NAMED.get(name);
  if (b) {
    const rank = RANK[b.title];
    const t = TYPE[b.type] ?? TYPE.Normal;
    // Champions and the Elite Four lead with their rank; gym leaders with their type.
    const intro = rank && b.title !== '체육관 관장' ? pick(rank.intro, name) : pick(t.intro, name);
    const lose = rank ? pick(rank.lose, name) : pick(t.lose, name);
    return { intro, lose };
  }
  for (const [re, intro, lose] of CLASS) if (re.test(title)) return { intro: pick(intro, name), lose: pick(lose, name) };
  return null;
}

/** The final boss, sending out their last Pokemon. */
const LAST = [
  '아직 끝나지 않았어! 마지막 한 마리, 나와 가장 오래 함께한 파트너다!',
  '여기까지 몰아붙이다니… 좋아, 내 모든 것을 이 한 마리에 걸겠어!',
  '챔피언의 자리는 쉽게 내주지 않아. 마지막까지 전력이다!',
  '이 녀석이 쓰러지지 않는 한, 승부는 아직이야!',
];
export const lastLine = (name: string) => pick(LAST, name);
