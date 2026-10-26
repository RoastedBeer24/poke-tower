import { useState } from 'react';
import type { Mon, Run } from '../../game/types';
import { itemDef, itemName, itemDesc } from '../../game/items';
import { useOn, equip, canEquip, wouldWork, tmCost } from '../../game/bag';
import { maxHp } from '../../game/mon';
import { Kbd } from './Kbd';
import { koSpecies, koNature, NATURES, TYPES, koType } from '../../game/dex';
import type { GrowthEvent } from '../../game/mon';
import { Sprite } from './Sprite';
import { ItemIcon, HpBar, StatusTag } from './bits';
import { toast } from '../store';
import { sfx } from '../audio';

const ORDER = ['ball', 'heal', 'status', 'revive', 'pp', 'level', 'evo', 'tm', 'mint', 'tera', 'ability', 'held', 'mega', 'z'];

/** TMs: "배우기", "배우기 (3,200원)" for a move outside the learnset, or "배울 수 없음". */
function tmLabel(key: string, m: Mon): string | null {
  if (!key.startsWith('tm:')) return null;
  const move = key.slice(3);
  if (m.moves.some(x => x.id === move)) return '이미 앎';
  const cost = tmCost(m, move);
  return cost === null ? '배울 수 없음' : cost ? `배우기 (${cost.toLocaleString()}원)` : '배우기';
}

const TABS: { id: string; label: string; kinds: string[] }[] = [
  { id: 'all', label: '전체', kinds: [] },
  { id: 'heal', label: '회복', kinds: ['heal', 'status', 'revive', 'pp'] },
  { id: 'grow', label: '성장', kinds: ['level', 'evo', 'tm', 'mint', 'tera', 'ability'] },
  { id: 'held', label: '지닐 도구', kinds: ['held', 'mega', 'z'] },
  { id: 'ball', label: '볼', kinds: ['ball'] },
];

export function BagPanel({ run, onChange, onGrowth, remote }: { run: Run; onChange: () => void; onGrowth: (g: GrowthEvent[]) => void; remote?: (key: string, monUid: string, extra?: string) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [choice, setChoice] = useState('');
  const [tab, setTab] = useState('all');
  const allKeys = Object.keys(run.bag).filter(k => run.bag[k] > 0).sort((a, b) => ORDER.indexOf(itemDef(a).kind) - ORDER.indexOf(itemDef(b).kind) || itemName(a).localeCompare(itemName(b)));
  const kinds = TABS.find(t => t.id === tab)!.kinds;
  const keys = kinds.length ? allKeys.filter(k => kinds.includes(itemDef(k).kind)) : allKeys;
  const d = sel ? itemDef(sel) : null;
  const usable = d && d.kind !== 'ball';
  const needsChoice = d?.kind === 'mint' || d?.kind === 'tera';
  const heldKind = d && (d.kind === 'held' || d.kind === 'mega' || d.kind === 'z');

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
      <div className="bag-tabs tabs">
        {TABS.map(t => {
          const n = t.kinds.length ? allKeys.filter(k => t.kinds.includes(itemDef(k).kind)).length : allKeys.length;
          return <button key={t.id} className={'tab' + (tab === t.id ? ' on' : '')} disabled={!n && t.id !== 'all'} onClick={() => { setTab(t.id); setSel(null); }}>{t.label} {n}</button>;
        })}
      </div>
      {sel && d && (
        <div className="frame col" style={{ gap: 8 }}>
          <div className="spread">
            <div className="row"><ItemIcon id={sel} size={32} /><h3>{itemName(sel)}</h3><span className="num muted">×{run.bag[sel] ?? 0}</span></div>
            <button className="btn small" data-esc onClick={() => setSel(null)}><Kbd k="Esc" />닫기</button>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>{itemDesc(sel)}</p>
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
            <div className="col" style={{ gap: 2 }}>
              <span style={{ fontSize: 12 }}>누구에게? {heldKind ? '(지니고 있던 도구는 가방으로 돌아와요)' : ''}</span>
              <div className="col" data-numkeys style={{ gap: 2 }}>
                {run.party.map(m => {
                  const works = !heldKind && usable && (needsChoice ? !!choice : true) && (remote ? true : wouldWork(run, sel, m, choice || undefined));
                  const act = heldKind || (!usable && canEquip(sel)) ? 'equip' : 'use';
                  const ok = act === 'equip' ? true : works;
                  return (
                    <button key={m.uid} className="btn small bag-target" disabled={!ok} onClick={() => apply(m.uid, act)}>
                      <Sprite species={m.species} size={32} shiny={m.shiny} />
                      <span className="col grow" style={{ gap: 1, alignItems: 'stretch' }}>
                        <span className="row" style={{ gap: 4, fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)} Lv.{m.level}{m.hp <= 0 ? <StatusTag status="fnt" /> : <StatusTag status={m.status} />}</span>
                        <HpBar hp={m.hp} max={maxHp(m)} />
                      </span>
                      <span className="row" style={{ gap: 2, fontSize: 11 }}>{m.item ? <><ItemIcon id={m.item} size={18} />{itemName(m.item)}</> : <span className="muted">도구 없음</span>}</span>
                      <b style={{ fontSize: 12, minWidth: 52, textAlign: 'right', color: ok ? 'var(--good, #2f9e57)' : 'inherit' }}>{act === 'equip' ? '지니기' : tmLabel(sel, m) ?? (ok ? '사용' : '효과 없음')}</b>
                    </button>
                  );
                })}
              </div>
              {canEquip(sel) && !heldKind && <div className="row" style={{ gap: 4 }}>{run.party.map(m => <button key={m.uid} className="btn small" onClick={() => apply(m.uid, 'equip')}>{koSpecies(m.species)}에게 지니게 하기</button>)}</div>}
            </div>
          )}
          {d.kind === 'ball' && <p className="muted" style={{ fontSize: 12 }}>야생 포켓몬과의 배틀에서 쓸 수 있어요.</p>}
        </div>
      )}
      {keys.length === 0 && <p className="muted">가방이 비어 있어요.</p>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
        {keys.map(k => (
          <button key={k} data-tip={itemDesc(k)} className={'card tip' + (sel === k ? ' sel' : '')} onClick={() => { sfx('select'); setSel(k); setChoice(''); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ItemIcon id={k} />
            <span className="grow" style={{ fontSize: 12 }}>{itemName(k)}</span>
            <span className="num" style={{ fontSize: 12 }}>×{run.bag[k]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
