// Which legend to practise against (LegendBattle.tsx): every boss there is, by generation, with what one has done so far.
import { useMemo, useState } from 'react';
import { useTab } from '../../remember';
import { monIcon7, monStaticNum } from '../../assets';
import { sfx } from '../../audio';
import { koSpecies, koType, species } from '../../../game/dex';
import { LEGEND_BOSSES, bossGroup, GROUPS, type LegendRec } from '../../../game/legend/list';
import { findEntries } from '../../../game/quickSearch';
const icon = (sp: string) => { const s = species(sp), n = s.num; return n <= 809 && !s.forme ? monIcon7(n) : monStaticNum(n); };
/** What may be chosen from: the boss fights' legends, or (raids) everybody by stars. */
export interface Choice { key: string; list: readonly string[]; groups: readonly string[]; of: (sp: string) => string; name?: (sp: string) => string }
const LEGENDS: Choice = { key: 'legend:group', list: LEGEND_BOSSES, groups: GROUPS, of: bossGroup };
export function BossPicker({ sp, rec, onPick, from = LEGENDS }: { sp: string; rec: Record<string, LegendRec>; onPick: (sp: string) => void; from?: Choice }) {
  const [tab, setTab] = useTab<string>(from.key, '전체', k => k === '전체' || from.groups.includes(k)), [q, setQ] = useState('');
  const entries = useMemo(() => from.list.map(id => ({ id, kind: '포켓몬' as const, icon: '', name: (from.name ?? koSpecies)(id), also: species(id).types.map(koType).join(' ') })), [from]);
  const list = useMemo(() => q.trim() ? findEntries(entries, q, [], 200).map(e => e.id) : from.list.filter(k => tab === '전체' || from.of(k) === tab), [q, tab, from, entries]);
  const won = from.list.filter(k => rec[k]?.n).length;
  return (
    <div className="box col" style={{ gap: 8 }}>
      <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}><h3>상대 고르기 <span className="muted" style={{ fontWeight: 400, fontSize: 12.5 }}>이겨 본 보스 {won}/{from.list.length}</span></h3><input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="이름 · 초성 · 타입 찾기" style={{ width: 180 }} /></div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{['전체', ...from.groups].map(k => <button key={k} className={'btn small' + (!q && tab === k ? ' primary' : '')} onClick={() => { sfx('select'); setQ(''); setTab(k); }}>{k}</button>)}</div>
      <div className="lg-pick">
        {list.map(k => <button key={k} className={k === sp ? 'on' : ''} onClick={() => { sfx('select'); onPick(k); }}><img src={icon(k)} alt="" loading="lazy" /><span>{(from.name ?? koSpecies)(k)}</span>{rec[k]?.n ? <i>✓</i> : null}</button>)}
        {!list.length && <p className="muted">찾는 보스가 없어요.</p>}
      </div>
    </div>
  );
}
