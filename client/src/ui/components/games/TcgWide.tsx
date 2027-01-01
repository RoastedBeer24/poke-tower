// 포켓몬 카드 배틀 on a wide screen (a PC, a phone held sideways): the two in front face to face with everything one needs to know written on them (ability, states, moves of BOTH sides with what they would do now), the bench as plates, a hand that is read as it lies. Laid out in design pixels (`wideSize`) and scaled as one piece.
import { useEffect, useRef, useState } from 'react';
import { abOf, atksOf, atkWhy, awakeOf, lootOf, boostOf, canPrep, cardOf, copy, costOf, foretell, hpOf, lookOf, maxHp, ptsOf, seenPp, stackOf, typeOf, typesOf, wallOf, howOf, type Blow, type Body, type Game, type Side, type Why } from '../../../game/games/tcg/engine';
import type { How } from '../../../game/games/tcg/engine';
import { atkText, wayText, ABILITIES, abilityName, cardName, faceLook, FD_KO, flipText, fxText, isPoke, KIND_KO, lookSp, moveName, poke, sideName, sidesOf, stacks, ST_KO, tmOf, trainer, TYPE_COLOR, typeKo, type Atk, type Ty } from '../../../game/games/tcg/cards';
import { iga } from '../../../game/battle/josa';
import { koSpecies } from '../../../game/dex';
import { Rich } from '../RichText';
import { KeyNotes, Pp, Sides, TyDisc } from './TcgParts';
import { facePics, picOf } from './tcgFace';
import './tcgWide.css';

/** How the board is drawn into a box: `s` = the scale, `w` x `h` = its size in design pixels. A phone gets a layout of its own (`small`), never a tiny copy of the PC's. */
export function wideSize(bw: number, bh: number): { s: number; w: number; h: number; small: boolean } { const small = bh < 480, s = small ? Math.min(bw / 780, bh / 356) : Math.min(1.7, bw / 1880, bh / 1020); return { s, w: bw / s, h: bh / s, small }; }

/** The game's own picture of a card's Pokemon, thing or person, without its empty edge, as large as fits (whole or half steps for pixel pictures). */
export function CardPic({ id, shiny, look, w, h, max = 3 }: { id: string; shiny?: boolean; look?: string; w: number; h: number; max?: number }) {
  const cv = useRef<HTMLCanvasElement>(null), [n, set] = useState(0);
  useEffect(() => { let on = true; void facePics(id, shiny, look).then(() => { if (on) set(x => x + 1); }); return () => { on = false; }; }, [id, shiny, look]);
  const p = picOf(id, shiny, look), person = /^(sup|trial|boss)$/.test(trainer(id)?.k ?? ''), room = p ? Math.min(w / p.width, h / p.height) : 1, z = person || room < 1 ? room : Math.min(max, Math.floor(room * 2) / 2);
  useEffect(() => { const c = cv.current; if (!c || !p) return; c.width = p.width; c.height = p.height; c.getContext('2d')!.drawImage(p, 0, 0); }, [p, n]);
  return <canvas ref={cv} className="tw-pic" style={p ? { width: p.width * z, height: p.height * z, imageRendering: person || room < 1 ? 'auto' : 'pixelated' } : { width: 1, height: 1 }} aria-hidden />;
}
const col = (t: Ty) => TYPE_COLOR[t];

