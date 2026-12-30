// 포켓몬 카드 게임: a card as a picture in a window (drawn when it comes into view), energy discs, the big card with its words.
import { useEffect, useRef, useState } from 'react';
import { ABILITIES, abilityName, cardName, fxText, KIND_KO, moveName, poke, RARITY_KO, STAGE_KO, trainer, TYPE_KO, type CardType } from '../../../game/games/tcg/cards';
import { disc, drawBack, drawFace, faceReady, facePics, FH, FW } from './tcgFace';
import './tcg.css';

const seen = new WeakMap<Element, () => void>(); let eye: IntersectionObserver | null = null;
const watch = (e: Element, f: () => void) => { eye ??= new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { seen.get(x.target)?.(); eye!.unobserve(x.target); } }), { rootMargin: '200px' }); seen.set(e, f); eye.observe(e); return () => eye!.unobserve(e); };
export function CardFace({ id, shiny, w, className = '', title }: { /** null = its back */ id: string | null; shiny?: boolean; w: number; className?: string; title?: string }) {
  const cv = useRef<HTMLCanvasElement>(null), d = Math.min(2, window.devicePixelRatio || 1);
  useEffect(() => {
    const c = cv.current!; let on = true; const draw = () => { if (!on) return; const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); if (id) drawFace(g, 0, 0, c.width, id, shiny); else drawBack(g, 0, 0, c.width); };
    const off = watch(c, () => { draw(); if (id && !faceReady(id, shiny)) void facePics(id, shiny).then(draw); else if (id) void facePics(id, shiny).then(draw); }); return () => { on = false; off(); };
  }, [id, shiny, w]);
  return <canvas ref={cv} className={'tc-face ' + className} width={Math.round(w * d)} height={Math.round(w * d * FH / FW)} style={{ width: w, height: w * FH / FW }} role="img" aria-label={title ?? (id ? cardName(id) : '뒷면')} />;
}
export function EnDisc({ t, s = 18 }: { t: CardType; s?: number }) {
  const cv = useRef<HTMLCanvasElement>(null), [n, set] = useState(0); useEffect(() => { let on = true; void facePics('t:potion').then(() => { if (on) set(1); }); return () => { on = false; }; }, []);
  useEffect(() => { const g = cv.current!.getContext('2d')!; g.clearRect(0, 0, 48, 48); disc(g, t, 24, 24, 21); }, [t, n]);
  return <canvas ref={cv} width={48} height={48} className="tc-en" style={{ width: s, height: s }} role="img" aria-label={`${TYPE_KO[t]} 에너지`} />;
}
export const Cost = ({ c, s = 16 }: { c: string; s?: number }) => <span className="tc-cost">{[...c].map((x, i) => <EnDisc key={i} t={x as CardType} s={s} />)}</span>;
/** The words of a card, beside or below its picture. */
export function CardWords({ id, children }: { id: string; children?: React.ReactNode }) {
  const t = trainer(id); if (t) return <div className="tc-words"><b className="tc-nm">{t.name}</b><span className="muted">{KIND_KO[t.k]} · {RARITY_KO[t.r]}</span><p>{t.text}</p>{children}</div>; const p = poke(id);
  return <div className="tc-words"><b className="tc-nm">{cardName(id)}</b><span className="muted">{TYPE_KO[p.t]} · {STAGE_KO[p.s]}{p.f ? ` (${cardName(p.f)}에서 진화)` : ''} · {RARITY_KO[p.r]}{p.two ? ' · 쓰러지면 상대가 2점' : ''}</span>
    {p.ab && <p><b className="tc-ab">특성 {abilityName(p.ab)}</b> {ABILITIES[p.ab]}</p>}
    {p.a.map(a => <p key={a.m}><Cost c={a.c} /> <b>{moveName(a.m)}</b>{a.d ? <b className="num"> {a.d}{a.x?.hits ? '×' : ''}</b> : null}{a.x ? <><br />{fxText(a.x)}</> : null}</p>)}
    <span className="muted">HP {p.hp} · 약점 {p.w ? `${TYPE_KO[p.w]} (+20)` : '없음'} · 후퇴 에너지 {p.r2}개</span>{children}</div>;
}
