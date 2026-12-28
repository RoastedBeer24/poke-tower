// 오토배틀: the pieces of the screen that are plain DOM (cards, rows, the windows over the field).
import { Rich, GIcon } from '../RichText';
import { koAbility, koItem, koSpecies, koType } from '../../../game/dex';
import { FOES, MONS, POS_KO, skillName, skillOf, skillText, SUBS, talentOf, type FoeDef } from '../../../game/games/front';
import {
  DUO_KEY, bondOf, bondText, BUY, cardOf, formOf, GRADE_K, itemText, lineOf, MARK, memberK, planOf, planText, POS_DOES, statsOf, stepsOf, typesOf, valueOf,
  type Auto, type Held, type Steps, type Unit,
} from '../../../game/games/auto';
import { ItemIcon, TypeBadge } from '../bits';
import { PR } from '../../assets';
import { Kbd } from '../Kbd';
import { sheetOf } from './Field';

const BASE = import.meta.env.BASE_URL;
/** A tool's picture. (순백플레이트 is outside Showdown's item list and has no line in assets.ts `EXTRA_ICONS` yet: its picture is named here.) */
const OWN_ICON: Record<string, string> = { blankplate: `${PR}/items/blank_plate.png` };
export function ToolIcon({ id, size = 24 }: { id: string; size?: number }) { return OWN_ICON[id] ? <img src={OWN_ICON[id]} alt="" width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} /> : <ItemIcon id={id} size={size} />; }
export const GRADE_COLOR = ['', '#8f9bb0', '#45a868', '#3f8fe0', '#b05fe0', '#f0a020', '#e84a4a'], ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ'];

/** A Pokemon standing still, facing the screen (the first idle frame of its sheet). */
export function MonPic({ sp, k = 2, box = 44 }: { sp: string; k?: number; box?: number }) {
  const s = sheetOf(sp), q = s?.a.idle ?? s?.a.walk; if (!s || !q) return <span style={{ width: box, height: box, display: 'inline-block' }} />;
  const [w, h, , , , top] = q as [number, number, number, number, number, number], kk = Math.min(k, box / Math.max(w, h));
  return <span className="au-pic" style={{ width: box, height: box, position: 'relative' }}><i style={{ width: w, height: h, backgroundImage: `url(${s.url})`, backgroundPosition: `0px -${top}px`, position: 'absolute', left: (box - w) / 2, top: (box - h) / 2, transform: `scale(${kk})` }} /></span>;
}
export const Face = ({ who, size = 40 }: { who: string; size?: number }) => <img src={`${BASE}portraits/npc/${who}.png`} alt="" width={size} height={size} style={{ borderRadius: 6, objectFit: 'cover' }} />;

