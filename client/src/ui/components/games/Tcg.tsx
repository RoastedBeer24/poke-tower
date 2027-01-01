// 포켓몬 카드 배틀 (the Game Corner's 카드 창구): the 도전, the lessons, matches against any deck, 골라 뽑아 대전, decks, cards and packs. Rules game/games/tcg/, the table TcgBoard.tsx.
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getState, toast, useApp } from '../../store';
import { updateSlot } from '../../save';
import { askYes } from '../../ask';
import { holdInput } from '../../inputGuard';
import { mini } from '../../miniFx';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { noteStat, statOf } from '../../../game/stats';
import { addGp, gpOf } from '../../../game/games/gpCore';
import { filmed, newGame, typesIn, type Act, type Game, type Side } from '../../../game/games/tcg/engine';
import { think } from '../../../game/games/tcg/bot';
import { BASE_DECKS, RIVALS, TRIAL_DECKS, type Deck, type Rival } from '../../../game/games/tcg/decks';
import { SETS, allDecks, cardWorth, trimTcg, firstWin, LESSON_GP, lessonDone, matchGp, matchPay, openRival, playable, recommend, shinyCards, tcgOf } from '../../../game/games/tcg/collect';
import { DRAFT_GP, DRAFT_LOSSES, DRAFT_PICKS, DRAFT_PRIZE, DRAFT_WINS, draftDeck, draftFoe, draftLevel, draftOver, draftPick, newDraft, validDraft, type Draft } from '../../../game/games/tcg/draft';
import { LESSONS, lost } from '../../../game/games/tcg/lessons';
import { cleanTally, count, type Tally } from '../../../game/games/tcg/tally';
import { cardName, isCard, isPoke, poke } from '../../../game/games/tcg/cards';
import { AvatarImage } from '../Sprite';
import { cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { CardFace, CardWords, MatchSum, TyDisc } from './TcgParts';
import { TcgBoard, useFilm, type Who } from './TcgBoard';
import { CardBook, DeckEdit, DeckFacts } from './TcgCards';
import { PackPage } from './TcgPack';
import { ShopPage } from './TcgShop';
import { BASE_BACK, deco, RIVAL_BACK, wearing } from '../../../game/games/tcg/deco';

const TcgTalk = lazy(() => import('./TcgTalk'));
const LV_KO = ['', '쉬움', '보통', '어려움'];
interface Match { v: 2; g: Game; /** the 도전's id; null = 봇전 */ rival: string | null; lv: 1 | 2 | 3; foe: { name: string; face: string | null }; deck: string; /** the bot's own dice */ r: number; /** a match of the 골라 뽑아 대전 */ draft?: 1; /** a lesson */ less?: string; /** who did how much so far */ sum?: Tally }
const keepKey = (d = '') => { const s = getState(); return `pt:tcg${d}:${s.account?.username ?? ''}:${s.slot ?? 0}`; };
const read = <T,>(k: string, ok: (x: T) => boolean): T | null => { try { const m = JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; return m && ok(m) ? m : null; } catch { return null; } }, write = (k: string, m: unknown) => { try { if (m) localStorage.setItem(k, JSON.stringify(m)); else localStorage.removeItem(k); } catch { /* not kept */ } };
const kept = () => read<Match>(keepKey(), m => m.v === 2 && m.g?.v === 2 && m.g.ph !== 'end' && !!m.g.sd?.every(q => q.f.length === 6 && q.f.every(b => !b || isPoke(b.c)) && [...q.hand, ...q.deck].every(isCard)));
const keep = (m: Match | null) => write(keepKey(), m), keptDraft = () => read<Draft>(keepKey('d'), validDraft), keepDraft = (d: Draft | null) => write(keepKey('d'), d);
export const npcFace = (id: string) => `${import.meta.env.BASE_URL}portraits/npc/${id}.png`;
/** the most telling card of a deck */
export const faceCard = (d: Pick<Deck, 'cards'>) => [...d.cards].filter(isPoke).sort((a, b) => (poke(b).g === 1 ? 1 : 0) - (poke(a).g === 1 ? 1 : 0) || cardWorth(b) - cardWorth(a))[0] ?? 'pikachu';
/** the 확장팩 whose cards a deck shows off */
const packName = (d: Pick<Deck, 'cards'>) => SETS.find(s => s.id !== 'base' && d.cards.some(c => isPoke(c) && s.cards.includes(c)))?.name ?? '확장팩';
export function DeckCard({ d, on, onClick, note }: { d: Deck; on?: boolean; onClick?: () => void; note?: string }) { return <button className={'box tc-rival' + (on ? ' sel' : '')} style={on ? { outline: '3px solid #e0a52a' } : undefined} onClick={onClick} title={d.how}><CardFace id={faceCard(d)} w={52} /><span><b>{d.name}</b><small className="muted">{note ?? (d.id.startsWith('b:') ? '기본 덱' : d.id.startsWith('t:') ? `${packName(d)} 체험 덱` : d.id.startsWith('s:') ? '추천 덱' : '내 덱')}</small><small>{typesIn(d.cards).slice(0, 4).map(e => <TyDisc key={e} t={e} s={16} />)}</small></span></button>; }

type Page = 'home' | 'learn' | 'free' | 'draft' | 'decks' | 'cards' | 'packs' | 'shop';
/** the ways to play stand together under 「대전」 */
const PLAY: Page[] = ['home', 'learn', 'free', 'draft'];
export function TcgGame({ onClose, onFriends }: { onClose: () => void; onFriends?: () => void }) {
  const bookOf = useRef<string | undefined>(undefined), meta = useMeta(), [match, setMatch] = useState<Match | null>(kept), [page, setPage] = useState<Page>(() => (match?.draft ? 'draft' : match?.less ? 'learn' : (meta.tcg?.less?.length ?? 0) || meta.tcg?.wins?.length ? 'home' : 'learn')), [ask, setAsk] = useState<Rival | null>(null), [edit, setEdit] = useState<{ id: string | null; from?: Deck } | null>(null), [talk, setTalk] = useState(false);
  useSeat('tcg', match ? 0 : null); useEffect(() => { updateSlot(s => trimTcg(s.meta)); }, []);
  const decks = [...allDecks(meta), ...TRIAL_DECKS], t = meta.tcg ?? {}, deck = decks.find(d => d.id === t.last && !playable(meta, d)) ?? BASE_DECKS[0]!;
  const start = (m: Omit<Match, 'v' | 'r'>) => { const why = blockedWhy(meta, 'tcg'); if (why) { toast(why); return; } updateSlot(s => { startPlay(s.meta, 'tcg'); }); const x: Match = { v: 2, r: Math.floor(Math.random() * 2 ** 31), ...m }; keep(x); setAsk(null); holdInput(250); setMatch(x); }, seed = () => Math.floor(Math.random() * 2 ** 32);
  const begin = (r: { rival: string | null; lv: 1 | 2 | 3; deck: Deck; foe: Match['foe'] }) => { const why = playable(meta, deck); if (why) { toast(why); return; } updateSlot(s => { tcgOf(s.meta).last = deck.id; }); start({ g: newGame([deck.cards, r.deck.cards], seed()), rival: r.rival, lv: r.lv, foe: r.foe, deck: deck.id }); };
  const learn = (id: string) => { const l = LESSONS.find(x => x.id === id)!; start({ g: l.make(), rival: null, lv: 1, foe: { name: '카드 딜러', face: null }, deck: '', less: id }); };
  if (match) return <GameFrame id="tcg" onClose={onClose} wide big land="any"><Play key={match.r} m={match} onEnd={(go) => { keep(null); const was = match; setMatch(null); if (was.less) { const next = LESSONS[LESSONS.findIndex(l => l.id === was.less) + (go ? 0 : 1)]; setPage('learn'); if (go && next) learn(next.id); } else if (was.draft) setPage('draft'); else if (go) { const r = RIVALS.find(x => x.id === was.rival); if (r) setAsk(r); else setPage('free'); } }} onNext={id => learn(id)} /></GameFrame>;
  const to = (p: Page) => { bookOf.current = undefined; setPage(p); setEdit(null); setAsk(null); setTalk(false); }, play = PLAY.includes(page), tab = (p: Page, n: string, on = page === p) => <button key={p} className={on ? 'on' : ''} aria-current={on} onClick={() => { if (!on) to(p); }}>{n}</button>, sub = (p: Page, n: string) => <button key={p} className={'btn small' + (page === p ? ' primary' : '')} onClick={() => to(p)}>{n}</button>;
  return (
    <GameFrame id="tcg" onClose={onClose} wide big land="any">
      <nav className="tc-tabs" data-numkeys>{tab('home', '대전', play)}{tab('decks', '덱')}{tab('cards', '카드첩')}{tab('packs', '카드 팩')}{tab('shop', 'PCB 상점')}</nav><div className={'tc-page p-' + page} key={play ? 'play' : page}>
      {play && <div className="tc-sub">{sub('home', '도전')}{sub('learn', `배우기 ${t.less?.length ?? 0}/${LESSONS.length}`)}{sub('free', '봇전')}{sub('draft', '골라 뽑아 대전')}{onFriends && <button className="btn small" onClick={onFriends}>친구와 대전</button>}</div>}
      {page === 'home' && (ask ? <div className="col" style={{ gap: 10 }}>
        <div className="box tc-rival"><img src={npcFace(ask.face)} alt="" /><span><b style={{ fontSize: 18 }}>{ask.who} 「{ask.name}」</b><span>“{ask.say}”</span><small className="muted">세기: {LV_KO[ask.lv]} · {t.wins?.includes(ask.id) ? `이긴 적이 있어요. 다시 이기면 ${matchPay(true, ask.lv, 20).toLocaleString()} TP쯤` : `첫 승리: ${ask.tp.toLocaleString()} TP + ${ask.gp} GP`}</small></span></div>
        <b>내 덱</b><DeckPick meta={meta} on={deck.id} trial />{deck.how && <span className="muted">{deck.how}</span>}
        <div className="row" style={{ gap: 8 }} data-numkeys><button className="btn primary" onClick={() => begin({ rival: ask.id, lv: ask.lv, deck: ask.deck, foe: { name: ask.who, face: ask.face } })}>「{deck.name}」 덱으로 대전</button><button className="btn" onClick={() => setAsk(null)}>뒤로</button></div>
      </div> : <><span className="muted">차례로 이기는 도전이에요. 지금까지 {RIVALS.length}명 가운데 {t.wins?.length ?? 0}명을 이겼어요. 카드 배틀 승리 {statOf(meta, 'tcg:win')}번.</span>{[undefined, ...SETS.slice(1).map(s => s.id)].map(set => <Fragment key={set ?? ''}>{set && <><b>{SETS.find(s => s.id === set)!.name}의 도전 상대</b><span className="muted" style={{ fontSize: 12 }}>{set === 'evil' ? '빼앗는 비주기, 손안을 들여다보는 게치스, 모두를 깎아내리는 플라드리, 쓰러져도 물러서지 않는 구즈마예요.' : set === 'paldea' ? '쾌청을 지키는 비파, 일렉트릭필드를 지키는 모야모, 평범한 포켓몬으로 버티는 청목, 재앙의 네 포켓몬을 데려온 테사예요.' : set === 'hisui' ? '속공과 강공, 우두머리, 재료 조합을 쓰는 네 명이에요.' : set === 'galar' ? '함성을 끌어오고 거다이맥스하는 세 명과, 다이맥스를 쓰지 않는 두송이에요.' : set === 'alola' ? '앞의 세 명은 저마다의 시련과 Z기술로, 나누는 울트라비스트로 싸워요.' : set === 'form' ? '기술로, 위기에서, 날씨와 필드로, 합체로: 저마다 다른 방법으로 카드를 뒤집는 네 명이에요.' : '포모나 폼이 든 덱을 쓰는 네 명이에요.'} 앞의 열두 명과 따로 열려요. 팩의 카드가 없어도 체험 덱으로 겨뤄 볼 수 있어요.</span></>}<div className="tc-list">{RIVALS.map((r, i) => { if (r.s !== set) return null; const ok = openRival(meta, i), won = t.wins?.includes(r.id); return <button key={r.id} className={'box tc-rival' + (ok ? '' : ' shut')} disabled={!ok} onClick={() => setAsk(r)}><img src={npcFace(r.face)} alt="" loading="lazy" /><span><b>{i + 1}. {ok ? r.who : '???'}{won ? ' ✓' : ''}</b><small>{ok ? r.name : '앞사람을 이기면 열려요'}</small><small className="muted">{LV_KO[r.lv]} · {won ? '이겼어요' : `${r.tp.toLocaleString()} TP + ${r.gp} GP`}</small></span></button>; })}</div></Fragment>)}</>)}
      {page === 'learn' && <div className="col" style={{ gap: 10 }}><span className="muted">직접 해 보면서 배우는 짧은 판이에요. 지금 할 일이 탁자에 적혀 나와요. 처음 마칠 때마다 {LESSON_GP} GP를 받아요.</span><div className="tc-list" data-numkeys>{LESSONS.map((l, i) => <button key={l.id} className="box tc-rival" onClick={() => learn(l.id)}><b className="tc-no">{i + 1}</b><span><b>{l.name}{t.less?.includes(l.id) ? ' ✓' : ''}</b><small>{l.what}</small></span></button>)}</div></div>}
      {page === 'free' && <FreePage meta={meta} deck={deck} onStart={(d, lv) => begin({ rival: null, lv, deck: d, foe: { name: `컴퓨터 (${LV_KO[lv]})`, face: null } })} />}
      {page === 'draft' && <DraftPage onFight={d => start({ g: newGame([draftDeck(d), draftFoe(d)], seed()), rival: null, lv: draftLevel(d), foe: { name: `${d.wins + d.losses + 1}번째 상대`, face: null }, deck: '', draft: 1 })} />}
      {page === 'decks' && (edit ? <DeckEdit id={edit.id} from={edit.from} onDone={() => setEdit(null)} /> : talk ? <Suspense fallback={<span className="muted">여는 중…</span>}><TcgTalk onEdit={from => setEdit({ id: null, from })} onBack={() => setTalk(false)} /></Suspense> : <DeckPage onEdit={(id, from) => setEdit({ id, from })} onTalk={() => setTalk(true)} />)}
      {page === 'cards' && <CardBook pack={bookOf.current} />}
      {page === 'packs' && <PackPage onBook={s => { to('cards'); bookOf.current = s; }} />}
      {page === 'shop' && <ShopPage />}</div>
    </GameFrame>
  );
}
type M = ReturnType<typeof useMeta>;
/** Choose the deck to play with (kept as the last one). */
/** `trial` = against the computer: the 체험 덱 may be used too */
export function DeckPick({ meta, on, onPick, trial }: { meta: M; on: string; onPick?: (id: string) => void; trial?: boolean }) { return <div className="tc-list">{[...allDecks(meta), ...(trial ? TRIAL_DECKS : [])].map(d => { const why = playable(meta, d); return <DeckCard key={d.id} d={d} on={d.id === on} note={why || undefined} onClick={() => { if (why) { toast(why); return; } updateSlot(s => { tcgOf(s.meta).last = d.id; }); onPick?.(d.id); }} />; })}</div>; }
function FreePage({ meta, deck, onStart }: { meta: M; deck: Deck; onStart: (d: Deck, lv: 1 | 2 | 3) => void }) {
  const beaten = RIVALS.filter(r => meta.tcg?.wins?.includes(r.id)).map(r => ({ ...r.deck, name: `${r.who} 「${r.name}」` })), foes = [...BASE_DECKS, ...TRIAL_DECKS, ...beaten], [foe, setFoe] = useState('?'), [lv, setLv] = useState<1 | 2 | 3>(2);
  return <div className="col" style={{ gap: 10 }}><span className="muted">상대의 덱과 세기를 마음대로 골라 두는 대전이에요. 이긴 도전 상대의 덱도 고를 수 있어요.</span>
    <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><b>세기</b>{([1, 2, 3] as const).map(k => <button key={k} className={'btn small' + (lv === k ? ' primary' : '')} onClick={() => setLv(k)}>{LV_KO[k]}</button>)}<span className="muted" style={{ fontSize: 12 }}>이기면 {matchPay(true, lv, 20).toLocaleString()} TP + {matchGp(true, lv, 20)} GP쯤 (긴 판일수록 많아요), 지면 그 40%</span></div>
    <b>상대 덱</b><div className="tc-list"><button className="box tc-rival" style={foe === '?' ? { outline: '3px solid #e0a52a' } : undefined} onClick={() => setFoe('?')}><CardFace id={null} w={52} /><span><b>아무 덱이나</b><small className="muted">시작할 때 무작위로 골라요</small></span></button>{foes.map(d => <DeckCard key={d.id} d={d} on={foe === d.id} note={d.id.startsWith('r:') ? '도전 상대의 덱' : undefined} onClick={() => setFoe(d.id)} />)}</div>
    <b>내 덱</b><DeckPick meta={meta} on={deck.id} trial />{deck.how && <span className="muted">{deck.how}</span>}
    <button className="btn primary" style={{ alignSelf: 'center', padding: '10px 26px' }} onClick={() => onStart(foes.find(d => d.id === foe) ?? foes[Math.floor(Math.random() * foes.length)]!, lv)}>대전 시작</button></div>;
}
function DeckPage({ onEdit, onTalk }: { onEdit: (id: string | null, from?: Deck) => void; onTalk: () => void }) {
  const meta = useMeta(), all = allDecks(meta), mine = all.filter(d => d.id.startsWith('d:')), rec = useMemo(() => recommend(meta), [meta.tcg?.own, meta.tcg?.dust]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="col" style={{ gap: 10 }}><div className="row" style={{ gap: 8 }}><button className="btn primary" onClick={() => onEdit(null)}>새 덱 만들기</button><button className="btn" onClick={onTalk}>AI 덱 상담</button><span className="muted" style={{ fontSize: 12 }}>덱은 30장이에요. 같은 포켓몬은 한 장, 그 밖의 카드는 2장까지 넣어요.</span></div>
    {mine.length > 0 && <><b>내 덱</b><div className="tc-list">{mine.map(d => <DeckCard key={d.id} d={d} note={playable(meta, d) || '눌러서 고치기'} onClick={() => onEdit(d.id.slice(2))} />)}</div></>}
    <b>추천 덱</b><span className="muted" style={{ fontSize: 12 }}>가진 카드로 짤 수 있는 가장 센 덱이에요. 눌러서 고친 뒤 내 덱으로 저장하세요.</span><div className="tc-list">{rec.map(d => <DeckCard key={d.id} d={d} onClick={() => onEdit(null, d)} />)}</div>
    <b>기본 덱</b><span className="muted" style={{ fontSize: 12 }}>처음부터 쓸 수 있어요. 눌러서 바탕으로 삼을 수 있어요.</span><div className="tc-list tc-how">{BASE_DECKS.map(d => <DeckCard key={d.id} d={d} note={d.how} onClick={() => onEdit(null, d)} />)}</div>
    <b>확장팩 체험 덱</b><span className="muted" style={{ fontSize: 12 }}>확장팩의 카드가 없어도 도전과 봇전에서 쓸 수 있어요. 눌러서 바탕으로 삼으면 없는 카드가 표시돼요.</span><div className="tc-list tc-how">{TRIAL_DECKS.map(d => <DeckCard key={d.id} d={d} note={d.how} onClick={() => onEdit(null, { ...d, name: d.name.replace('체험: ', '') })} />)}</div></div>;
}
/** 골라 뽑아 대전: pick, fight, until three are lost or nine won. */
function DraftPage({ onFight }: { onFight: (d: Draft) => void }) {
  const meta = useMeta(), [d, setD] = useState<Draft | null>(keptDraft), [look, setLook] = useState<string | null>(null), gp = gpOf(meta), put = (x: Draft | null) => { keepDraft(x); setD(x); };
  if (!d) return <div className="col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}><CardFace id={null} w={110} /><b>카드가 없어도 되는 대전</b><span className="muted" style={{ maxWidth: 560 }}>셋 중 한 장을 고르기를 {DRAFT_PICKS}번 하면 덱이 돼요(오박사 · 몬스터볼 · PP에이드는 두 장씩 처음부터 들어 있어요). {DRAFT_LOSSES}번 지거나 {DRAFT_WINS}번 이기면 끝나고, 이긴 만큼 게임 포인트를 받아요. 판마다 TP와 GP도 그대로 받아요.</span>
    <div className="tc-packs">{DRAFT_PRIZE.map((n, i) => <span key={i} className="chip">{i}승 → {n} GP</span>)}</div><span className="muted">가장 많이 이긴 기록: {meta.tcg?.draft ?? 0}승 · 가진 포인트 {gp.toLocaleString()} GP</span>
    <button className="btn primary" data-numkeys disabled={gp < DRAFT_GP} onClick={() => { let ok = false; updateSlot(s => { if (gpOf(s.meta) < DRAFT_GP) return; addGp(s.meta, -DRAFT_GP); noteStat(s.meta, 'tcg:draft'); ok = true; }); if (ok) { holdInput(250); put(newDraft(Math.floor(Math.random() * 2 ** 32))); } }}>{gp < DRAFT_GP ? `게임 포인트가 모자라요 (${DRAFT_GP} GP)` : `${DRAFT_GP} GP로 참가하기`}</button></div>;
  const deck = draftDeck(d);
  if (d.picks.length < DRAFT_PICKS) return <div className="tc-edit"><div className="col" style={{ gap: 10, alignItems: 'center' }}><b>{d.picks.length + 1} / {DRAFT_PICKS}번째 카드를 고르세요</b><div className="tc-offer" data-numkeys key={d.picks.length}>{d.offer.map(c => <button key={c} className="tc-cell" onClick={() => { const n = structuredClone(d); draftPick(n, c); mini.sound('card', 0.7); holdInput(180); put(n); setLook(null); }} onPointerEnter={() => setLook(c)} aria-label={cardName(c)}><CardFace id={c} w={190} /></button>)}</div>{look && <div style={{ maxWidth: 560 }}><CardWords id={look} mine={deck} /></div>}</div><div className="tc-side"><b>지금까지 고른 카드</b><DeckFacts cards={deck} /><CardRows cards={deck} /></div></div>;
  const over = draftOver(d), prize = DRAFT_PRIZE[d.wins]!;
  return <div className="tc-edit"><div className="col" style={{ gap: 12, alignItems: 'center', textAlign: 'center' }}><b style={{ fontSize: 22 }}>{d.wins}승 {d.losses}패</b><div className="tc-packs">{Array.from({ length: DRAFT_WINS }, (_, i) => <span key={'w' + i} className={'tc-mk' + (i < d.wins ? ' w' : '')} />)}<span style={{ width: 14 }} />{Array.from({ length: DRAFT_LOSSES }, (_, i) => <span key={'l' + i} className={'tc-mk' + (i < d.losses ? ' l' : '')} />)}</div><CardFace id={faceCard({ cards: deck })} w={150} />
    {over ? <><span>{d.wins >= DRAFT_WINS ? '아홉 번을 모두 이겼어요!' : '세 번 져서 끝났어요.'} {prize} GP를 받아요.</span><button className="btn primary" data-numkeys onClick={() => { keepDraft(null); updateSlot(s => { const t = tcgOf(s.meta); addGp(s.meta, prize); t.draft = Math.max(t.draft ?? 0, d.wins); }); mini.sound('jackpot', 0.8); toast(`${prize} GP를 받았다!`); setD(null); }}>{prize} GP 받기</button></>
      : <><span className="muted">다음 상대의 세기: {LV_KO[draftLevel(d)]} · 지금 끝나면 {prize} GP</span><div className="row" style={{ gap: 8 }} data-numkeys><button className="btn primary" onClick={() => onFight(d)}>{d.wins + d.losses + 1}번째 대전 시작</button><button className="btn" onClick={async () => { if (await askYes(`여기서 끝내고 ${prize} GP를 받을까요?`)) put({ ...d, losses: DRAFT_LOSSES }); }}>여기서 끝내기</button></div></>}</div><div className="tc-side"><b>내 덱</b><DeckFacts cards={deck} /><CardRows cards={deck} /></div></div>;
}
const CardRows = ({ cards }: { cards: string[] }) => <div className="col" style={{ gap: 3, maxHeight: '40vh', overflow: 'auto' }}>{[...new Set(cards)].map(c => <span key={c} className="tc-row" style={{ cursor: 'default' }}>{isPoke(c) ? <TyDisc t={poke(c).ty[0]!} s={15} /> : null}<span>{cardName(c)}</span><b>{cards.filter(x => x === c).length}장</b></span>)}</div>;

/** One match against the computer. */
function Play({ m, onEnd, onNext }: { m: Match; onEnd: (again: boolean) => void; onNext: (lesson: string) => void }) {
  const meta = useMeta(), avatar = useApp(s => (s.slot !== null ? s.slots[s.slot]!.character : null)), g = useRef(m.g), rng = useRef(m.r), sum = useRef(cleanTally(m.sum)), film = useFilm(m.g, 0), [end, setEnd] = useState<{ win: boolean | null; paid: number; gp: number; first?: Rival; pack?: boolean } | null>(null), over = useRef(false), lesson = m.less ? LESSONS.find(l => l.id === m.less) : undefined, after = lesson ? LESSONS[LESSONS.indexOf(lesson) + 1] : undefined;
  const rnd = () => { let r = (rng.current = (rng.current + 0x6d2b79f5) >>> 0); r = Math.imul(r ^ (r >>> 15), r | 1); r ^= r + Math.imul(r ^ (r >>> 7), r | 61); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  const step = useCallback((s: Side, a: Act) => { const r = filmed(g.current, s, a); if (!r) return false; g.current = r.g; count(sum.current, r.film); keep({ ...m, g: r.g, r: rng.current, sum: sum.current }); film.show(r.film, r.g); return true; }, [film.show, m]); // eslint-disable-line react-hooks/exhaustive-deps
  // the computer's steps, one after the other
  useEffect(() => { if (film.busy || end) return; const q = g.current, turn = q.ph === 'setup' ? q.sd[0].ready && !q.sd[1].ready : q.ph === 'pro' ? q.pro[0] === 1 : q.ph === 'play' && q.who === 1; if (!turn) return; const t = setTimeout(() => { const a = lesson ? lesson.foe(g.current) : think(g.current, 1, m.lv, rnd); if (!step(1, a)) step(1, g.current.ph === 'pro' ? { k: 'pro', to: g.current.sd[1].f.findIndex((b, i) => i && b) } : { k: 'end' }); }, film.fast ? 220 : 460); return () => clearTimeout(t); }, [film.busy, film.n, end]); // eslint-disable-line react-hooks/exhaustive-deps
  const settle = useCallback((win: boolean | null, turns: number, gave = false) => {
    if (over.current) return; over.current = true; keep(null); holdInput(400); let first: Rival | undefined, gp = 0, pack = false; if (lesson) { if (win) updateSlot(s => { pack = lessonDone(s.meta, lesson.id); if (pack) noteStat(s.meta, 'tcg:lesson'); }); mini.sound(win ? 'shine' : 'lose', 0.7); setEnd({ win: !!win, paid: 0, gp: 0, pack }); return; }
    if (m.draft) { const d = keptDraft(); if (d) { if (win) d.wins++; else if (win === false) d.losses++; keepDraft(d); if (win) updateSlot(s => { const t = tcgOf(s.meta); t.draft = Math.max(t.draft ?? 0, d.wins); }); } }
    if (win && m.rival) updateSlot(s => { if (firstWin(s.meta, m.rival!)) first = RIVALS.find(r => r.id === m.rival); });
    const { paid } = payRound('tcg', gave ? 0 : (first ? first.tp : 0) + matchPay(!!win, m.lv, turns), !!win); updateSlot(s => { if (!gave) { gp = matchGp(!!win, m.lv, turns); addGp(s.meta, gp); } noteStat(s.meta, win ? 'tcg:win' : 'tcg:loss'); if (win && m.lv === 3) noteStat(s.meta, 'tcg:hard'); }); cornerResult(paid); setEnd({ win, paid, gp: gp + (first?.gp ?? 0), first });
  }, [m, lesson]);
  useEffect(() => { if (film.busy) return; if (g.current.ph === 'end') settle(g.current.win === 2 ? null : g.current.win === 0, g.current.turn); else if (lesson && g.current.turn > 13) settle(false, 0); }, [film.busy, film.n, settle, lesson]);
  const quit = async () => { if (await askYes(lesson ? '배우기를 그만둘까요?' : m.draft ? '이 대전을 포기할까요? 진 것으로 쳐요.' : '이 대전을 포기할까요? 포기하면 TP를 받지 못해요.')) { if (lesson) { over.current = true; onEnd(false); } else settle(false, 0, true); } };
  const who: [Who, Who] = [{ name: avatar?.name ?? '나', face: <span className="tc-pic"><AvatarImage avatar={avatar?.avatar ?? 'hero_m'} size={34} /></span>, shiny: useMemo(() => shinyCards(meta), []), plate: wearing(meta, 'name')?.plate }, { name: m.foe.name, face: m.foe.face ? <img src={npcFace(m.foe.face)} alt="" /> : undefined, shiny: [], back: deco(RIVAL_BACK[m.rival ?? ''])?.back ?? BASE_BACK }]; // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!/[?&]e2e/.test(location.search)) return; (window as unknown as Record<string, unknown>).__ptTcg = { get g() { return g.current; }, set: (x: Game) => { g.current = x; film.cut(x); }, step, busy: () => film.busy, think: () => step(0, think(g.current, 0, 2, Math.random)) }; });
  return <div style={{ position: 'relative' }}><TcgBoard film={film} me={0} who={who} onAct={a => step(0, a)} quit={() => void quit()} coach={lesson && !film.busy && !end ? lesson.hint(film.g) || undefined : undefined} keepOut={!!end} />
    {end && <div className="tc-end"><div><h2>{lesson ? (end.win ? '잘했어요!' : '다시 해 볼까요?') : end.win === null ? '비겼다!' : end.win ? '이겼다!' : '졌다…'}</h2>{lesson ? <span>{end.win ? (end.pack ? `${LESSON_GP} GP를 받았다!` : lesson.what) : lost(film.g) ? '포켓몬이 쓰러지고 말았어요.' : lesson.what}</span> : <><span>{film.g.turn}번째 턴 · {film.g.sd[0].pts} : {film.g.sd[1].pts}</span>{end.first && <b>{end.first.who}에게 첫 승리! 상금 {end.first.tp.toLocaleString()} TP와 {end.first.gp} GP가 더해졌다!</b>}<span>{end.paid ? `${end.paid.toLocaleString()} TP` : 'TP 없음'}{end.gp ? ` · ${end.gp} GP` : ''}</span><MatchSum t={sum.current} me={0} /></>}
      <div className="row" style={{ gap: 8 }} data-numkeys>{lesson ? <>{end.win && after ? <button className="btn primary" onClick={() => onNext(after.id)}>다음: {after.name}</button> : null}{!end.win && <button className="btn primary" onClick={() => onNext(lesson.id)}>다시 하기</button>}<button className={'btn' + (end.win && !after ? ' primary' : '')} onClick={() => onEnd(false)}>돌아가기</button></> : m.draft ? <button className="btn primary" onClick={() => onEnd(false)}>계속</button> : <><button className="btn primary" onClick={() => onEnd(true)}>한 번 더</button><button className="btn" onClick={() => onEnd(false)}>돌아가기</button></>}</div></div></div>}</div>;
}
