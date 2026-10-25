import { useState } from 'react';
import type { Mon } from '../../game/types';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { storageOf, deposit } from '../../game/storage';
import { koSpecies } from '../../game/dex';
import { Sprite } from './Sprite';
import { sfx } from '../audio';

/** End of a run: choose Pokemon to keep in the external box. */
export function DepositPanel({ mons }: { mons: Mon[] }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [picked, setPicked] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  if (!slot || !mons.length) return null;
  const st = storageOf(slot.meta);
  const free = st.capacity - st.mons.length;
  const stored = new Set(st.mons.map(m => m.uid));
  const toggle = (uid: string) => setPicked(p => (p.includes(uid) ? p.filter(x => x !== uid) : p.length < free ? [...p, uid] : p));
  if (done) return <p style={{ fontSize: 13 }}>외부 박스에 맡겼다! ({st.mons.length}/{st.capacity})</p>;
  return (
    <div className="col" style={{ gap: 8, width: '100%' }}>
      <b>외부 박스에 맡길 포켓몬 ({picked.length} / 빈칸 {free})</b>
      <div className="row" style={{ justifyContent: 'center' }}>
        {mons.filter(m => !stored.has(m.uid)).map(m => (
          <button key={m.uid} className={'card' + (picked.includes(m.uid) ? ' sel' : '')} style={{ alignItems: 'center', width: 92, color: 'var(--ink)' }} aria-pressed={picked.includes(m.uid)} onClick={() => { sfx('select'); toggle(m.uid); }}>
            <Sprite species={m.species} size={48} shiny={m.shiny} />
            <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}</span>
            <span className="num" style={{ fontSize: 10 }}>Lv.{m.level}</span>
          </button>
        ))}
      </div>
      {free <= 0 && <span className="muted" style={{ fontSize: 12 }}>외부 박스가 가득 찼어요. BP 상점에서 넓히거나 포켓몬을 놓아주세요.</span>}
      <button className="btn primary" disabled={!picked.length} onClick={() => {
        let n = 0;
        updateSlot(s => { n = deposit(s.meta, mons.filter(m => picked.includes(m.uid))); });
        sfx('confirm');
        toast(`${n}마리를 외부 박스에 맡겼다!`);
        setDone(true);
      }}>맡기기</button>
    </div>
  );
}
