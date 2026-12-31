// 포켓몬 카드 배틀: a card as a picture in a window (drawn when it comes into view), type discs, PP stones, the words of a card.
import { useEffect, useRef, useState } from 'react';
import { atkText, ABILITIES, abilityName, canLearn, cardName, faceLook, flipText, fxText, GRADE_KO, isPoke, isPomona, KIND_KO, moveName, poke, POKE, POINTS, RARITY_KO, rarityOf, sideName, sideOf, sidesOf, sortOf, tmOf, trainer, typeKo, type Atk, type Ty } from '../../../game/games/tcg/cards';
import type { Side } from '../../../game/games/tcg/engine';
import { best, type Tally } from '../../../game/games/tcg/tally';
import { keysIn } from '../../../game/games/tcg/keywords';
import { Rich } from '../RichText';
import { useApp } from '../../store';
import { wearing, type BackArt, type Deco, type DecoKind } from '../../../game/games/tcg/deco';
import { backReady, disc, drawBack, drawFace, faceReady, facePics, FH, FW, gem, STONE, symbols } from './tcgFace';
import './tcg.css';

const seen = new WeakMap<Element, () => void>(); let eye: IntersectionObserver | null = null;
const watch = (e: Element, f: () => void) => { eye ??= new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { seen.get(x.target)?.(); eye!.unobserve(x.target); } }), { rootMargin: '200px' }); seen.set(e, f); eye.observe(e); return () => eye!.unobserve(e); };
/** what I have put on of a kind (PCB 상점) */
export const useWear = (k: DecoKind): Deco | undefined => useApp(s => (s.slot !== null ? wearing(s.slots[s.slot]!.meta, k) : undefined));
export function CardFace({ id, shiny, look, w, className = '', title, back }: { /** a back other than my own */ back?: BackArt; /** null = its back */ id: string | null; shiny?: boolean; /** the species it looks like now */ look?: string; w: number; className?: string; title?: string }) {
  const cv = useRef<HTMLCanvasElement>(null), d = Math.min(2, window.devicePixelRatio || 1), mine = useWear('back')?.back, art = back ?? mine;
  useEffect(() => {
    const c = cv.current!; let on = true; const draw = () => { if (!on) return; const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); if (id) drawFace(g, 0, 0, c.width, id, shiny, look); else drawBack(g, 0, 0, c.width, art); };
    const off = watch(c, () => { draw(); if (id ? !faceReady(id, shiny, look) : !backReady(art)) void (id ? facePics(id, shiny, look) : symbols()).then(draw); }); return () => { on = false; off(); };
  }, [id, shiny, look, w, id ? null : art]);
  return <canvas ref={cv} className={'tc-face ' + className} width={Math.round(w * d)} height={Math.round(w * d * FH / FW)} style={{ width: w, height: w * FH / FW }} role="img" aria-label={title ?? (id ? cardName(id) : '뒷면')} />;
}
export function TyDisc({ t, s = 18 }: { t: Ty; s?: number }) {
  const cv = useRef<HTMLCanvasElement>(null), [n, set] = useState(0); useEffect(() => { let on = true; void facePics('t:potion').then(() => { if (on) set(1); }); return () => { on = false; }; }, []);
  useEffect(() => { const g = cv.current!.getContext('2d')!; g.clearRect(0, 0, 48, 48); disc(g, t, 24, 24, 21); }, [t, n]);
  return <canvas ref={cv} width={48} height={48} className="tc-en" style={{ width: s, height: s }} role="img" aria-label={`${typeKo(t)} 타입`} />;
}
const stones = new Map<string, string>(); export const stone = (lit: boolean, c = STONE) => { const k = lit ? c[1] : ''; let u = stones.get(k); if (!u) { const q = document.createElement('canvas'); q.width = q.height = 40; gem(q.getContext('2d')!, 20, 20, 17, lit, c); stones.set(k, u = q.toDataURL()); } return u; };
/** PP: `n` stones, of `of` places */
export function Pp({ n, of = n, s = 14 }: { n: number; of?: number; s?: number }) { const c = useWear('gem')?.gem; return <span className="tc-pp" role="img" aria-label={`PP ${n}`}>{Array.from({ length: Math.max(n, of) }, (_, i) => <img key={i} src={stone(i < n, c)} alt="" style={{ width: s, height: s }} />)}</span>; }
export const MoveLine = ({ a }: { a: Atk }) => <p><TyDisc t={a.t} s={16} /> <Pp n={a.c} s={12} /> <b>{moveName(a.m)}</b>{a.d ? <b className="num"> {a.d}{a.x?.hits ? '×' : ''}</b> : null} <span className="muted">{sortOf(a).join(' · ')}</span>{a.x || a.mst ? <><br /><Rich t={atkText(a)} g="tc" /></> : null}</p>;
/** The match in a few lines: who did the most on each side, damage, 급소, misses. */
export function MatchSum({ t, me }: { t: Tally; me: Side }) {
  const foe = (1 - me) as Side, sum = (s: Side) => best(t, s).reduce((n, r) => n + r.d, 0), rows: [string, string, string][] = [['준 피해', String(sum(me)), String(sum(foe))], ['급소', `${t.crit[me]}번`, `${t.crit[foe]}번`], ['빗나감', `${t.miss[me]}번`, `${t.miss[foe]}번`], ['쓴 카드', `${t.cards[me]}장`, `${t.cards[foe]}장`]], star = (s: Side) => { const r = best(t, s)[0]; return r ? <span className="s"><CardFace id={r.c} w={58} /><b>{cardName(r.c)}</b><small>피해 {r.d}{r.k ? ` · ${r.k}마리` : ''}</small></span> : <span className="s"><small>활약한 포켓몬 없음</small></span>; };
  if (!sum(0) && !sum(1)) return null;
  return <div className="tc-sum">{star(me)}<table><thead><tr><th>나</th><th /><th>상대</th></tr></thead><tbody>{rows.map(([k, a, b]) => <tr key={k}><td className="num">{a}</td><th>{k}</th><td className="num">{b}</td></tr>)}</tbody></table>{star(foe)}{t.top && <small className="w">가장 큰 한 방: {t.top.s === me ? '나' : '상대'}의 {cardName(t.top.c)}, {t.top.n}</small>}</div>;
}
/** The keywords of these texts, explained once each (a touch screen has no hover). */
export function KeyNotes({ texts }: { texts: string[] }) { const l = keysIn(texts.join('\n')); return l.length ? <ul className="tc-keys">{l.map(k => <li key={k.ko}><b>{k.ko}</b> {k.tip}</li>)}</ul> : null; }
/** The other sides of a card with more than one: `now` = the one shown already. `pics` = each with its picture. */
export function Sides({ id, now = 0, pics }: { id: string; now?: number; pics?: boolean }) {
  const n = sidesOf(id); if (n < 2) return null;
  const cur = sideOf(id, now), curFl = flipText(id, now); return <div className={'tc-sides' + (pics ? '' : ' thin')}>{Array.from({ length: n }, (_, i) => i).filter(i => i !== now).map(i => { const p = sideOf(id, i), fl = flipText(id, i); return <div key={i} className="tc-sd">{pics && <CardFace id={id} look={faceLook(id, i)} w={104} />}<div><b className="t">{now ? '' : '다른 모습: '}{sideName(id, i)} {p.ty.map(t => <TyDisc key={t} t={t} s={16} />)} <span className="num">HP {p.hp}</span></b>{(pics || p.ab !== cur.ab) && <p><b className="tc-ab">특성 {abilityName(p.ab)}</b> <Rich t={ABILITIES[p.ab]} g="tc" /></p>}{fl && (pics || fl !== curFl) && <p className="fl"><Rich t={fl} g="tc" /></p>}{pics ? p.a.map(a => <MoveLine key={a.m} a={a} />) : <p className="mvs">{p.a.map(a => <span key={a.m}><TyDisc t={a.t} s={14} /> {moveName(a.m)} <Pp n={a.c} s={9} /> {a.d ? <b className="num">{a.d}{a.x?.hits ? '×' : ''}</b> : <small>{a.x?.re ? '대응' : '변화'}</small>}</span>)}</p>}</div></div>; })}</div>;
}
const PRE = new Map(POKE.flatMap(p => (p.evo ? [[p.evo, p.id] as const] : [])));
/** The words of a card, beside or below its picture. `mine` = the deck's Pokemon, to say whom a 기술머신 fits. */
export function CardWords({ id, mine, pics = true, children }: { id: string; mine?: string[]; /** the other sides with their pictures */ pics?: boolean; children?: React.ReactNode }) {
  const t = trainer(id), m = tmOf(id), rare = RARITY_KO[rarityOf(id)]; if (t) return <div className="tc-words"><b className="tc-nm">{t.name}</b><span className="muted">{KIND_KO[t.k]} · {rare}</span><p><Rich t={t.text} g="tc" /></p><KeyNotes texts={[t.text]} />{children}</div>;
  if (m) { const who = mine?.filter(c => isPoke(c) && canLearn(c, id)); return <div className="tc-words"><b className="tc-nm">{cardName(id)}</b><span className="muted">{KIND_KO.tm} · {rare}</span><MoveLine a={m.a} /><KeyNotes texts={[fxText(m.a.x)]} /><p>이 기술을 정말 배우는 포켓몬에게만 붙어요.</p>{who && <p className="muted">{who.length ? `이 덱에서 쓸 수 있는 포켓몬: ${[...new Set(who)].map(cardName).join(', ')}` : '이 덱에는 쓸 수 있는 포켓몬이 없어요.'}</p>}{children}</div>; }
  const p = poke(id), many = sidesOf(id) > 1, fl = flipText(id); return <div className="tc-words"><b className="tc-nm">{cardName(id)}{many && <small className="tc-sn">{sideName(id)}</small>}</b><span className="muted">{p.ty.map(typeKo).join(' · ')} · HP {p.hp} · {GRADE_KO[p.g]} 카드 (쓰러지면 {POINTS[p.g]}점) · {rare}</span>
    <p><b className="tc-ab">특성 {abilityName(p.ab)}</b> <Rich t={ABILITIES[p.ab]} g="tc" /></p>{fl && <p className="fl"><Rich t={fl} g="tc" /></p>}{p.a.map(a => <MoveLine key={a.m} a={a} />)}<Sides id={id} pics={pics} /><KeyNotes texts={[ABILITIES[p.ab]!, fl, ...p.a.map(a => fxText(a.x))]} />
    {p.mega && <p className="muted">메가스톤: {p.mega[1].map(typeKo).join(' · ')} 타입, 특성 {abilityName(p.mega[2])}</p>}{p.gm && <p className="muted">다이맥스하면 거다이맥스의 모습이 돼요.</p>}{p.evo && <p className="muted"><Rich t="[진화]" g="tc" /> {cardName(p.evo)}, {cardName(`ex:${p.evo}`)}</p>}{isPomona(id) && <p className="muted">미니 {cardName(PRE.get(poke(id).sp)!)}에서 <Rich t="[진화]" g="tc" /></p>}{p.tm.length > 0 && <p className="muted">쓸 수 있는 기술머신: {p.tm.map(moveName).join(', ')}</p>}{children}</div>;
}
