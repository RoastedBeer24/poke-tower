// 모험 파티 (X menu): the six Pokemon at the front of the box that walk the 아스달 roads with you.
// Tap two to swap them (the first one leads), bring one in from the box, or keep/load whole parties (팀 프리셋).
import { useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal, HpBar, StatusTag } from './bits';
import { Sprite } from './Sprite';
import { MonSheet } from './MonSheet';
import { TeamPresets } from './TeamPresets';
import { koSpecies, koItem } from '../../game/dex';
import { maxHp, maxPP } from '../../game/mon';
import type { Mon } from '../../game/types';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;

export function AsdalParty({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const box = meta.storage?.mons ?? [];
  const party = box.slice(0, 6);
  const [sel, setSel] = useState<number | null>(null);
  const [info, setInfo] = useState<Mon | null>(null);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const [q, setQ] = useState('');

  // Box order is the party order: swap two places in the box.
  const swap = (a: number, b: number) => {
    if (a === b) return;
    updateSlot(s => { const m = s.meta.storage!.mons; [m[a], m[b]] = [m[b], m[a]]; });
    sfx('select');
  };
  const tap = (i: number) => {
    if (sel === null) { setSel(i); return; }
    swap(sel, i);
    setSel(null);
  };
  /** Load a saved team: those Pokemon move to the front, in its order. */
  const load = (uids: string[]) => {
    updateSlot(s => {
      const m = s.meta.storage!.mons;
      const front = uids.map(u => m.find(x => x.uid === u)).filter((x): x is Mon => !!x);
      s.meta.storage!.mons = [...front, ...m.filter(x => !uids.includes(x.uid))];
    });
    toast('파티를 바꿨다!');
  };
  const rest = box.slice(6).map((m, i) => ({ m, i: i + 6 })).filter(({ m }) => !q || (m.nickname ?? koSpecies(m.species)).includes(q) || koSpecies(m.species).includes(q));

  return (
    <Modal title="모험 파티" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 12 }}>박스의 앞쪽 여섯 마리가 함께 다닌다. 두 마리를 차례로 누르면 자리가 바뀌고, 맨 앞이 먼저 나간다.</span>
        <div className="party-list">
          {party.map((m, i) => {
            const max = maxHp(m);
            return (
              <div key={m.uid} className={'card party-row' + (sel === i ? ' on' : '')} onClick={() => tap(i)}>
                <Sprite species={m.species} shiny={m.shiny} size={48} />
                <div className="col" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                  <div className="spread"><b style={{ fontSize: 13 }}>{i === 0 ? '★ ' : ''}{m.nickname ?? koSpecies(m.species)}</b><span style={{ fontSize: 12 }}>Lv.{m.level}</span></div>
                  <HpBar hp={m.hp} max={max} />
                  <div className="row" style={{ gap: 6, fontSize: 11 }}>
                    <span className="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>{m.hp}/{max}</span>
                    {m.hp <= 0 ? <StatusTag status="fnt" /> : <StatusTag status={m.status} />}
                    {m.item && <span className="muted">· {koItem(m.item)}</span>}
                  </div>
                  <div className="muted" style={{ fontSize: 10 }}>{m.moves.map(mv => `PP ${mv.pp}/${maxPP(mv.id)}`).join(' · ')}</div>
                </div>
                <div className="col" style={{ gap: 4 }}>
                  <button className="btn small" onClick={e => { e.stopPropagation(); setInfo(m); }}>정보</button>
                  <button className="btn small" disabled={box.length <= 6} onClick={e => { e.stopPropagation(); setPickFor(i); setSel(null); }}>교체</button>
                </div>
              </div>
            );
          })}
          {party.length === 0 && <span className="muted">아직 포켓몬이 없다.</span>}
        </div>
        <TeamPresets picked={party.map(m => m.uid)} size={6} onLoad={load} />
        {pickFor !== null && (
          <Modal title={`${party[pickFor] ? koSpecies(party[pickFor].species) : ''} 대신 데려갈 포켓몬`} onClose={() => setPickFor(null)}>
            <div className="col" style={{ gap: 8 }}>
              <input placeholder="이름으로 찾기" value={q} onChange={e => setQ(e.target.value)} />
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 6, maxHeight: '55vh', overflowY: 'auto' }}>
                {rest.map(({ m, i }) => (
                  <button key={m.uid} className="card" style={{ alignItems: 'center', padding: 4, gap: 0 }} onClick={() => { swap(pickFor, i); setPickFor(null); }}>
                    <Sprite species={m.species} shiny={m.shiny} size={44} />
                    <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}</span>
                    <span className="muted" style={{ fontSize: 10 }}>Lv.{m.level}{m.hp <= 0 ? ' · 기절' : ''}</span>
                  </button>
                ))}
              </div>
            </div>
          </Modal>
        )}
        {info && <MonSheet mon={info} hp={[info.hp, maxHp(info)]} onClose={() => setInfo(null)} />}
      </div>
    </Modal>
  );
}