/** its 전리품 in words: 「PP 2개, 생명의구슬」 */
export const lootKo = (b: Body): string => { const l = lootOf(b), n = l.filter(c => c === 'pp').length; return [...(n ? [`PP ${n}개`] : []), ...l.filter(c => c !== 'pp').map(cardName)].join(', '); };
/** What is on a Pokemon now: the word, its stacks, and what that means in a few words. */
export function states(g: Game, b: Body): { k: string; ko: string; n?: number; say: string }[] {
  const l: { k: string; ko: string; n?: number; say: string }[] = [], on = (x?: number) => !!x && x >= g.turn, n = stackOf(b), grow = boostOf(b), wall = wallOf(b);
  if (b.gim) l.push(b.gim.k === 'tera' ? { k: 'tera', ko: `테라 ${typeKo(b.gim.ty!)}`, say: '타입이 바뀌었다' } : b.gim.k === 'gmax' ? { k: 'gmax', ko: '거다이맥스', n: Math.max(1, Math.ceil(((b.gim.till ?? g.turn) - g.turn + 1) / 2)), say: '남은 내 턴' } : { k: 'mega', ko: cardOf(b).prim ? '원시회귀' : '메가진화', say: 'HP +40' });
  const aw = awakeOf(g, b); if (aw !== undefined) l.push({ k: 'awk', ko: '깨어남', say: ['주는 피해 +20', '받는 피해 -20', '교체 PP 0, 급소 +1'][aw]! });
  const lt = b.u >= 0 ? lootOf(b) : []; if (lt.length) l.push({ k: 'loot', ko: '전리품', n: lt.length, say: lootKo(b) });
  if (b.st) l.push({ k: b.st, ko: ST_KO[b.st][0], n, say: { psn: `턴 끝에 ${n * 10} 피해`, tox: `턴 끝에 ${n * 10}, 점점 커진다`, brn: abOf(b) === 'guts' ? '턴 끝에 20 피해' : '피해 -20, 턴 끝에 20', par: `주사위 ${n} 이하면 실패`, slp: `주사위 ${n} 이상이면 깬다`, frz: `주사위 ${n} 이상이면 녹는다` }[b.st] });
  if (b.conf) l.push({ k: 'conf', ko: ST_KO.conf[0], n: b.conf, say: `주사위 ${b.conf} 이하면 실패` });
  if (grow) l.push({ k: grow > 0 ? 'up' : 'weak', ko: grow > 0 ? '강화' : '약화', n: stacks(Math.abs(grow)), say: `주는 피해 ${grow > 0 ? '+' : ''}${grow}` });
  if (b.weak && on(b.weak[1])) l.push({ k: 'weak', ko: '약화', n: stacks(b.weak[0]), say: `주는 피해 -${b.weak[0]}` });
  if (wall) l.push({ k: 'wall', ko: '경감', n: stacks(wall), say: `받는 피해 -${wall}` });
  if (b.guard && on(b.guard[1])) l.push({ k: 'wall', ko: cardName('t:xdefense'), say: `받는 피해 -${b.guard[0]}` });
  if (b.up && on(b.up[1])) l.push({ k: 'up', ko: '이번 기술', say: `피해 +${b.up[0]}` });
  if (b.mst) l.push({ k: 'up', ko: '숙달', say: '모든 공격을 속공 · 강공으로' }); if (on(b.smoke)) l.push({ k: 'up', ko: '눈속임', say: '주사위 4+면 공격을 피한다' }); if (on(b.lazy)) l.push({ k: 'weak', ko: abilityName('slowstart'), say: '주는 피해 -40' });
  if (b.nod) l.push({ k: 'slp', ko: '거다이수마', say: '다음 자기 턴 끝에 잠든다' }); if (b.per) l.push({ k: 'psn', ko: '멸망', n: Math.max(1, Math.ceil((b.per - g.turn + 1) / 2)), say: '턴이 지나면 쓰러진다' }); if (b.bind) l.push({ k: 'brn', ko: '갇힘', say: `턴 끝에 ${b.bind[0]} 피해` }); if (on(b.tor)) l.push({ k: 'weak', ko: '융격', say: '같은 기술을 이어서 못 쓴다' }); if (on(b.trap)) l.push({ k: 'weak', ko: '속박', say: '교체할 수 없다' }); if (on(b.open)) l.push({ k: 'weak', ko: '빈틈', say: '받는 피해 +20' }); if (on(b.rest)) l.push({ k: 'weak', ko: '재충전', say: '다음 턴에 쉰다' });
  if (on(b.flin)) l.push({ k: 'weak', ko: ST_KO.flinch[0], say: '대응 준비 못 함' }); if (on(b.gag)) l.push({ k: 'weak', ko: '도발', say: '변화 기술과 대응을 못 쓴다' }); if (b.fire) l.push({ k: 'up', ko: '타오르는불꽃', say: '불꽃 기술이 세졌다' }); if (b.lock && b.tool === 't:choiceband') l.push({ k: 'weak', ko: '구애머리띠', say: `${moveName(b.lock)}만 쓴다` });
  return l;
}
/** What a move asks of this very Pokemon, were it the one in front (the engine asks whoever is). */
const costFor = (g: Game, s: Side, b: Body, a: ReturnType<typeof atksOf>[number]) => g.sd[s].f[0] === b ? costOf(g, s, a) : costOf({ ...g, sd: g.sd.map((q, k) => k === s ? { ...q, f: [b] } : q) } as Game, s, a);
/** What move `i` of the one at place `at` would do now, were it in front. */
export function wouldDo(g: Game, s: Side, at: number, i: number, why?: Why[], z?: How): Blow | null {
  const b = g.sd[s].f[at], v = g.sd[s ? 0 : 1].f[0]; if (!b || !v || !atksOf(b)[i]?.d) return null; let q = g; if (at) { q = copy(g); const f = q.sd[s].f; [f[0], f[at]] = [f[at]!, f[0]!]; } return foretell(q, s, i, why, z);
}
const stopped = (f: Blow) => (f.fd ? `${FD_KO.psychic[0]}에 막힌다` : f.soak ? `${abilityName(f.soak)}에 막힌다` : f.m === 0 ? '효과가 없다' : '');
const howWell = (f: Blow | null) => (!f ? '' : stopped(f) || (f.m > 1 ? '효과가 굉장하다' : f.m < 1 ? '효과가 별로다' : ''));

