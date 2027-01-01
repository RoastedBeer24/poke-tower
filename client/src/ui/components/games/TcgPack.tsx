// 포켓몬 카드 배틀 · 카드 팩: choose a set, tear the wrapper open by drawing a finger (or the mouse) along its top, drag the cards off one after the other, see the five. The GP go and the cards are saved the moment the wrapper gives way: a page closed after that loses nothing, one let go before it costs nothing.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { useApp } from '../../store';
import { holdInput } from '../../inputGuard';
import { mini } from '../../miniFx';
import { useFxOverlay } from '../../fxKit';
import { gpOf } from '../../../game/games/gpCore';
import { cardName, RARITY_KO, rarityOf } from '../../../game/games/tcg/cards';
import { canOpen, CHOICE, choices, choose, freePacks, have, toChoice, openPack, PACK_CARDS, PACK_ODDS, PITY, pityLeft, setKinds, SETS, type PackSet, type Pulled } from '../../../game/games/tcg/collect';
import { BASE_BACK } from '../../../game/games/tcg/deco';
import { askYes } from '../../ask';
import { toast } from '../../store';
import { ORDER, useFilter } from './TcgCards';
import { Modal } from '../bits';
import { useMeta } from './frame';
import { CardFace, CardWords } from './TcgParts';

