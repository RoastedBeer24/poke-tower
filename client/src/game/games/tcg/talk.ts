// 포켓몬 카드 배틀 · AI 덱 상담 (ui/components/games/TcgTalk.tsx): what the model is told of the cards, the shape its answer must have, and the deck it names made into one the rules allow. Pure; it never writes the save itself. Only cards and counts go out, nothing personal.
import type { Meta } from '../../types';
import { atkText, isAlp, ABILITIES, abilityName, ALL_CARDS, cardName, flipText, GRADE_KO, isCard, isPoke, isTrialCard, isUb, KIND_KO, moveName, poke, POKE, rarityOf, sideName, sortOf, spOf, suits, TMS, tmOf, trainer, TRAINERS, typeKo, type Atk, type Ty } from './cards';
import { KEYWORDS } from './keywords';
import { DECK, EX_MAX, GIM_MAX, MINI_MAX, MORE_AT, sameOf, SAME, TM_MAX, TRIAL_MAX, typesIn, WIN } from './engine';
import { build, COST, have } from './collect';

export interface DeckWish { name: string; cards: { id: string; n: number }[] }
export interface DeckAnswer { answer: string; /** what the player may answer with one press */ choices: string[]; deck: DeckWish | null }
/** whose cards may be used */
export type Pool = 'own' | 'all';

