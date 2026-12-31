// Emphasis for the long effect texts of the tower defense, the autobattle and the maze (owner's call, 2026-12: colour and underlines so a
// sentence is read at a glance). Pure rules, no data is rewritten: `richTokens(text, game)` cuts a plain sentence into pieces by kind.
//   n   = a number that matters (+12%, 3초, 2칸, 두 배)         bold, amber
//   ty  = a type's name (불꽃 타입, 물 주얼, 바위 · 땅 유대)        the type's colour
//   k   = a game word from the glossary below (first time in a text)  colour + dotted underline + its explanation on hover
//   bad = the price of an effect (대신 …, 하지만 …)                 red; numbers inside stay bold
//   dim = a side note in brackets                                   lighter
// A text may also mark a piece itself: {k:word} {n:word} {bad:words} {dim:words}.
import { TC_GLOSS } from '../game/games/tcg/keywords';

export type RichGame = 'td' | 'ab' | 'mz' | 'tc';
export type RichKind = '' | 'n' | 'ty' | 'k' | 'bad' | 'dim';
export interface RichTok { t: string; k: RichKind; /** inside a price clause */ bad?: boolean; /** inside a side note */ dim?: boolean; tip?: string; type?: string }

const TYPES: Record<string, string> = { 노말: 'Normal', 불꽃: 'Fire', 물: 'Water', 풀: 'Grass', 전기: 'Electric', 얼음: 'Ice', 격투: 'Fighting', 독: 'Poison', 땅: 'Ground', 비행: 'Flying', 에스퍼: 'Psychic', 벌레: 'Bug', 바위: 'Rock', 고스트: 'Ghost', 드래곤: 'Dragon', 악: 'Dark', 강철: 'Steel', 페어리: 'Fairy' };

/** The words explained. A key may be a pattern of forms (젖은|젖어) of one word; the first form is its name. */
const COMMON: Record<string, string> = {
  급소: '급소에 맞으면 피해가 크게 늘어요.',
  우두머리: '구역이나 층의 마지막을 지키는 강한 적이에요.',
  '상태 이상': '화상 · 독 · 마비처럼 수치가 쌓여 터지는 효과예요.',
};
const GLOSS: Record<RichGame, Record<string, string>> = {
  td: {
    ...COMMON,
    '배치 코스트': '작전 중에 포켓몬을 내보낼 때 쓰는 자원이에요.',
    승급: '몬스터볼을 써서 포켓몬을 한 단계 올려요. 기술 3은 승급 1, 기술 4는 승급 2부터 써요.',
    저지: '길을 막아 적을 붙잡아 두는 것. 포켓몬마다 막을 수 있는 수가 정해져 있어요.',
    철수: '내보낸 포켓몬을 불러들여요. 다시 내보내려면 잠시 기다려야 해요.',
    재배치: '철수한 포켓몬을 다시 내보내는 것. 대기 시간이 있어요.',
    목숨: '적을 놓칠 때마다 깎이고, 0이 되면 탐험이 끝나요.',
    '지휘 경험치|지휘 레벨|지휘': '지휘 레벨이 오르면 편성과 배치할 수 있는 수가 늘어요.',
    소장품: '탐험이 끝날 때까지 효과가 이어지는 도구예요.',
    몬스터볼: '포켓몬을 영입하거나 승급시킬 때 써요.',
    영입권: '정해진 포지션의 포켓몬을 데려올 수 있는 표예요.',
    코인: '상인에게서 물건을 살 때 써요.',
    광역: '여러 적을 한꺼번에 때리는 공격이에요.',
    '지상 칸': '길 위의 칸. 적을 막아 세울 수 있어요.',
    '언덕 칸': '길 옆 높은 칸. 막지 않고 멀리서 공격해요.',
  },
  ab: {
    ...COMMON,
    유대: '같은 타입 · 포지션 · 표식의 포켓몬을 모으면 깨어나는 효과예요.',
    축적: '유대마다 조건을 채우면 쌓이는 수치. 쌓일수록 그 유대가 강해져요.',
    자금: '준비하는 동안 쓰는 돈. 전투가 시작되면 남은 자금은 사라져요.',
    '가게 등급': '오를수록 높은 등급의 포켓몬과 도구가 가게에 나와요.',
    승급: '같은 포켓몬 셋을 모으면 한 단계 올라요.',
    벤치: '싸움터에 내보내지 않고 데리고 있는 자리예요.',
    표식: '포켓몬이 지닌 특별한 표시. 같은 표식끼리도 유대가 돼요.',
    작전: '판을 시작할 때 고르는, 판 내내 이어지는 규칙이에요.',
  },
  mz: {
    ...COMMON,
    '기본 공격': '첫 번째 칸의 기술이에요.',
    '재사용 시간': '기술을 다시 쓸 수 있을 때까지의 시간이에요.',
    '구르기|구르면|구르는|구를': '구르는 동안에는 피해를 받지 않아요.',
    '젖은|젖어|젖는다|적셔': '젖은 적은 느려지고 받는 피해가 커져요.',
    화상: '겹칠 때마다 1초마다 받는 피해가 늘어요.',
    '마비|마비된|마비되어': '마비된 적은 굼떠져요.',
    '얼어붙은|얼어붙는다|얼어붙어|얼어붙': '얼어붙은 적은 잠시 움직이지 못해요.',
    저주: '저주에 걸리면 잠시 뒤 터져서 그동안 받은 피해의 일부를 한 번 더 받아요.',
    '희귀 주얼': '한 판에 하나만 지닐 수 있는, 싸우는 방식을 바꾸는 주얼이에요.',
    공명: '같은 타입 주얼 셋을 모으면 깨어나는 효과예요.',
    합체: '두 타입의 주얼을 함께 지니면 고를 수 있는 효과예요.',
    정예: '특성이 하나 붙은 강한 적이에요.',
    코인: '상점에서 물건을 살 때 써요.',
  },
  tc: TC_GLOSS,
};