const H = 1.52, OPEN_AT = 0.5;
/** The wrapper. `--p` (0-1) = how far it is torn; set on the element itself while the finger moves, so nothing is drawn anew. */
function Wrap({ set, w, box }: { set: PackSet; w: number; box?: React.Ref<HTMLDivElement> }) {
  return <div ref={box} className="pk" style={{ width: w, height: w * H, ['--p' as string]: 0, ['--foil' as string]: set.look[0], ['--lit' as string]: set.look[1], ['--rim' as string]: set.look[2], ['--w' as string]: `${w}px` }}>
    <div className="pk-in"><CardFace id={null} w={w * 0.86} back={BASE_BACK} /></div>
    <div className="pk-body"><CardFace id={null} w={w * 0.6} back={set.art ?? BASE_BACK} /><b>{set.name}</b><small>카드 {PACK_CARDS}장</small><i /></div>
    <div className="pk-top"><i className="r" /><i className="l" /><i className="glow" /></div>
  </div>;
}
/** A hundred packs of a set opened: one card of it, whichever one likes. */
function Choose({ set, left, onClose }: { set: PackSet; left: number; onClose: () => void }) {
  const meta = useMeta(), f = useFilter(), [on, setOn] = useState<string | null>(null), l = ORDER.filter(c => set.cards.includes(c)).filter(f.ok);
  return <Modal title={`${set.name}에서 한 장 고르기`} onClose={onClose} className="wide"><div className="col" style={{ gap: 10, color: 'var(--text, #2a2438)' }}><span className="muted">{set.name}을 {CHOICE}개 열 때마다 원하는 카드를 한 장 받아요. 지금 {left}장 고를 수 있어요.</span>{f.ui}<div className="tc-grid">{l.map(c => { const n = have(meta, c); return <button key={c} className="tc-cell" onClick={() => setOn(c)}><CardFace id={c} w={100} /><span className="n">{n ? `${n}장` : '없음'}</span></button>; })}</div></div>
    {on && <Modal title={cardName(on)} onClose={() => setOn(null)}><div className="tc-zoom"><CardFace id={on} w={250} /><CardWords id={on}><span>가진 수: <b>{have(meta, on)}장</b></span><button className="btn primary" onClick={async () => { if (!(await askYes(`${cardName(on)} 카드를 고를까요?`))) return; let ok = false; updateSlot(s => { ok = choose(s.meta, set.id, on); }); if (ok) { mini.sound('jackpot', 0.8); toast(`${cardName(on)} 카드를 받았다!`); if (left <= 1) onClose(); } setOn(null); }}>이 카드 받기</button></CardWords></div></Modal>}</Modal>;
}
type Stage = 'pick' | 'tear' | 'cards' | 'end';
export function PackPage({ onBook }: { onBook: (set?: string) => void }) {
  const meta = useMeta(), calm = useApp(s => s.settings.reduceMotion), [stage, setStage] = useState<Stage>('pick'), [at, setAt] = useState(0), [got, setGot] = useState<Pulled[]>([]), [i, setI] = useState(0), [up, setUp] = useState(false), [odds, setOdds] = useState(false), [look, setLook] = useState<Pulled | null>(null), [size, setSize] = useState<[number, number]>([360, 520]);
  const fx = useFxOverlay(mini), wrap = useRef<HTMLDivElement>(null), top = useRef<HTMLDivElement>(null), set = SETS[at], gp = gpOf(meta), free = set ? freePacks(meta, set.id) : 0, can = !!set && canOpen(meta, set.id), low = size[1] < 380, [take, setTake] = useState(false), left = set ? choices(meta, set.id) : 0;
  useLayoutEffect(() => { const b = fx.box.current!, f = () => setSize([b.clientWidth, b.clientHeight]); f(); const o = new ResizeObserver(f); o.observe(b); return () => o.disconnect(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [W, Ht] = size, pw = Math.round(Math.min(W * 0.62, 260, (Ht - (low ? 96 : 250)) / H)), tw = Math.round(Math.min(W * 0.68, 290, (Ht - (low ? 60 : 170)) / H)), cw = Math.round(Math.min(W * 0.64, 270, (Ht - (low ? 44 : 200)) / 1.4));
  const begin = () => { if (!can) return; holdInput(200); setGot([]); setI(0); setUp(false); setStage('tear'); mini.sound('card', 0.6); };

  // ---- the wrapper
  const p = useRef(0), pull = useRef<{ x: number; id: number; tick: number } | null>(null), raf = useRef(0), torn = useRef(false);
  const show = (v: number) => { p.current = v; wrap.current?.style.setProperty('--p', v.toFixed(3)); };
  const slide = useCallback((to: number, then?: () => void) => { cancelAnimationFrame(raf.current); const from = p.current, t0 = performance.now(), ms = 90 + Math.abs(to - from) * 260, step = () => { const u = Math.min(1, (performance.now() - t0) / ms); show(from + (to - from) * (1 - (1 - u) ** 2)); if (u < 1) raf.current = requestAnimationFrame(step); else then?.(); }; step(); }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => { if (stage === 'tear') { torn.current = false; show(0); wrap.current?.classList.remove('back'); } }, [stage]);
  const tear = useCallback(() => {
    if (torn.current || !set) return; torn.current = true; mini.sound('snap', 0.8); mini.sound('card', 0.9);
    slide(1, () => { let r: Pulled[] | null = null; updateSlot(s => { r = openPack(s.meta, Math.random, set.id); }); if (!r) { setStage('pick'); return; } try { navigator.vibrate?.(12); } catch { /* none */ } setGot(r); setI(0); setUp(false); setStage('cards'); });
  }, [set, slide]);
  const grab = (e: React.PointerEvent) => { if (torn.current || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); cancelAnimationFrame(raf.current); pull.current = { x: e.clientX, id: e.pointerId, tick: 0 }; };
  const drag = (e: React.PointerEvent) => { const d = pull.current; if (!d || d.id !== e.pointerId || torn.current) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 4 && p.current < 0.06) wrap.current?.classList.toggle('back', dx < 0); const v = Math.min(1, Math.max(0, (wrap.current?.classList.contains('back') ? -dx : dx) / (tw * 0.92))); show(v); if (v - d.tick > 0.16) { d.tick = v; mini.sound('snap', 0.25); } if (v >= 0.97) { pull.current = null; tear(); } };
  const drop = (e: React.PointerEvent) => { if (pull.current?.id !== e.pointerId) return; pull.current = null; if (p.current >= OPEN_AT) tear(); else slide(0); };

  // ---- the cards, one after the other
  const c = got[i], rare = c ? (c.shiny ? 5 : rarityOf(c.id)) : 1, off = useRef(false), hold = useRef<{ x: number; y: number; id: number; t: number } | null>(null);
  const turn = useCallback(() => setUp(true), []);
  useEffect(() => { if (stage !== 'cards' || up || !c) return; const t = setTimeout(turn, calm ? 60 : i === 0 ? 420 : rare >= 3 ? 720 : 130); return () => clearTimeout(t); }, [stage, i, up, c, rare, calm, turn]);
  useEffect(() => { if (stage !== 'cards' || !up || !c) return; mini.sound(c.shiny || rare === 4 ? 'jackpot' : rare === 3 ? 'shine' : 'card', rare >= 3 ? 0.75 : 0.6); if (rare >= 3 && top.current) fx.play(c.shiny ? 'shiny' : rare === 4 ? 'special' : 'win', top.current, 0, rare === 3 ? 2.2 : 3); }, [up]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = useCallback((dx = -1, dy = 0) => {
    if (off.current || stage !== 'cards') return; if (!up) { setUp(true); return; } off.current = true; const e = top.current; mini.sound('card', 0.35);
    if (e) { e.style.transition = 'transform .2s ease-in, opacity .2s'; e.style.transform = `translate(${dx < 0 ? -W * 0.8 : W * 0.8}px, ${dy * 1.6}px) rotate(${dx < 0 ? -22 : 22}deg)`; e.style.opacity = '0'; }
    setTimeout(() => { off.current = false; if (i + 1 < got.length) { setUp(false); setI(i + 1); } else { holdInput(300); setStage('end'); } }, calm ? 60 : 190);
  }, [stage, up, i, got.length, W, calm]);
  const hold1 = (e: React.PointerEvent) => { if (off.current || e.button) return; if (!up) { setUp(true); return; } e.currentTarget.setPointerCapture(e.pointerId); hold.current = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() }; const s = top.current!.style; s.transition = 'none'; };
  const move1 = (e: React.PointerEvent) => { const h = hold.current; if (!h || h.id !== e.pointerId) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; top.current!.style.transform = `translate(${dx}px, ${dy * 0.4}px) rotate(${dx * 0.06}deg)`; };
  const free1 = (e: React.PointerEvent) => { const h = hold.current; if (!h || h.id !== e.pointerId) return; hold.current = null; const dx = e.clientX - h.x, dy = e.clientY - h.y, v = Math.abs(dx) / Math.max(1, performance.now() - h.t); if (Math.abs(dx) > cw * 0.28 || (v > 0.5 && Math.abs(dx) > 24)) next(dx, dy); else { const s = top.current!.style; s.transition = 'transform .22s cubic-bezier(.2,1.6,.4,1)'; s.transform = Math.abs(dx) < 6 ? 'translateX(-14px) rotate(-2deg)' : ''; if (Math.abs(dx) < 6) setTimeout(() => { if (top.current && !hold.current && !off.current) top.current.style.transform = ''; }, 170); } };
  useEffect(() => {
    if (stage !== 'tear' && stage !== 'cards') return; const k = (e: KeyboardEvent) => { if (e.repeat || !['Space', 'Enter', 'ArrowRight', 'ArrowLeft', 'KeyU'].includes(e.code) || look || odds) return; e.preventDefault(); e.stopPropagation(); if (stage === 'tear') tear(); else next(e.code === 'ArrowRight' ? 1 : -1); };
    window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true);
  }, [stage, tear, next, look, odds]);

  // ---- choosing: the sets side by side, and a place for those to come
  const pick = useRef<{ x: number; id: number } | null>(null), all = SETS.length + 1, go = (n: number) => setAt(Math.max(0, Math.min(all - 1, n)));
  const fresh = got.filter(x => x.fresh).length, gw = Math.round(Math.min(150, W > 720 && !low ? (W - 90) / 5 : low ? Math.min((W - 90) / 5, (Ht - 138) / 1.4) : Math.min((W - 44) / 3, (Ht - 190) / 2.9)));
  return <div className={`pk-stage s-${stage}`} ref={fx.box} data-stage={stage}>
    {stage === 'pick' && <><div className="pk-row" onPointerDown={e => { pick.current = { x: e.clientX, id: e.pointerId }; }} onPointerUp={e => { const d = pick.current; pick.current = null; if (d?.id === e.pointerId && Math.abs(e.clientX - d.x) > 36) go(at + (e.clientX < d.x ? 1 : -1)); }} style={{ height: pw * H }}>
      {Array.from({ length: all }, (_, n) => <button key={n} className={'pk-spot' + (n === at ? ' on' : '')} aria-label={SETS[n]?.name ?? '확장팩 준비 중'} style={{ width: pw, transform: `translateX(${(n - at) * (pw + Math.min(60, W * 0.08))}px) scale(${n === at ? 1 : 0.8})` }} onClick={() => { if (n !== at) go(n); }}>{SETS[n] ? <Wrap set={SETS[n]!} w={pw} /> : <span className="pk-soon" style={{ height: pw * H }}>확장팩<br />준비 중</span>}</button>)}</div>
      <div className="pk-say">{set ? <><b>{set.name}</b><small>모은 카드 {setKinds(meta, set)} / {set.cards.length}종 · {free ? `받아 둔 팩 ${free}개` : `가진 포인트 ${gp.toLocaleString()} GP`}<br />ex 확정까지 {pityLeft(meta, set.id) === 1 ? '이번 팩' : `${pityLeft(meta, set.id)}팩`} · 한 장 고르기까지 {toChoice(meta, set.id)}팩</small></> : <><b>확장팩</b><small>새 카드가 담긴 팩을 따로 팔 예정이에요.</small></>}</div>
      <div className="pk-dots">{Array.from({ length: all }, (_, n) => <i key={n} className={n === at ? 'on' : ''} />)}</div>
      <div className="row pk-btn" data-numkeys>{set && <button className="btn primary" disabled={!can} onClick={begin}>{free ? '받아 둔 팩 열기' : can ? `${set.gp} GP로 열기` : `게임 포인트가 모자라요 (${set.gp} GP)`}</button>}{set && left > 0 && <button className="btn" onClick={() => setTake(true)}>카드 한 장 고르기{left > 1 ? ` (${left})` : ''}</button>}</div>
      <div className="pk-links"><button onClick={() => onBook(set?.id)}>나오는 카드</button><button onClick={() => setOdds(true)}>확률</button></div></>}
    {stage === 'tear' && set && <><div className="pk-hold" onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}><Wrap set={set} w={tw} box={wrap} /></div>
      <div className="pk-say"><span>봉투 위쪽을 옆으로 끌어 뜯으세요</span><small>절반을 넘기 전에 놓으면 다시 닫혀요 · Space로도 뜯을 수 있어요</small></div>
      <div className="row pk-btn"><button className="btn small" onClick={() => { if (!torn.current) setStage('pick'); }}>뒤로</button></div></>}
    {stage === 'cards' && c && set && <><div className="pk-count">{i + 1} / {got.length}</div>
      <div className={`pk-pile r${up ? 0 : rare}`} style={{ width: cw, height: cw * 1.4 }}>{i === 0 && !up && <div className="pk-gone" style={{ left: (cw - tw) / 2, top: (cw * 1.4 - tw * H) / 2 }}><Wrap set={set} w={tw} /></div>}
        {Array.from({ length: Math.min(3, got.length - 1 - i) }, (_, n, m = Math.min(3, got.length - 1 - i)) => <span key={n} className={'pk-under' + (n === m - 1 && rarityOf(got[i + 1]!.id) >= 3 ? ' lit' : '')} style={{ transform: `translate(${(m - n) * 5}px, ${(n - m) * 4}px)` }}><CardFace id={null} w={cw} /></span>)}
        <div key={i} ref={top} className={'pk-card' + (up ? ' up' : '')} onPointerDown={hold1} onPointerMove={move1} onPointerUp={free1} onPointerCancel={free1} role="button" tabIndex={-1} aria-label={up ? cardName(c.id) : '카드'}><span><span><CardFace id={null} w={cw} /></span><span><CardFace id={c.id} w={cw} shiny={c.shiny} /></span></span>{up && (c.shiny || c.fresh) && <b className="pk-new">{c.shiny ? '✨ 이로치!' : '새 카드'}</b>}</div></div>
      <div className="pk-say"><span>{up ? cardName(c.id) : rare >= 3 ? '무언가 빛난다…!' : '\u00a0'}</span><small>{up ? `${RARITY_KO[rarityOf(c.id)]} · 옆으로 끌면 ${i + 1 < got.length ? '다음 카드가 나와요' : '모두 볼 수 있어요'}` : '\u00a0'}</small></div>
      <div className="row pk-btn"><button className="btn small" onClick={() => { holdInput(250); mini.sound(got.some(x => x.shiny || rarityOf(x.id) === 4) ? 'jackpot' : 'card', 0.7); setStage('end'); }}>모두 보기</button></div></>}
    {stage === 'end' && set && <><div className="pk-all" style={{ maxWidth: W > 720 || low ? undefined : gw * 3 + 20 }}>{got.map((x, n) => <button key={n} className={'pk-got r' + (x.shiny ? 5 : rarityOf(x.id))} style={{ animationDelay: `${n * 60}ms` }} onClick={() => setLook(x)}><CardFace id={x.id} w={gw} shiny={x.shiny} />{(x.shiny || x.fresh) && <b className="pk-new">{x.shiny ? '✨ 이로치!' : '새 카드'}</b>}</button>)}</div>
      <div className="pk-say"><b>{fresh ? `새 카드 ${fresh}장!` : '모두 가진 카드예요.'}</b><small>{fresh ? '카드를 누르면 크게 보여요.' : '남는 카드는 카드첩에서 가루로 바꿀 수 있어요.'} 가진 포인트 {gp.toLocaleString()} GP</small></div>
      <div className="row pk-btn" data-numkeys><button className="btn primary" disabled={!can} onClick={begin}>{free ? `한 팩 더 (받아 둔 팩 ${free}개)` : can ? `한 팩 더 (${set.gp} GP)` : '게임 포인트가 모자라요'}</button><button className="btn" onClick={() => setStage('pick')}>그만</button></div></>}
    {fx.layer}
    {odds && set && <Modal title={`${set.name}의 확률`} onClose={() => setOdds(false)}><div className="col" style={{ gap: 8, color: 'var(--text, #2a2438)' }}><p style={{ margin: 0 }}>{set.say}이에요. 한 팩에 {PACK_CARDS}장이 들어 있어요.</p><table className="pk-odds"><thead><tr><th /><th>앞의 네 장</th><th>마지막 한 장</th></tr></thead><tbody>{[1, 2, 3, 4].map(r => <tr key={r}><th>{RARITY_KO[r]}</th><td>{PACK_ODDS.most.find(x => x[0] === r)?.[1] ?? 0}%</td><td>{PACK_ODDS.last.find(x => x[0] === r)?.[1] ?? 0}%</td></tr>)}</tbody></table>
      <p style={{ margin: 0 }}>ex 카드는 늦어도 {PITY}팩 안에 꼭 나와요. 지금은 <b>{pityLeft(meta, set.id) === 1 ? '다음 팩에 확정' : `늦어도 ${pityLeft(meta, set.id)}번째 팩에 확정`}</b>이에요.</p><p style={{ margin: 0 }}>포켓몬 카드 50장에 한 장쯤은 이로치판이에요. 게임 포인트는 게임코너의 게임과 카드 배틀로 모아요. TP로는 살 수 없어요.</p></div></Modal>}
    {take && set && <Choose set={set} left={left} onClose={() => setTake(false)} />}
    {look && <Modal title={cardName(look.id)} onClose={() => setLook(null)}><div className="tc-zoom"><CardFace id={look.id} w={250} shiny={look.shiny} /><CardWords id={look.id} /></div></Modal>}
  </div>;
}