/** A bond's name as a chip: a type badge, or a plain label for a 포지션 / 표식. */
export function BondChip({ id }: { id: string }) { const b = bondOf(id); return b.kind === 'type' ? <TypeBadge type={id} /> : <span className={'au-chip ' + b.kind}><GIcon id={b.kind === 'pos' ? `pos_${id}` : 'cat_mark'} size={14} /> {b.name}</span>; }
/** One row of the 유대 list. */
export function BondRow({ id, n, stack, at, on, onClick }: { id: string; n: number; stack: number; at: Steps; on: boolean; onClick: () => void }) {
  const steps = stepsOf(id, at), step = steps.filter(a => n >= a).length, next = steps.find(a => a > n) ?? steps[steps.length - 1]!;
  return (
    <button type="button" className={'au-bond' + (step ? ' on' : '') + (on ? ' sel' : '')} onClick={onClick}>
      <BondChip id={id} /><b>{n}/{next}</b>
      <span className="au-dots">{steps.map((a, i) => <i key={a} className={i < step ? 'on' : ''} />)}{next > n ? <em>{next - n}마리 더</em> : <em className="max">끝까지</em>}</span>
      <span className="au-stack" title="축적">{step ? `◆${Math.round(stack)}` : ''}</span>
    </button>
  );
}
/** What a bond does at each of its steps, with the numbers at this 축적. */
export function BondInfo({ id, n, stack, at }: { id: string; n: number; stack: number; at: Steps }) {
  const b = bondOf(id), steps = stepsOf(id, at), step = steps.filter(a => n >= a).length;
  return (
    <div className="au-info">
      <div className="row" style={{ gap: 6 }}><BondChip id={id} /><b>{b.kind === 'type' ? `${koType(id)} 유대` : b.kind === 'pos' ? `${b.name} 유대` : `표식: ${b.name}`}</b></div>
      {steps.map((a, i) => <span key={a} className={i < step ? 'on' : 'off'}><b>{a}{b.bench ? ' (벤치 포함)' : ''}</b> <Rich t={bondText(id, i + 1, stack)} g="ab" /></span>)}
      <span className="muted">축적 {Math.round(stack)}: {b.grow}{b.v[1] ? ` · 축적 1마다 효과 +${b.v[1]}${b.v[2] ? ` (${b.v[2]}까지)` : ''}` : ''}</span>
      {b.kind === 'pos' && <span className="muted">{POS_DOES[id as keyof typeof POS_DOES]}</span>}
      <span className="muted">지금 효과 수치 {Math.round(valueOf(id, stack) * 10) / 10}</span>
    </div>
  );
}

