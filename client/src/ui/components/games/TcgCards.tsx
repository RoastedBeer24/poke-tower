// 포켓몬 카드 게임: the album, the deck editor and the packs.
import { useEffect, useMemo, useState } from 'react';
import { toast } from '../../store';
import { updateSlot } from '../../save';
import { askYes } from '../../ask';
import { mini } from '../../miniFx';
import { holdInput } from '../../inputGuard';
import { gpOf } from '../../../game/games/gpCore';
import { ALL_CARDS, cardName, ENERGY, isPoke, poke, RARITY_KO, rarityOf, trainer, TYPE_KO, type CardType, type En } from '../../../game/games/tcg/cards';
import { DECK, deckProblem, energiesOf, SAME } from '../../../game/games/tcg/engine';
import type { Deck } from '../../../game/games/tcg/decks';
import { COST, craft, DECKS_MAX, dropDeck, DUST, grind, have, kinds, lacks, myDecks, openPack, PACK_CARDS, PACK_GP, PACK_ODDS, saveDeck, shinyCards, spare, spareDust } from '../../../game/games/tcg/collect';
import { choOf } from '../../../game/games/pokedoku';
import { Modal } from '../bits';
import { useMeta } from './frame';
import { CardFace, CardWords, EnDisc } from './TcgParts';

