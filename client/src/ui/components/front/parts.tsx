// Small pieces both 전선 games show: a Pokemon's picture, its 포지션, its reach as a little grid, its four 기술 and its 특성.
import { Rich, GIcon } from '../RichText';
import { koAbility, koMove, koSpecies, species } from '../../../game/dex';
import { MONS, open, POS_KO, reach, skillOf, skillText, SUBS, TALENTS, unitStats, type K, type Mon, type Skill, type Sub } from '../../../game/games/front';
import { monIcon7, monStatic } from '../../assets';
import { TYPE_COLOR } from '../../battleAnim';
import { RichTip } from '../Bubble';
import './front.css';

export const MonPic = ({ sp, size = 40 }: { sp: string; size?: number }) => <img className="fr-pic" src={species(sp).num <= 809 ? monIcon7(species(sp).num) : monStatic(sp)} alt="" width={size} height={Math.round(size * 0.75)} loading="lazy" onError={e => { const i = e.currentTarget, f = monStatic(sp); if (i.src !== f) i.src = f; }} />;
export const Stars = ({ e }: { e: number }) => <span className="fr-stars" title={`승급 ${e}`}>{'◆'.repeat(e)}{'◇'.repeat(2 - e)}</span>;
export const RARE_KO = ['흔함', '드묾', '귀함', '아주 귀함'];
/** Where a 세부 포지션 reaches at a 승급 step, facing right: the dark cell is where it stands. */
export function RangeGrid({ sub, e, cell = 9 }: { sub: Sub; e: number; cell?: number }) {
  const l = reach(sub, e), xs = [0, ...l.map(c => c[0])], ys = [0, ...l.map(c => c[1])], x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), on = new Set(l.map(c => `${c[0]},${c[1]}`));
  return <span className="fr-range" style={{ gridTemplateColumns: `repeat(${x1 - x0 + 1}, ${cell}px)` }} title="공격 범위 (오른쪽을 볼 때)">{Array.from({ length: (y1 - y0 + 1) * (x1 - x0 + 1) }, (_, i) => { const x = x0 + (i % (x1 - x0 + 1)), y = y0 + Math.floor(i / (x1 - x0 + 1)), me = x === 0 && y === 0; return <i key={i} style={{ width: cell, height: cell }} className={me ? 'me' : on.has(`${x},${y}`) ? 'on' : ''} />; })}</span>;
}
export const whereKo = (s: Sub) => (s.where === 'ground' ? '지상 칸' : s.where === 'high' ? '언덕 칸' : '지상 · 언덕 칸');
export const SubLine = ({ sub }: { sub: Sub }) => <span className="fr-sub"><b><GIcon id={`pos_${sub.pos}`} size={16} /> {POS_KO[sub.pos]}</b> · {sub.ko} · {whereKo(sub)}</span>;
/** What a 기술 does, for a bubble (`shut` = the 승급 it opens at). */
export const SkillTip = ({ s, sub, shut }: { s: Skill; sub: Sub; shut?: number }) => <RichTip g="td" t={skillText(s, sub)} title={<><span style={{ color: TYPE_COLOR[s.type] }}>●</span> 기술{s.slot} {koMove(s.move)}{shut ? ` · 승급 ${shut}에 열려요` : ''}</>} />;
/** A Pokemon in short, for a bubble: its 세부 포지션, its four 기술, its 특성. */
export function MonTip({ mon, e }: { mon: Mon; e: number }) {
  const sub = SUBS[mon.sub]!, form = mon.stages[e]!, tal = TALENTS[mon.ability];
  return <><b className="bubble-t">{koSpecies(form)} <Stars e={e} /></b><span>{POS_KO[sub.pos]} · {sub.ko} · {whereKo(sub)}</span><Rich t={sub.desc} g="td" />
    {mon.moves.map((mv, j) => { const s = skillOf(mv, (j + 1) as 1 | 2 | 3 | 4, sub), on = open({ e }, j + 1); return <span key={j} className={'fr-tip-s' + (on ? '' : ' shut')} style={{ borderLeftColor: TYPE_COLOR[s.type] }}><b>기술{j + 1} {koMove(mv)}</b><Rich t={on ? skillText(s, sub) : `승급 ${j === 2 ? 1 : 2}에 열려요.`} g="td" /></span>; })}
    {tal && <span><b>특성 {koAbility(mon.ability)}</b> <Rich t={tal.text} g="td" /></span>}</>;
}
/** A Pokemon of a run at a 승급 step: everything worth knowing about it before it is taken or sent out. */
export function MonCard({ id, e, pick, k, children, small }: { id: string; e: number; pick?: string; k?: K; children?: React.ReactNode; small?: boolean }) {
  const mon: Mon = MONS[pick && MONS[id]!.branch?.includes(pick) ? pick : id]!, sub = SUBS[mon.sub]!, form = mon.stages[e]!, st = unitStats(mon, e, k), tal = TALENTS[mon.ability], types = species(form).types;
  return <div className={'fr-card' + (small ? ' small' : '')}>
    <div className="fr-head"><MonPic sp={form} size={small ? 40 : 52} /><div className="col" style={{ gap: 1, minWidth: 0 }}><b className="fr-name">{koSpecies(form)} <Stars e={e} /></b><SubLine sub={sub} /><span className="fr-types">{types.map(t => <i key={t} style={{ background: TYPE_COLOR[t] }} />)}<span className="muted">배치 코스트 {st.cost} · 저지 {st.block} · {RARE_KO[MONS[id]!.rare]}</span></span></div><RangeGrid sub={sub} e={e} /></div>
    {!small && <><span className="fr-desc"><Rich t={sub.desc} g="td" /></span>
      <div className="fr-stats"><span>HP {st.hp}</span><span>공격 {st.atk}</span><span>방어 {st.def}</span><span>특수 저항 {st.res}</span><span>{st.int}초마다</span></div>
      <div className="fr-skills">{mon.moves.map((mv, j) => { const s = skillOf(mv, (j + 1) as 1 | 2 | 3 | 4, sub), on = open({ e }, j + 1); return <div key={j} className={'fr-skill' + (on ? '' : ' shut')} style={{ borderLeftColor: TYPE_COLOR[s.type] }}><b>기술{j + 1} {koMove(mv)}</b><span><Rich t={on ? skillText(s, sub) : `승급 ${j === 2 ? 1 : 2}에 열려요.`} g="td" /></span></div>; })}</div>
      {tal && <span className="fr-tal"><b>특성 {koAbility(mon.ability)}</b> <Rich t={tal.text} g="td" /></span>}</>}
    {children}
  </div>;
}