const line = (a: Atk) => `${moveName(a.m)}(${typeKo(a.t)} PP${a.c}${a.d ? ` 피해${a.d}` : ''} ${sortOf(a).join('/')}${a.x || a.mst ? `; ${atkText(a)}` : ''})`;
/** a side's own ability: its words beside it (the same name may do other things on another side) */
const sideAb = (a: string) => (a.includes(':') ? `${abilityName(a)}(${ABILITIES[a]})` : abilityName(a));
let book: string | null = null;
/** Every card there is, with its id. The same for everybody, so it is sent as the unchanging (cached) part. */
export function cardBook(): string {
  if (book) return book; const abs = [...new Set(POKE.flatMap(p => [p.ab, ...(p.mega ? [p.mega[2]] : []), ...(p.f ?? []).map(f => f.ab)]))].filter(a => !a.includes(':'));
  return book = ['카드의 효과는 「[키워드]: 숫자나 대상 (조건)」 꼴로 짧게 적혀 있다. 키워드의 뜻:', ...KEYWORDS.map(k => `${k.ko}: ${k.tip}`), '', '[특성]', ...abs.map(a => `${abilityName(a)}: ${ABILITIES[a]}`), '', '[포켓몬 카드] id | 이름 | 등급 | 타입 | HP | 특성 | 기술 | 배우는 기술머신 | 기믹이나 진화', ...POKE.flatMap(p => [[p.id, cardName(p.id), GRADE_KO[p.g], p.ty.map(typeKo).join('/'), p.hp, sideAb(p.ab), p.a.map(line).join(' '), p.tm.join(',') || '-', p.mega ? `메가진화(${p.mega[1].map(typeKo).join('/')}, ${abilityName(p.mega[2])})`   : p.evo ? `진화→${cardName(p.evo)}` : flipText(p.id) || '-'].join(' | '), ...(p.f ?? []).map((f, i) => `  └ ${p.id}의 다른 모습 ${sideName(p.id, i + 1)} | ${f.ty.map(typeKo).join('/')} | HP ${f.hp} | ${sideAb(f.ab)} | ${f.a.map(line).join(' ')} | ${flipText(p.id, i + 1) || '-'}`)]), '', '[트레이너스] id | 이름 | 종류 | 효과', ...TRAINERS.map(t => `${t.id} | ${t.name} | ${KIND_KO[t.k]} | ${t.text}`), '', '[기술머신] id | 기술', ...TMS.map(t => `${t.id} | ${line(t.a)}`)].join('\n');
}
export const DECK_SYSTEM = [
  '너는 「포켓몬 카드 배틀」이라는 게임의 덱을 함께 짜는 상담사다. 플레이어의 말을 듣고 한국어로 답하며 덱을 만들어 간다.',
  '게임의 규칙:',
  `- 덱은 정확히 ${DECK}장. 같은 포켓몬은 보통과 ex를 합쳐 한 장, 그 밖의 카드는 같은 것을 ${SAME}장까지. ex ${EX_MAX}장, 미니 ${MINI_MAX}장, 기술머신 ${TM_MAX}장, 기믹 카드(메가스톤 · 다이맥스밴드 · 테라스탈오브) ${GIM_MAX}장, 시련 카드 ${TRIAL_MAX}장(같은 시련은 1장)까지. 원작 포켓몬과 그 포모나 폼은 서로 다른 포켓몬이라 함께 넣을 수 있다.`,
  '- 진화는 포모나 폼에만 있다. 목록에 「진화→」가 적힌 미니는 그 포모나 폼 카드를 겹쳐 진화시킬 수 있고(PP와 도구가 이어지고 카드 1장을 뽑는다), 포모나 폼은 미니 없이 바로 내놓을 수도 있다. 도구와 기술머신은 한 포켓몬에 하나씩 함께 붙는다.',
  '- 아래에 「다른 모습」이 딸린 카드는 적힌 조건([폼체인지])이 되면 그 모습으로 뒤집혀 타입, 기술, 특성이 바뀐다. [합체]가 적힌 카드는 짝 포켓몬 카드를 손에서 겹치면(또는 유전자쐐기, 유대의고삐로 덱에서) 더 강한 모습이 되고, 쓰러지면 상대가 1점을 더 얻는다. 짝 카드도 덱에 넣어야 한다. 특정 포켓몬에게만 쓰는 도구와 아이템은 그 포켓몬이 있을 때만 넣는다.',
  '- 시련 카드는 목표를 채우면 Z크리스탈을 준다. 목록에 「[Z기술]」이 적힌 포켓몬만 적힌 기술을 한 번 Z기술로 쓴다. 메가진화 · 거다이맥스 · 테라스탈 · Z기술을 합쳐 한 대전에 하나만 쓰므로 시련과 기믹 카드를 함께 넣지 않는다. 시련은 [Z기술]이 적힌 포켓몬 두세 마리와 함께 넣는다.',
  '- 거다이맥스는 목록에 「[거다이맥스]」가 적힌 포켓몬만 할 수 있다(HP +60, 피해 +20, 적힌 타입의 공격 기술이 자기만의 거다이맥스기술로 바뀜, 내 턴 세 번). 다이맥스밴드는 그런 포켓몬이 있는 덱에만 넣는다. t:stadium(스타디움)을 놓으면 함성 눈금이 생기고, 효과가 굉장한 공격과 급소와 쓰러뜨리기로 끝까지 끌어오면 밴드 없이 거다이맥스하거나 카드 2장을 뽑는다. t:leon, t:marnie, t:rose, t:wishingpiece는 스타디움과 함께 넣는다. [거인 사냥]은 거다이맥스나 메가진화한 상대에게 세다.',
  '- 울트라비스트는 울트라홀이 열려 있을 때만 손에서 낼 수 있고 시작 포켓몬이 될 수 없다. 넣는다면 t:moonflute, t:lusamine, t:beastball을 넉넉히 함께 넣고, 다른 포켓몬도 다섯 마리는 넣는다. 주인 포켓몬은 덱의 미니를 벤치로 부르므로 미니 두 장과 함께 넣는다.',
  '- [숙달]이 적힌 기술은 그대로 쓰거나, 속공(피해 -20, 선공, 턴이 끝나지 않음, 기술은 한 턴에 한 번)이나 강공(PP +1, 피해 +30, 다음 상대 턴에 받는 피해 +20)으로 쓴다. 때리고 바로 교체하는 덱에 어울린다.',
  '- 우두머리 카드(id가 al:로 시작)는 손에서 낼 때 그 턴의 PP 1개가 들고, 시작 포켓몬이 될 수 없고, 쓰러지면 상대가 1점을 더 얻는다. 같은 포켓몬의 보통이나 ex와 함께 넣을 수 없다. 많아도 네 장, t:celesticaflute와 함께 넣고 다른 포켓몬을 여섯 마리는 넣는다. 재료(t:oranberry, t:tumblestone)는 두 장을 모아 물건을 만드는 카드라서 두 종류를 두 장씩, t:craftingkit이나 t:rei와 함께 넣는다.',
  '- [고대활성]이 적힌 포켓몬은 쾌청에서, [쿼크차지]가 적힌 포켓몬은 일렉트릭필드에서 깨어나 적힌 만큼 강해진다. 꺼져 있으면 보통 카드보다 조금 약하므로, 고대활성 덱에는 쾌청을 켜는 카드(t:sunnyday, t:mela, 가뭄이나 진홍빛고동 특성)를, 쿼크차지 덱에는 일렉트릭필드를 켜는 카드(t:electricterrain, t:iono, 일렉트릭메이커나 하드론엔진 특성)를 합쳐 네 장쯤 넣고, t:heatrock(쾌청)이나 t:terrainextender(필드), t:boosterenergy, t:geeta로 지킨다. 둘을 한 덱에 섞으면 켤 카드가 모자란다.',
  '- 재앙의목간 · 그릇 · 검 · 구슬 특성은 벤치에 있어도 그 특성이 없는 양쪽 포켓몬 모두에게 미친다. 네 마리를 함께 넣으면 서로의 재앙을 받지 않는 만큼 유리하다.',
  '- [강탈]은 한 턴에 한 번 상대 배틀 포켓몬의 PP나 도구, 또는 손의 아이템을 빼앗아 그 포켓몬 밑에 전리품(셋까지)으로 둔다. 전리품을 지닌 포켓몬이 기술로 쓰러지면 상대가 모두 되찾고 카드 1장을 뽑는다([탈환]). 그래서 도둑 덱에는 교체가 쉬운 카드와 t:smokeball, t:archer, t:bossgiovanni를 함께 넣는다.',
  '- [두목] 카드(t:boss로 시작)는 서포터처럼 한 턴에 한 장이고, 내 포켓몬이 쓰러질 때까지 남아 계속 힘을 준다. 한 덱에 한두 종류, 두 장씩이 알맞다: 비주기는 강탈 덱, 마적은 땅 · 불꽃 덱, 아강은 물 · 악 덱, 구즈마는 벌레 · 악 덱, 게치스와 플라드리는 버티는 덱. t:redorb는 그란돈이나 가이오가가 있을 때만 넣는다.',
  `- 먼저 ${WIN}점을 얻으면 이긴다. 보통 카드는 쓰러지면 2점, ex 3점, 미니 1점을 준다. 배틀 자리 하나와 벤치 다섯 자리.`,
  `- 맨 처음 턴에는 피해를 주는 기술을 쓸 수 없다(변화 기술은 된다). 턴마다 카드 1장과 PP 2개(첫 턴 1개, ${MORE_AT}번째 턴부터 3개)를 받는다. PP에는 타입이 없고, 기술을 쓰면 사라진다. 교체는 한 턴에 한 번 PP 1개. 서포터는 한 턴에 한 장.`,
  '- 상성은 기술의 타입으로 정해진다(1.5배, 겹치면 2배, 별로면 0.7배). 포켓몬과 타입이 같은 기술은 +10, 다르면 -10.',
  '- 날씨와 필드는 하나씩, 4턴 동안 이어지고 양쪽 모두에게 통한다.',
  '좋은 덱의 기준: 포켓몬 11~14장, PP가 적게 드는 기술과 큰 기술을 섞는다, 카드를 뽑는 카드(t:oak, t:pokeball)와 PP를 늘리는 카드(t:ether)를 넣는다, 중심 카드를 돕는 특성 · 날씨 · 필드 · 도구를 맞춘다, 약점 타입을 하나둘은 막아 줄 포켓몬이나 기술머신을 넣는다.',
  '진행하는 법:',
  '- 플레이어가 중심 카드나 컨셉을 말하면 바로 덱 초안(deck)을 하나 내고, 어떻게 이기는 덱인지, 핵심 카드 서너 장이 왜 들어갔는지 짧게 설명한다. 그다음에 정할 것을 한 가지만 묻고, 누르면 답이 되는 짧은 말(각 18자 이하)을 choices에 두세 개 넣는다.',
  '- 고쳐 달라고 하면 지금 덱에서 필요한 만큼만 바꾸고, 뺀 카드와 넣은 카드를 이유와 함께 말한다.',
  '- 「알아서 해 달라」고 하면 더 묻지 말고 완성된 덱을 내고 choices는 비운다.',
  '- 규칙이나 카드에 대한 질문이면 덱을 바꾸지 말고 deck을 null로 둔다.',
  '- 말한 포켓몬이 목록에 없으면 없다고 알리고 가장 가까운 카드를 권한다.',
  '- 카드 id는 아래 목록에 있는 것만 그대로 쓴다. 기술머신은 덱에 그 기술을 배우는 포켓몬이 있을 때만 넣는다. deck.cards의 장수를 더하면 정확히 30이어야 한다.',
  '- 「가진 카드만」이라고 되어 있으면 가진 수를 넘지 않는다.',
  '설명(answer)은 마크다운 없이 짧은 문단과 「-」 목록으로 쓴다. 500자 안팎. 카드는 id가 아니라 한국어 이름으로 부른다. 덱 이름은 14자 이하. 카드 배틀과 상관없는 부탁은 정중히 사양한다.',
].join('\n');
const S = { type: 'string' } as const;
export const DECK_SCHEMA = { type: 'object', additionalProperties: false, required: ['answer', 'choices', 'deck'], properties: { answer: S, choices: { type: 'array', items: S }, deck: { anyOf: [{ type: 'null' }, { type: 'object', additionalProperties: false, required: ['name', 'cards'], properties: { name: S, cards: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'n'], properties: { id: S, n: { type: 'integer' } } } } } }] } } } as const;