const TYPES: (CardType | 'T')[] = [...ENERGY, 'N', 'C', 'T'];
const ORDER = (() => { const t = 'GRWLPFDMNC'; return [...ALL_CARDS].sort((a, b) => { const x = isPoke(a) ? poke(a) : null, y = isPoke(b) ? poke(b) : null; if (!x || !y) return x ? -1 : y ? 1 : 0; return t.indexOf(x.t) - t.indexOf(y.t); }); })();
function useFilter() {
  const [type, setType] = useState<CardType | 'T' | null>(null), [text, setText] = useState(''), [rare, setRare] = useState(0);
  const ok = (id: string) => { if (type && (type === 'T' ? isPoke(id) : !isPoke(id) || poke(id).t !== type)) return false; if (rare && rarityOf(id) !== rare) return false; const q = text.trim().replace(/\s/g, ''); return !q || cardName(id).replace(/\s/g, '').includes(q) || choOf(cardName(id)).includes(q); };
  const ui = <div className="tc-filt">{TYPES.map(t => <button key={t} className={'f' + (type === t ? ' on' : '')} title={t === 'T' ? '트레이너스' : TYPE_KO[t]} aria-label={t === 'T' ? '트레이너스' : TYPE_KO[t]} onClick={() => setType(type === t ? null : t)}>{t === 'T' ? <span className="chip" style={{ lineHeight: 1.6 }}>트레이너스</span> : <EnDisc t={t} s={26} />}</button>)}<select value={rare} onChange={e => setRare(Number(e.target.value))} aria-label="희귀도"><option value={0}>모든 희귀도</option>{[1, 2, 3, 4].map(r => <option key={r} value={r}>{RARITY_KO[r]}</option>)}</select><input value={text} onChange={e => setText(e.target.value)} placeholder="이름 / 초성" style={{ width: 120 }} /></div>;
  return { ok, ui };
}
export function CardBook() {
  const meta = useMeta(), f = useFilter(), [only, setOnly] = useState<'all' | 'own' | 'lack'>('all'), [open, setOpen] = useState<string | null>(null), shiny = useMemo(() => new Set(shinyCards(meta)), []), [plain, setPlain] = useState(false), left = spareDust(meta); // eslint-disable-line react-hooks/exhaustive-deps
  const list = ORDER.filter(f.ok).filter(c => only === 'all' || (have(meta, c) > 0) === (only === 'own')), dust = meta.tcg?.dust ?? 0;
  return <div className="col" style={{ gap: 10 }}>
    <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}><b>{kinds(meta)} / {ALL_CARDS.length}종 · 카드 가루 {dust.toLocaleString()}</b><span className="row" style={{ gap: 6 }}>{([['all', '전부'], ['own', '가진 것'], ['lack', '없는 것']] as const).map(([k, n]) => <button key={k} className={'btn small' + (only === k ? ' primary' : '')} onClick={() => setOnly(k)}>{n}</button>)}<button className="btn small" disabled={!left} onClick={async () => { if (!(await askYes(`2장이 넘는 카드를 모두 가루 ${left.toLocaleString()}로 바꿀까요?`))) return; let n = 0; updateSlot(s => { n = grind(s.meta); }); mini.sound('shine', 0.6); toast(`카드 가루 ${n.toLocaleString()}를 얻었다.`); }}>남는 카드 바꾸기{left ? ` (+${left.toLocaleString()})` : ''}</button></span></div>
    {f.ui}<div className="tc-grid">{list.map(c => { const n = have(meta, c); return <button key={c} className={'tc-cell' + (n ? '' : ' none')} onClick={() => { setPlain(false); setOpen(c); }}><CardFace id={c} w={100} shiny={shiny.has(c) && n > 0} /><span className="n">{n ? `${n}장` : '없음'}</span></button>; })}</div>{!list.length && <span className="muted">조건에 맞는 카드가 없어요.</span>}
    {open && <Modal title={cardName(open)} onClose={() => setOpen(null)}><div className="tc-zoom"><div className="col" style={{ alignItems: 'center', gap: 6 }}><CardFace id={open} w={250} shiny={shiny.has(open) && !plain} />{shiny.has(open) && <button className="btn small" onClick={() => setPlain(!plain)}>{plain ? '✨ 이로치판 보기' : '보통 그림 보기'}</button>}</div>
      <CardWords id={open}><span>가진 수: <b>{have(meta, open)}장</b></span>{have(meta, open) < SAME ? <button className="btn primary" disabled={dust < COST[rarityOf(open)]!} onClick={async () => { const n = COST[rarityOf(open)]!; if (!(await askYes(`카드 가루 ${n}로 ${cardName(open)} 카드를 만들까요?`))) return; let ok = false; updateSlot(s => { ok = craft(s.meta, open); }); if (ok) { mini.sound('shine', 0.8); toast(`${cardName(open)} 카드를 만들었다!`); } }}>가루 {COST[rarityOf(open)]}로 만들기 (가진 가루 {dust.toLocaleString()})</button> : null}
        {spare(meta, open) > 0 && <button className="btn" onClick={() => { let n = 0; updateSlot(s => { n = grind(s.meta, open); }); toast(`카드 가루 ${n}를 얻었다.`); }}>남는 {spare(meta, open)}장을 가루로 (+{spare(meta, open) * DUST[rarityOf(open)]!})</button>}{!shiny.has(open) && isPoke(open) && <span className="muted" style={{ fontSize: 12 }}>이 포켓몬의 이로치를 가지면 카드도 이로치판이 돼요. 세기는 같아요.</span>}</CardWords></div></Modal>}
  </div>;
}
export function DeckEdit({ id, from, onDone }: { /** null = a new one */ id: string | null; from?: Deck; onDone: () => void }) {
  const meta = useMeta(), was = id ? myDecks(meta).find(d => d.id === `d:${id}`) : from, [cards, setCards] = useState<string[]>(was?.cards ?? []), [name, setName] = useState(id ? was?.name ?? '' : from ? from.name : ''), [en, setEn] = useState<En[] | null>(was && was.en.length ? was.en : null), f = useFilter(), [look, setLook] = useState<string | null>(null);
  const auto = energiesOf(cards), use = en && en.length ? en : auto, count = (c: string) => cards.filter(x => x === c).length, add = (c: string) => { if (cards.length >= DECK) return toast(`덱은 ${DECK}장까지예요.`); if (count(c) >= SAME) return toast(`같은 카드는 ${SAME}장까지예요.`); if (count(c) >= have(meta, c)) return toast('가진 만큼 다 넣었어요.'); setCards([...cards, c]); }, cut = (c: string) => { const i = cards.lastIndexOf(c); setCards(cards.filter((_, k) => k !== i)); };
  const kinds2 = [...new Set(cards)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)), why = deckProblem(cards, use) || (lacks(meta, cards).length ? '가지고 있지 않은 카드가 들어 있어요.' : ''), basics = cards.filter(c => isPoke(c) && poke(c).s === 0).length;
  const save = () => { if (!id && myDecks(meta).length >= DECKS_MAX) return toast(`내 덱은 ${DECKS_MAX}개까지예요.`); updateSlot(s => { saveDeck(s.meta, id, { name, cards, en: use }); }); toast(why ? `저장했어요. 다만 아직 쓸 수 없어요: ${why}` : '덱을 저장했어요.'); onDone(); };
  return <div className="tc-edit"><div className="col" style={{ gap: 8 }}>{f.ui}<div className="tc-grid">{ORDER.filter(c => have(meta, c) > 0 && f.ok(c)).map(c => <button key={c} className={'tc-cell' + (count(c) ? ' on' : '')} onClick={() => add(c)} onContextMenu={e => { e.preventDefault(); e.stopPropagation(); setLook(c); }}><CardFace id={c} w={100} /><span className="n">{count(c)} / {Math.min(SAME, have(meta, c))}</span></button>)}</div></div>
    <div className="tc-side"><input value={name} maxLength={14} onChange={e => setName(e.target.value)} placeholder="덱 이름" /><b>{cards.length} / {DECK}장 · 기본 포켓몬 {basics}장</b><span className="tc-filt">에너지 {ENERGY.map(e => <button key={e} className={'f' + (use.includes(e) ? ' on' : '')} title={TYPE_KO[e]} aria-label={`${TYPE_KO[e]} 에너지`} onClick={() => { const n = use.includes(e) ? use.filter(x => x !== e) : [...use, e]; if (n.length > 3) return toast('에너지는 세 타입까지예요.'); if (n.length) setEn(n); }}><EnDisc t={e} s={22} /></button>)}</span>
      {why && <span style={{ color: '#b03a48', fontSize: 13 }}>{why}</span>}
      <div className="col" style={{ gap: 3, maxHeight: '46vh', overflow: 'auto' }}>{kinds2.map(c => <div key={c} className="row" style={{ gap: 4, alignItems: 'center' }}><button className="tc-row" title="누르면 한 장 빼기" onClick={() => cut(c)}>{isPoke(c) ? <EnDisc t={poke(c).t} s={15} /> : <span className="muted">{trainer(c)!.k === 'sup' ? '서' : trainer(c)!.k === 'tool' ? '도' : '아'}</span>}<span>{cardName(c)}</span><b>{count(c)}장</b></button><button className="btn small" aria-label={`${cardName(c)} 자세히`} onClick={() => setLook(c)}>?</button></div>)}{!cards.length && <span className="muted">왼쪽 카드를 눌러 넣으세요. 오른쪽 단추를 누르면 자세히 볼 수 있어요.</span>}</div>
      <button className="btn primary" disabled={!cards.length} onClick={save}>저장</button><div className="row" style={{ gap: 6 }}><button className="btn small" onClick={onDone}>그만두기</button>{id && <button className="btn small" onClick={async () => { if (!(await askYes('이 덱을 지울까요?'))) return; updateSlot(s => dropDeck(s.meta, id)); onDone(); }}>덱 지우기</button>}</div></div>
    {look && <Modal title={cardName(look)} onClose={() => setLook(null)}><div className="tc-zoom"><CardFace id={look} w={230} /><CardWords id={look} /></div></Modal>}</div>;
}
export function PackOpen() {
  const meta = useMeta(), [got, setGot] = useState<{ id: string; fresh: boolean }[] | null>(null), [up, setUp] = useState<number[]>([]), free = meta.tcg?.packs ?? 0, gp = gpOf(meta), can = free > 0 || gp >= PACK_GP, shiny = useMemo(() => new Set(shinyCards(meta)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = () => { let r: { id: string; fresh: boolean }[] | null = null; updateSlot(s => { r = openPack(s.meta); }); if (!r) return; mini.sound('card'); holdInput(350); setUp([]); setGot(r); }, turn = (i: number) => { if (up.includes(i) || !got) return; setUp(l => [...l, i]); mini.sound(rarityOf(got[i]!.id) >= 3 ? 'shine' : 'card', 0.8); }, all = !got || up.length >= got.length;
  useEffect(() => { if (!got || all) return; const k = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); const i = got.findIndex((_, j) => !up.includes(j)); if (i >= 0) turn(i); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  return <div className="col" style={{ gap: 10, alignItems: 'center' }}>
    <span>한 팩에 카드 {PACK_CARDS}장. 게임 포인트 {PACK_GP} GP로 열어요. (가진 포인트 {gp.toLocaleString()} GP{free ? ` · 상으로 받은 팩 ${free}개` : ''})</span>
    <div className="tc-pack">{got ? got.map((c, i) => <button key={i} className={`tc-turned r${rarityOf(c.id)}` + (up.includes(i) ? ' up' : '')} onClick={() => turn(i)} aria-label={up.includes(i) ? cardName(c.id) : '뒤집기'}><span><span><CardFace id={null} w={150} className="tc-fill" /></span><span><CardFace id={c.id} w={150} shiny={shiny.has(c.id)} className="tc-fill" /></span></span>{up.includes(i) && c.fresh && <b className="tc-new">새 카드</b>}</button>) : [0, 1, 2, 3, 4].map(i => <CardFace key={i} id={null} w={92} />)}</div>
    {got && all && <span>{got.filter(c => c.fresh).length ? `새 카드 ${got.filter(c => c.fresh).length}장!` : '모두 가진 카드예요. 2장이 넘는 카드는 카드첩에서 가루로 바꿀 수 있어요.'}</span>}
    <div className="row" style={{ gap: 8 }} data-numkeys>{!all ? <button className="btn primary" onClick={() => { setUp(got!.map((_, i) => i)); mini.sound('card'); }}>모두 뒤집기</button> : <button className="btn primary" disabled={!can} onClick={open}>{free ? `받은 팩 열기 (${free}개 남음)` : can ? `${PACK_GP} GP로 한 팩 열기` : '게임 포인트가 모자라요'}</button>}</div>
    <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>앞의 네 장: {PACK_ODDS.most.map(([r, n]) => `${RARITY_KO[r]} ${n}%`).join(' · ')} / 마지막 한 장: {PACK_ODDS.last.map(([r, n]) => `${RARITY_KO[r]} ${n}%`).join(' · ')}<br />게임 포인트는 게임코너의 어느 게임을 해도 모여요. TP로는 살 수 없어요.</span></div>;
}
