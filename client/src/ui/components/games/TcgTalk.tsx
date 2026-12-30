// 포켓몬 카드 배틀 · AI 덱 상담: make a deck by talking with Claude (the player's own API key, ui/ai.ts). Rules and what is sent: game/games/tcg/talk.ts. Every deck shown is already made to fit the rules; nothing is saved before the player says so.
import { useEffect, useRef, useState } from 'react';
import { getState, toast } from '../../store';
import { updateSlot } from '../../save';
import { askYes } from '../../ask';
import { mini } from '../../miniFx';
import { AiAborted, aiKey, askDeck, type AiTurn } from '../../ai';
import { AiKeyBox } from '../Coach';
import { craft, DECKS_MAX, myDecks, playable, saveDeck, tcgOf } from '../../../game/games/tcg/collect';
import { cardName, isPoke, poke, tmOf } from '../../../game/games/tcg/cards';
import { deckBrief, deckDiff, mendDeck, missing, type Pool } from '../../../game/games/tcg/talk';
import type { Deck } from '../../../game/games/tcg/decks';
import { useMeta } from './frame';
import { CardFace, CardWords, TyDisc } from './TcgParts';
import { DeckFacts } from './TcgCards';
import { Modal } from '../bits';

interface Plan { name: string; cards: string[]; /** saved as (the deck's id) */ saved?: string }
interface Msg { who: 'me' | 'ai'; text: string; diff?: { in: string[]; out: string[] }; mend?: { out: string[]; put: string[] }; bad?: boolean }
const talk: { who: string; msgs: Msg[]; turns: AiTurn[]; plan: Plan | null; choices: string[]; pool: Pool } = { who: '', msgs: [], turns: [], plan: null, choices: [], pool: 'all' };   // kept while the page is open, never saved; another account starts anew
const clear = () => { talk.msgs = []; talk.turns = []; talk.plan = null; talk.choices = []; }, whose = () => { const s = getState(); return `${s.account?.username ?? ''}:${s.slot ?? 0}`; };
const TRY = ['레지드래고를 중심으로 한 드래곤 덱을 만들고 싶어', '비를 내리고 물 기술로 밀어붙이는 덱', '선공 기술로 먼저 때리는 빠른 덱', '카운터와 방어로 받아치는 덱', '내가 가진 카드로 가장 센 덱을 알아서 짜 줘'];
const REST = '나머지는 알아서 정해서 완성해 줘.';
export default function TcgTalk({ onEdit, onBack }: { onEdit: (d: Deck) => void; onBack: () => void }) {
  if (talk.who !== whose()) { clear(); talk.pool = 'all'; talk.who = whose(); }
  const meta = useMeta(), [, again] = useState(0), draw = () => again(x => x + 1), [text, setText] = useState(''), [busy, setBusy] = useState(false), [n, setN] = useState(0), [key, setKey] = useState(!!aiKey()), [look, setLook] = useState<string | null>(null), ctl = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null), alive = useRef(true), p = talk.plan;
  useEffect(() => { alive.current = true; return () => { alive.current = false; ctl.current?.abort(); }; }, []);
  useEffect(() => { if (talk.msgs.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [talk.msgs.length, busy]);
  const say = async (q0: string) => {
    const q = q0.trim(); if (!q || busy || !key) return; mini.sound('card', 0.6); setText(''); setBusy(true); setN(0); talk.msgs.push({ who: 'me', text: q }); talk.choices = []; draw(); ctl.current = new AbortController();
    try {
      const a = await askDeck([...talk.turns.slice(-10), { role: 'user', content: `[카드와 덱]\n${deckBrief(meta, talk.pool, talk.plan)}\n\n[플레이어의 말]\n${q}` }], setN, ctl.current.signal), msg: Msg = { who: 'ai', text: a.answer };
      if (a.deck) { const m = mendDeck(meta, a.deck, talk.pool), was = talk.plan; talk.plan = { name: a.deck.name, cards: m.cards, ...(was?.saved ? { saved: was.saved } : {}) }; if (m.out.length || m.put.length) msg.mend = { out: m.out, put: m.put.map(cardName) }; if (was) msg.diff = deckDiff(was.cards, m.cards); }
      talk.turns.push({ role: 'user', content: q }, { role: 'assistant', content: JSON.stringify(a) }); talk.msgs.push(msg); talk.choices = a.choices; mini.sound('shine', 0.5);
    } catch (e) { if (!(e instanceof AiAborted)) talk.msgs.push({ who: 'ai', text: (e as Error).message, bad: true }); else talk.msgs.push({ who: 'ai', text: '답을 받다가 그만두었어요.', bad: true }); }
    if (alive.current) { setBusy(false); draw(); }
  };
  const why = p ? playable(meta, p) : '', miss = p ? missing(meta, p.cards) : { list: [], dust: 0 }, dust = meta.tcg?.dust ?? 0;
  const save = () => { if (!p) return; const old = p.saved && myDecks(meta).some(d => d.id === `d:${p.saved}`) ? p.saved : null; if (!old && myDecks(meta).length >= DECKS_MAX) { toast(`내 덱은 ${DECKS_MAX}개까지예요.`); return; } updateSlot(s => { p.saved = saveDeck(s.meta, old, p); if (!playable(s.meta, p)) tcgOf(s.meta).last = `d:${p.saved}`; }); toast(why ? `저장했어요. 다만 아직 쓸 수 없어요: ${why}` : '저장했어요. 대전할 때 쓸 덱으로도 골라 두었어요.'); draw(); };
  const make = async () => { if (!(await askYes(`카드 가루 ${miss.dust.toLocaleString()}로 없는 카드 ${miss.list.reduce((k, x) => k + x[1], 0)}장을 만들까요?`))) return; let k = 0; updateSlot(s => { for (const [c, m] of miss.list) for (let i = 0; i < m; i++) if (craft(s.meta, c)) k++; }); mini.sound('shine', 0.8); toast(`카드 ${k}장을 만들었다!`); draw(); };
  return <div className="tc-edit tc-talk">
    <div className="col" style={{ gap: 8, minWidth: 0 }}>
      <div className="spread" style={{ gap: 6, flexWrap: 'wrap' }}><b>AI 덱 상담</b><span className="row" style={{ gap: 6 }}>{(['all', 'own'] as const).map(k => <button key={k} className={'btn small' + (talk.pool === k ? ' primary' : '')} aria-pressed={talk.pool === k} disabled={busy} onClick={() => { talk.pool = k; draw(); }}>{k === 'own' ? '가진 카드만' : '모든 카드'}</button>)}<button className="btn small" disabled={busy || !talk.msgs.length} onClick={() => { clear(); draw(); }}>새로 시작</button><button className="btn small" onClick={onBack}>덱 목록</button></span></div>
      <AiKeyBox onChange={() => setKey(!!aiKey())} />
      <div className="tc-chat" aria-live="polite">
        {!talk.msgs.length && <><p className="muted">만들고 싶은 덱을 말해 보세요. 초안을 짠 뒤, 하나씩 물어보며 다듬어요. 「알아서 해 줘」라고 맡겨도 돼요.</p>{TRY.map(t => <button key={t} className="btn small" disabled={!key || busy} onClick={() => { if (t === TRY[4]) talk.pool = 'own'; void say(t); }}>{t}</button>)}</>}
        {talk.msgs.map((m, i) => <div key={i} className={`m ${m.who}${m.bad ? ' bad' : ''}`}><p>{m.text}</p>{m.diff && (m.diff.in.length + m.diff.out.length > 0) && <small>{m.diff.in.length > 0 && <span>＋ {m.diff.in.join(', ')}</span>}{m.diff.out.length > 0 && <span className="muted">－ {m.diff.out.join(', ')}</span>}</small>}{m.mend && <small className="muted">덱 규칙에 맞추려고 고쳤어요.{m.mend.out.length ? ` 뺀 카드: ${m.mend.out.join(', ')}.` : ''}{m.mend.put.length ? ` 채운 카드: ${m.mend.put.join(', ')}.` : ''}</small>}</div>)}
        {busy && <div className="m ai"><p className="muted">카드를 살펴보는 중…{n ? ` (${n}자)` : ''}</p><button className="btn small" onClick={() => ctl.current?.abort()}>그만두기</button></div>}<div ref={end} />
      </div>
      {!busy && talk.msgs.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{talk.choices.map(c => <button key={c} className="btn small" onClick={() => void say(c)}>{c}</button>)}<button className="btn small" onClick={() => void say(REST)}>나머지는 알아서</button></div>}
      <form className="row" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); void say(text); }}><input value={text} maxLength={400} onChange={e => setText(e.target.value)} placeholder={key ? '예: 얼음 기술을 막을 카드를 넣어 줘' : '먼저 API 키를 넣어 주세요'} disabled={!key} style={{ flex: 1, minWidth: 0 }} /><button className="btn primary" disabled={!key || busy || !text.trim()}>보내기</button></form>
      <span className="muted" style={{ fontSize: 11 }}>카드 목록, 가진 카드, 지금 덱과 이 대화만 Anthropic에 보내요. 요금은 등록한 키의 계정에서 나가고, 첫 질문은 카드 목록을 읽느라 조금 더 들어요. 대화는 저장되지 않아요.</span>
    </div>
    <div className="tc-side">{p ? <><input value={p.name} maxLength={14} aria-label="덱 이름" onChange={e => { p.name = e.target.value; draw(); }} /><DeckFacts cards={p.cards} />
      <div className="tc-mini">{[...new Set(p.cards)].sort((a, b) => (isPoke(b) ? 1 : 0) - (isPoke(a) ? 1 : 0)).map(c => { const k = p.cards.filter(x => x === c).length, no = miss.list.find(x => x[0] === c); return <button key={c} className={'tc-row' + (no ? ' no' : '')} onClick={() => setLook(c)}>{isPoke(c) ? <TyDisc t={poke(c).ty[0]!} s={15} /> : tmOf(c) ? <TyDisc t={tmOf(c)!.a.t} s={15} /> : null}<span>{cardName(c)}{no ? ' (없음)' : ''}</span><b>{k}장</b></button>; })}</div>
      {miss.list.length > 0 && <><span style={{ color: '#b03a48', fontSize: 13 }}>없는 카드 {miss.list.length}종 · 만들려면 가루 {miss.dust.toLocaleString()} (가진 가루 {dust.toLocaleString()})</span><button className="btn small" disabled={dust < miss.dust} onClick={() => void make()}>없는 카드 만들기</button></>}
      <button className="btn primary" disabled={busy} onClick={save}>{p.saved ? '고친 덱 저장' : '내 덱으로 저장'}</button><button className="btn small" disabled={busy} onClick={() => onEdit({ id: p.saved ? `d:${p.saved}` : 'b:talk', name: p.name, cards: p.cards } as Deck)}>덱 편집에서 손보기</button></> : <span className="muted">짜 준 덱이 여기에 나와요.</span>}</div>
    {look && <Modal title={cardName(look)} onClose={() => setLook(null)}><div className="tc-zoom"><CardFace id={look} w={230} /><CardWords id={look} mine={p?.cards.filter(isPoke)} /></div></Modal>}</div>;
}
