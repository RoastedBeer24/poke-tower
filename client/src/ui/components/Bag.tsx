import { useState } from 'react';
import type { Run } from '../../game/types';
import { itemDef, itemName, itemDesc } from '../../game/items';
import { useOn, equip, canEquip } from '../../game/bag';
import { koSpecies, koNature, NATURES, TYPES, koType, Dex } from '../../game/dex';
import type { GrowthEvent } from '../../game/mon';
import { Sprite } from './Sprite';
import { ItemIcon } from './bits';
import { toast } from '../store';
import { sfx } from '../audio';

const ORDER = ['ball', 'heal', 'status', 'revive', 'pp', 'level', 'evo', 'tm', 'mint', 'tera', 'ability', 'held', 'mega', 'z'];

export function BagPanel({ run, onChange, onGrowth, remote }: { run: Run; onChange: () => void; onGrowth: (g: GrowthEvent[]) => void; remote?: (key: string, monUid: string, extra?: string) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [choice, setChoice] = useState('');
  const keys = Object.keys(run.bag).filter(k => run.bag[k] > 0).sort((a, b) => ORDER.indexOf(itemDef(a).kind) - ORDER.indexOf(itemDef(b).kind) || itemName(a).localeCompare(itemName(b)));
  const d = sel ? itemDef(sel) : null;
  const usable = d && d.kind !== 'ball';
  const needsChoice = d?.kind === 'mint' || d?.kind === 'tera';

  function apply(uid: string, mode: 'use' | 'equip') {
    if (remote) {
      remote(sel!, uid, mode === 'use' ? choice || undefined : undefined);
      sfx('confirm');
      return;
    }
    const mon = run.party.find(m => m.uid === uid)!;
    const res = mode === 'equip' ? equip(run, sel!, mon) : useOn(run, sel!, mon, choice || undefined);
    if (res.text) toast(res.text);
    sfx(res.ok ? 'confirm' : 'error');
    if (res.ok) {
      if (!run.bag[sel!]) setSel(null);
      onChange();
      if (res.growth?.length) onGrowth(res.growth);
    }
  }

  return (
    <div className="col" style={{ gap: 10 }}>
      {keys.length === 0 && <p className="muted">가방이 비어 있어요.</p>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
        {keys.map(k => (
          <button key={k} data-tip={itemDesc(k)} className={'card tip' + (sel === k ? ' sel' : '')} onClick={() => { sfx('select'); setSel(k); setChoice(''); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ItemIcon id={k} />
            <span className="grow" style={{ fontSize: 12 }}>{itemName(k)}</span>
            <span className="num" style={{ fontSize: 12 }}>×{run.bag[k]}</span>
          </button>
        ))}
      </div>
      {sel && d && (
        <div className="frame col" style={{ gap: 8 }}>
          <div className="row"><ItemIcon id={sel} size={32} /><h3>{itemName(sel)}</h3></div>
          <p className="muted" style={{ fontSize: 12 }}>{itemDesc(sel)} {Dex.items.get(sel).exists && d.kind === 'held' ? '' : ''}</p>
          {d.kind === 'mint' && (
            <select id="bag-nature" value={choice} onChange={e => setChoice(e.target.value)}>
              <option value="">성격 고르기</option>
              {NATURES.map(n => <option key={n} value={n}>{koNature(n)}</option>)}
            </select>
          )}
          {d.kind === 'tera' && (
            <select id="bag-tera" value={choice} onChange={e => setChoice(e.target.value)}>
              <option value="">타입 고르기</option>
              {[...TYPES, 'Stellar'].map(t => <option key={t} value={t}>{koType(t)}</option>)}
            </select>
          )}
          {(usable || canEquip(sel)) && (
            <div className="col" style={{ gap: 4 }}>
              <span style={{ fontSize: 12 }}>누구에게?</span>
              {run.party.map(m => (
                <div key={m.uid} className="row" style={{ flexWrap: 'nowrap' }}>
                  <Sprite species={m.species} size={32} shiny={m.shiny} />
                  <span className="grow" style={{ fontSize: 12 }}>{koSpecies(m.species)} Lv.{m.level}</span>
                  {usable && !(d.kind === 'held' || d.kind === 'mega' || d.kind === 'z') && <button className="btn small" disabled={needsChoice && !choice} onClick={() => apply(m.uid, 'use')}>사용</button>}
                  {canEquip(sel) && <button className="btn small" onClick={() => apply(m.uid, 'equip')}>지니게 하기</button>}
                </div>
              ))}
            </div>
          )}
          {d.kind === 'ball' && <p className="muted" style={{ fontSize: 12 }}>야생 포켓몬과의 배틀에서 쓸 수 있어요.</p>}
        </div>
      )}
    </div>
  );
}