const group = (cards: string[]) => { const n = new Map<string, number>(); for (const c of cards) n.set(c, (n.get(c) ?? 0) + 1); return [...n]; };
/** What is said with each question: whose cards may be used, the deck as it stands. */
export function deckBrief(meta: Meta, pool: Pool, now: { name: string; cards: string[] } | null): string {
  const lack = ALL_CARDS.filter(c => !have(meta, c)), few = ALL_CARDS.filter(c => { const n = have(meta, c); return n > 0 && n < sameOf(c); });
  return [pool === 'own' ? '쓸 수 있는 카드: 가진 카드만.' : '쓸 수 있는 카드: 모든 카드(없는 카드는 나중에 모은다). 비슷하면 가진 카드를 고른다.', `가지고 있지 않은 카드: ${lack.join(' ') || '없음'}`, ...(few.length ? [`한 장만 가진 카드: ${few.join(' ')}`] : []), now ? `지금 덱 「${now.name}」: ${group(now.cards).map(([c, n]) => `${c}*${n}`).join(' ')}` : '지금 덱: 아직 없음'].join('\n');
}
/** The model's deck, card by card, as far as the rules and the pool allow; what is missing to 30 is filled up to suit it. */
export function mendDeck(meta: Meta, wish: DeckWish, pool: Pool): { cards: string[]; /** taken out, with why */ out: string[]; /** put in to make it 30 */ put: string[] } {
  const own = (c: string) => (pool === 'own' ? have(meta, c) : sameOf(c)), cards: string[] = [], out: string[] = [], n = (f: (c: string) => boolean) => cards.filter(f).length;
  const why = (c: string): string => { if (cards.length >= DECK) return `${DECK}장이 넘음`; if (n(x => x === c) >= sameOf(c)) return `${sameOf(c)}장까지`; if (n(x => x === c) >= own(c)) return '가진 카드가 아님'; if (isPoke(c)) { if (cards.some(x => isPoke(x) && spOf(x) === spOf(c))) return '같은 포켓몬'; if (poke(c).g === 1 && n(x => isPoke(x) && poke(x).g === 1) >= EX_MAX) return `ex는 ${EX_MAX}장까지`; if (poke(c).g === 2 && n(x => isPoke(x) && poke(x).g === 2) >= MINI_MAX) return `미니는 ${MINI_MAX}장까지`; } if (tmOf(c) && n(x => !!tmOf(x)) >= TM_MAX) return `기술머신은 ${TM_MAX}장까지`; if (trainer(c)?.k === 'gim' && n(x => trainer(x)?.k === 'gim') >= GIM_MAX) return '기믹은 한 장까지'; if (isTrialCard(c) && n(isTrialCard) >= TRIAL_MAX) return `시련은 ${TRIAL_MAX}장까지`; return ''; };
  const list = (wish.cards ?? []).filter(x => x && typeof x.id === 'string').map(x => ({ id: x.id.trim(), n: Math.max(1, Math.min(4, Math.floor(Number(x.n) || 1))) })); const rank = (c: string) => (isPoke(c) ? 2 : isTrialCard(c) || ['t:stadium', 't:oranberry', 't:tumblestone', 't:masteryseed'].includes(c) ? 1 : 0); list.sort((a, b) => rank(b.id) - rank(a.id));
  for (const x of list) { if (!isCard(x.id)) { out.push(`${x.id} (없는 카드)`); continue; } if (!suits(x.id, cards)) { out.push(`${cardName(x.id)} (쓸 포켓몬이 없음)`); continue; } if (tmOf(x.id) && !cards.some(c => isPoke(c) && poke(c).tm.includes(tmOf(x.id)!.m))) { out.push(`${cardName(x.id)} (배우는 포켓몬이 없음)`); continue; } let w = ''; for (let i = 0; i < x.n && !w; i++) { w = why(x.id); if (!w) cards.push(x.id); } if (w) out.push(`${cardName(x.id)} (${w})`); }
  const put: string[] = []; if (cards.length < DECK) { const t = (typesIn(cards)[0] ?? null) as Ty | null, spare = build(own, t).concat(build(own, null)), mons = n(isPoke), order = mons < 11 ? spare : [...spare.filter(c => !isPoke(c)), ...spare.filter(isPoke)]; for (const pass of [0, 1]) for (const c of [...order, ...(pass ? ALL_CARDS.filter(x => trainer(x) && trainer(x)!.k !== 'gim' && !isTrialCard(x)) : [])]) { if (cards.length >= DECK) break; if (isPoke(c) && !pass && n(isPoke) >= 12) continue; if (tmOf(c) && !cards.some(x => isPoke(x) && poke(x).tm.includes(tmOf(c)!.m))) continue; if (!suits(c, cards)) continue; if (!why(c)) { cards.push(c); put.push(c); } } }
  const late = (c: string) => isUb(c) || isAlp(c); if (cards.some(late) && cards.filter(isPoke).every(late)) { const i = cards.map(late).lastIndexOf(true), c = build(own, null).find(x => isPoke(x) && !cards.some(y => spOf(y) === spOf(x)) && poke(x).g === 0); if (c) { out.push(`${cardName(cards[i]!)} (울트라비스트나 우두머리만으로는 시작할 수 없음)`); cards[i] = c; put.push(c); } }
  return { cards, out, put };
}
export const cleanAnswer = (a: DeckAnswer): DeckAnswer => ({ answer: String(a.answer ?? ''), choices: (Array.isArray(a.choices) ? a.choices : []).filter(c => typeof c === 'string' && c.trim()).map(c => c.trim().slice(0, 30)).slice(0, 4), deck: a.deck && Array.isArray(a.deck.cards) && a.deck.cards.length ? { name: String(a.deck.name ?? '').trim().slice(0, 14) || '상담한 덱', cards: a.deck.cards.slice(0, 60) } : null });
/** what changed between two decks: [+in, -out] by name */
export function deckDiff(was: string[], now: string[]): { in: string[]; out: string[] } { const a = new Map(group(was)), b = new Map(group(now)), name = (c: string, n: number) => `${cardName(c)}${n > 1 ? ` ${n}장` : ''}`; return { in: [...b].filter(([c, n]) => n > (a.get(c) ?? 0)).map(([c, n]) => name(c, n - (a.get(c) ?? 0))), out: [...a].filter(([c, n]) => n > (b.get(c) ?? 0)).map(([c, n]) => name(c, n - (b.get(c) ?? 0))) }; }
/** the cards of a deck one has too few of, and the dust it takes to make them */
export function missing(meta: Meta, cards: string[]): { list: [string, number][]; dust: number } { const list = group(cards).map(([c, n]): [string, number] => [c, n - have(meta, c)]).filter(x => x[1] > 0); return { list, dust: list.reduce((k, [c, n]) => k + n * COST[rarityOf(c)]!, 0) }; }