interface Dict { re: RegExp; tip: Map<string, [string, string]> }
const dicts: Partial<Record<RichGame, Dict>> = {};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function dictOf(g: RichGame): Dict {
  const have = dicts[g]; if (have) return have;
  const tip = new Map<string, [string, string]>();
  for (const [key, text] of Object.entries(GLOSS[g])) { const forms = key.split('|'); for (const f of forms) tip.set(f, [forms[0]!, text]); }
  const words = [...tip.keys()].sort((a, b) => b.length - a.length).map(esc).join('|');
  const d = { re: new RegExp(`(?<![가-힣])(?:${words})`, 'g'), tip };
  dicts[g] = d; return d;
}

const UNIT = '(?:%p|%|배|초|칸|개|마리|회|번|명|층|분|겹|단계|TP)';
const NUM = new RegExp(`[+\\-−×]?\\d+(?:[.,]\\d+)?(?:\\s?[~-]\\s?\\d+(?:\\.\\d+)?)?${UNIT}?|(?<![가-힣])(?:두|세|네|다섯) 배|(?<![가-힣])절반|\\{[nv]\\}%?`, 'g');
/** a bare number counts only after one of these (피해 45, 승급 2) */
const BEFORE = /(?:피해|회복|HP|위력|공격|방어|코인|자금|목숨|코스트|승급|축적|Lv\.|레벨|최대|등급|몬스터볼|영입권)\s?$/;
const TYPE = new RegExp(`(?<![가-힣])(?:${Object.keys(TYPES).join('|')})(?= ?타입| 주얼| 유대| · (?:${Object.keys(TYPES).join('|')}))`, 'g');
/** the card battle's short texts (「[받는 피해]: 불꽃, 얼음 기술 -30」): a type is also named before 기술 and in a list, a number counts behind its keyword */
const TYPE_TC = new RegExp(`(?<![가-힣])(?:${Object.keys(TYPES).join('|')})(?= ?타입| 기술|, (?:${Object.keys(TYPES).join('|')})(?![가-힣]))`, 'g'), AFTER_KEY = /\]:?\s[^·(\d]*$/;
const MARK = /\{(k|n|bad|dim):([^{}]+)\}/g;

interface Span { a: number; b: number; k: RichKind; tip?: string; type?: string; t?: string }

/** The pieces of one text. Marks, then types, numbers and words; nothing overlaps (the first claim keeps its place). */
export function richTokens(text: string, g: RichGame, known?: Set<string>): RichTok[] {
  if (!text) return [];
  // explicit marks first: taken out of the text, their places kept
  const fixed: Span[] = []; let plain = ''; let last = 0;
  for (const m of text.matchAll(MARK)) {
    plain += text.slice(last, m.index); const a = plain.length; plain += m[2]!;
    fixed.push({ a, b: plain.length, k: m[1] as RichKind }); last = m.index + m[0].length;
  }
  plain += text.slice(last);
  const s = plain, spans: Span[] = [...fixed.filter(f => f.k === 'k' || f.k === 'n')];
  const free = (a: number, b: number) => !spans.some(q => a < q.b && b > q.a);
  const claim = (q: Span) => { if (free(q.a, q.b)) spans.push(q); };
  // ranges: the price of an effect, and side notes
  const bad: [number, number][] = fixed.filter(f => f.k === 'bad').map(f => [f.a, f.b]), dim: [number, number][] = fixed.filter(f => f.k === 'dim').map(f => [f.a, f.b]);
  for (const m of s.matchAll(/(?:^|(?<=[,.]\s))(?:그 대신|대신|하지만|단,)\s[^.]*?(?=$|\.| · \[)/g)) bad.push([m.index, m.index + m[0].length]);
  if (g !== 'tc') /* (there brackets hold the condition: as plain to read as the rest) */ for (const m of s.matchAll(/\([^()]*\)/g)) dim.push([m.index, m.index + m[0].length]);
  for (const m of s.matchAll(g === 'tc' ? TYPE_TC : TYPE)) claim({ a: m.index, b: m.index + m[0].length, k: 'ty', type: TYPES[m[0]] });
  /* known = words already explained nearby (a window of many lines explains a word once) */
  const d = dictOf(g), seen = known ?? new Set<string>();
  for (const m of s.matchAll(d.re)) {
    const [name, tip] = d.tip.get(m[0])!;
    if (seen.has(name) && m[0][0] !== '[') continue;
    if (free(m.index, m.index + m[0].length)) { seen.add(name); spans.push({ a: m.index, b: m.index + m[0].length, k: 'k', tip: `${name.replace(/^\[|\]$/g, '')}: ${tip}` }); }
  }
  for (const m of s.matchAll(NUM)) {
    const t = m[0], signed = /^[+\-−×]/.test(t), unit = /[^\d.,\s]$/.test(t), word = /^[두세네다절{]/.test(t);
    if (signed && m.index > 0 && /[\d가-힣A-Za-z]/.test(s[m.index - 1]!) && t[0] === '-') continue;   // 3-4 in a word, a range's dash
    if (!signed && !unit && !word && !BEFORE.test(s.slice(Math.max(0, m.index - 8), m.index)) && !(g === 'tc' && AFTER_KEY.test(s.slice(Math.max(0, m.index - 30), m.index)))) continue;
    claim({ a: m.index, b: m.index + t.length, k: 'n' });
  }
  spans.sort((x, y) => x.a - y.a);
  const inside = (r: [number, number][], a: number, b: number) => r.some(([x, y]) => a >= x && b <= y);
  const out: RichTok[] = [];
  const text1 = (a: number, b: number) => {
    // plain text is cut where a range starts or ends
    const cuts = new Set<number>([a, b]); for (const [x, y] of [...bad, ...dim]) { if (x > a && x < b) cuts.add(x); if (y > a && y < b) cuts.add(y); }
    const c = [...cuts].sort((p, q) => p - q);
    for (let i = 0; i + 1 < c.length; i++) { const x = c[i]!, y = c[i + 1]!, isBad = inside(bad, x, y), isDim = inside(dim, x, y); out.push({ t: s.slice(x, y), k: isBad ? 'bad' : isDim ? 'dim' : '' }); }
  };
  let at = 0;
  for (const q of spans) {
    if (q.a > at) text1(at, q.a);
    out.push({ t: s.slice(q.a, q.b), k: q.k, tip: q.tip, type: q.type, bad: inside(bad, q.a, q.b) || undefined, dim: inside(dim, q.a, q.b) || undefined });
    at = q.b;
  }
  if (at < s.length) text1(at, s.length);
  return out;
}

/** A long text as its sentences, one a line (an effect a line). Short ones stay whole. */
export function richLines(text: string): string[] {
  if (text.length < 34) return [text];
  const parts = text.split(/(?<=[^\d\s.][.!?])\s+(?=[^\s(])/).map(x => x.trim()).filter(Boolean);
  return parts.length > 1 ? parts : [text];
}

/** What a marked text reads as without its marks (for titles, tests, searching). */
export const richPlain = (text: string) => text.replace(MARK, '$2');
