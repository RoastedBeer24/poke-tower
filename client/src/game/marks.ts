// 증표 (marks) on caught wild Pokemon (game/catch.ts markOf). Names and titles are the games' own Korean text: names from
// PKHeX text_Ribbons_ko, titles (the 칭호 shown before the Pokemon's name, Scarlet / Violet another_name.dat via the
// Pokemon-Project-com/sv-text dump: 「배가 고픈 ○○」). Kept apart from catch.ts so the box (storage.ts) can read them.
import type { Mon } from './types';

export const MARKS: Record<string, { name: string; note: string; title: string }> = {
  rare: { name: '본적없는증표', note: '아주 드물게 붙는 증표', title: '사람을 모르는' },
  uncommon: { name: '가끔보는증표', note: '드물게 붙는 증표', title: '사람을 따르는' },
  mini: { name: '조그만증표', note: '가장 작은 크기', title: '작은' },
  jumbo: { name: '커다란증표', note: '가장 큰 크기', title: '커다란' },
  alpha: { name: '우두머리의증표', note: '우두머리를 잡았다', title: '우두머리였던' },
  dawn: { name: '새벽의증표', note: '새벽에 잡았다', title: '일찍 일어난' },
  lunch: { name: '정오의증표', note: '한낮에 잡았다', title: '배가 고픈' },
  dusk: { name: '황혼의증표', note: '해 질 녘에 잡았다', title: '슬슬 졸린' },
  night: { name: '자정의증표', note: '한밤중에 잡았다', title: '졸린' },
  rain: { name: '강우의증표', note: '비 오는 날 잡았다', title: '비에 젖은' },
  storm: { name: '우레의증표', note: '폭풍우 치는 날 잡았다', title: '번개에 놀라는' },
  snow: { name: '강설의증표', note: '눈 오는 날 잡았다', title: '눈밭을 구르는' },
  blizzard: { name: '폭설의증표', note: '눈보라 속에서 잡았다', title: '추위에 떠는' },
  sand: { name: '모래먼지의증표', note: '모래바람 속에서 잡았다', title: '모래투성이인' },
  misty: { name: '짙은안개의증표', note: '안개 낀 날 잡았다', title: '안개 속을 헤매는' },
  dry: { name: '건조의증표', note: '햇살이 쨍쨍한 날 잡았다', title: '목이 마른' },
};
/** The title a Pokemon's mark gives it (none if it has no mark or hides it). */
export const markTitle = (m: Pick<Mon, 'wmark' | 'titleOff'>): string => (m.wmark && !m.titleOff ? MARKS[m.wmark]?.title ?? '' : '');
/** 「배가 고픈 피카츄」: the name with its title in front, as the games show it. */
export const titledName = (m: Pick<Mon, 'wmark' | 'titleOff'>, name: string): string => { const t = markTitle(m); return t ? `${t} ${name}` : name; };