/** the side that is up says what turns it (nothing for one that wears another's look) */
const flipOf = (b: Body) => (b.as || cardOf(b).ub || cardOf(b).alp || b.au ? '' : flipText(b.c, b.fc ?? 0));
/** the name of the one that stands there, and of the side that is up: 「킬가르도」, 「블레이드폼」 */
export function nameOf(b: Body): [string, string] { const look = lookOf(b), n = b.fc ?? 0; if (b.as) return [cardName(b.c).replace(/ ex$/, ''), koSpecies(lookSp(look))]; if (cardOf(b).alp) return cut(cardName(b.c)); if (sidesOf(b.c) < 2 || look !== faceLook(b.c, n)) return cut(koSpecies(lookSp(look))); const [name, m] = cut(cardName(b.c).replace(/ ex$/, '')), side = sideName(b.c, n).replace(name, ''); /* 「울트라네크로즈마」 beside 「네크로즈마」 */ return [name, [m, side].filter(Boolean).join(' · ')]; }
/** 「불비달마 (가라르)」 -> the name and what stands in the brackets */
const cut = (n: string): [string, string] => { const a = n.startsWith('우두머리 '), q = a ? n.slice(5) : n, m = /^(.*) \((.+)\)$/.exec(q); return [m ? m[1]! : q, [a ? '우두머리' : '', m ? m[2]! : ''].filter(Boolean).join(' · ')]; };

