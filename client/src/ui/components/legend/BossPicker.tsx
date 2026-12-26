// Which legend to practise against (LegendBattle.tsx): every boss there is, by generation, with what one has done so far.
import { useMemo, useState } from 'react';
import { useTab } from '../../remember';
import { monIcon7, monStaticNum } from '../../assets';
import { sfx } from '../../audio';
import { koSpecies, koType, species } from '../../../game/dex';
import { LEGEND_BOSSES, bossGroup, GROUPS, type LegendRec } from '../../../game/legend/list';
import { findEntries } from '../../../game/quickSearch';
const ENTRIES = LEGEND_BOSSES.map(id => ({ id, kind: '포켓몬' as const, icon: '', name: koSpecies(id), also: species(id).types.map(koType).join(' ') }));
const icon = (sp: string) => { const s = species(sp), n = s.num; return n <= 809 && !s.forme ? monIcon7(n) : monStaticNum(n); };
export function BossPicker({ sp, rec, onPick }: { sp: string; rec: Record<string, LegendRec>; onPick: (sp: string) => void }) {
  const [tab, setTab] = useTab<string>('legend:group', '전체', k => k === '전체' || (GROUPS as readonly string[]).includes(k)), [q, setQ] = useState('');
  const list = useMemo(() => q.trim() ? findEntries(ENTRIES, q, [], 200).map(e => e.id) : LEGEND_BOSSES.filter(k => tab === '전체' || bossGroup(k) === tab), [q, tab]);
  const won = LEGEND_BOSSES.filter(k => rec[k]?.n).length;
  return (
    <div className="box col" style={{ gap: 8 }}>
      <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}><h3>상대 고르기 <span className="muted" style={{ fontWeight: 400, fontSize: 12.5 }}>이겨 본 보스 {won}/{LEGEND_BOSSES.length}</span></h3><input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="이름 · 초성 · 타입 찾기" style={{ width: 180 }} /></div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{['전체', ...GROUPS].map(k => <button key={k} className={'btn small' + (!q && tab === k ? ' primary' : '')} onClick={() => { sfx('select'); setQ(''); setTab(k); }}>{k}</button>)}</div>
      <div className="lg-pick">
        {list.map(k => <button key={k} className={k === sp ? 'on' : ''} onClick={() => { sfx('select'); onPick(k); }}><img src={icon(k)} alt="" loading="lazy" /><span>{koSpecies(k)}</span>{rec[k]?.n ? <i>✓</i> : null}</button>)}
        {!list.length && <p className="muted">찾는 보스가 없어요.</p>}
      </div>
    </div>
  );
}
