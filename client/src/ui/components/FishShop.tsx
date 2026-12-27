// 낚시의 집 (the beach's fishing house, NPC fish_shop): rods, bait and tackle for TP. Rules: game/games/fishing.ts.
import { QtyInput } from './QtyInput';
import { useState } from 'react';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { toast } from '../store';
import { Modal } from './bits';
import { eul } from '../../game/battle/josa';
import { tpText } from '../../game/tp';
import { levelIn } from '../../game/skills';
import { costText, type Ore } from '../../game/forge';
import { BAITS, BAIT_IDS, GEARS, GEAR_IDS, RODS, buyBait, buyGear, buyRod, rodBlock, tackleOf, toggleGear, type BaitId } from '../../game/games/fishing';
import { fishIcon } from '../assets';
import { useMeta } from './games/frame';
import { AnglerBar } from './games/FishDex';
import { askYes } from '../ask';

const ROD_ICON = ['', 'rod_old', 'rod_good', 'rod_super'];

export function FishShop({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), t = tackleOf(meta), lv = levelIn(meta, 'angler');
  const [tab, setTab] = useState<'rod' | 'bait' | 'gear'>(t.rod ? 'bait' : 'rod');
  const [qty, setQty] = useState<Partial<Record<BaitId, number>>>({});
  const next = RODS[t.rod + 1], why = rodBlock(meta, lv), slots = RODS[t.rod]!.slots;
  const rod = async () => {
    if (!next || why || !(await askYes(`${costText(next.tp, next.ores as Partial<Record<Ore, number>>)}를 써서 ${eul(next.name)} 살까요?`))) return;
    let ok = false;
    updateSlot(s => { ok = buyRod(s.meta, lv); });
    if (ok) { sfx('buy'); toast(`${next.name}를 샀다!`); }
  };
  const bait = async (id: BaitId, n: number) => {
    const b = BAITS[id], price = b.tp * n;
    if (price >= 1000 && !(await askYes(`${tpText(price)}를 내고 ${b.name} ${n}개를 살까요?`))) return;
    let ok = false;
    updateSlot(s => { ok = buyBait(s.meta, id, n); });
    if (ok) sfx('buy'); else sfx('error');
  };
  const gear = async (id: (typeof GEAR_IDS)[number]) => {
    const g = GEARS[id];
    if (t.gear.includes(id)) { let ok = false; updateSlot(s => { ok = toggleGear(s.meta, id); }); sfx(ok ? 'select' : 'error'); if (!ok) toast(`도구 칸이 ${slots}칸이에요. 다른 도구를 먼저 빼요.`); return; }
    if (!(await askYes(`${tpText(g.tp)}를 내고 ${eul(g.name)} 살까요?`))) return;
    let ok = false;
    updateSlot(s => { ok = buyGear(s.meta, id); });
    if (ok) sfx('buy'); else sfx('error');
  };
  return (
    <Modal title="🎣 낚시의 집" onClose={onClose}>
      <div className="col fshop" style={{ gap: 10 }}>
        <AnglerBar />
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">{RODS[t.rod]!.name}</span>
          <span className="chip">도구 칸 {t.use.length}/{slots}</span>
          <span className="chip">{tpText(meta.tp ?? 0)}</span>
        </div>
        <div className="row" style={{ gap: 4 }} data-numkeys>
          <button className={'btn small' + (tab === 'rod' ? ' primary' : '')} onClick={() => setTab('rod')}>낚싯대</button>
          <button className={'btn small' + (tab === 'bait' ? ' primary' : '')} onClick={() => setTab('bait')}>미끼</button>
          <button className={'btn small' + (tab === 'gear' ? ' primary' : '')} onClick={() => setTab('gear')}>낚시 도구</button>
        </div>
        {tab === 'rod' && <div className="col" style={{ gap: 6 }}>
          {RODS.slice(1).map((r, i) => (
            <div key={r.name} className={'fshop-row' + (t.rod > i ? ' owned' : '')}>
              <img src={fishIcon(ROD_ICON[i + 1]!)} alt="" />
              <div className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                <b>{r.name}</b>
                <span className="muted">{r.what} 낚시 레벨 {r.lv}부터.{r.ores ? ' 광석은 대장간 광석 창고에서 써요.' : ''}</span>
              </div>
              {t.rod > i ? <span className="chip">가지고 있음</span>
                : t.rod === i ? <button className="btn small primary" disabled={!!why} title={why} onClick={rod}>{costText(r.tp, r.ores as Partial<Record<Ore, number>>)}</button>
                  : <span className="muted">앞 단계 먼저</span>}
            </div>
          ))}
          {why && next && <span className="muted" style={{ fontSize: 12 }}>{why}</span>}
          <span className="muted" style={{ fontSize: 12 }}>낚싯대 릴은 타워 대장간의 「도구 강화」에서 만들 수 있어요.</span>
        </div>}
        {tab === 'bait' && <div className="col" style={{ gap: 6 }}>
          {BAIT_IDS.map(id => {
            const b = BAITS[id], locked = t.rod < b.rod;
            const most = Math.max(1, Math.min(999, Math.floor((meta.tp ?? 0) / b.tp))), n = Math.min(qty[id] ?? 10, most);
            return (
              <div key={id} className="fshop-row">
                <img src={fishIcon(b.icon)} alt="" />
                <div className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                  <b>{b.name} <span className="muted">×{t.bait[id] ?? 0}</span></b>
                  <span className="muted">{b.what} 한 번 던질 때마다 하나씩 써요.{locked ? ` (${RODS[b.rod]!.name}부터)` : ''}</span>
                </div>
                <QtyInput value={n} set={v => setQty(q => ({ ...q, [id]: v }))} max={most} width={52} />
                <button className="btn small primary" disabled={locked || (meta.tp ?? 0) < b.tp * n} onClick={() => bait(id, n)}>{tpText(b.tp * n)}</button>
              </div>
            );
          })}
          <span className="muted" style={{ fontSize: 12 }}>쓸 미끼는 낚시 창에서 고를 수 있어요.</span>
        </div>}
        {tab === 'gear' && <div className="col" style={{ gap: 6 }}>
          {t.rod < 2 && <span className="muted" style={{ fontSize: 12 }}>낚시 도구는 좋은 낚싯대부터 달 수 있어요.</span>}
          {GEAR_IDS.map(id => {
            const g = GEARS[id], own = t.gear.includes(id), on = t.use.includes(id);
            return (
              <div key={id} className={'fshop-row' + (on ? ' owned' : '')}>
                <img src={fishIcon(g.icon)} alt="" />
                <div className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                  <b>{g.name}{on ? ' · 장착 중' : ''}</b>
                  <span className="muted">{g.what}</span>
                </div>
                <button className={'btn small' + (on ? '' : own ? ' primary' : '')} disabled={t.rod < 2 || (!own && (!!g.forged || (meta.tp ?? 0) < g.tp))} onClick={() => gear(id)}>
                  {own ? (on ? '빼기' : '달기') : g.forged ? '대장간 제작' : tpText(g.tp)}
                </button>
              </div>
            );
          })}
        </div>}
      </div>
    </Modal>
  );
}