/** One move, of mine (a button) or of the other side (what I would take). */
function Move({ g, s, b, i, mine, on, onClick, tell, z }: { /** shown as the Z기술, 속공 or 강공 it would become */ z?: How; g: Game; s: Side; b: Body; i: number; /** mine to press; null = the other side's */ mine: boolean | null; on: boolean; onClick?: () => void; tell?: React.HTMLAttributes<HTMLElement> }) {
  const a0 = atksOf(b)[i]!, a = howOf(g, s, b, a0, z) ?? a0, re = !!a.x?.re, foe = mine === null, set = !foe && b.re === i, why: Why[] = [], f = wouldDo(g, s, 0, i, why, z), cost = costFor(g, s, b, z === 1 ? a0 : a), lack = cost - (foe ? seenPp(b) : b.pp), t = typeOf(b, a), my = g.who === s && g.ph === 'play';
  const no0 = foe ? (lack > 0 ? `PP ${lack}개 부족` : '') : !my || set || (re ? canPrep(g, s, i) : !atkWhy(g, s, i)) ? '' : re ? (lack > 0 ? `PP ${lack}개 부족` : b.st === 'slp' || b.st === 'frz' ? `${ST_KO[b.st][0]} 상태` : b.tool === 't:choiceband' ? '구애머리띠 때문에 못 함' : b.flin ? '풀죽어 있다' : a.x!.re === 'protect' ? '연달아 막을 수 없다' : '지금은 못 한다') : atkWhy(g, s, i);
  const no = no0 || (z && z > 1 && !foe && my && lack > 0 ? `PP ${lack}개 부족` : '');
  const ok = !foe && !!mine && (set || !no) && my, well = howWell(f), words = z === 1 ? fxText(a.x ? { ...a.x, sure: undefined } : a.x) : wayText(a, z), dead = f && !stopped(f) && f.n >= hpOf(g.sd[s ? 0 : 1].f[0]!);
  const body = <><span className="t">{!foe && <kbd>{'QWRT'[i]}</kbd>}<TyDisc t={t} s={26} /><b className={moveName(a.m).length > 10 ? 'lng' : ''}>{moveName(a.m)}</b><Pp n={cost} s={19} />{!cost && <small>PP 0</small>}</span>
    <span className={'x' + (on && f ? ' sum' : '')}>{words && !(on && f) ? <Rich t={words} g="tc" /> : null}{on && f && (stopped(f) ? <em>{stopped(f)}</em> : <em>{why.map((w, k) => (w[0] === 'x' ? `${w[1]} x${w[2]}` : `${w[0]}${w[1] ? ` ${k && (w[1] as number) > 0 ? '+' : ''}${w[1]}` : ''}`)).join(' · ')}</em>)}</span>
    <span className={'d' + (dead ? ' dead' : '')}>{f ? <b className="num">{stopped(f) ? 0 : f.n}{a.x?.hits ? '~' : ''}</b> : a.d && !re ? <b className="num">{a.d}{a.x?.hits ? '~' : ''}</b> : <b className="w">{re ? (set ? '준비됨' : '대응') : '변화'}</b>}<small className={no ? 'no' : f && !stopped(f) && f.m > 1 ? 'up' : ''}>{no || (on ? '' : well) || (foe && f ? (dead ? '쓰러진다!' : '나에게') : '')}</small></span></>;
  const c = 'tw-mv' + (z ? ' z' : '') + (on || set ? ' on' : '') + (foe ? ' foe' : '') + (no ? ' no' : ''), st = { ['--c' as string]: col(t)[0] };
  return foe ? <div className={c} style={st}>{body}</div> : <span className="tw-mvw" {...tell}><button className={c} style={st} disabled={!ok} aria-label={`${moveName(a.m)}${f ? ` 피해 ${f.n}` : ''}${no ? `, ${no}` : ''}`} onClick={e => { e.stopPropagation(); onClick?.(); }}>{body}</button></span>;
}
export interface MoveHands { /** a button is down: how the move at that place is shown */ z?: (i: number) => How | undefined; mine: boolean; on: (i: number) => boolean; press: (i: number) => void; tell: (i: number) => React.HTMLAttributes<HTMLElement> }
/** The one in front, everything written on it. `aim` = what the move I point at would do to it. */
export function FrontCard({ g, s, me, b, shiny, small, aim, hands, high }: { g: Game; s: Side; me: Side; b: Body; shiny: boolean; small: boolean; aim: Blow | null; hands?: MoveHands; /** how high the picture may be */ high: number }) {
  const mine = s === me, c = cardOf(b), ty = typesOf(b), left = hpOf(b), max = maxHp(b), st = states(g, b), ab = abOf(b), look = lookOf(b), [nm, sd] = nameOf(b), fl = flipOf(b), pp = mine ? b.pp : seenPp(b), hit = aim && !stopped(aim) ? aim.n : 0, after = Math.max(0, left - hit), l = atksOf(b), live = ab === 'guts' && !!b.st, cl = left / max <= 0.25 ? ' low' : left / max <= 0.5 ? ' mid' : '';
  return <>
    <div className="tw-art" style={{ background: `linear-gradient(105deg, ${col(ty[0]!)[0]}, ${col(ty[0]!)[1]} 58%, ${col(ty[1] ?? ty[0]!)[0]})` }}><i className="ray" /><CardPic id={b.c} shiny={shiny} look={look} w={small ? 120 : 280} h={high} max={small ? 1 : 2.5} />
      <div className="nm">{c.g === 1 && <span className="ex">ex</span>}{c.g === 2 && <span className="ex mini">미니</span>}{sd && <span className="sd">{sd}</span>}<b>{nm}</b>{ty.map(t => <TyDisc key={t} t={t} s={small ? 15 : 28} />)}<span className="pt">쓰러지면 {ptsOf(b)}점</span></div>
      {aim && <div className="tw-dmg"><b className="num">-{hit}</b>{hit >= left ? <em>쓰러져요!</em> : stopped(aim) ? <em>{stopped(aim)}</em> : <span>{after} 남아요</span>}</div>}
      {b.re !== undefined && <span className="tw-re">{!mine ? '? 무언가 준비함' : b.re < 0 ? '준비한 척' : `준비: ${moveName(l[b.re]!.m)}`}</span>}</div>
    <div className={'tw-hp' + cl}><b className="num">{left}</b><small>/ {max}</small><span className="tw-bar"><i style={{ width: `${left / max * 100}%` }} />{hit > 0 && <i className="cut" style={{ left: `${after / max * 100}%`, width: `${(left - after) / max * 100}%` }} />}</span><span className="pp">PP <Pp n={pp} of={mine ? pp + (b.res ?? 0) : pp} s={small ? 11 : 21} />{!pp && !(mine && b.res) && '없음'}</span></div>
    <div className={'tw-abl' + (fl ? ' two' : '')}><span className={'ab' + (live ? ' live' : '')}>특성 {abilityName(ab)}</span><span><Rich t={ABILITIES[ab]} g="tc" />{fl && <span className="fl"><Rich t={fl} g="tc" /></span>}</span></div>
    <div className={'tw-sts' + (st.length + (b.tool ? 1 : 0) > 3 ? ' many' : '')}>{st.map((x, i) => <span key={i} className={'s-' + x.k} title={x.say}><b>{x.ko}{x.n !== undefined ? ` ${x.n}` : ''}</b><small>{x.say}</small></span>)}{b.tool && <span className="tool" title={trainer(b.tool)!.text}><img src={`${import.meta.env.BASE_URL}tcg/${trainer(b.tool)!.pic}.png`} alt="" /><b>{cardName(b.tool)}</b></span>}{!st.length && !b.tool && <i>상태 변화 없음</i>}</div>
    <div className="tw-mvs" data-n={l.length}>{l.map((_, i) => <Move key={i} z={hands?.z?.(i)} g={g} s={s} b={b} i={i} mine={hands ? hands.mine : null} on={!!hands?.on(i)} onClick={() => hands?.press(i)} tell={hands?.tell(i)} />)}</div>
  </>;
}
/** a name where there is little room: 「(포모나)」 or the side that is up becomes a small mark on the picture, so that the name itself is never cut */
const Nm = ({ n, m }: { n: string; m: string }) => (m ? <><b className={n.length > 7 ? 'lng' : ''}>{n}</b><i className="pm">{m.split(' · ').map((x, i) => <span key={i}>{x}</span>)}</i></> : <b className={n.length > 7 ? 'lng' : ''}>{n}</b>);
/** One on the bench: a plate. */
export function Plate({ b, mine, shiny, g, small }: { g: Game; b: Body; mine: boolean; shiny: boolean; small: boolean }) {
  const left = hpOf(b), max = maxHp(b), ty = typesOf(b), pp = mine ? b.pp : seenPp(b), look = lookOf(b), [nm, sd] = nameOf(b), st = states(g, b), cl = left / max <= 0.25 ? ' low' : left / max <= 0.5 ? ' mid' : '';
  return <><span className="im" style={{ background: col(ty[0]!)[0] }}><CardPic id={b.c} shiny={shiny} look={look} w={small ? 32 : 84} h={small ? 36 : 84} max={1} /></span>
    <span className="c"><span className="n"><Nm n={nm + (cardOf(b).g === 1 ? ' ex' : '')} m={sd} />{!small && ty.map(t => <TyDisc key={t} t={t} s={20} />)}<strong className="num">{left}</strong></span><span className={'tw-bar' + cl}><i style={{ width: `${left / max * 100}%` }} /></span>
      <span className="f"><span className="ab">{abilityName(abOf(b))}</span>{(small ? st.filter(x => x.k !== 'awk') : st).slice(0, 2).map((x, i) => <span key={i} className={'st s-' + x.k}>{x.ko}{x.n !== undefined ? ` ${x.n}` : ''}</span>)}{b.tool && <img src={`${import.meta.env.BASE_URL}tcg/${trainer(b.tool)!.pic}.png`} alt={cardName(b.tool)} />}<span className="p">{pp ? <Pp n={pp} s={small ? 9 : pp > 4 ? 14 : 18} /> : small ? null : 'PP 없음'}</span></span></span></>;
}
/** All about one of them (pointed at, or pressed): what it would do from the front, and its words explained. */
export function Detail({ g, b, s, me }: { g: Game; b: Body; s: Side; me: Side }) {
  const at = g.sd[s].f.findIndex(x => x?.u === b.u), mine = s === me, foe = g.sd[mine ? (me ? 0 : 1) : me].f[0], ab = abOf(b), l = atksOf(b), pp = mine ? b.pp : seenPp(b), st = states(g, b), [nm, sd] = nameOf(b), fl = flipOf(b);
  return <div className="tw-det rt-dark"><h3><b>{nm}{cardOf(b).g === 1 ? ' ex' : ''}</b>{sd && <span className="sd">{sd}</span>}{typesOf(b).map(t => <TyDisc key={t} t={t} s={24} />)}<span className="num">HP {hpOf(b)} / {maxHp(b)}</span></h3>
    <p><span className="ab">특성 {abilityName(ab)}</span> <Rich t={ABILITIES[ab]} g="tc" /></p>{fl && <p className="fl"><Rich t={fl} g="tc" /></p>}{b.tool && <p><span className="ab tool">{cardName(b.tool)}</span> <Rich t={trainer(b.tool)!.text} g="tc" /></p>}
    {st.length > 0 && <p>{st.map((x, i) => <span key={i} className="w"><b>{x.ko}{x.n !== undefined ? ` ${x.n}` : ''}</b> {x.say}</span>)}</p>}
    {l.map((a, i) => { const f = at >= 0 ? wouldDo(g, s, at, i) : null, cost = costFor(g, s, b, a), lack = cost - pp; return <div key={i} className="q"><div><TyDisc t={typeOf(b, a)} s={24} /><b>{moveName(a.m)}</b><Pp n={cost} s={18} /><strong className="num">{f ? (stopped(f) ? 0 : f.n) : a.d || ''}{a.x?.hits ? '~' : ''}</strong></div><p>{a.x && <Rich t={fxText(a.x)} g="tc" />} {howWell(f) && <em>{howWell(f)}</em>} {lack > 0 && <i>PP {lack}개 부족</i>}</p></div>; })}
    {!b.as && <Sides id={b.c} now={b.fc ?? 0} />}<div className="q k">{foe && at >= 0 && <small>숫자는 {at ? '앞에 나왔을 때 ' : ''}{mine ? '상대' : '내'} {iga(koSpecies(lookSp(lookOf(foe))))} 받을 피해예요.</small>}<KeyNotes texts={[ABILITIES[ab]!, fl, ...(b.tool ? [trainer(b.tool)!.text] : []), ...l.map(a => fxText(a.x))]} /></div></div>;
}
const KIND_COLOR: Record<string, string> = { item: '#2f8f86', tool: '#6a5aa8', sup: '#b9552a', wx: '#3a7fc0', fd: '#4a8f4a', gim: '#a04a80', trial: '#a8512c', std: '#a83456', mat: '#5f7a34', boss: '#3f3552', tm: '#5a6070' };
const Line = ({ a }: { a: Atk }) => <div className="m"><div><TyDisc t={a.t} s={19} /><b>{moveName(a.m)}</b><Pp n={a.c} s={11} /><strong className="num">{a.d || ''}{a.x?.hits ? '×' : ''}</strong></div>{(a.x || a.mst) && <p><Rich t={atkText(a)} g="tc" /></p>}</div>;
/** A card of my hand, its words large enough to read where it lies. */
export function HandCard({ id, shiny, n }: { id: string; shiny: boolean; /** the number key that presses it */ n?: number }) {
  const key = n !== undefined && n < 10 ? <kbd>{(n + 1) % 10}</kbd> : null;
  if (isPoke(id)) { const c = poke(id), [a, b] = col(c.ty[0]!), [nm, br] = cut(cardName(id).replace(/ ex$/, '')), many = sidesOf(id), fl = flipText(id); return <span className="tw-hc" style={{ ['--c' as string]: a, ['--l' as string]: b }}><span className="h">{key}<Nm n={nm + (c.g === 1 ? ' ex' : '')} m={many > 1 ? `모습 ${many}가지` : br} />{c.ty.map(t => <TyDisc key={t} t={t} s={20} />)}<strong className="num">{c.hp}</strong></span><span className="p s"><CardPic id={id} shiny={shiny} w={200} h={68} max={1} /></span><span className={'b s' + (c.a.length > 2 || ABILITIES[c.ab]!.length + c.a.reduce((n, x) => n + atkText(x).length, fl.length) > (fl ? 78 : 105) ? ' xs' : '')}><span><span className="ab">특성 {abilityName(c.ab)}</span> <Rich t={ABILITIES[c.ab]} g="tc" /></span>{fl && <span className="fl"><Rich t={fl} g="tc" /></span>}{c.a.map(x => <Line key={x.m} a={x} />)}</span></span>; }
  const t = trainer(id), m = tmOf(id), k = m ? 'tm' : t!.k; return <span className="tw-hc" style={{ ['--c' as string]: KIND_COLOR[k], ['--l' as string]: m ? col(m.a.t)[1] : '#d8e4e0' }}><span className="h">{key}<b>{m ? moveName(m.m) : t!.name}</b>{(m ? moveName(m.m) : t!.name).length < 6 && <small>{KIND_KO[k as keyof typeof KIND_KO]}</small>}</span><span className="p"><CardPic id={id} w={160} h={t?.k === 'sup' || t?.k === 'boss' || t?.k === 'trial' ? 122 : 92} max={3} /></span><span className="b">{m ? <Line a={m.a} /> : <Rich t={t!.text} g="tc" />}</span></span>;
}
