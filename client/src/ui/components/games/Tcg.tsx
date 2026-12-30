// 포켓몬 카드 게임 (the Game Corner's 카드 창구): the 도전, matches against any deck, decks, cards and packs. Rules game/games/tcg/, the table TcgBoard.tsx.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getState, toast, useApp } from '../../store';
import { updateSlot } from '../../save';
import { askYes } from '../../ask';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { noteStat, statOf } from '../../../game/stats';
import { addGp } from '../../../game/games/gp';
import { filmed, newGame, type Act, type Game, type Side } from '../../../game/games/tcg/engine';
import { think } from '../../../game/games/tcg/bot';
import { BASE_DECKS, RIVALS, type Deck, type Rival } from '../../../game/games/tcg/decks';
import { allDecks, caughtCards, trimTcg, firstWin, matchGp, matchPay, openRival, playable, recommend, shinyCards, tcgOf } from '../../../game/games/tcg/collect';
import { cardName, isPoke, poke } from '../../../game/games/tcg/cards';
import { AvatarImage } from '../Sprite';
import { cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { CardFace, EnDisc } from './TcgParts';
import { TcgBoard, useFilm, type Who } from './TcgBoard';
import { CardBook, DeckEdit, PackOpen } from './TcgCards';

const LV_KO = ['', '쉬움', '보통', '어려움'];
interface Match { v: 1; g: Game; /** the 도전's id, or null = 봇전 */ rival: string | null; lv: 1 | 2 | 3; foe: { name: string; face: string | null }; deck: string; /** the bot's own dice */ r: number }
const keepKey = () => { const s = getState(); return `pt:tcg:${s.account?.username ?? ''}:${s.slot ?? 0}`; };
const kept = (): Match | null => { try { const m = JSON.parse(localStorage.getItem(keepKey()) ?? 'null') as Match | null; return m && m.v === 1 && m.g?.v === 1 && m.g.ph !== 'end' && m.g.sd?.every(q => q.f.every(b => !b || isPoke(b.c)) && [...q.hand, ...q.deck].every(c => c.startsWith('t:') || isPoke(c))) ? m : null; } catch { return null; } };
const keep = (m: Match | null) => { try { if (m) localStorage.setItem(keepKey(), JSON.stringify(m)); else localStorage.removeItem(keepKey()); } catch { /* not kept */ } };
export const npcFace = (id: string) => `${import.meta.env.BASE_URL}portraits/npc/${id}.png`;
/** the most telling card of a deck */
export const faceCard = (d: Pick<Deck, 'cards'>) => [...d.cards].filter(isPoke).sort((a, b) => (poke(b).two ?? 0) - (poke(a).two ?? 0) || poke(b).s - poke(a).s || poke(b).hp - poke(a).hp)[0] ?? 'pikachu';
export function DeckCard({ d, on, onClick, note }: { d: Deck; on?: boolean; onClick?: () => void; note?: string }) { return <button className={'box tc-rival' + (on ? ' sel' : '')} style={on ? { outline: '3px solid #e0a52a' } : undefined} onClick={onClick}><CardFace id={faceCard(d)} w={52} /><span><b>{d.name}</b><small className="muted">{note ?? (d.id.startsWith('b:') ? '기본 덱' : d.id.startsWith('s:') ? '추천 덱' : '내 덱')}</small><small>{d.en.map(e => <EnDisc key={e} t={e} s={16} />)}</small></span></button>; }

type Page = 'home' | 'free' | 'decks' | 'cards' | 'packs';
export function TcgGame({ onClose, onFriends }: { onClose: () => void; onFriends?: () => void }) {
  const meta = useMeta(), [page, setPage] = useState<Page>('home'), [match, setMatch] = useState<Match | null>(kept), [ask, setAsk] = useState<Rival | null>(null), [edit, setEdit] = useState<{ id: string | null; from?: Deck } | null>(null);
  useSeat('tcg', match ? 0 : null);
  // what was caught since the last visit
  useEffect(() => { let n: string[] = []; updateSlot(s => { trimTcg(s.meta); n = caughtCards(s.meta); }); if (n.length) toast(n.length === 1 ? `${cardName(n[0]!)} 카드가 들어왔어요.` : `잡은 포켓몬의 카드 ${n.length}장이 들어왔어요.`); }, []);
  const decks = allDecks(meta), t = meta.tcg ?? {}, deck = decks.find(d => d.id === t.last && !playable(meta, d)) ?? BASE_DECKS[0]!;
  const begin = (r: { rival: string | null; lv: 1 | 2 | 3; deck: Deck; foe: Match['foe'] }) => { const why = blockedWhy(meta, 'tcg') || playable(meta, deck); if (why) { toast(why); return; } updateSlot(s => { startPlay(s.meta, 'tcg'); tcgOf(s.meta).last = deck.id; }); const m: Match = { v: 1, g: newGame([deck.cards, r.deck.cards], [deck.en, r.deck.en], Math.floor(Math.random() * 2 ** 32)), rival: r.rival, lv: r.lv, foe: r.foe, deck: deck.id, r: Math.floor(Math.random() * 2 ** 31) }; keep(m); setAsk(null); setMatch(m); };
  if (match) return <GameFrame id="tcg" onClose={onClose} wide big land><Play key={match.r} m={match} onEnd={(go) => { keep(null); setMatch(null); if (go) { const r = RIVALS.find(x => x.id === match.rival); if (r) setAsk(r); else setPage('free'); } }} /></GameFrame>;
  const tab = (p: Page, n: string) => <button key={p} className={'btn small' + (page === p ? ' primary' : '')} onClick={() => { setPage(p); setEdit(null); setAsk(null); }}>{n}</button>;
  return (
    <GameFrame id="tcg" onClose={onClose} wide big>
      <div className="tc-tabs" data-numkeys>{tab('home', '도전')}{tab('free', '봇전')}{tab('decks', '덱')}{tab('cards', '카드첩')}{tab('packs', `카드 팩${t.packs ? ` (${t.packs})` : ''}`)}{onFriends && <button className="btn small" onClick={onFriends}>친구와 대전</button>}</div>
      {page === 'home' && (ask ? <div className="col" style={{ gap: 10 }}>
        <div className="box tc-rival"><img src={npcFace(ask.face)} alt="" /><span><b style={{ fontSize: 18 }}>{ask.who} 「{ask.name}」</b><span>“{ask.say}”</span><small className="muted">세기: {LV_KO[ask.lv]} · {t.wins?.includes(ask.id) ? `이긴 적이 있어요. 다시 이기면 ${matchPay(true, ask.lv, 14).toLocaleString()} TP쯤` : `첫 승리: ${ask.tp.toLocaleString()} TP + 카드 팩 ${ask.packs}개`}</small></span></div>
        <b>내 덱</b><DeckPick meta={meta} on={deck.id} />
        <div className="row" style={{ gap: 8 }} data-numkeys><button className="btn primary" onClick={() => begin({ rival: ask.id, lv: ask.lv, deck: ask.deck, foe: { name: ask.who, face: ask.face } })}>「{deck.name}」 덱으로 대전</button><button className="btn" onClick={() => setAsk(null)}>뒤로</button></div>
      </div> : <><span className="muted">열두 명을 차례로 이기는 도전이에요. 지금까지 {t.wins?.length ?? 0}명을 이겼어요. 봇전 승리 {statOf(meta, 'tcg:win')}번.</span><div className="tc-list">{RIVALS.map((r, i) => { const ok = openRival(meta, i), won = t.wins?.includes(r.id); return <button key={r.id} className={'box tc-rival' + (ok ? '' : ' shut')} disabled={!ok} onClick={() => setAsk(r)}><img src={npcFace(r.face)} alt="" loading="lazy" /><span><b>{i + 1}. {ok ? r.who : '???'}{won ? ' ✓' : ''}</b><small>{ok ? r.name : '앞사람을 이기면 열려요'}</small><small className="muted">{LV_KO[r.lv]} · {won ? '이겼어요' : `${r.tp.toLocaleString()} TP + 팩 ${r.packs}개`}</small></span></button>; })}</div></>)}
      {page === 'free' && <FreePage meta={meta} deck={deck} onStart={(d, lv) => begin({ rival: null, lv, deck: d, foe: { name: `컴퓨터 (${LV_KO[lv]})`, face: null } })} />}
      {page === 'decks' && (edit ? <DeckEdit id={edit.id} from={edit.from} onDone={() => setEdit(null)} /> : <DeckPage onEdit={(id, from) => setEdit({ id, from })} />)}
      {page === 'cards' && <CardBook />}
      {page === 'packs' && <PackOpen />}
    </GameFrame>
  );
}
type M = ReturnType<typeof useMeta>;
/** Choose the deck to play with (kept as the last one). */
export function DeckPick({ meta, on, onPick }: { meta: M; on: string; onPick?: (id: string) => void }) { return <div className="tc-list">{allDecks(meta).map(d => { const why = playable(meta, d); return <DeckCard key={d.id} d={d} on={d.id === on} note={why || undefined} onClick={() => { if (why) { toast(why); return; } updateSlot(s => { tcgOf(s.meta).last = d.id; }); onPick?.(d.id); }} />; })}</div>; }
function FreePage({ meta, deck, onStart }: { meta: M; deck: Deck; onStart: (d: Deck, lv: 1 | 2 | 3) => void }) {
  const beaten = RIVALS.filter(r => meta.tcg?.wins?.includes(r.id)).map(r => ({ ...r.deck, name: `${r.who} 「${r.name}」` })), foes = [...BASE_DECKS, ...beaten], [foe, setFoe] = useState('?'), [lv, setLv] = useState<1 | 2 | 3>(2);
  return <div className="col" style={{ gap: 10 }}><span className="muted">상대의 덱과 세기를 마음대로 골라 두는 대전이에요. 이긴 도전 상대의 덱도 고를 수 있어요.</span>
    <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><b>세기</b>{([1, 2, 3] as const).map(k => <button key={k} className={'btn small' + (lv === k ? ' primary' : '')} onClick={() => setLv(k)}>{LV_KO[k]}</button>)}<span className="muted" style={{ fontSize: 12 }}>이기면 {matchPay(true, lv, 14).toLocaleString()} TP쯤 (긴 판일수록 많아요), 지면 그 40%</span></div>
    <b>상대 덱</b><div className="tc-list"><button className="box tc-rival" style={foe === '?' ? { outline: '3px solid #e0a52a' } : undefined} onClick={() => setFoe('?')}><CardFace id={null} w={52} /><span><b>아무 덱이나</b><small className="muted">시작할 때 무작위로 골라요</small></span></button>{foes.map(d => <DeckCard key={d.id} d={d} on={foe === d.id} note={d.id.startsWith('r:') ? '도전 상대의 덱' : undefined} onClick={() => setFoe(d.id)} />)}</div>
    <b>내 덱</b><DeckPick meta={meta} on={deck.id} />
    <button className="btn primary" style={{ alignSelf: 'center', padding: '10px 26px' }} onClick={() => onStart(foes.find(d => d.id === foe) ?? foes[Math.floor(Math.random() * foes.length)]!, lv)}>대전 시작</button></div>;
}
function DeckPage({ onEdit }: { onEdit: (id: string | null, from?: Deck) => void }) {
  const meta = useMeta(), all = allDecks(meta), mine = all.filter(d => d.id.startsWith('d:')), rec = useMemo(() => recommend(meta), [meta.tcg?.own, meta.tcg?.dust]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="col" style={{ gap: 10 }}><div className="row" style={{ gap: 8 }}><button className="btn primary" onClick={() => onEdit(null)}>새 덱 만들기</button><span className="muted" style={{ fontSize: 12 }}>덱은 20장, 같은 카드는 2장까지예요.</span></div>
    {mine.length > 0 && <><b>내 덱</b><div className="tc-list">{mine.map(d => <DeckCard key={d.id} d={d} note={playable(meta, d) || '눌러서 고치기'} onClick={() => onEdit(d.id.slice(2))} />)}</div></>}
    <b>추천 덱</b><span className="muted" style={{ fontSize: 12 }}>가진 카드로 짤 수 있는 가장 센 덱이에요. 눌러서 고친 뒤 내 덱으로 저장하세요.</span><div className="tc-list">{rec.map(d => <DeckCard key={d.id} d={d} onClick={() => onEdit(null, d)} />)}</div>
    <b>기본 덱</b><span className="muted" style={{ fontSize: 12 }}>처음부터 쓸 수 있어요. 눌러서 바탕으로 삼을 수 있어요.</span><div className="tc-list">{BASE_DECKS.map(d => <DeckCard key={d.id} d={d} onClick={() => onEdit(null, d)} />)}</div></div>;
}

/** One match against the computer. */
function Play({ m, onEnd }: { m: Match; onEnd: (again: boolean) => void }) {
  const meta = useMeta(), avatar = useApp(s => (s.slot !== null ? s.slots[s.slot]!.character : null)), g = useRef(m.g), rng = useRef(m.r), film = useFilm(m.g, 0), [end, setEnd] = useState<{ win: boolean | null; paid: number; gp: number; first?: Rival } | null>(null), over = useRef(false);
  const rnd = () => { let r = (rng.current = (rng.current + 0x6d2b79f5) >>> 0); r = Math.imul(r ^ (r >>> 15), r | 1); r ^= r + Math.imul(r ^ (r >>> 7), r | 61); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  const step = useCallback((s: Side, a: Act) => { const r = filmed(g.current, s, a); if (!r) return false; g.current = r.g; keep({ ...m, g: r.g, r: rng.current }); film.show(r.film, r.g); return true; }, [film.show, m]); // eslint-disable-line react-hooks/exhaustive-deps
  // the computer's steps, one after the other
  useEffect(() => { if (film.busy || end) return; const q = g.current, turn = q.ph === 'setup' ? q.sd[0].ready && !q.sd[1].ready : q.ph === 'pro' ? q.pro[0] === 1 : q.ph === 'play' && q.who === 1; if (!turn) return; const t = setTimeout(() => { const a = think(g.current, 1, m.lv, rnd); if (!step(1, a)) step(1, { k: 'end' }); }, film.fast ? 260 : 520); return () => clearTimeout(t); }, [film.busy, film.n, end]); // eslint-disable-line react-hooks/exhaustive-deps
  const settle = useCallback((win: boolean | null, turns: number, gave = false) => {
    if (over.current) return; over.current = true; keep(null); let first: Rival | undefined, gp = 0; if (win && m.rival) updateSlot(s => { if (firstWin(s.meta, m.rival!)) first = RIVALS.find(r => r.id === m.rival); });
    const { paid } = payRound('tcg', gave ? 0 : (first ? first.tp : 0) + matchPay(!!win, m.lv, turns), !!win); updateSlot(s => { if (!gave) { gp = matchGp(!!win, m.lv); addGp(s.meta, gp); } noteStat(s.meta, win ? 'tcg:win' : 'tcg:loss'); if (win && m.lv === 3) noteStat(s.meta, 'tcg:hard'); }); cornerResult(paid); setEnd({ win, paid, gp, first });
  }, [m]);
  useEffect(() => { if (!film.busy && g.current.ph === 'end') settle(g.current.win === 2 ? null : g.current.win === 0, g.current.turn); }, [film.busy, film.n, settle]);
  const quit = async () => { if (await askYes('이 대전을 포기할까요? 포기하면 TP를 받지 못해요.')) settle(false, 0, true); };
  const who: [Who, Who] = [{ name: avatar?.name ?? '나', face: <span className="tc-pic"><AvatarImage avatar={avatar?.avatar ?? 'hero_m'} size={34} /></span>, shiny: useMemo(() => shinyCards(meta), []) }, { name: m.foe.name, face: m.foe.face ? <img src={npcFace(m.foe.face)} alt="" /> : undefined, shiny: [] }]; // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!/[?&]e2e/.test(location.search)) return; (window as unknown as Record<string, unknown>).__ptTcg = { get g() { return g.current; }, step, busy: () => film.busy, think: () => step(0, think(g.current, 0, 3, Math.random)) }; });
  return <div style={{ position: 'relative' }}><TcgBoard film={film} me={0} who={who} onAct={a => step(0, a)} quit={() => void quit()} />
    {end && <div className="tc-end"><div><h2>{end.win === null ? '비겼다!' : end.win ? '이겼다!' : '졌다…'}</h2><span>{film.g.turn}번째 차례 · {film.g.sd[0].pts} : {film.g.sd[1].pts}</span>{end.first && <b>{end.first.who}에게 첫 승리! 카드 팩 {end.first.packs}개를 받았다!</b>}<span>{end.paid ? `${end.paid.toLocaleString()} TP` : 'TP 없음'}{end.gp ? ` · ${`${end.gp} GP`}` : ''}</span><div className="row" style={{ gap: 8 }} data-numkeys><button className="btn primary" onClick={() => onEnd(true)}>한 번 더</button><button className="btn" onClick={() => onEnd(false)}>돌아가기</button></div></div></div>}</div>;
}