/** A card of the shop (or of a free choice). */
export function MonCard({ id, price, own, lock, poor, hot, fit, k, onLock, ...rest }: { id: string; price?: number; own?: number; lock?: boolean; poor?: boolean; hot?: boolean; fit?: boolean; k?: string; onLock?: () => void } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const l = lineOf(id), sub = SUBS[l.sub]!;
  return (
    <button type="button" className={'au-card' + (poor ? ' poor' : '') + (hot ? ' hot' : '') + (lock ? ' lock' : '')} {...rest} style={{ borderColor: GRADE_COLOR[l.grade], ...rest.style }}>
      <span className="spread"><span className="au-grade" style={{ background: GRADE_COLOR[l.grade] }}>{ROMAN[l.grade]}</span>{k && <Kbd k={k} />}{price !== undefined && <b className="au-price">{price}</b>}</span>
      <MonPic sp={formOf(id, false)} />
      <b className="au-name">{koSpecies(formOf(id, false))}</b>
      <span className="au-types">{typesOf(id).map(t => <TypeBadge key={t} type={t} />)}</span>
      <span className="muted au-sub"><GIcon id={`pos_${l.pos}`} size={16} /> {POS_KO[l.pos]} · {sub.ko}</span>
      {own ? <span className="au-own">{own >= 2 ? '승급! ' : ''}{own}/3</span> : fit ? <span className="au-own fit">유대 +1</span> : null}
      {onLock && <span role="button" tabIndex={-1} className="au-lock" title="잠그면 새로 고쳐도 남아요" onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); onLock(); }}>{lock ? '🔒' : '🔓'}</span>}
    </button>
  );
}
export function ItemChip({ h, big, on, ...rest }: { h: Held; big?: boolean; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={'au-item' + (h.plus ? ' plus' : '') + (on ? ' on' : '') + (big ? ' big' : '')} title={`${koItem(h.id)}${h.plus ? ' (강화)' : ''}: ${itemText(h)}`} {...rest}><ToolIcon id={h.id} size={big ? 34 : 24} />{big && <><b>{koItem(h.id)}{h.plus ? ' +' : ''}</b><span><Rich t={itemText(h)} g="ab" /></span></>}</button>;
}

const FOE_TAGS: [string, (f: FoeDef) => boolean][] = [['비행', f => f.fly], ['원거리', f => f.range > 0], ['통과', f => !!f.k.phase], ['땅속', f => !!f.k.burrow], ['자폭', f => !!f.k.boom], ['돌진', f => !!f.k.charge], ['치유', f => !!f.k.mend || !!f.k.mendSelf], ['격노', f => !!f.k.enrage], ['상태 이상', f => !!f.ail]];
/** Who comes this round. */
export function WaveList({ g, wave }: { g: Auto; wave: { waves: { sp: string; n: number }[]; kind: string; boss?: string; limit: number } }) {
  const n = new Map<string, number>(); for (const w of wave.waves) n.set(w.sp, (n.get(w.sp) ?? 0) + w.n);
  const rows = [...n].sort((a, b) => FOES[b[0]]!.tier - FOES[a[0]]!.tier || b[1] - a[1]);
  return (
    <div className="col" style={{ gap: 3 }}>
      <b>{g.round > 12 ? '숨은 라운드' : `${g.round}라운드`} · {wave.kind === 'boss' ? '우두머리' : wave.kind === 'elite' ? '정예' : '무리'} <span className="muted">({wave.limit}초)</span></b>
      {rows.map(([sp, c]) => { const f = FOES[sp]!; return <div key={sp} className={'au-foe t' + f.tier}><MonPic sp={sp} box={30} k={1} /><span className="col" style={{ gap: 0, minWidth: 0 }}><span><b>{koSpecies(sp)}</b>{c > 1 ? ` ×${c}` : ''}</span><span className="muted">{[f.tier === 3 ? '우두머리' : f.tier === 2 ? '정예' : '', ...FOE_TAGS.filter(t => t[1](f)).map(t => t[0])].filter(Boolean).join(' · ') || koType(f.type)}</span></span></div>; })}
    </div>
  );
}

/** Everything about one of the player's Pokemon. */
export function UnitInfo({ g, u, onUnequip, onToss, onSell, onHold, held, busy, shop }: { g: Auto; u: Unit; onUnequip: (i: number) => void; /** a held 도구 is taken hold of, to be dragged off */ onHold?: (e: React.PointerEvent, i: number) => void; /** the one being dragged now */ held?: number; onToss: (i: number) => void; onSell: () => void; busy: boolean; /** a kind looked at in the shop, not one's own */ shop?: boolean }) {
  const l = lineOf(u.id), mon = MONS[u.id]!, sub = SUBS[l.sub]!, form = formOf(u.id, u.up), e = u.up ? 2 : 0;
  const k = memberK({ bonds: u.f ? awakeFor(g) : {}, plan: (u.u >= DUO_KEY && g.duo?.plan) || g.plan, rules: g.rules, units: [...g.units.filter(x => x.f).map(x => ({ key: x.u, id: x.id, up: x.up, x: x.x, y: x.y, items: x.items })), ...(g.duo?.mate.map(x => ({ ...x })) ?? [])] }, { key: u.u, id: u.id, up: u.up, x: u.f ? u.x : -9, y: u.f ? u.y : -9, items: u.items });
  const s = statsOf(u.id, u.up, k), t = talentOf(mon.ability);
  return (
    <div className="au-unit">
      <div className="row" style={{ gap: 6 }}><MonPic sp={form} /><span className="col" style={{ gap: 1, minWidth: 0 }}><b>{koSpecies(form)}{u.up ? ' ★' : ''}</b><span className="row" style={{ gap: 3 }}><span className="au-grade" style={{ background: GRADE_COLOR[l.grade] }}>{ROMAN[l.grade]}</span>{typesOf(u.id).map(x => <TypeBadge key={x} type={x} />)}</span></span></div>
      <span><b><GIcon id={`pos_${l.pos}`} size={16} /> {POS_KO[l.pos]} · {sub.ko}</b> <span className="muted">({sub.where === 'high' ? '언덕' : sub.where === 'ground' ? '길 위' : '길 위 · 언덕'}{(MARK_OF(u.id).length ? ' · 표식 ' + MARK_OF(u.id).join(' ') : '')})</span></span>
      <span className="muted"><Rich t={sub.desc} g="ab" /></span>
      <span>HP {s.hp.toLocaleString()} · 공격 {s.atk} · 방어 {s.def} · 저지 {s.block}{GRADE_K[l.grade] ? <span className="muted"> (등급 보정 +{Math.round(GRADE_K[l.grade]! * 100)}%)</span> : null}</span>
      {mon.moves.map((mv, i) => { const sk = skillOf(mv, (i + 1) as 1 | 2 | 3 | 4, sub), shut = i >= 2 && e < 2; return <span key={mv} className={shut ? 'off' : ''}><b>{skillName(sk)}</b> {shut ? <span className="muted">(승급하면 열림) </span> : null}<Rich t={skillText(sk, sub)} g="ab" /></span>; })}
      {t && <span><b>특성 {koAbility(mon.ability)}</b> <Rich t={t.text} g="ab" /></span>}
      {!u.up && <span className="muted">같은 포켓몬 셋을 모으면 승급: {koSpecies(formOf(u.id, true))}, 기술 넷이 모두 열리고 훨씬 세짐.</span>}
      {u.items.length > 0 && <div className="col" style={{ gap: 3 }}>{u.items.map((h, i) => <div key={i} className="row" style={{ gap: 4, opacity: held === i ? 0.35 : 1 }}><span className={'row au-hold' + (busy ? '' : ' on')} style={{ gap: 4, flex: 1, minWidth: 0 }} title={busy ? undefined : '끌어서 도구 칸에 놓으면 떼고, 다른 포켓몬에게 놓으면 넘겨줘요'} onPointerDown={busy || !onHold ? undefined : e => onHold(e, i)}><ToolIcon id={h.id} size={22} /><span style={{ flex: 1, minWidth: 0 }}><b>{koItem(h.id)}{h.plus ? ' +' : ''}</b> <span className="muted"><Rich t={itemText(h)} g="ab" /></span></span></span><button className="btn small" disabled={busy} onClick={() => onUnequip(i)}>떼기</button><button className="btn small" disabled={busy} onClick={() => onToss(i)}>버리기</button></div>)}</div>}
      {shop ? <span className="muted">가게의 포켓몬이에요. 누르면 벤치로, 필드로 끌어다 놓으면 그 칸에 바로 서요. 설 수 있는 칸이 빛나요.</span> : <button className="btn small" disabled={busy} onClick={onSell}><Kbd k="E" />팔기 (+1)</button>}
    </div>
  );
}
const MARK_OF = (id: string) => (MARKS_OF[id] ?? []);
import { awake, countBonds, MARKS as MARKS_RAW } from '../../../game/games/auto';
const MARKS_OF: Record<string, string[]> = Object.fromEntries(Object.entries(MARKS_RAW).map(([id, ms]) => [id, ms.map(m => MARK[m].name)]));
const awakeFor = (g: Auto) => awake(countBonds(g.units.map(u => ({ id: u.id, up: u.up, field: u.f })), g.types, g.at), g.stacks, g.at);

/** The 작전 of the game: who, its rule, and its button if it has one. */
export function PlanBox({ g, armed, why, cost, onUse }: { g: Auto; armed: boolean; why: string | null; cost: number; onUse: () => void }) {
  const p = planOf(g.plan); if (!p) return null;
  return (
    <div className="au-plan">
      <div className="row" style={{ gap: 6 }}><Face who={p.face} size={34} /><span className="col" style={{ gap: 0, minWidth: 0 }}><b>{p.name}</b><span className="muted">{p.who}</span></span></div>
      <span><Rich t={planText(g.plan, g.quick)} g="ab" /></span>
      {p.kind !== 'on' && <button className={'btn small' + (armed ? ' primary' : '')} disabled={!!why && !armed} onClick={onUse}>{armed ? '포켓몬을 고르세요 (다시 누르면 취소)' : why === 'used' ? '이미 썼어요' : `작전 쓰기${cost ? ` (자금 ${cost})` : ''}`}</button>}
    </div>
  );
}
export const ruleText = (id: string) => `${cardOf(id).name}: ${cardOf(id).text}`;
export const priceText = (grade: number) => BUY[grade];
